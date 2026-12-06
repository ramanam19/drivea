import 'dotenv/config'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import express from 'express'
import cors from 'cors'
import helmet from 'helmet'
import cookieParser from 'cookie-parser'
import { initDb } from './config/initDb.js'
import authRoutes from './routes/auth.routes.js'
import publicRoutes from './routes/public.routes.js'
import driveRoutes from './routes/drive.routes.js'
import requireSameOrigin from './middleware/sameOrigin.js'
import {
  apiLimiter,
  loginLimiter,
  registerLimiter,
  publicLimiter,
} from './middleware/rateLimit.js'
import { HttpError } from './utils/drive.js'
import { MAX_FILE_SIZE } from './middleware/upload.js'

// Refuse to start without a strong signing secret
if (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 32) {
  throw new Error(
    'JWT_SECRET is missing or too short. Put a random value of at least 32 characters in backend/.env'
  )
}

const app = express()

// Only trust a proxy when the host's settings say how many sit in front of us
const proxyHops = Number.parseInt(process.env.TRUST_PROXY ?? '', 10)
if (Number.isInteger(proxyHops) && proxyHops > 0) {
  app.set('trust proxy', proxyHops)
}

// Previews load straight from Object Storage, so the page must be allowed to show them
const storageOrigin = new URL(process.env.AWS_ENDPOINT_URL_S3).origin

app.use(
  helmet({
    contentSecurityPolicy: {
      directives: {
        ...helmet.contentSecurityPolicy.getDefaultDirectives(),
        'img-src': ["'self'", 'data:', storageOrigin],
        'media-src': ["'self'", storageOrigin],
        'frame-src': ["'self'", storageOrigin],
      },
    },
  })
)
app.use(cors({ origin: process.env.CLIENT_URL, credentials: true }))
app.use(express.json({ limit: '100kb' }))
app.use(cookieParser())

app.get('/api/health', (req, res) => res.json({ status: 'ok' })) // not rate limited

// Rate limits
app.use('/api', apiLimiter)
app.use('/api/auth/login', loginLimiter)
app.use('/api/auth/register', registerLimiter)
app.use('/api/public', publicLimiter)

app.use('/api', requireSameOrigin) // blocks writes coming from other websites

app.use('/api/auth', authRoutes)
app.use('/api/public', publicRoutes) // no login needed: must come BEFORE driveRoutes
app.use('/api', driveRoutes)

// ---- In production, also serve the built React app (one service, one address) ----
if (process.env.NODE_ENV === 'production') {
  const clientDist = path.join(path.dirname(fileURLToPath(import.meta.url)), '../frontend/dist')

  app.use(express.static(clientDist))

  // Any page address (not an API call) gets the React app, which then shows the right page
  app.use((req, res, next) => {
    if (req.method !== 'GET' || req.path.startsWith('/api/')) return next()
    res.sendFile(path.join(clientDist, 'index.html'))
  })
}

app.use((req, res) => res.status(404).json({ message: 'Route not found' }))

// Any error thrown inside a route ends up here
app.use((err, req, res, next) => {
  if (err instanceof HttpError) {
    return res.status(err.status).json({ message: err.message })
  }

  if (err.code === 'LIMIT_FILE_SIZE') {
    const mb = MAX_FILE_SIZE / (1024 * 1024)
    return res.status(413).json({ message: `File is too large (max ${mb} MB each)` })
  }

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