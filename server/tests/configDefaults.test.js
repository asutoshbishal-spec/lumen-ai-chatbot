import test from 'node:test'
import assert from 'node:assert/strict'

const { config } = await import('../src/config.js')

test('chat request budget defaults to 360 seconds', () => {
  assert.equal(config.chatRequestBudgetMs, 360000)
})

test('per-attempt Ollama timeout defaults to 300 seconds', () => {
  assert.equal(config.ollamaTimeoutMs, 300000)
})
