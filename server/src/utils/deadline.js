import { performance } from 'node:perf_hooks'

// Shared error for overall request-budget expiry. Surfaces as HTTP 504 with
// code CHAT_REQUEST_BUDGET_EXCEEDED regardless of which stage hit the limit.
export class RequestDeadlineError extends Error {
  constructor(budgetMs) {
    super(
      `The request exceeded its overall time budget of ${Math.round(
        budgetMs / 1000
      )} seconds.`
    )
    this.name = 'RequestDeadlineError'
    this.code = 'CHAT_REQUEST_BUDGET_EXCEEDED'
    this.statusCode = 504
    this.retryable = false
    this.expose = true
  }
}

export const isDeadlineError = (error) =>
  error?.code === 'CHAT_REQUEST_BUDGET_EXCEEDED'

// A single bounded operation (e.g. one PostgREST call) hit its own timeout
// while the shared request budget still had time left. Distinct from
// RequestDeadlineError so callers can tell an operation timeout apart from
// genuine request-budget exhaustion.
export class SupabaseOperationTimeoutError extends Error {
  constructor(timeoutMs) {
    super(
      `A database operation timed out after ${Math.round(timeoutMs / 1000)} seconds.`
    )
    this.name = 'SupabaseOperationTimeoutError'
    this.code = 'SUPABASE_OPERATION_TIMEOUT'
    this.statusCode = 504
    this.retryable = true
    this.expose = true
  }
}

// Returns the timeout to use for one bounded operation: the smaller of its
// own cap and the remaining request budget. Throws when the budget is gone.
export const timeoutWithinDeadline = (deadline, capMs) => {
  if (!deadline) return capMs
  if (deadline.expired()) {
    throw new RequestDeadlineError(deadline.budgetMs)
  }
  return Math.min(capMs, deadline.remainingMs())
}

// A monotonic deadline for a single chat request. All Ollama attempts, retry
// delays, and research fetches share the same budget; nothing may reset it.
// performance.now() is used so wall-clock adjustments cannot extend it.
export const createRequestDeadline = (budgetMs, now = () => performance.now()) => {
  const startedAt = now()

  return {
    budgetMs,
    remainingMs() {
      return Math.max(0, budgetMs - (now() - startedAt))
    },
    expired() {
      return this.remainingMs() <= 0
    },
  }
}
