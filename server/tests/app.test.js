import test from 'node:test'
import assert from 'node:assert/strict'
import { once } from 'node:events'

process.env.SUPABASE_URL = 'https://example.supabase.co'
process.env.SUPABASE_SERVICE_ROLE_KEY = 'test-service-role-key'
process.env.CORS_ORIGIN = 'http://localhost:5173'

const { createApp } = await import('../src/app.js')

const app = createApp()
const server = app.listen(0)
await once(server, 'listening')

const baseUrl = `http://127.0.0.1:${server.address().port}`

test.after(() => {
  server.close()
})

test('health endpoint responds without authentication', async () => {
  const response = await fetch(`${baseUrl}/health`)
  const body = await response.json()

  assert.equal(response.status, 200)
  assert.equal(body.status, 'ok')
})

test('protected API routes reject missing auth tokens', async () => {
  const response = await fetch(`${baseUrl}/api/conversations`)
  const body = await response.json()

  assert.equal(response.status, 401)
  assert.equal(body.error, 'Authentication required')
})

test('unknown API routes return JSON 404 responses', async () => {
  const response = await fetch(`${baseUrl}/api/does-not-exist`)
  const body = await response.json()

  assert.equal(response.status, 404)
  assert.equal(body.code, 'NOT_FOUND')
})
