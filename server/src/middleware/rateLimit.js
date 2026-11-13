import rateLimit from 'express-rate-limit'
import { config } from '../config.js'

const jsonTooManyRequests = (req, res) => {
  res.status(429).json({
    error: 'Too many requests. Please wait a moment and try again.',
    code: 'RATE_LIMITED',
  })
}

export const apiLimiter = rateLimit({
  windowMs: config.apiRateLimitWindowMs,
  limit: config.apiRateLimitMax,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  handler: jsonTooManyRequests,
})

export const messageLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: config.messageRateLimitMax,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  handler: jsonTooManyRequests,
})
