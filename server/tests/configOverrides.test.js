import test from 'node:test'
import assert from 'node:assert/strict'

process.env.OLLAMA_TIMEOUT_MS = '45000'
process.env.CHAT_REQUEST_BUDGET_MS = '120000'
process.env.OLLAMA_MAX_RETRIES = '4'
process.env.OLLAMA_RETRY_DELAY_MS = '250'

const { config } = await import('../src/config.js')

test('timeout environment variables override defaults', () => {
  assert.equal(config.ollamaTimeoutMs, 45000)
  assert.equal(config.chatRequestBudgetMs, 120000)
  assert.equal(config.ollamaMaxRetries, 4)
  assert.equal(config.ollamaRetryDelayMs, 250)
})
