import { isAbortError } from './errors.js'

export const sendRouteError = (res, error, logPrefix = 'API route error') => {
  if (isAbortError(error)) {
    console.log(`${logPrefix}: request aborted`)
    return
  }

  const statusCode = error.statusCode || error.status || 500
  const expose = error.expose ?? (statusCode >= 400 && statusCode < 500)

  if (!expose) {
    console.error(`${logPrefix}:`, error)
  }

  if (res.headersSent || res.destroyed) {
    return
  }

  res.status(statusCode).json({
    error: expose
      ? error.message || 'Request failed'
      : 'Internal server error',
    code: error.code || (expose ? 'REQUEST_ERROR' : 'INTERNAL_ERROR'),
  })
}
