import test from 'node:test'
import assert from 'node:assert/strict'
import { once } from 'node:events'

process.env.SUPABASE_URL = 'https://example.supabase.co'
process.env.SUPABASE_SERVICE_ROLE_KEY = 'test-service-role-key'
process.env.OLLAMA_BASE_URL = 'http://ollama.test'
process.env.OLLAMA_MODEL = 'test-model'
process.env.OLLAMA_MAX_RETRIES = '0'
// Small per-operation cap so a hung PostgREST call aborts quickly.
process.env.SUPABASE_TIMEOUT_MS = '500'

const CONVERSATION_ID = '123e4567-e89b-42d3-a456-426614174000'
const ASSISTANT_MESSAGE_ID = '223e4567-e89b-42d3-a456-426614174000'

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
  const bodyText = typeof init.body === 'string' ? init.body : ''

  // Let real client->server traffic through to the actual HTTP server.
  if (url.startsWith('http://127.0.0.1') || url.startsWith('http://localhost')) {
    return originalFetch(input, init)
  }

  requests.push({ method, url, bodyText })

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

    if (method === 'POST') {
      const rows = JSON.parse(bodyText)
      const row = Array.isArray(rows) ? rows[0] : rows

      if (row.role === 'assistant') {
        return json({
          id: ASSISTANT_MESSAGE_ID,
          conversation_id: row.conversation_id,
          role: 'assistant',
          content: row.content,
        })
      }

      return new Response(null, { status: 201 })
    }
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

const resetState = () => {
  requests.length = 0
  hangConversations = false
  conversationSignalAborted = null
}

test.after(() => {
  server.close()
  globalThis.fetch = originalFetch
})

test.beforeEach(resetState)

test('a hung PostgREST call is aborted by the per-operation timeout', async () => {
  hangConversations = true

  const startedAt = Date.now()
  const response = await postMessage()

  assert.equal(response.status, 504)
  const body = await response.json()
  // The per-operation cap fired while the 360s request budget remained, so
  // this is an operation timeout, not budget exhaustion.
  assert.equal(body.code, 'SUPABASE_OPERATION_TIMEOUT')
  // Aborted by SUPABASE_TIMEOUT_MS (500ms), far below the request budget.
  assert.ok(Date.now() - startedAt < 10000)
  assert.equal(conversationSignalAborted, true)

  // The request never reached the user-message insert.
  const messageWrites = requests.filter(
    (r) => r.method === 'POST' && r.url.includes('/rest/v1/messages')
  )
  assert.equal(messageWrites.length, 0)
})

test('client cancellation aborts an in-flight PostgREST call', async () => {
  hangConversations = true

  const controller = new AbortController()
  const pending = postMessage(controller.signal)
  // Abort the client while the ownership lookup is still in flight.
  setTimeout(() => controller.abort(), 50)

  await assert.rejects(pending)
  await new Promise((resolve) => setTimeout(resolve, 200))

  assert.equal(conversationSignalAborted, true)

  const messageWrites = requests.filter(
    (r) => r.method === 'POST' && r.url.includes('/rest/v1/messages')
  )
  assert.equal(messageWrites.length, 0)
})

test('a healthy request still completes end to end', async () => {
  const response = await postMessage()

  assert.equal(response.status, 201)
  const body = await response.json()
  assert.equal(body.role, 'assistant')
  assert.equal(body.id, ASSISTANT_MESSAGE_ID)
})
