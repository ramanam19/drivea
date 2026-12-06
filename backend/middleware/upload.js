import multer from 'multer'
import sql from '../config/db.js'
import { HttpError } from '../utils/drive.js'

export const MAX_FILE_SIZE = 50 * 1024 * 1024 // 50 MB per file
export const MAX_FILES = 10
const MAX_REQUEST = MAX_FILES * MAX_FILE_SIZE + 1024 * 1024 // files + a little overhead

export const upload = multer({
  storage: multer.memoryStorage(),
  defParamCharset: 'utf8', // read non-English file names correctly
  limits: {
    fileSize: MAX_FILE_SIZE,
    files: MAX_FILES,
    fields: 5, // text fields: we only send parentId
    fieldSize: 1024, // each text field may be at most 1 KB
    parts: MAX_FILES + 5, // total parts in the form
  },
})

// Runs BEFORE multer. If the request can't possibly fit in the user's
// remaining space, refuse it now, before we buffer it in memory.
export async function checkQuotaFirst(req, res, next) {
  const length = Number(req.headers['content-length'])
  if (!Number.isFinite(length) || length <= 0) {
    throw new HttpError(411, 'Content-Length header is required')
  }
  if (length > MAX_REQUEST) throw new HttpError(413, 'Upload is too large')

  const rows = await sql`
    SELECT storage_limit - storage_used AS remaining FROM users WHERE id = ${req.userId}`
  if (rows.length === 0 || length > Number(rows[0].remaining)) {
    throw new HttpError(413, 'Not enough storage space')
  }
  next()
}