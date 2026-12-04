import sql from '../config/db.js'
import { toFile, toFolder } from '../utils/drive.js'

// Everything this user owns (trashed items included, flagged "trashed").
// For a personal 1 GB drive this is small, and it matches how the React
// app already works: it holds one flat list and filters it.
export const getDrive = async (req, res) => {
  const [folders, files] = await Promise.all([
    sql`SELECT f.*, s.token AS share_token
        FROM folders f LEFT JOIN share_links s ON s.folder_id = f.id
        WHERE f.user_id = ${req.userId}`,
    sql`SELECT f.*, s.token AS share_token
        FROM files f LEFT JOIN share_links s ON s.file_id = f.id
        WHERE f.user_id = ${req.userId}`,
  ])

  res.json({ items: [...folders.map(toFolder), ...files.map(toFile)] })
}