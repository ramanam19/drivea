import sql from '../config/db.js'
import { getDownloadUrl } from '../config/storage.js'
import { HttpError, INLINE_OK, requireId } from '../utils/drive.js'

const TOKEN_RE = /^[A-Za-z0-9_-]{16,64}$/

// Same message for every failure, so nobody can probe which links exist
const gone = () => new HttpError(404, 'This link is invalid or has been removed')

async function findShare(token) {
  if (!TOKEN_RE.test(token)) throw gone()
  const rows = await sql`SELECT * FROM share_links WHERE token = ${token}`
  if (rows.length === 0) throw gone()
  return rows[0]
}

// Is folderId the shared folder itself, or somewhere inside it?
async function isInsideTree(rootId, folderId) {
  const rows = await sql`
    WITH RECURSIVE tree AS (
      SELECT id FROM folders WHERE id = ${rootId} AND NOT is_trashed
      UNION ALL
      SELECT f.id FROM folders f JOIN tree t ON f.parent_id = t.id
      WHERE NOT f.is_trashed
    )
    SELECT 1 FROM tree WHERE id = ${folderId}`
  return rows.length > 0
}

// Open a link. For a file: its details. For a folder: its contents.
// Add ?folder=<id> to look inside a subfolder.
export const openShare = async (req, res) => {
  const share = await findShare(req.params.token)

  // ----- A shared file -----
  if (share.file_id) {
    const rows = await sql`
      SELECT id, name, size, mime_type, created_at
      FROM files WHERE id = ${share.file_id} AND NOT is_trashed`
    if (rows.length === 0) throw gone()

    await sql`UPDATE share_links SET views = views + 1 WHERE id = ${share.id}`

    const file = rows[0]
    return res.json({
      type: 'file',
      file: {
        id: file.id,
        name: file.name,
        size: Number(file.size),
        mimeType: file.mime_type ?? '',
        createdAt: file.created_at,
      },
    })
  }

  // ----- A shared folder -----
  const rootId = share.folder_id
  const requested = req.query.folder
  const folderId = requested ? requireId(String(requested)) : rootId

  const root = await sql`SELECT id, name FROM folders WHERE id = ${rootId} AND NOT is_trashed`
  if (root.length === 0) throw gone()

  if (folderId !== rootId && !(await isInsideTree(rootId, folderId))) {
    throw new HttpError(404, 'Folder not found')
  }

  // Count a "view" when the link itself is opened, not for every click inside
  if (!requested) {
    await sql`UPDATE share_links SET views = views + 1 WHERE id = ${share.id}`
  }

  const [folders, files, path] = await Promise.all([
    sql`SELECT id, name, created_at FROM folders
        WHERE parent_id = ${folderId} AND NOT is_trashed ORDER BY lower(name)`,
    sql`SELECT id, name, size, mime_type, created_at FROM files
        WHERE folder_id = ${folderId} AND NOT is_trashed ORDER BY lower(name)`,
    // Breadcrumbs: from the shared folder down to the folder being viewed
    sql`WITH RECURSIVE up AS (
          SELECT id, parent_id, name, 0 AS depth FROM folders WHERE id = ${folderId}
          UNION ALL
          SELECT f.id, f.parent_id, f.name, u.depth + 1
          FROM folders f JOIN up u ON f.id = u.parent_id
          WHERE u.id <> ${rootId}
        )
        SELECT id, name FROM up ORDER BY depth DESC`,
  ])
  // If the owner moved this folder out of the shared folder while we were
  // reading, the path no longer starts at the shared folder. Don't reveal it.
  if (path.length === 0 || path[0].id !== rootId) {
    throw new HttpError(404, 'Folder not found')
  }

  res.json({
    type: 'folder',
    name: root[0].name,
    path: path.map((p) => ({ id: p.id, name: p.name })),
    folders: folders.map((f) => ({ id: f.id, name: f.name, createdAt: f.created_at })),
    files: files.map((f) => ({
      id: f.id,
      name: f.name,
      size: Number(f.size),
      mimeType: f.mime_type ?? '',
      createdAt: f.created_at,
    })),
  })
}

// A temporary view/download link for one file inside the shared item
export const getPublicFileUrl = async (req, res) => {
  const share = await findShare(req.params.token)
  const fileId = requireId(req.params.fileId)

  let rows
  if (share.file_id) {
    // The link is for one file: only that file is allowed
    rows =
      fileId === share.file_id
        ? await sql`SELECT * FROM files WHERE id = ${fileId} AND NOT is_trashed`
        : []
  } else {
    // The link is for a folder: the file must be somewhere inside it
    rows = await sql`
      WITH RECURSIVE tree AS (
        SELECT id FROM folders WHERE id = ${share.folder_id} AND NOT is_trashed
        UNION ALL
        SELECT f.id FROM folders f JOIN tree t ON f.parent_id = t.id
        WHERE NOT f.is_trashed
      )
      SELECT * FROM files
      WHERE id = ${fileId} AND NOT is_trashed
        AND folder_id IN (SELECT id FROM tree)`
  }
  if (rows.length === 0) throw new HttpError(404, 'File not found')

  const file = rows[0]
  const inline = req.query.download !== 'true' && INLINE_OK.test(file.mime_type ?? '')
  const url = await getDownloadUrl(file.storage_key, file.name, { inline })

  res.json({ url, expiresIn: 300 })
}