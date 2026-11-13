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
