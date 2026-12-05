import { randomBytes } from 'node:crypto'
import sql from '../config/db.js'
import { HttpError, fetchFile, fetchFolder, requireId } from '../utils/drive.js'

const TOKEN_RE = /^[A-Za-z0-9_-]{16,64}$/

// Create a link for a file or folder, or return the one that already exists
export const createShare = async (req, res) => {
  const body = req.body ?? {}
  const type = body.type
  if (type !== 'file' && type !== 'folder') {
    throw new HttpError(400, 'type must be "file" or "folder"')
  }
  const itemId = requireId(body.id)

  const item =
    type === 'file'
      ? await fetchFile(req.userId, itemId)
      : await fetchFolder(req.userId, itemId)
  if (!item || item.is_trashed) throw new HttpError(404, 'Item not found')

  // 16 random bytes = 128 bits: impossible to guess
  const token = randomBytes(16).toString('base64url')

    let rows
  if (type === 'file') {
    await sql`
      INSERT INTO share_links (user_id, token, file_id)
      SELECT ${req.userId}::uuid, ${token}::text, f.id
      FROM files f
      WHERE f.id = ${itemId} AND f.user_id = ${req.userId} AND NOT f.is_trashed
      ON CONFLICT (file_id) WHERE file_id IS NOT NULL DO NOTHING`
    rows = await sql`SELECT token, views, created_at FROM share_links WHERE file_id = ${itemId}`
  } else {
    await sql`
      INSERT INTO share_links (user_id, token, folder_id)
      SELECT ${req.userId}::uuid, ${token}::text, f.id
      FROM folders f
      WHERE f.id = ${itemId} AND f.user_id = ${req.userId} AND NOT f.is_trashed
      ON CONFLICT (folder_id) WHERE folder_id IS NOT NULL DO NOTHING`
    rows = await sql`SELECT token, views, created_at FROM share_links WHERE folder_id = ${itemId}`
  }

  // Nothing inserted and nothing existing: the item was trashed in the meantime
  if (rows.length === 0) throw new HttpError(404, 'Item not found')

  res.status(201).json({
    share: { token: rows[0].token, views: rows[0].views, createdAt: rows[0].created_at },
  })
}

// Everything this user is currently sharing (for the Shared Links page)
export const listShares = async (req, res) => {
  const rows = await sql`
    SELECT * FROM (
      SELECT s.id, s.token, s.views, s.created_at,
             'file'::text AS item_type, f.id AS item_id, f.name,
             f.size, COALESCE(f.mime_type, '') AS mime_type
      FROM share_links s JOIN files f ON f.id = s.file_id
      WHERE s.user_id = ${req.userId}
      UNION ALL
      SELECT s.id, s.token, s.views, s.created_at,
             'folder'::text, fo.id, fo.name, 0::bigint, ''::text
      FROM share_links s JOIN folders fo ON fo.id = s.folder_id
      WHERE s.user_id = ${req.userId}
    ) AS links
    ORDER BY created_at DESC`

  res.json({
    shares: rows.map((row) => ({
      id: row.id,
      token: row.token,
      views: row.views,
      createdAt: row.created_at,
      itemType: row.item_type,
      itemId: row.item_id,
      name: row.name,
      size: Number(row.size),
      mimeType: row.mime_type,
    })),
  })
}

// Stop sharing: the link stops working immediately
export const revokeShare = async (req, res) => {
  const token = req.params.token
  if (!TOKEN_RE.test(token)) throw new HttpError(404, 'Link not found')

  const rows = await sql`
    DELETE FROM share_links WHERE token = ${token} AND user_id = ${req.userId}
    RETURNING id`
  if (rows.length === 0) throw new HttpError(404, 'Link not found')

  res.json({ message: 'Link revoked' })
}