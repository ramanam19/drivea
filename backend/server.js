import 'dotenv/config'
import express from 'express'
import cors from 'cors'
import cookieParser from 'cookie-parser'
import { initDb } from './config/initDb.js'
import authRoutes from './routes/auth.routes.js'
import publicRoutes from './routes/public.routes.js'
import driveRoutes from './routes/drive.routes.js'
import { HttpError } from './utils/drive.js'
import { MAX_FILE_SIZE } from './middleware/upload.js'

const app = express()

app.use(cors({ origin: process.env.CLIENT_URL, credentials: true }))
app.use(express.json())
app.use(cookieParser())

app.get('/api/health', (req, res) => res.json({ status: 'ok' }))
app.use('/api/auth', authRoutes)
app.use('/api/public', publicRoutes)
app.use('/api', driveRoutes)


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
  if (err.code === 'LIMIT_FILE_COUNT' || err.code === 'LIMIT_UNEXPECTED_FILE') {
    return res.status(400).json({ message: 'Too many files, or the form field is not called "files"' })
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