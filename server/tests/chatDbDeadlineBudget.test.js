import test from 'node:test'
import assert from 'node:assert/strict'
import { once } from 'node:events'

process.env.SUPABASE_URL = 'https://example.supabase.co'
process.env.SUPABASE_SERVICE_ROLE_KEY = 'test-service-role-key'
process.env.OLLAMA_BASE_URL = 'http://ollama.test'
process.env.OLLAMA_MODEL = 'test-model'
process.env.OLLAMA_MAX_RETRIES = '0'
// Per-operation cap larger than the request budget, so the shared deadline
// (not the operation cap) bounds the hung PostgREST call.
process.env.SUPABASE_TIMEOUT_MS = '30000'
process.env.CHAT_REQUEST_BUDGET_MS = '10000'

const CONVERSATION_ID = '123e4567-e89b-42d3-a456-426614174000'

const json = (body, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })

const requests = []

// Test hooks.
let hangConversations = false
let conversationSignalAborted = null

const originalFetch = globalThis.fetch

globalThis.fetch = async (input, init = {}) => {
  const url = typeof input === 'string' ? input : input.url
  const method = (init.method || 'GET').toUpperCase()

  // Let real client->server traffic through to the actual HTTP server.
  if (url.startsWith('http://127.0.0.1') || url.startsWith('http://localhost')) {
    return originalFetch(input, init)
  }

  requests.push({ method, url })

  // Supabase Auth token verification
  if (url.includes('/auth/v1/user')) {
    return json({
      id: 'user-1',
      aud: 'authenticated',
      role: 'authenticated',
      email: 'user@example.com',
    })
  }

  // Ollama inference endpoint
  if (url.includes('/api/chat')) {
    return json({ message: { content: 'AI answer' } })
  }

  // Supabase PostgREST
  if (url.includes('/rest/v1/conversations')) {
    if (hangConversations) {
      return new Promise((_resolve, reject) => {
        init.signal?.addEventListener(
          'abort',
          () => {
            conversationSignalAborted = true
            const error = new Error('The operation was aborted')
            error.name = 'AbortError'
            reject(error)
          },
          { once: true }
        )
      })
    }
    return json({ id: CONVERSATION_ID, title: 'Test Chat', mode: 'chat' })
  }

  if (url.includes('/rest/v1/messages')) {
    if (method === 'GET') {
      return json([{ role: 'user', content: 'hi' }])
    }
    return new Response(null, { status: 201 })
  }

  throw new Error(`Unexpected fetch: ${method} ${url}`)
}

const { createApp } = await import('../src/app.js')

const app = createApp()
const server = app.listen(0)
await once(server, 'listening')

const baseUrl = `http://127.0.0.1:${server.address().port}`

const postMessage = (signal) =>
  fetch(`${baseUrl}/api/conversations/${CONVERSATION_ID}/messages`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: 'Bearer test-token',
    },
    body: JSON.stringify({ content: 'hello' }),
    signal,
  })

test.after(() => {
  server.close()
  globalThis.fetch = originalFetch
})

test.beforeEach(() => {
  requests.length = 0
  hangConversations = false
  conversationSignalAborted = null
})

test('a PostgREST call reaching the overall request deadline returns CHAT_REQUEST_BUDGET_EXCEEDED', async () => {
  hangConversations = true

  const startedAt = Date.now()
  const response = await postMessage()
  const elapsed = Date.now() - startedAt

  assert.equal(response.status, 504)
  const body = await response.json()
  assert.equal(body.code, 'CHAT_REQUEST_BUDGET_EXCEEDED')
  // Bounded by CHAT_REQUEST_BUDGET_MS (10s), not the 30s operation cap.
  assert.ok(elapsed >= 9000 && elapsed < 20000, `elapsed ${elapsed}ms`)
  assert.equal(conversationSignalAborted, true)

  // The timed-out operation does not continue to later database calls.
  const messageWrites = requests.filter(
    (r) => r.method === 'POST' && r.url.includes('/rest/v1/messages')
  )
  assert.equal(messageWrites.length, 0)
})
