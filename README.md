# Lumen AI — Full-Stack AI Chatbot

[![CI](https://github.com/asutoshbishal-spec/lumen-ai-chatbot/actions/workflows/ci.yml/badge.svg)](https://github.com/asutoshbishal-spec/lumen-ai-chatbot/actions/workflows/ci.yml)

Lumen AI is a full-stack, multi-user AI chatbot built with React, Vite, Node.js, Express, Supabase, Ollama, and a local SearXNG service for Deep Research.

The app supports normal chat, structured reasoning conversations, web-backed Deep Research reports, weather-aware answers, persistent conversation history, and secure multi-user authentication.

## Features

- **Authentication:** Supabase email/password auth with protected frontend routes and JWT verification on the backend.
- **Conversations:** Create, list, switch, and delete persistent conversations per user.
- **Chat modes:** `chat`, `reasoning`, and `deep-research` conversation modes.
- **Local AI runtime:** Uses Ollama with Granite `granite4.1:3b` by default.
- **Deep Research:** Searches a local SearXNG instance, extracts page text from selected public sources, validates citations, removes unsupported links, and appends source/verification metadata.
- **Weather awareness:** The frontend resolves a city or browser location, then the backend fetches weather from Open-Meteo so clients cannot inject weather prompt data.
- **Date/time awareness:** The backend injects the current Asia/Kolkata date and time into model context.
- **Markdown chat UI:** GFM markdown, lazy-loaded syntax highlighting, copy actions, responsive sidebar, keyboard-accessible controls, and cancellation.
- **Security:** Helmet headers, configurable CORS, request body limits, API rate limits, UUID/input validation, conversation ownership checks, and Supabase RLS.
- **Testing/CI:** Backend `node:test` coverage, frontend Vitest/React Testing Library coverage, and GitHub Actions CI.

## Live Service Integrations

- **Supabase:** Hosted authentication and PostgreSQL persistence for users, conversations, and messages.
- **Open-Meteo:** Live geocoding, current weather, and forecast data; no API key is required.
- **Ollama:** Local or self-hosted model runtime for chat, reasoning, and research-report generation.
- **SearXNG:** Self-hosted metasearch service used by Deep Research; can also point `SEARXNG_BASE_URL` at a hosted instance.
- **Public web sources:** Deep Research retrieves readable text from selected public HTTP(S) pages with timeout, size, and private-network protections.

## Tech Stack

### Frontend
- React 18
- Vite 6
- React Router 7
- Supabase JavaScript Client
- Axios
- React Markdown + Remark GFM
- React Syntax Highlighter (lazy-loaded)
- Vitest + React Testing Library

### Backend
- Node.js
- Express 4
- Helmet
- express-rate-limit
- Supabase JavaScript Client
- Ollama HTTP API
- SearXNG JSON search API
- Undici — DNS-pinned HTTP connections for Deep Research page fetching
- ipaddr.js — IPv4 and IPv6 address classification for SSRF protection
- Open-Meteo Weather/Geocoding APIs

### AI and Research
- Ollama
- Granite `granite4.1:3b`
- Local SearXNG via Docker Compose

### Database and Auth
- Supabase PostgreSQL
- Supabase Auth
- Row Level Security (RLS)

## Project Structure

```text
chatbot-app/
├── client/                              # React frontend
│   ├── src/
│   │   ├── components/
│   │   ├── contexts/
│   │   ├── pages/
│   │   ├── services/
│   │   ├── test/
│   │   ├── App.jsx
│   │   ├── index.css
│   │   └── main.jsx
│   ├── .env.example
│   ├── package.json
│   └── vite.config.js
│
├── server/                              # Node.js backend
│   ├── src/
│   │   ├── middleware/
│   │   │   ├── rateLimit.js
│   │   │   └── requireAuth.js
│   │   ├── routes/
│   │   │   ├── chat.js
│   │   │   └── conversations.js
│   │   ├── services/
│   │   │   ├── aiService.js
│   │   │   ├── locationService.js
│   │   │   ├── researchService.js
│   │   │   ├── supabase.js
│   │   │   └── weatherService.js
│   │   ├── utils/
│   │   │   ├── errors.js
│   │   │   ├── fetch.js
│   │   │   ├── pinnedFetch.js
│   │   │   ├── routeError.js
│   │   │   └── validation.js
│   │   ├── app.js
│   │   ├── config.js
│   │   └── index.js
│   ├── tests/
│   │   ├── aiService.test.js
│   │   ├── app.test.js
│   │   ├── fetch.test.js
│   │   ├── pinnedFetch.test.js
│   │   ├── researchService.test.js
│   │   └── validation.test.js
│   ├── .env.example
│   └── package.json
│
├── database-migrations/
│   └── 001_add_conversation_mode.sql
├── infra/
│   └── searxng/
├── .github/workflows/
│   └── ci.yml
├── database-schema.sql
├── update-conversation-titles.sql
├── docs/
└── README.md
```

## Prerequisites

- Node.js 22.19+ (Node.js 24 LTS recommended; required by `undici` 8.x)
- npm
- Git
- A Supabase project
- Ollama installed locally
- Docker Desktop/Engine for the optional local SearXNG Deep Research service

## Setup

### 1. Create the Supabase schema

1. Create a Supabase project.
2. Open the SQL Editor.
3. Run `database-schema.sql` for a fresh installation.
4. If upgrading an existing database, run `database-migrations/001_add_conversation_mode.sql`.
5. Confirm RLS is enabled on `conversations` and `messages`.

If you are upgrading an existing database that still has conversations titled `New Chat`, you can optionally run `update-conversation-titles.sql` once to backfill titles from each conversation's first user message (truncated to 50 characters). The same update can also be triggered through `POST /api/conversations/update-titles`.

The schema grants users access only to their own conversations/messages. The backend uses the service role key, so ownership is also enforced in API queries.

### 2. Configure Supabase Auth

1. Enable Email authentication in Supabase Auth settings.
2. Configure email confirmation/reset URLs for your deployed frontend domain.
3. For local development, the callback URL is normally `http://localhost:5173`.

### 3. Backend setup

```bash
cd server
npm install
cp .env.example .env
```

Edit `server/.env`:

```env
PORT=3001
NODE_ENV=development
CORS_ORIGIN=http://localhost:5173,http://127.0.0.1:5173
TRUST_PROXY=false

SUPABASE_URL=your_supabase_project_url
SUPABASE_SERVICE_ROLE_KEY=your_supabase_service_role_key

OLLAMA_BASE_URL=http://localhost:11434
OLLAMA_MODEL=granite4.1:3b
OLLAMA_TIMEOUT_MS=120000
OLLAMA_MAX_RETRIES=2
OLLAMA_RETRY_DELAY_MS=1000

SEARXNG_BASE_URL=http://127.0.0.1:8080
SEARXNG_TIMEOUT_MS=10000
RESEARCH_FETCH_PAGES=true
RESEARCH_PAGE_FETCH_LIMIT=3
RESEARCH_PAGE_TIMEOUT_MS=6000
RESEARCH_MAX_SOURCES=8

MAX_MESSAGE_LENGTH=8000
MAX_TITLE_LENGTH=255
API_RATE_LIMIT_WINDOW_MS=900000
API_RATE_LIMIT_MAX=300
MESSAGE_RATE_LIMIT_MAX=30
```

Start the backend:

```bash
npm run dev
```

The API runs at `http://localhost:3001` and exposes `GET /health`.

### 4. Frontend setup

Open a second terminal:

```bash
cd client
npm install
cp .env.example .env.local
```

Edit `client/.env.local`:

```env
VITE_SUPABASE_URL=your_supabase_project_url
VITE_SUPABASE_PUBLISHABLE_KEY=your_supabase_publishable_key
VITE_API_URL=http://localhost:3001
VITE_API_TIMEOUT_MS=180000
```

Start the frontend:

```bash
npm run dev
```

The app normally runs at `http://localhost:5173`.

### 5. Ollama model

Install Ollama, start the service, and pull the configured model:

```bash
ollama pull granite4.1:3b
ollama list
```

If you use a different model, update `OLLAMA_MODEL` in `server/.env`.

### 6. Optional: local SearXNG for Deep Research

Deep Research requires a SearXNG instance with JSON output enabled.

```bash
cd infra/searxng
cp .env.example .env
cp core-config/settings.yml.example core-config/settings.yml
```

Edit `infra/searxng/.env` and replace `SEARXNG_SECRET` with a long random value. You can generate one with:

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

Then start SearXNG:

```bash
docker compose up -d
```

Then verify:

```bash
curl "http://127.0.0.1:8080/search?q=test&format=json"
```

The checked-in `core-config/settings.yml.example` enables HTML and JSON formats. Keep the generated `settings.yml` and `.env` files private; both are git-ignored.

## Usage

1. Open `http://localhost:5173`.
2. Sign up or log in.
3. Select **New Chat** for normal chat.
4. Select **Reasoning** or **Deep Research** from the empty chat state to create a mode-specific conversation.
5. For weather questions, the app resolves your browser location or a city mentioned in the message and the backend fetches live Open-Meteo data.
6. For Deep Research, ask a specific research question. The backend searches SearXNG, extracts selected public page text, generates a cited report, validates citations/links, and appends source plus verification notes.

## API Endpoints

All `/api` routes require `Authorization: Bearer <supabase_access_token>`.

### Conversations
- `GET /api/conversations` — list current user's conversations.
- `POST /api/conversations` — create a conversation. Body: `{ "title"?: string, "mode"?: "chat" | "reasoning" | "deep-research" }`.
- `GET /api/conversations/:conversationId/messages` — list messages for an owned conversation.
- `POST /api/conversations/update-titles` — update legacy `New Chat` titles from first user messages.
- `DELETE /api/conversations/:conversationId` — delete an owned conversation.

### Chat
- `POST /api/conversations/:conversationId/messages` — send `{ "content": string, "weatherLocation"?: { "name"?, "country"?, "admin1"?, "latitude", "longitude" } }` and receive the assistant message.

Request limits are enforced for body size, message length, title length, UUID parameters, weather coordinates, and API/message rate limits.

## Environment Variables

### Backend (`server/.env`)

| Variable | Purpose | Default |
|---|---|---|
| `PORT` | Backend port | `3001` |
| `NODE_ENV` | Runtime environment | `development` |
| `CORS_ORIGIN` | Comma-separated allowed frontend origins | localhost Vite origins |
| `TRUST_PROXY` | Trust first proxy hop for rate-limit IPs | `false` |
| `SUPABASE_URL` | Supabase project URL | required |
| `SUPABASE_SERVICE_ROLE_KEY` | Backend Supabase service role key | required |
| `OLLAMA_BASE_URL` | Ollama API base URL | `http://localhost:11434` |
| `OLLAMA_MODEL` | Ollama model name | `granite4.1:3b` |
| `OLLAMA_TIMEOUT_MS` | Per-attempt Ollama timeout | `120000` |
| `OLLAMA_MAX_RETRIES` | Retries for transient Ollama failures | `2` |
| `OLLAMA_RETRY_DELAY_MS` | Initial retry delay | `1000` |
| `SEARXNG_BASE_URL` | Local SearXNG base URL | `http://127.0.0.1:8080` |
| `SEARXNG_TIMEOUT_MS` | SearXNG request timeout | `10000` |
| `RESEARCH_FETCH_PAGES` | Fetch page text for top sources | `true` |
| `RESEARCH_PAGE_FETCH_LIMIT` | Max pages fetched per report | `3` |
| `RESEARCH_PAGE_TIMEOUT_MS` | Per-page fetch timeout | `6000` |
| `RESEARCH_MAX_SOURCES` | Maximum normalized sources | `8` |
| `MAX_MESSAGE_LENGTH` | Max user message characters | `8000` |
| `MAX_TITLE_LENGTH` | Max conversation title characters | `255` |
| `API_RATE_LIMIT_WINDOW_MS` | General API rate-limit window | `900000` |
| `API_RATE_LIMIT_MAX` | General API requests per window | `300` |
| `MESSAGE_RATE_LIMIT_MAX` | Chat message requests per minute | `30` |

### Frontend (`client/.env.local`)

| Variable | Purpose | Default |
|---|---|---|
| `VITE_SUPABASE_URL` | Supabase project URL | required |
| `VITE_SUPABASE_PUBLISHABLE_KEY` | Supabase publishable/anon key | required |
| `VITE_API_URL` | Backend base URL | `http://localhost:3001` |
| `VITE_API_TIMEOUT_MS` | Axios request timeout | `180000` |

Never put `SUPABASE_SERVICE_ROLE_KEY` in frontend variables or client code.

## Security Model

- Supabase Auth issues user JWTs; the backend verifies them with `supabase.auth.getUser()`.
- All conversation/message queries include `user_id = req.user.id` checks in addition to RLS.
- UUID route parameters and request bodies are validated before database access.
- `express.json` is limited to `100kb`; messages are limited to `MAX_MESSAGE_LENGTH`.
- Helmet sets security headers and CORS is allowlisted through `CORS_ORIGIN`.
- Rate limits are in-memory per backend instance; use a shared store if you scale horizontally.
- Deep Research page fetching only follows public HTTP(S) URLs and treats source text as untrusted data. Its SSRF protections are described below.
- Weather context is generated server-side from Open-Meteo; clients send only location coordinates/names.

## Deep Research SSRF Protections

Deep Research webpage fetching uses three cooperating utilities:

- `server/src/utils/pinnedFetch.js` — DNS resolution, public-address validation, connection-level DNS pinning and TLS hostname preservation.
- `server/src/services/researchService.js` — URL validation, redirect rejection, response-size limits and webpage text extraction.
- `server/src/utils/fetch.js` — request timeout, response-body streaming and cancellation cleanup.

- The URL is resolved **once**; every returned address is validated before any connection is attempted.
- IPv4 and IPv6 addresses are classified with `ipaddr.js`; only globally routable unicast addresses are allowed. Private, loopback, link-local, reserved, multicast, and other non-unicast ranges are rejected, as are unparseable addresses (fail closed).
- Hostnames such as `localhost`, `*.localhost`, `*.local`, `*.internal`, and `*.home.arpa` are rejected, as are URLs with credentials or non-HTTP(S) schemes.
- If **any** DNS answer is non-public, the entire hostname is rejected — mixed public/private DNS responses are not allowed.
- The connection uses an Undici `Agent` with a pinned `lookup`, so the socket can only connect to the addresses that were validated. This prevents DNS rebinding between validation and connection.
- Redirects are handled manually (`redirect: 'manual'`) and HTTP 3xx responses are rejected rather than followed, so a public URL cannot redirect into a private destination.
- The original hostname is preserved for TLS/SNI verification; only the resolved IPs are pinned.
- A dedicated `Agent`/dispatcher is created per request and closed after the response completes or fails.
- A timeout covers the whole request **including body streaming**; on timeout or cancellation the body reader is cancelled and the agent is closed.
- Downloaded bytes are bounded (`MAX_PAGE_BYTES` = 200 KB) and extracted text is truncated (`MAX_EXTRACTED_TEXT_CHARS` = 12,000).

These measures substantially reduce SSRF risk but do not guarantee protection against every possible SSRF attack — for example, they do not protect against application-level abuse of legitimately public destinations.

## Deep Research Reliability

The research pipeline now:

- Normalizes and deduplicates SearXNG results by URL and domain/title.
- Filters invalid, credentialed, non-HTTP(S), tracking-parameter, and duplicate URLs.
- Extracts publication dates and engine metadata when available.
- Fetches readable text from up to `RESEARCH_PAGE_FETCH_LIMIT` public pages with timeout/size limits.
- Sends source data to Ollama as JSON and instructs the model to treat it as untrusted evidence.
- Removes citation markers that do not match retrieved source IDs.
- Converts unsupported markdown links to plain text.
- Checks explicit currency/percentage figures against retrieved source text and reports figures that could not be matched.
- Appends a Sources section and a Research Verification section to the assistant message.

Important limitation: this is evidence-aware report generation, not a guarantee of factual correctness. Search snippets and extracted page text can be incomplete, biased, or wrong. Users should independently verify high-impact claims.

## Ollama Error Handling

The backend provides user-friendly errors for:

- Ollama not running or unreachable (`OLLAMA_UNAVAILABLE`)
- Missing model (`OLLAMA_MODEL_NOT_FOUND`, includes `ollama pull` guidance)
- Timeouts (`OLLAMA_TIMEOUT`)
- Empty/invalid responses (`OLLAMA_EMPTY_RESPONSE`, `OLLAMA_INVALID_RESPONSE`)
- Rate limiting and temporary upstream failures with bounded retries
- Client cancellation through `AbortController`

Tune `OLLAMA_TIMEOUT_MS`, `OLLAMA_MAX_RETRIES`, and `OLLAMA_RETRY_DELAY_MS` for your hardware.

## Local Model Limitations

- Granite `granite4.1:3b` is a small local model. It may struggle with very long contexts, highly technical reasoning, or nuanced multi-step research.
- Responses are non-streaming; the UI shows a typing indicator until the backend returns.
- First-token latency and total latency depend on CPU/GPU, model size, context length, and concurrent requests.
- Deep Research quality depends on SearXNG availability, search-engine results, and page accessibility. Some sites block scraping or return JavaScript-only content.
- Page extraction is intentionally conservative: scripts/styles are removed and text is truncated. It is not a full browser rendering pipeline.
- Weather depends on Open-Meteo availability and the accuracy of browser geolocation/city search.
- Rate limits are per-process memory; restart resets counters.

## Testing

### Backend

```bash
cd server
npm test
```

Covers validation, research normalization/citation/link checks, Ollama retry/error/cancellation behavior, fetch timeouts and parent cancellation, DNS rebinding and IP address classification (`pinnedFetch.test.js`), redirect rejection, API health/auth/404 behavior, and input validation.

Verified results: **34/34 backend tests pass** (`node --test`), **7/7 frontend tests pass** (`vitest run`), the frontend production build passes (`npm run build`), `docker compose config` validation for `infra/searxng` passes, and `npm audit` reports 0 vulnerabilities for both `server` and `client`.

These are automated unit/regression tests with mocked network and service boundaries. They do **not** verify live integrations — real Supabase auth/PostgreSQL/RLS, real Ollama inference, and a real SearXNG instance must be validated separately using the manual checklist below.

### Frontend

```bash
cd client
npm test
npm run build
```

Verified locally: 7/7 frontend tests pass and the production build succeeds.

### Manual production validation checklist

Passing the automated tests above does **not** verify live integrations. The following still require separate verification against real services:

- Live Supabase authentication, PostgreSQL, and RLS policies.
- Real Ollama inference quality and performance on your hardware.
- The real SearXNG Deep Research workflow end to end.
- GitHub Actions execution after the code is pushed (the workflow file is `.github/workflows/ci.yml`).

- [ ] Apply `database-schema.sql` or migration `001_add_conversation_mode.sql` in Supabase.
- [ ] Verify RLS policies allow each user to access only their own conversations/messages.
- [ ] Start backend with valid `server/.env`; confirm `GET /health` returns `{ "status": "ok" }`.
- [ ] Start frontend with valid `client/.env.local`; complete signup/login/logout.
- [ ] Create a normal chat and receive an Ollama response.
- [ ] Create a reasoning conversation and receive a structured response.
- [ ] Start SearXNG and create a Deep Research conversation; verify citations, Sources, and Research Verification sections.
- [ ] Ask a weather question with and without a city; verify server-side weather context works.
- [ ] Stop an in-flight response and confirm cancellation does not save a partial assistant message.
- [ ] Stop Ollama and confirm a clear `OLLAMA_UNAVAILABLE` error; remove the model and confirm `OLLAMA_MODEL_NOT_FOUND`.
- [ ] Confirm unauthenticated API requests return `401` and cross-user conversation access returns `404`.
- [ ] Run `npm test` in `server` and `client`, and `npm run build` in `client`.

## CI

GitHub Actions runs on pushes to `main`/`master` and pull requests:

- Backend: `npm ci` + `npm test`
- Frontend: `npm ci` + `npm test` + `npm run build`

Workflow file: `.github/workflows/ci.yml`.

## Troubleshooting

### Backend does not start
- Ensure `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` are set.
- Ensure `PORT` is not already in use.
- Check that `CORS_ORIGIN` includes the frontend origin in non-local deployments.

### Ollama errors
- Run `ollama list` and confirm `OLLAMA_MODEL` is installed.
- Run `ollama pull granite4.1:3b` if missing.
- Confirm `OLLAMA_BASE_URL` points to the Ollama API, usually `http://localhost:11434`.
- Increase `OLLAMA_TIMEOUT_MS` for slower hardware.

### Deep Research unavailable
- Start SearXNG: `docker compose -f infra/searxng/docker-compose.yml up -d`.
- Confirm `SEARXNG_BASE_URL` in `server/.env`.
- Confirm JSON format is enabled in `infra/searxng/core-config/settings.yml`.
- Test `curl "http://127.0.0.1:8080/search?q=test&format=json"`.

### Weather does not work
- Check browser location permission or mention a city in the message.
- Confirm outbound access to Open-Meteo APIs.
- Weather lookup failures are logged server-side and the model is told no live weather data is available.

### CORS errors
- Add the exact frontend origin to `CORS_ORIGIN`, including scheme and port.
- Do not use trailing slashes in origins.
- If deployed behind a proxy, set `TRUST_PROXY=true` only when the proxy is trusted.

## Production Deployment Notes

- Build the frontend with `cd client && npm run build` and serve `client/dist` through a static host or reverse proxy.
- Run the backend as a Node.js process behind HTTPS.
- Set `NODE_ENV=production`, explicit `CORS_ORIGIN`, and `TRUST_PROXY=true` only behind a trusted proxy.
- Keep Supabase service role and Ollama/SearXNG endpoints private where possible.
- Use a persistent rate-limit store before horizontal scaling.
- Rotate any SearXNG secret keys and Supabase keys that were ever exposed.

## License

ISC
