import test from 'node:test'
import assert from 'node:assert/strict'

process.env.OLLAMA_BASE_URL = 'http://ollama.test'
process.env.OLLAMA_MODEL = 'test-model'
process.env.OLLAMA_MAX_RETRIES = '3'
// A retry delay far larger than the request budget: if it were not capped,
// the test would take ~60s instead of ~budget.
process.env.OLLAMA_RETRY_DELAY_MS = '60000'

const { generateAIResponse } = await import('../src/services/aiService.js')
const { createRequestDeadline } = await import('../src/utils/deadline.js')

const originalFetch = globalThis.fetch

test.after(() => {
  globalThis.fetch = originalFetch
})

test('retry delays are capped by the remaining request budget', async () => {
  let calls = 0

  globalThis.fetch = async () => {
    calls += 1
    const error = new TypeError('fetch failed')
    error.cause = { code: 'ECONNREFUSED' }
    throw error
  }

  const deadline = createRequestDeadline(150)
  const startedAt = Date.now()

  await assert.rejects(
    generateAIResponse(
      [{ role: 'user', content: 'Hello' }],
      null,
      null,
      null,
      deadline
    ),
    (error) => error.code === 'CHAT_REQUEST_BUDGET_EXCEEDED'
  )

  // Only the first attempt runs; the 60s backoff is capped to ~150ms and the
  // shared deadline then expires instead of scheduling another attempt.
  assert.equal(calls, 1)
  assert.ok(Date.now() - startedAt < 10000)
})

test('each Ollama attempt receives only the remaining budget', async () => {
  const observedTimeouts = []

  // Wrap fetchWithTimeout indirectly: the per-attempt timeout is enforced by
  // fetchWithTimeout's AbortController. A fetch that only settles when its
  // signal aborts lets us measure how long each attempt was allowed to run.
  globalThis.fetch = (_url, options = {}) =>
    new Promise((_resolve, reject) => {
      const startedAt = Date.now()
      options.signal?.addEventListener(
        'abort',
        () => {
          observedTimeouts.push(Date.now() - startedAt)
          const error = new Error('Request timed out')
          error.name = 'TimeoutError'
          reject(error)
        },
        { once: true }
      )
    })

  const deadline = createRequestDeadline(200)
  const startedAt = Date.now()

  await assert.rejects(
    generateAIResponse(
      [{ role: 'user', content: 'Hello' }],
      null,
      null,
      null,
      deadline
    ),
    (error) => error.code === 'CHAT_REQUEST_BUDGET_EXCEEDED'
  )

  assert.ok(observedTimeouts.length >= 1)
  // No single attempt may outlive the overall budget.
  for (const elapsed of observedTimeouts) {
    assert.ok(elapsed <= 200 + 100, `attempt ran ${elapsed}ms`)
  }
  assert.ok(Date.now() - startedAt < 10000)
})
