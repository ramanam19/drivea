import sql from '../config/db.js'
import {
  HttpError,
  assertFolderUsable,
  assertNameFree,
  cleanName,
  fetchFolder,
  optionalId,
  requireId,
  toFolder,
} from '../utils/drive.js'

export const createFolder = async (req, res) => {
  const body = req.body ?? {}
  const name = cleanName(body.name)
  const parentId = optionalId(body.parentId)

  await assertFolderUsable(req.userId, parentId)
  await assertNameFree(req.userId, parentId, name)

  const created = await sql`
    INSERT INTO folders (user_id, parent_id, name)
    VALUES (${req.userId}, ${parentId}, ${name})
    RETURNING id`

  const row = await fetchFolder(req.userId, created[0].id)
  res.status(201).json({ item: toFolder(row) })
}

// One endpoint for rename AND move: send { name } and/or { parentId }
export const updateFolder = async (req, res) => {
  const body = req.body ?? {}
  const id = requireId(req.params.id)

  const folder = await fetchFolder(req.userId, id)
  if (!folder || folder.is_trashed) throw new HttpError(404, 'Folder not found')

  const name = 'name' in body ? cleanName(body.name) : folder.name
  const parentId = 'parentId' in body ? optionalId(body.parentId) : folder.parent_id

  // A folder can't be moved into itself or anything inside it
  if (parentId !== null) {
    const cycle = await sql`
      WITH RECURSIVE tree AS (
        SELECT id FROM folders WHERE id = ${id}
        UNION ALL
        SELECT f.id FROM folders f JOIN tree t ON f.parent_id = t.id
      )
      SELECT 1 FROM tree WHERE id = ${parentId}`
    if (cycle.length > 0) {
      throw new HttpError(400, "You can't move a folder into itself")
    }
  }

  await assertFolderUsable(req.userId, parentId)
  await assertNameFree(req.userId, parentId, name, { ignoreFolderId: id })

   const hasName = 'name' in body
  const hasParent = 'parentId' in body

  await sql`
    UPDATE folders
    SET name = CASE WHEN ${hasName}::boolean THEN ${name}::text ELSE name END,
        parent_id = CASE WHEN ${hasParent}::boolean THEN ${parentId}::uuid ELSE parent_id END
    WHERE id = ${id} AND user_id = ${req.userId} AND NOT is_trashed`

  const row = await fetchFolder(req.userId, id)
  res.json({ item: toFolder(row) })
}