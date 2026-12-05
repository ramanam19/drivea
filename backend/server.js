import 'dotenv/config'
import express from 'express'
import cors from 'cors'
import cookieParser from 'cookie-parser'
import requireSameOrigin from './middleware/sameOrigin.js'
import { initDb } from './config/initDb.js'
import authRoutes from './routes/auth.routes.js'
import publicRoutes from './routes/public.routes.js'
import driveRoutes from './routes/drive.routes.js'
import { HttpError } from './utils/drive.js'
import { MAX_FILE_SIZE } from './middleware/upload.js'

// Refuse to start without a strong signing secret
if (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 32) {
  throw new Error(
    'JWT_SECRET is missing or too short. Put a random value of at least 32 characters in backend/.env'
  )
}

const app = express()

app.use(cors({ origin: process.env.CLIENT_URL, credentials: true }))
app.use(express.json())
app.use(cookieParser())
app.use('/api', requireSameOrigin) // blocks writes coming from other websites

app.get('/api/health', (req, res) => res.json({ status: 'ok' }))
app.use('/api/auth', authRoutes)
app.use('/api/public', publicRoutes) // no login needed: must come BEFORE driveRoutes
app.use('/api', driveRoutes)

app.use((req, res) => res.status(404).json({ message: 'Route not found' }))

// Any error thrown inside a route ends up here
app.use((err, req, res, next) => {
  // Errors we threw on purpose (404, 409 ...)
  if (err instanceof HttpError) {
    return res.status(err.status).json({ message: err.message })
  }

  // A single file bigger than the limit
  if (err.code === 'LIMIT_FILE_SIZE') {
    const mb = MAX_FILE_SIZE / (1024 * 1024)
    return res.status(413).json({ message: `File is too large (max ${mb} MB each)` })
  }

  // Every other Multer limit: too many files, wrong field name, too many or
  // too large text fields, too many parts in the form
  if (
    [
      'LIMIT_FILE_COUNT',
      'LIMIT_UNEXPECTED_FILE',
      'LIMIT_PART_COUNT',
      'LIMIT_FIELD_COUNT',
      'LIMIT_FIELD_KEY',
      'LIMIT_FIELD_VALUE',
    ].includes(err.code)
  ) {
    return res
      .status(400)
      .json({ message: 'Invalid upload: too many parts, or the form field is not called "files"' })
  }

  // Broken JSON in the request body (a small extra, so it isn't reported as a server crash)
  if (err.type === 'entity.parse.failed') {
    return res.status(400).json({ message: 'The request body is not valid JSON' })
  }

  console.error(err)
  res.status(500).json({ message: 'Something went wrong' })
})

const PORT = process.env.PORT || 5000

initDb()
  .then(() => {
    app.listen(PORT, () => console.log(`Server running on http://localhost:${PORT}`))
  })
  .catch((err) => {
    console.error('Failed to set up the database:', err)
    process.exit(1)
  })