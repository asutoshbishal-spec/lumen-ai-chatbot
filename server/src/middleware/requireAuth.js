import { createClient } from '@supabase/supabase-js'
import dotenv from 'dotenv'

dotenv.config()

const supabase = createClient(
  process.env.SUPABASE_URL,
  process.env.SUPABASE_SERVICE_ROLE_KEY
)

export const requireAuth = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization

    if (!authHeader) {
      console.log('No authorization header')
      return res.status(401).json({ error: 'No authorization header' })
    }

    const token = authHeader.replace('Bearer ', '')

    const { data: { user }, error } = await supabase.auth.getUser(token)

    if (error) {
      console.log('Token verification error:', error.message)
      return res.status(401).json({ error: 'Invalid token' })
    }

    if (!user) {
      console.log('No user found in token')
      return res.status(401).json({ error: 'Invalid token' })
    }

    req.user = user
    next()
  } catch (error) {
    console.log('Auth middleware error:', error.message)
    res.status(401).json({ error: 'Authentication failed' })
  }
}
