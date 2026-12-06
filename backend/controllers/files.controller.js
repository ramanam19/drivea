import { randomUUID } from 'node:crypto'
import sql from '../config/db.js'
import { putObject, deleteObjects, getDownloadUrl } from '../config/storage.js'
import {
  HttpError,
  INLINE_OK,
  assertFolderUsable,
  assertNameFree,
  cleanName,
  fetchFile,
  optionalId,
  requireId,
  toFile,
} from '../utils/drive.js'

export const uploadFiles = async (req, res) => {
  const incoming = req.files ?? []
  if (incoming.length === 0) throw new HttpError(400, 'No files were uploaded')

  const parentId = optionalId(req.body?.parentId)
  await assertFolderUsable(req.userId, parentId)

  // 1. Validate names (no clashes with existing items or inside this batch)
  const seen = new Set()
  const prepared = incoming.map((file) => {
    const name = cleanName(file.originalname)
    const lower = name.toLowerCase()
    if (seen.has(lower)) throw new HttpError(409, `"${name}" was selected twice`)
    seen.add(lower)

    const id = randomUUID()
    return {
      id,
      name,
      size: file.size,
      mimeType: file.mimetype || 'application/octet-stream',
      buffer: file.buffer,
      key: `${req.userId}/${id}`, // the object's address in storage
    }
  })
  for (const file of prepared) {
    await assertNameFree(req.userId, parentId, file.name)
  }

  // 2. Reserve the space in ONE atomic statement. If two uploads race each
  //    other, the database makes sure the quota can't be exceeded.
  const total = prepared.reduce((sum, file) => sum + file.size, 0)
  const reserved = await sql`
    UPDATE users
    SET storage_used = storage_used + ${total}
    WHERE id = ${req.userId} AND storage_used + ${total} <= storage_limit
    RETURNING storage_used`
  if (reserved.length === 0) throw new HttpError(413, 'Not enough storage space')

  // 3. Send the bytes to storage, then save the metadata rows.
  //    If anything fails, undo: delete uploaded objects and give the space back.
  const uploadedKeys = []
  try {
    for (const file of prepared) {
      await putObject(file.key, file.buffer, file.mimeType)
      uploadedKeys.push(file.key)
    }

    const results = await sql.transaction(
      prepared.map(
        (file) => sql`
          INSERT INTO files (id, user_id, folder_id, name, size, mime_type, storage_key)
          VALUES (${file.id}, ${req.userId}, ${parentId}, ${file.name},
                  ${file.size}, ${file.mimeType}, ${file.key})
          RETURNING *`
      )
    )

    res.status(201).json({
      items: results.map((rows) => toFile(rows[0])),
      storageUsed: Number(reserved[0].storage_used),
    })
  } catch (err) {
    await deleteObjects(uploadedKeys)
    await sql`UPDATE users SET storage_used = storage_used - ${total} WHERE id = ${req.userId}`
    throw err
  }
}

// One endpoint for rename AND move: send { name } and/or { parentId }
export const updateFile = async (req, res) => {
  const body = req.body ?? {}
  const id = requireId(req.params.id)

  const file = await fetchFile(req.userId, id)
  if (!file || file.is_trashed) throw new HttpError(404, 'File not found')

  const name = 'name' in body ? cleanName(body.name) : file.name
  const parentId = 'parentId' in body ? optionalId(body.parentId) : file.folder_id

  await assertFolderUsable(req.userId, parentId)
  await assertNameFree(req.userId, parentId, name, { ignoreFileId: id })

    const hasName = 'name' in body
  const hasParent = 'parentId' in body

  await sql`
    UPDATE files
    SET name = CASE WHEN ${hasName}::boolean THEN ${name}::text ELSE name END,
        folder_id = CASE WHEN ${hasParent}::boolean THEN ${parentId}::uuid ELSE folder_id END
    WHERE id = ${id} AND user_id = ${req.userId} AND NOT is_trashed`

  const row = await fetchFile(req.userId, id)
  res.json({ item: toFile(row) })
}

export const getFileUrl = async (req, res) => {
  const id = requireId(req.params.id)

  const file = await fetchFile(req.userId, id)
  if (!file || file.is_trashed) throw new HttpError(404, 'File not found')

  const wantsDownload = req.query.download === 'true'
  const inline = !wantsDownload && INLINE_OK.test(file.mime_type ?? '')

  const url = await getDownloadUrl(file.storage_key, file.name, { inline })
  res.json({ url, expiresIn: 300 })
}