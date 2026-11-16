import test from 'node:test'
import assert from 'node:assert/strict'
import {
  createRequestDeadline,
  RequestDeadlineError,
  isDeadlineError,
  timeoutWithinDeadline,
} from '../src/utils/deadline.js'

test('remainingMs counts down on the injected monotonic clock', () => {
  let now = 1000
  const deadline = createRequestDeadline(5000, () => now)

  assert.equal(deadline.budgetMs, 5000)
  assert.equal(deadline.remainingMs(), 5000)
  assert.equal(deadline.expired(), false)

  now += 2000
  assert.equal(deadline.remainingMs(), 3000)
  assert.equal(deadline.expired(), false)

  now += 3000
  assert.equal(deadline.remainingMs(), 0)
  assert.equal(deadline.expired(), true)
})

test('remainingMs never goes negative', () => {
  let now = 0
  const deadline = createRequestDeadline(100, () => now)

  now += 10_000
  assert.equal(deadline.remainingMs(), 0)
  assert.equal(deadline.expired(), true)
})

test('real-clock deadline expires after the budget', async () => {
  const deadline = createRequestDeadline(30)

  assert.equal(deadline.expired(), false)
  await new Promise((resolve) => setTimeout(resolve, 60))
  assert.equal(deadline.expired(), true)
  assert.equal(deadline.remainingMs(), 0)
})

test('timeoutWithinDeadline caps at the remaining budget', () => {
  let now = 0
  const deadline = createRequestDeadline(100, () => now)

  assert.equal(timeoutWithinDeadline(deadline, 5000), 100)
  assert.equal(timeoutWithinDeadline(null, 5000), 5000)
  assert.equal(timeoutWithinDeadline(undefined, 5000), 5000)
})

test('timeoutWithinDeadline throws a deadline error once expired', () => {
  let now = 0
  const deadline = createRequestDeadline(100, () => now)

  now = 150

  assert.throws(
    () => timeoutWithinDeadline(deadline, 5000),
    (error) => {
      assert.ok(error instanceof RequestDeadlineError)
      assert.ok(isDeadlineError(error))
      assert.equal(error.code, 'CHAT_REQUEST_BUDGET_EXCEEDED')
      assert.equal(error.statusCode, 504)
      return true
    }
  )
})
