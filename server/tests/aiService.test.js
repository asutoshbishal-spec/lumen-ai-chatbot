import test from 'node:test'
import assert from 'node:assert/strict'

process.env.OLLAMA_BASE_URL = 'http://ollama.test'
process.env.OLLAMA_MODEL = 'test-model'
process.env.OLLAMA_MAX_RETRIES = '1'
process.env.OLLAMA_RETRY_DELAY_MS = '10'

const { generateAIResponse, OllamaServiceError } = await import(
  '../src/services/aiService.js'
)

const originalFetch = globalThis.fetch

test.after(() => {
  globalThis.fetch = originalFetch
})

test('generateAIResponse retries transient Ollama connection failures', async () => {
  let calls = 0

  globalThis.fetch = async () => {
    calls += 1

    if (calls === 1) {
      const error = new TypeError('fetch failed')
      error.cause = { code: 'ECONNREFUSED' }
      throw error
    }

    return new Response(
      JSON.stringify({ message: { content: 'Recovered response' } }),
      { status: 200, headers: { 'Content-Type': 'application/json' } }
    )
  }

  const response = await generateAIResponse(
    [{ role: 'user', content: 'Hello' }],
    null,
    null
  )

  assert.equal(response, 'Recovered response')
  assert.equal(calls, 2)
})

test('generateAIResponse reports a missing Ollama model clearly', async () => {
  globalThis.fetch = async () =>
    new Response(JSON.stringify({ error: "model 'test-model' not found" }), {
      status: 404,
      headers: { 'Content-Type': 'application/json' },
    })

  await assert.rejects(
    generateAIResponse([{ role: 'user', content: 'Hello' }], null, null),
    (error) => {
      assert.ok(error instanceof OllamaServiceError)
      assert.equal(error.code, 'OLLAMA_MODEL_NOT_FOUND')
      assert.match(error.message, /ollama pull test-model/)
      return true
    }
  )
})

test('generateAIResponse preserves cancellation', async () => {
  globalThis.fetch = async (_url, options) => {
    options.signal.dispatchEvent(new Event('abort'))
    const error = new Error('Aborted')
    error.name = 'AbortError'
    throw error
  }

  const controller = new AbortController()

  await assert.rejects(
    generateAIResponse(
      [{ role: 'user', content: 'Hello' }],
      null,
      controller.signal
    ),
    (error) => error.name === 'AbortError'
  )
})

test('generateAIResponse stops retrying when the request is cancelled during backoff', async () => {
  let calls = 0

  globalThis.fetch = async () => {
    calls += 1
    const error = new TypeError('fetch failed')
    error.cause = { code: 'ECONNREFUSED' }
    throw error
  }

  const controller = new AbortController()
  const pending = generateAIResponse(
    [{ role: 'user', content: 'Hello' }],
    null,
    controller.signal
  )

  setTimeout(() => controller.abort(), 5)

  await assert.rejects(pending, (error) => error.name === 'AbortError')
  assert.equal(calls, 1)
})

test('generateAIResponse fails with a budget error when the deadline expires', async () => {
  const { createRequestDeadline } = await import('../src/utils/deadline.js')

  globalThis.fetch = async () => {
    const error = new TypeError('fetch failed')
    error.cause = { code: 'ECONNREFUSED' }
    throw error
  }

  const deadline = createRequestDeadline(80)

  await assert.rejects(
    generateAIResponse(
      [{ role: 'user', content: 'Hello' }],
      null,
      null,
      null,
      deadline
    ),
    (error) => {
      assert.ok(error instanceof OllamaServiceError)
      assert.equal(error.code, 'CHAT_REQUEST_BUDGET_EXCEEDED')
      assert.equal(error.statusCode, 504)
      assert.equal(error.retryable, false)
      return true
    }
  )
})

test('generateAIResponse rejects immediately when the deadline is already expired', async () => {
  let calls = 0

  globalThis.fetch = async () => {
    calls += 1
    return new Response(
      JSON.stringify({ message: { content: 'Should not happen' } }),
      { status: 200, headers: { 'Content-Type': 'application/json' } }
    )
  }

  const deadline = {
    budgetMs: 1,
    remainingMs: () => 0,
    expired: () => true,
  }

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
  assert.equal(calls, 0)
})
