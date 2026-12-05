const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS'])

// Block writes that come from a web page on a different site.
// Browsers always send an Origin header on those. Tools like Thunder Client send none.
export default function requireSameOrigin(req, res, next) {
  if (SAFE_METHODS.has(req.method)) return next()

  const origin = req.get('origin')
  const allowed = (process.env.CLIENT_URL ?? '').replace(/\/$/, '')

  if (origin && origin !== allowed) {
    return res.status(403).json({ message: 'Cross-origin request blocked' })
  }
  next()
}