import { describe, it, expect } from 'vitest'
import { API_TIMEOUT_MS } from './chatApi.js'

// The backend overall chat-request budget defaults to CHAT_REQUEST_BUDGET_MS
// = 360000. The frontend timeout must exceed it so the server always returns
// a response (success or CHAT_REQUEST_BUDGET_EXCEEDED) before Axios gives up.
describe('chatApi request timeout', () => {
  it('exceeds the backend chat request budget', () => {
    expect(API_TIMEOUT_MS).toBeGreaterThan(360000)
  })

  it('defaults to 370000ms', () => {
    expect(API_TIMEOUT_MS).toBe(370000)
  })
})
