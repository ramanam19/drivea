import sql from '../config/db.js'

// An error that carries an HTTP status code (404, 409 ...)
export class HttpError extends Error {
  constructor(status, message) {
    super(message)
    this.status = status
  }
}

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

// For ids in the URL (/folders/:id). A malformed id can't match anything.
export function requireId(value) {
  if (typeof value !== 'string' || !UUID_RE.test(value)) {
    throw new HttpError(404, 'Not found')
  }
  return value
}

// For parentId in a request body: missing or null means "top level"
export function optionalId(value) {
  if (value === undefined || value === null || value === '') return null
  if (typeof value !== 'string' || !UUID_RE.test(value)) {
    throw new HttpError(400, 'Invalid folder id')
  }
  return value
}

export function cleanName(value) {
  const name = typeof value === 'string' ? value.trim() : ''
  if (!name) throw new HttpError(400, 'Name cannot be empty')
  if (name.length > 255) throw new HttpError(400, 'Name is too long (max 255 characters)')
  if (/[\\/]/.test(name)) throw new HttpError(400, 'Name cannot contain / or \\')
  return name
}

// ---- Turn database rows into the same shape the React app already uses ----
export const toFolder = (row) => ({
  id: row.id,
  type: 'folder',
  name: row.name,
  parentId: row.parent_id,
  size: 0,
  mimeType: '',
  shareToken: row.share_token ?? null,
  trashed: row.is_trashed,
  trashedAt: row.trashed_at,
  createdAt: row.created_at,
})

export const toFile = (row) => ({
  id: row.id,
  type: 'file',
  name: row.name,
  parentId: row.folder_id,
  size: Number(row.size), // BIGINT arrives as a string
  mimeType: row.mime_type ?? '',
  shareToken: row.share_token ?? null,
  trashed: row.is_trashed,
  trashedAt: row.trashed_at,
  createdAt: row.created_at,
})

// ---- Lookups (each one only finds rows owned by this user) ----
export async function fetchFolder(userId, id) {
  const rows = await sql`
    SELECT f.*, s.token AS share_token
    FROM folders f
    LEFT JOIN share_links s ON s.folder_id = f.id
    WHERE f.id = ${id} AND f.user_id = ${userId}`
  return rows[0] ?? null
}

export async function fetchFile(userId, id) {
  const rows = await sql`
    SELECT f.*, s.token AS share_token
    FROM files f
    LEFT JOIN share_links s ON s.file_id = f.id
    WHERE f.id = ${id} AND f.user_id = ${userId}`
  return rows[0] ?? null
}

// null = top level, which is always fine. Otherwise the folder must exist,
// belong to this user, and not be in the trash.
export async function assertFolderUsable(userId, folderId) {
  if (folderId === null) return
  const rows = await sql`
    SELECT id FROM folders
    WHERE id = ${folderId} AND user_id = ${userId} AND NOT is_trashed`
  if (rows.length === 0) throw new HttpError(404, 'Folder not found')
}

// Files and folders share one set of names inside a folder, like the UI check
export async function assertNameFree(
  userId,
  parentId,
  name,
  { ignoreFolderId = null, ignoreFileId = null } = {}
) {
  const lower = name.toLowerCase()
  const clash = await sql`
    SELECT 1 FROM folders
    WHERE user_id = ${userId}
      AND parent_id IS NOT DISTINCT FROM ${parentId}
      AND NOT is_trashed
      AND lower(name) = ${lower}
      AND id IS DISTINCT FROM ${ignoreFolderId}
    UNION ALL
    SELECT 1 FROM files
    WHERE user_id = ${userId}
      AND folder_id IS NOT DISTINCT FROM ${parentId}
      AND NOT is_trashed
      AND lower(name) = ${lower}
      AND id IS DISTINCT FROM ${ignoreFileId}
    LIMIT 1`
  if (clash.length > 0) {
    throw new HttpError(409, `"${name}" already exists in this folder`)
  }
}

// File types that are safe to show inside the browser; everything else downloads
export const INLINE_OK = /^(image|video|audio)\/|^application\/pdf$/