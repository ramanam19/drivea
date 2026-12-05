import { Router } from 'express'
import requireAuth from '../middleware/auth.js'
import { upload, checkQuotaFirst } from '../middleware/upload.js'
import { getDrive } from '../controllers/drive.controller.js'
import { createFolder, updateFolder } from '../controllers/folders.controller.js'
import { uploadFiles, updateFile, getFileUrl } from '../controllers/files.controller.js'
import {
  trashFolder,
  trashFile,
  restoreFolder,
  restoreFile,
  deleteFolderForever,
  deleteFileForever,
  emptyTrash,
} from '../controllers/trash.controller.js'
import { createShare, listShares, revokeShare } from '../controllers/shares.controller.js'

const router = Router()

router.use(requireAuth) // everything below needs a logged-in user

router.get('/drive', getDrive)

// Folders
router.post('/folders', createFolder)
router.patch('/folders/:id', updateFolder)
router.delete('/folders/:id', trashFolder)
router.post('/folders/:id/restore', restoreFolder)
router.delete('/folders/:id/permanent', deleteFolderForever)

// Files
router.post('/files/upload', checkQuotaFirst, upload.array('files'), uploadFiles)
router.patch('/files/:id', updateFile)
router.delete('/files/:id', trashFile)
router.post('/files/:id/restore', restoreFile)
router.delete('/files/:id/permanent', deleteFileForever)
router.get('/files/:id/url', getFileUrl)

// Trash
router.delete('/trash', emptyTrash)

// Share links
router.post('/shares', createShare)
router.get('/shares', listShares)
router.delete('/shares/:token', revokeShare)

export default router