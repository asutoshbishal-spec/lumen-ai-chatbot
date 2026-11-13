import { config } from '../config.js'
import { badRequest } from './errors.js'

export const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i

export const isUuid = (value) =>
  typeof value === 'string' && UUID_REGEX.test(value)

export const validateUuidParam = (value, name = 'id') => {
  if (!isUuid(value)) {
    throw badRequest(`Invalid ${name}.`)
  }

  return value
}

const optionalString = (value, field, maxLength) => {
  if (value === undefined || value === null) return ''

  if (typeof value !== 'string') {
    throw badRequest(`${field} must be a string.`)
  }

  const normalized = value.trim()

  if (normalized.length > maxLength) {
    throw badRequest(`${field} cannot exceed ${maxLength} characters.`)
  }

  return normalized
}

export const validateWeatherLocation = (value) => {
  if (value === undefined || value === null) return null

  if (typeof value !== 'object' || Array.isArray(value)) {
    throw badRequest('weatherLocation must be an object.')
  }

  const latitude = value.latitude
  const longitude = value.longitude

  if (
    typeof latitude !== 'number' ||
    !Number.isFinite(latitude) ||
    latitude < -90 ||
    latitude > 90
  ) {
    throw badRequest('weatherLocation.latitude must be a number between -90 and 90.')
  }

  if (
    typeof longitude !== 'number' ||
    !Number.isFinite(longitude) ||
    longitude < -180 ||
    longitude > 180
  ) {
    throw badRequest('weatherLocation.longitude must be a number between -180 and 180.')
  }

  return {
    name: optionalString(value.name, 'weatherLocation.name', 100) || 'Selected location',
    country: optionalString(value.country, 'weatherLocation.country', 100),
    admin1: optionalString(value.admin1, 'weatherLocation.admin1', 100),
    latitude,
    longitude,
  }
}

export const validateMessageBody = (body = {}) => {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    throw badRequest('Request body must be a JSON object.')
  }

  if (typeof body.content !== 'string') {
    throw badRequest('Message content must be a string.')
  }

  const content = body.content.trim()

  if (!content) {
    throw badRequest('Message content cannot be empty.')
  }

  if (content.length > config.maxMessageLength) {
    throw badRequest(
      `Message content cannot exceed ${config.maxMessageLength} characters.`
    )
  }

  return {
    content,
    weatherLocation: validateWeatherLocation(body.weatherLocation),
  }
}

export const validateConversationBody = (body = {}) => {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    throw badRequest('Request body must be a JSON object.')
  }

  const mode = body.mode ?? 'chat'
  const allowedModes = ['chat', 'reasoning', 'deep-research']

  if (!allowedModes.includes(mode)) {
    throw badRequest('Invalid conversation mode.')
  }

  let title = 'New Chat'

  if (body.title !== undefined && body.title !== null) {
    if (typeof body.title !== 'string') {
      throw badRequest('Conversation title must be a string.')
    }

    title = body.title.trim() || 'New Chat'

    if (title.length > config.maxTitleLength) {
      throw badRequest(
        `Conversation title cannot exceed ${config.maxTitleLength} characters.`
      )
    }
  }

  return { title, mode }
}
