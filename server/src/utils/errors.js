export class HttpError extends Error {
  constructor(statusCode, message, { code, details, cause, expose, retryable } = {}) {
    super(message, { cause })
    this.name = 'HttpError'
    this.statusCode = statusCode
    this.code = code
    this.details = details
    this.retryable = retryable
    this.expose = expose ?? (statusCode >= 400 && statusCode < 500)
  }
}

export class ValidationError extends HttpError {
  constructor(message, details) {
    super(400, message, { code: 'VALIDATION_ERROR', details })
    this.name = 'ValidationError'
  }
}

export const badRequest = (message, details) =>
  new ValidationError(message, details)

export const isAbortError = (error) =>
  error?.name === 'AbortError' ||
  error?.name === 'CanceledError' ||
  error?.code === 'ERR_CANCELED'
