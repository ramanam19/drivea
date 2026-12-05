import multer from 'multer'

export const MAX_FILE_SIZE = 50 * 1024 * 1024 // 50 MB per file

// Files wait in memory for a moment, then get sent on to Object Storage.
// The limits keep a few big uploads from using up the server's memory.
export const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_FILE_SIZE, files: 10 },
})