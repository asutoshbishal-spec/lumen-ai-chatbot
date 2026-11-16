import test from 'node:test'
import assert from 'node:assert/strict'

process.env.SUPABASE_URL = 'https://example.supabase.co'
process.env.SUPABASE_SERVICE_ROLE_KEY = 'test-service-role-key'

const { config, assertServerConfig } = await import('../src/config.js')

const originalBudget = config.chatRequestBudgetMs
const originalFrontend = config.expectedFrontendTimeoutMs

test.after(() => {
  config.chatRequestBudgetMs = originalBudget
  config.expectedFrontendTimeoutMs = originalFrontend
})

test('default timeout combination is valid', () => {
  config.chatRequestBudgetMs = 360000
  config.expectedFrontendTimeoutMs = 370000
  assert.doesNotThrow(() => assertServerConfig())
})

test('rejects a backend budget that meets or exceeds the frontend timeout', () => {
  config.chatRequestBudgetMs = 400000
  config.expectedFrontendTimeoutMs = 370000

  assert.throws(
    () => assertServerConfig(),
    /CHAT_REQUEST_BUDGET_MS.*EXPECTED_FRONTEND_TIMEOUT_MS/
  )
})

test('rejects the maximum backend budget with the default frontend timeout', () => {
  config.chatRequestBudgetMs = 900000
  config.expectedFrontendTimeoutMs = 370000

  assert.throws(() => assertServerConfig(), /must be lower than/)
})

test('accepts a valid override on both sides', () => {
  config.chatRequestBudgetMs = 600000
  config.expectedFrontendTimeoutMs = 610000

  assert.doesNotThrow(() => assertServerConfig())
})

test('accepts a raised frontend timeout covering a large budget', () => {
  config.chatRequestBudgetMs = 900000
  config.expectedFrontendTimeoutMs = 910000

  assert.doesNotThrow(() => assertServerConfig())
})
