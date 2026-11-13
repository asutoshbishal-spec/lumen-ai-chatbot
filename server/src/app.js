import express from 'express'
import helmet from 'helmet'
import cors from 'cors'
import { config } from './config.js'
import conversationsRouter from './routes/conversations.js'
import chatRouter from './routes/chat.js'
import { apiLimiter } from './middleware/rateLimit.js'
import { isAbortError } from './utils/errors.js'

export const createApp = () => {
  const app = express()

  if (config.trustProxy) {
    app.set('trust proxy', 1)
  }

  app.disable('x-powered-by')
  app.use(helmet())
  app.use(
    cors({
      origin: config.corsOrigins,
      methods: ['GET', 'POST', 'DELETE', 'OPTIONS'],
      allowedHeaders: ['Content-Type', 'Authorization'],
      maxAge: 600,
    })
  )
  app.use(express.json({ limit: '100kb' }))

  app.use('/api', apiLimiter)
  app.use('/api/conversations', conversationsRouter)
  app.use('/api/conversations', chatRouter)

  app.get('/health', (req, res) => {
    res.json({ status: 'ok' })
  })

  app.use((req, res) => {
    res.status(404).json({ error: 'Not found', code: 'NOT_FOUND' })
  })

  // Central API error handler. Route handlers return HttpError instances for
  // expected failures; everything else is logged and returned generically.
  app.use((error, req, res, next) => {
    if (isAbortError(error)) {
      return next(error)
    }

    const statusCode = error.statusCode || error.status || 500
    const expose = error.expose ?? (statusCode >= 400 && statusCode < 500)

    if (!expose) {
      console.error('Unhandled API error:', error)
    }

    if (res.headersSent) {
      return next(error)
    }

    res.status(statusCode).json({
      error: expose ? error.message || 'Request failed' : 'Internal server error',
      code: error.code || (expose ? 'REQUEST_ERROR' : 'INTERNAL_ERROR'),
    })
  })

  return app
}
