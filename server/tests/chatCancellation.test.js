import test from 'node:test'
import assert from 'node:assert/strict'
import { once } from 'node:events'

process.env.SUPABASE_URL = 'https://example.supabase.co'
process.env.SUPABASE_SERVICE_ROLE_KEY = 'test-service-role-key'
process.env.OLLAMA_BASE_URL = 'http://ollama.test'
process.env.OLLAMA_MODEL = 'test-model'
process.env.OLLAMA_MAX_RETRIES = '0'

const CONVERSATION_ID = '123e4567-e89b-42d3-a456-426614174000'
const ASSISTANT_MESSAGE_ID = '223e4567-e89b-42d3-a456-426614174000'

const json = (body, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })

const requests = []

// Test hooks: invoked at deterministic points in the mocked pipeline.
let onOllamaRequest = null
let onAssistantInsert = null
let assistantInsertDelayMs = 0
let failAssistantDelete = false
let hangOllama = false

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
    if (hangOllama) {
      onOllamaRequest?.()
      return new Promise((_resolve, reject) => {
        init.signal?.addEventListener(
          'abort',
          () => {
            const error = new Error('The operation was aborted')
            error.name = 'AbortError'
            reject(error)
          },
          { once: true }
        )
      })
    }

    onOllamaRequest?.()
    return json({ message: { content: 'AI answer' } })
  }

  // Supabase PostgREST
  if (url.includes('/rest/v1/conversations')) {
    return json({ id: CONVERSATION_ID, title: 'Test Chat', mode: 'chat' })
  }

  if (url.includes('/rest/v1/messages')) {
    if (method === 'GET') {
      return json([{ role: 'user', content: 'hi' }])
    }

    if (method === 'DELETE') {
      if (failAssistantDelete) {
        return json({ message: 'delete failed' }, 500)
      }
      return new Response(null, { status: 204 })
    }

    if (method === 'POST') {
      const rows = JSON.parse(bodyText)
      const row = Array.isArray(rows) ? rows[0] : rows

      if (row.role === 'assistant') {
        onAssistantInsert?.()
        if (assistantInsertDelayMs > 0) {
          await new Promise((resolve) =>
            setTimeout(resolve, assistantInsertDelayMs)
          )
        }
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

const assistantInserts = () =>
  requests.filter(
    (r) =>
      r.method === 'POST' &&
      r.url.includes('/rest/v1/messages') &&
      r.bodyText.includes('"assistant"')
  )

const messageDeletes = () =>
  requests.filter(
    (r) => r.method === 'DELETE' && r.url.includes('/rest/v1/messages')
  )

const resetState = () => {
  requests.length = 0
  onOllamaRequest = null
  onAssistantInsert = null
  assistantInsertDelayMs = 0
  failAssistantDelete = false
  hangOllama = false
}

test.after(() => {
  server.close()
  globalThis.fetch = originalFetch
})

test.beforeEach(resetState)

test('cancelling during Ollama generation saves no assistant message', async () => {
  hangOllama = true

  const controller = new AbortController()
  onOllamaRequest = () => setTimeout(() => controller.abort(), 50)

  await assert.rejects(postMessage(controller.signal))

  // Give the backend a moment to finish any post-abort work.
  await new Promise((resolve) => setTimeout(resolve, 200))

  assert.equal(assistantInserts().length, 0)
  assert.equal(messageDeletes().length, 0)
})

test('cancellation racing the assistant insert deletes the stored row', async () => {
  assistantInsertDelayMs = 300

  const controller = new AbortController()
  // Abort the client exactly when the assistant insert reaches the database.
  onAssistantInsert = () => controller.abort()

  await assert.rejects(postMessage(controller.signal))

  // Wait for the delayed insert to resolve and the cleanup delete to run.
  await new Promise((resolve) => setTimeout(resolve, 600))

  const deletes = messageDeletes()
  assert.equal(deletes.length, 1)
  assert.ok(deletes[0].url.includes(`id=eq.${ASSISTANT_MESSAGE_ID}`))
  assert.ok(deletes[0].url.includes(`conversation_id=eq.${CONVERSATION_ID}`))
})

test('a failed cleanup delete does not crash the server', async () => {
  assistantInsertDelayMs = 300
  failAssistantDelete = true

  const controller = new AbortController()
  onAssistantInsert = () => controller.abort()

  await assert.rejects(postMessage(controller.signal))

  await new Promise((resolve) => setTimeout(resolve, 600))

  assert.equal(messageDeletes().length, 1)

  const health = await fetch(`${baseUrl}/health`)
  assert.equal(health.status, 200)
})
