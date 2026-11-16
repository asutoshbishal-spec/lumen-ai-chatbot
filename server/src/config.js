import dotenv from 'dotenv'

dotenv.config()

const parseInteger = (value, fallback, { min, max } = {}) => {
  const parsed = Number.parseInt(value, 10)

  if (Number.isNaN(parsed)) return fallback

  let result = parsed
  if (min !== undefined) result = Math.max(min, result)
  if (max !== undefined) result = Math.min(max, result)

  return result
}

const parseBoolean = (value, fallback = false) => {
  if (value === undefined) return fallback
  return ['1', 'true', 'yes', 'on'].includes(String(value).toLowerCase())
}

const parseList = (value, fallback = []) => {
  if (!value) return fallback

  return String(value)
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean)
}

export const config = {
  nodeEnv: process.env.NODE_ENV || 'development',
  port: parseInteger(process.env.PORT, 3001, { min: 1, max: 65535 }),
  trustProxy: parseBoolean(process.env.TRUST_PROXY, false),
  corsOrigins: parseList(process.env.CORS_ORIGIN || process.env.CLIENT_URL, [
    'http://localhost:5173',
    'http://127.0.0.1:5173',
  ]),

  supabaseUrl: process.env.SUPABASE_URL || '',
  supabaseServiceRoleKey: process.env.SUPABASE_SERVICE_ROLE_KEY || '',
  // Per-operation cap for PostgREST calls. Each query also shares the
  // remaining CHAT_REQUEST_BUDGET_MS, so the effective timeout is the
  // smaller of the two.
  supabaseTimeoutMs: parseInteger(process.env.SUPABASE_TIMEOUT_MS, 10000, {
    min: 500,
    max: 60000,
  }),

  ollamaBaseUrl: (process.env.OLLAMA_BASE_URL || 'http://localhost:11434').replace(/\/+$/, ''),
  ollamaModel: process.env.OLLAMA_MODEL || 'granite4.1:3b',
  ollamaTimeoutMs: parseInteger(process.env.OLLAMA_TIMEOUT_MS, 300000, {
    min: 5000,
    max: 600000,
  }),
  ollamaMaxRetries: parseInteger(process.env.OLLAMA_MAX_RETRIES, 2, {
    min: 0,
    max: 5,
  }),
  ollamaRetryDelayMs: parseInteger(process.env.OLLAMA_RETRY_DELAY_MS, 1000, {
    min: 100,
    max: 10000,
  }),
  // Overall budget for one chat request, shared by every Ollama attempt and
  // retry delay. Must stay below the frontend Axios timeout.
  chatRequestBudgetMs: parseInteger(process.env.CHAT_REQUEST_BUDGET_MS, 360000, {
    min: 10000,
    max: 900000,
  }),
  // The frontend Axios timeout this deployment is expected to use
  // (VITE_API_TIMEOUT_MS). The chat budget must stay below it so the backend
  // always answers before the client gives up.
  expectedFrontendTimeoutMs: parseInteger(
    process.env.EXPECTED_FRONTEND_TIMEOUT_MS,
    370000,
    { min: 30000, max: 1200000 }
  ),

  searxngBaseUrl: (process.env.SEARXNG_BASE_URL || 'http://127.0.0.1:8080').replace(/\/+$/, ''),
  searxngTimeoutMs: parseInteger(process.env.SEARXNG_TIMEOUT_MS, 10000, {
    min: 1000,
    max: 60000,
  }),
  researchFetchPages: parseBoolean(process.env.RESEARCH_FETCH_PAGES, true),
  researchPageFetchLimit: parseInteger(process.env.RESEARCH_PAGE_FETCH_LIMIT, 3, {
    min: 0,
    max: 5,
  }),
  researchPageTimeoutMs: parseInteger(process.env.RESEARCH_PAGE_TIMEOUT_MS, 6000, {
    min: 1000,
    max: 30000,
  }),
  researchMaxSources: parseInteger(process.env.RESEARCH_MAX_SOURCES, 8, {
    min: 1,
    max: 10,
  }),

  maxMessageLength: parseInteger(process.env.MAX_MESSAGE_LENGTH, 8000, {
    min: 500,
    max: 50000,
  }),
  maxTitleLength: parseInteger(process.env.MAX_TITLE_LENGTH, 255, {
    min: 20,
    max: 1000,
  }),

  apiRateLimitWindowMs: parseInteger(process.env.API_RATE_LIMIT_WINDOW_MS, 15 * 60 * 1000, {
    min: 1000,
    max: 24 * 60 * 60 * 1000,
  }),
  apiRateLimitMax: parseInteger(process.env.API_RATE_LIMIT_MAX, 300, {
    min: 10,
    max: 10000,
  }),
  messageRateLimitMax: parseInteger(process.env.MESSAGE_RATE_LIMIT_MAX, 30, {
    min: 5,
    max: 500,
  }),
}

export const assertServerConfig = () => {
  const missing = []

  if (!config.supabaseUrl) missing.push('SUPABASE_URL')
  if (!config.supabaseServiceRoleKey) missing.push('SUPABASE_SERVICE_ROLE_KEY')

  if (missing.length > 0) {
    throw new Error(`Missing required environment variables: ${missing.join(', ')}`)
  }

  if (config.chatRequestBudgetMs >= config.expectedFrontendTimeoutMs) {
    throw new Error(
      `CHAT_REQUEST_BUDGET_MS (${config.chatRequestBudgetMs}) must be lower than ` +
        `EXPECTED_FRONTEND_TIMEOUT_MS (${config.expectedFrontendTimeoutMs}) so the ` +
        `backend answers before the frontend Axios timeout. Align ` +
        `CHAT_REQUEST_BUDGET_MS and VITE_API_TIMEOUT_MS / EXPECTED_FRONTEND_TIMEOUT_MS.`
    )
  }
}
