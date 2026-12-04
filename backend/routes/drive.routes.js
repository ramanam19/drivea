import { Router } from 'express'
import requireAuth from '../middleware/auth.js'
import { upload } from '../middleware/upload.js'
import { getDrive } from '../controllers/drive.controller.js'
import { createFolder, updateFolder } from '../controllers/folders.controller.js'
import { uploadFiles, updateFile, getFileUrl } from '../controllers/files.controller.js'

const router = Router()

router.use(requireAuth) // everything below needs a logged-in user

router.get('/drive', getDrive)

router.post('/folders', createFolder)
router.patch('/folders/:id', updateFolder)

// "files" is the form field name the browser must use
router.post('/files/upload', upload.array('files'), uploadFiles)
router.patch('/files/:id', updateFile)
router.get('/files/:id/url', getFileUrl)

export default router