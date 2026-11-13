import test from 'node:test'
import assert from 'node:assert/strict'
import {
  validateConversationBody,
  validateMessageBody,
  validateUuidParam,
} from '../src/utils/validation.js'
import { ValidationError } from '../src/utils/errors.js'

const validUuid = '123e4567-e89b-42d3-a456-426614174000'

test('validateMessageBody accepts a normal message', () => {
  const result = validateMessageBody({ content: '  Hello there  ' })

  assert.equal(result.content, 'Hello there')
  assert.equal(result.weatherLocation, null)
})

test('validateMessageBody rejects empty and oversized messages', () => {
  assert.throws(() => validateMessageBody({ content: '   ' }), ValidationError)
  assert.throws(
    () => validateMessageBody({ content: 'x'.repeat(8001) }),
    /cannot exceed/
  )
})

test('validateMessageBody validates weather location coordinates', () => {
  assert.throws(
    () =>
      validateMessageBody({
        content: 'weather?',
        weatherLocation: { latitude: 100, longitude: 0 },
      }),
    /latitude/
  )

  const result = validateMessageBody({
    content: 'weather in Paris?',
    weatherLocation: {
      name: 'Paris',
      country: 'France',
      latitude: 48.8566,
      longitude: 2.3522,
    },
  })

  assert.equal(result.weatherLocation.name, 'Paris')
  assert.equal(result.weatherLocation.latitude, 48.8566)
})

test('validateUuidParam rejects malformed IDs', () => {
  assert.equal(validateUuidParam(validUuid, 'conversationId'), validUuid)
  assert.throws(() => validateUuidParam('not-a-uuid'), ValidationError)
})

test('validateConversationBody validates mode and title', () => {
  assert.deepEqual(validateConversationBody({}), {
    title: 'New Chat',
    mode: 'chat',
  })

  assert.deepEqual(
    validateConversationBody({ title: ' Research ', mode: 'deep-research' }),
    { title: 'Research', mode: 'deep-research' }
  )

  assert.throws(
    () => validateConversationBody({ mode: 'image' }),
    /Invalid conversation mode/
  )
})
