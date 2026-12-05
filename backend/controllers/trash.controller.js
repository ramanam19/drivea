import sql from '../config/db.js'
import { deleteObjects } from '../config/storage.js'
import {
  HttpError,
  assertNameFree,
  fetchFile,
  fetchFolder,
  requireId,
} from '../utils/drive.js'

// ---------- Move to trash ----------

export const trashFolder = async (req, res) => {
  const id = requireId(req.params.id)
  const folder = await fetchFolder(req.userId, id)
  if (!folder || folder.is_trashed) throw new HttpError(404, 'Folder not found')

  // ONE statement, so it's all-or-nothing. now() is the same everywhere inside
  // it, so everything in the folder gets the same trashed_at. Share links
  // for the folder and everything in it are deleted too.
  await sql`
    WITH RECURSIVE tree AS (
      SELECT id FROM folders WHERE id = ${id} AND user_id = ${req.userId}
      UNION ALL
      SELECT f.id FROM folders f JOIN tree t ON f.parent_id = t.id
    ),
    trashed_folders AS (
      UPDATE folders SET is_trashed = true, trashed_at = now()
      WHERE id IN (SELECT id FROM tree) AND NOT is_trashed
      RETURNING id
    ),
    trashed_files AS (
      UPDATE files SET is_trashed = true, trashed_at = now()
      WHERE folder_id IN (SELECT id FROM tree) AND NOT is_trashed
      RETURNING id
    ),
    revoked AS (
      DELETE FROM share_links
      WHERE folder_id IN (SELECT id FROM tree)
         OR file_id IN (SELECT id FROM files WHERE folder_id IN (SELECT id FROM tree))
      RETURNING id
    )
    SELECT 1`

  res.json({ message: 'Moved to trash' })
}

export const trashFile = async (req, res) => {
  const id = requireId(req.params.id)
  const file = await fetchFile(req.userId, id)
  if (!file || file.is_trashed) throw new HttpError(404, 'File not found')

  await sql.transaction([
    sql`UPDATE files SET is_trashed = true, trashed_at = now()
        WHERE id = ${id} AND user_id = ${req.userId}`,
    sql`DELETE FROM share_links WHERE file_id = ${id}`,
  ])

  res.json({ message: 'Moved to trash' })
}

// ---------- Restore ----------

// Can this item go back where it came from?
async function assertCanRestore(userId, parentId, name, ignore) {
  if (parentId !== null) {
    const parent = await sql`
      SELECT is_trashed FROM folders WHERE id = ${parentId} AND user_id = ${userId}`
    if (parent.length === 0 || parent[0].is_trashed) {
      throw new HttpError(409, 'Restore the parent folder first')
    }
  }
  // Someone may have created another item with the same name meanwhile
  await assertNameFree(userId, parentId, name, ignore)
}

export const restoreFolder = async (req, res) => {
  const id = requireId(req.params.id)
  const folder = await fetchFolder(req.userId, id)
  if (!folder || !folder.is_trashed) throw new HttpError(404, 'Folder not found in trash')

  await assertCanRestore(req.userId, folder.parent_id, folder.name, { ignoreFolderId: id })

  // Bring back only what was trashed at the same moment as this folder
  await sql`
    WITH RECURSIVE tree AS (
      SELECT id FROM folders WHERE id = ${id} AND user_id = ${req.userId}
      UNION ALL
      SELECT f.id FROM folders f JOIN tree t ON f.parent_id = t.id
    ),
    root AS (SELECT trashed_at FROM folders WHERE id = ${id}),
    restored_folders AS (
      UPDATE folders SET is_trashed = false, trashed_at = NULL
      WHERE id IN (SELECT id FROM tree) AND is_trashed
        AND trashed_at = (SELECT trashed_at FROM root)
      RETURNING id
    ),
    restored_files AS (
      UPDATE files SET is_trashed = false, trashed_at = NULL
      WHERE folder_id IN (SELECT id FROM tree) AND is_trashed
        AND trashed_at = (SELECT trashed_at FROM root)
      RETURNING id
    )
    SELECT 1`

  res.json({ message: 'Restored' })
}

export const restoreFile = async (req, res) => {
  const id = requireId(req.params.id)
  const file = await fetchFile(req.userId, id)
  if (!file || !file.is_trashed) throw new HttpError(404, 'File not found in trash')

  await assertCanRestore(req.userId, file.folder_id, file.name, { ignoreFileId: id })

  await sql`
    UPDATE files SET is_trashed = false, trashed_at = NULL
    WHERE id = ${id} AND user_id = ${req.userId}`

  res.json({ message: 'Restored' })
}

// ---------- Delete forever (also frees quota and removes the real files) ----------

export const deleteFolderForever = async (req, res) => {
  const id = requireId(req.params.id)
  const folder = await fetchFolder(req.userId, id)
  if (!folder) throw new HttpError(404, 'Folder not found')
  if (!folder.is_trashed) throw new HttpError(400, 'Move it to the trash first')

  // 1. Remember where every file inside is stored
  const files = await sql`
    WITH RECURSIVE tree AS (
      SELECT id FROM folders WHERE id = ${id} AND user_id = ${req.userId}
      UNION ALL
      SELECT f.id FROM folders f JOIN tree t ON f.parent_id = t.id
    )
    SELECT storage_key FROM files WHERE folder_id IN (SELECT id FROM tree)`

  // 2. Delete the database rows (the folder's children go with it, because of
  //    ON DELETE CASCADE) and give the space back, in one statement
  const [result] = await sql`
    WITH RECURSIVE tree AS (
      SELECT id FROM folders WHERE id = ${id} AND user_id = ${req.userId}
      UNION ALL
      SELECT f.id FROM folders f JOIN tree t ON f.parent_id = t.id
    ),
    gone AS (
      SELECT COALESCE(SUM(size), 0)::bigint AS bytes
      FROM files WHERE folder_id IN (SELECT id FROM tree)
    ),
    removed AS (
      DELETE FROM folders WHERE id = ${id} AND user_id = ${req.userId} RETURNING id
    )
    UPDATE users
    SET storage_used = GREATEST(0, storage_used - (SELECT bytes FROM gone))
    WHERE id = ${req.userId}
    RETURNING storage_used`

  // 3. Last, delete the real files. If this fails we only waste a little
  //    space, but never leave a database row pointing at a missing file.
  await deleteObjects(files.map((f) => f.storage_key))

  res.json({ storageUsed: Number(result.storage_used) })
}

export const deleteFileForever = async (req, res) => {
  const id = requireId(req.params.id)
  const file = await fetchFile(req.userId, id)
  if (!file) throw new HttpError(404, 'File not found')
  if (!file.is_trashed) throw new HttpError(400, 'Move it to the trash first')

  const [result] = await sql`
    WITH removed AS (
      DELETE FROM files WHERE id = ${id} AND user_id = ${req.userId} AND is_trashed
      RETURNING size
    )
    UPDATE users
    SET storage_used = GREATEST(0, storage_used - COALESCE((SELECT SUM(size) FROM removed), 0)::bigint)
    WHERE id = ${req.userId}
    RETURNING storage_used`

  await deleteObjects([file.storage_key])

  res.json({ storageUsed: Number(result.storage_used) })
}

export const emptyTrash = async (req, res) => {
  const files = await sql`
    SELECT storage_key FROM files WHERE user_id = ${req.userId} AND is_trashed`

  const [result] = await sql`
    WITH removed_files AS (
      DELETE FROM files WHERE user_id = ${req.userId} AND is_trashed RETURNING size
    ),
    removed_folders AS (
      DELETE FROM folders WHERE user_id = ${req.userId} AND is_trashed RETURNING id
    )
    UPDATE users
    SET storage_used = GREATEST(0, storage_used - COALESCE((SELECT SUM(size) FROM removed_files), 0)::bigint)
    WHERE id = ${req.userId}
    RETURNING storage_used`

  await deleteObjects(files.map((f) => f.storage_key))

  res.json({ storageUsed: Number(result.storage_used), deleted: files.length })
}