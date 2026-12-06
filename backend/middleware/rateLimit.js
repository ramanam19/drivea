import rateLimit from 'express-rate-limit'

// The message is JSON with a "message" field, so the React app shows it in a toast
const tooMany = (what) => ({
  message: `Too many ${what}. Please wait a few minutes and try again.`,
})

const common = {
  standardHeaders: true, // adds RateLimit-* headers so clients can see the limit
  legacyHeaders: false,
}

// A general safety net for the whole API
export const apiLimiter = rateLimit({
  ...common,
  windowMs: 15 * 60 * 1000,
  limit: 600,
  message: tooMany('requests'),
})

// Only FAILED logins count, so normal users are never locked out by logging in
export const loginLimiter = rateLimit({
  ...common,
  windowMs: 15 * 60 * 1000,
  limit: 10,
  skipSuccessfulRequests: true,
  message: tooMany('login attempts'),
})

export const registerLimiter = rateLimit({
  ...common,
  windowMs: 60 * 60 * 1000,
  limit: 5,
  message: tooMany('sign-ups from this address'),
})

// Public links need no login, so they get a tighter limit
export const publicLimiter = rateLimit({
  ...common,
  windowMs: 15 * 60 * 1000,
  limit: 120,
  message: tooMany('requests to shared links'),
})