import { supabase } from '../services/supabase.js'
import { isAbortError } from '../utils/errors.js'

export const requireAuth = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization
    const bearerMatch =
      typeof authHeader === 'string'
        ? /^Bearer\s+([^\s]+)$/i.exec(authHeader.trim())
        : null

    if (!bearerMatch) {
      return res.status(401).json({ error: 'Authentication required' })
    }

    const token = bearerMatch[1]

    if (token.length > 8192) {
      return res.status(401).json({ error: 'Invalid token' })
    }

    const { data: { user }, error } = await supabase.auth.getUser(token)

    if (error || !user) {
      return res.status(401).json({ error: 'Invalid or expired token' })
    }

    req.user = user
    next()
  } catch (error) {
    if (isAbortError(error)) return next(error)

    console.error('Authentication middleware error:', error.message)
    res.status(401).json({ error: 'Authentication failed' })
  }
}
