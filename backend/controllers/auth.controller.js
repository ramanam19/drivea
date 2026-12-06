import bcrypt from 'bcryptjs'
import jwt from 'jsonwebtoken'
import sql from '../config/db.js'

const COOKIE_NAME = 'token'

// Cookie settings. In production the frontend and backend are usually on
// different domains, which needs secure + sameSite "none".
const baseCookie = () => ({
  httpOnly: true, // JavaScript can't read it, which blocks token theft via XSS
  secure: process.env.NODE_ENV === 'production', // HTTPS only when deployed
  sameSite: 'lax', // only sent for requests from our own site
})

const signToken = (userId) =>
  jwt.sign({ userId }, process.env.JWT_SECRET, { expiresIn: '7d' })

const setAuthCookie = (res, userId) =>
  res.cookie(COOKIE_NAME, signToken(userId), {
    ...baseCookie(),
    maxAge: 7 * 24 * 60 * 60 * 1000, // 7 days
  })

// Convert a database row into what we send to the browser (never the hash!)
const toUser = (row) => ({
  id: row.id,
  name: row.name,
  email: row.email,
  storageUsed: Number(row.storage_used),
  storageLimit: Number(row.storage_limit),
})

export const register = async (req, res) => {
  const { name, email, password } = req.body ?? {}

  // Require real strings before touching them (a number would crash .trim())
  if (
    typeof name !== 'string' || typeof email !== 'string' || typeof password !== 'string' ||
    !name.trim() || !email.trim() || !password
  ) {
    return res.status(400).json({ message: 'All fields are required' })
  }
  if (name.trim().length > 100 || email.length > 254) {
    return res.status(400).json({ message: 'Name or email is too long' })
  }
  if (password.length < 6) {
    return res.status(400).json({ message: 'Password must be at least 6 characters' })
  }
  // bcrypt silently ignores everything after 72 bytes, so refuse longer passwords
  if (Buffer.byteLength(password, 'utf8') > 72) {
    return res.status(400).json({ message: 'Password is too long (max 72 bytes)' })
  }

  const cleanEmail = email.trim().toLowerCase()

  const existing = await sql`SELECT id FROM users WHERE email = ${cleanEmail}`
  if (existing.length > 0) {
    return res.status(409).json({ message: 'Email is already registered' })
  }

  const passwordHash = await bcrypt.hash(password, 10)

  let rows
  try {
    rows = await sql`
      INSERT INTO users (name, email, password_hash)
      VALUES (${name.trim()}, ${cleanEmail}, ${passwordHash})
      RETURNING id, name, email, storage_used, storage_limit`
  } catch (err) {
    // Two registrations for the same email at once: the database stops the second one
    if (err.code === '23505') {
      return res.status(409).json({ message: 'Email is already registered' })
    }
    throw err
  }

  setAuthCookie(res, rows[0].id)
  res.status(201).json({ user: toUser(rows[0]) })
}

export const login = async (req, res) => {
  const { email, password } = req.body ?? {}

  if (typeof email !== 'string' || typeof password !== 'string' || !email.trim() || !password) {
    return res.status(400).json({ message: 'Email and password are required' })
  }

  const rows = await sql`SELECT * FROM users WHERE email = ${email.trim().toLowerCase()}`
  const user = rows[0]

  const valid = user && (await bcrypt.compare(password, user.password_hash))
  if (!valid) {
    return res.status(401).json({ message: 'Invalid email or password' })
  }

  setAuthCookie(res, user.id)
  res.json({ user: toUser(user) })
}

export const logout = (req, res) => {
  res.clearCookie(COOKIE_NAME, baseCookie())
  res.json({ message: 'Logged out' })
}

export const me = async (req, res) => {
  const rows = await sql`
    SELECT id, name, email, storage_used, storage_limit
    FROM users WHERE id = ${req.userId}`

  if (rows.length === 0) {
    return res.status(401).json({ message: 'User no longer exists' })
  }
  res.json({ user: toUser(rows[0]) })
}