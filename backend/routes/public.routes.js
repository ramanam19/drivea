import { Router } from 'express'
import { openShare, getPublicFileUrl } from '../controllers/public.controller.js'

const router = Router()

// Never cache: view counts and revoked links must take effect immediately
router.use((req, res, next) => {
  res.set('Cache-Control', 'no-store')
  next()
})

router.get('/:token', openShare)
router.get('/:token/files/:fileId/url', getPublicFileUrl)

export default router