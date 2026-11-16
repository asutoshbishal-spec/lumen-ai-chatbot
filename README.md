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

## Architecture

Lumen AI is a three-tier application:

- **Frontend (React 18 + Vite):** A single-page app using React Router for navigation, Supabase JavaScript Client for email/password authentication, and Axios for all backend API calls. The UI renders markdown chat, a conversation sidebar, and mode-specific empty states. When relevant, weather information is included in ordinary assistant chat responses rather than a separate permanent weather section or selector.
- **Backend (Node.js + Express):** A REST API that verifies Supabase JWTs, enforces ownership and rate limits, persists conversations/messages through Supabase, fetches weather from Open-Meteo, searches the web through SearXNG for Deep Research, and calls a local Ollama instance running Granite `granite4.1:3b` for inference.
- **Supporting services:**
  - **Ollama** — local model runtime; no paid external chatbot inference API key is required.
  - **SearXNG** — self-hosted metasearch engine, run with Docker Compose. Its compose stack also runs **Valkey** (a Redis-compatible cache) and requires **Docker Desktop/Engine**.
  - **Open-Meteo** — free weather/geocoding API, no key required.
  - **Supabase** — hosted PostgreSQL + Auth.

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
│   │   │   ├── deadline.js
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
│   │   ├── chatCancellation.test.js
│   │   ├── chatDbDeadline.test.js
│   │   ├── chatDbDeadlineBudget.test.js
│   │   ├── chatDeadline.test.js
│   │   ├── configDefaults.test.js
│   │   ├── configOverrides.test.js
│   │   ├── deadline.test.js
│   │   ├── fetch.test.js
│   │   ├── pinnedFetch.test.js
│   │   ├── researchService.test.js
│   │   ├── timeoutCompatibility.test.js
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
OLLAMA_TIMEOUT_MS=300000
OLLAMA_MAX_RETRIES=2
OLLAMA_RETRY_DELAY_MS=1000
# Per-operation cap for each Supabase PostgREST call.
SUPABASE_TIMEOUT_MS=10000
CHAT_REQUEST_BUDGET_MS=360000
EXPECTED_FRONTEND_TIMEOUT_MS=370000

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
VITE_API_TIMEOUT_MS=370000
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

## AI Modes

Each conversation runs in one of three modes:

- **Normal Chat (`chat`)** — a direct question-and-answer conversation. The backend injects the current date/time and, when relevant, server-fetched weather context, then calls Ollama once (with bounded retries for transient failures).
- **Reasoning (`reasoning`)** — a structured multi-step reasoning conversation using a dedicated system prompt. It uses the same local model and budget; it is not a guaranteed-correct chain-of-thought engine, and complex reasoning can still produce incorrect results.
- **Deep Research (`deep-research`)** — searches SearXNG, retrieves text from selected public pages, asks the model to write a cited report, then validates citation markers and links against the retrieved sources and appends Sources and Research Verification sections.

All modes run on **Granite `granite4.1:3b` served locally by Ollama**. No paid external chatbot inference API key (OpenAI, Anthropic, etc.) is required — the only external services are Supabase, Open-Meteo, and your own SearXNG instance. Because the model is small and local, expect modest reasoning depth; it is best suited to chat, summarization, and grounded research reports rather than hard mathematical or multi-step logic problems.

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
| `OLLAMA_TIMEOUT_MS` | Timeout for a single Ollama inference attempt | `300000` |
| `OLLAMA_MAX_RETRIES` | Retries for transient Ollama failures | `2` |
| `OLLAMA_RETRY_DELAY_MS` | Initial retry delay (exponential backoff) | `1000` |
| `SUPABASE_TIMEOUT_MS` | Per-operation cap for Supabase PostgREST calls; the five regular chat-route operations also share the remaining `CHAT_REQUEST_BUDGET_MS`, while cancellation cleanup uses this cap alone | `10000` |
| `CHAT_REQUEST_BUDGET_MS` | Overall backend budget for one chat request once the route handler starts; shared by Ollama attempts, retry delays, regular PostgREST calls, and research fetches; excludes `requireAuth` Supabase Auth verification | `360000` |
| `EXPECTED_FRONTEND_TIMEOUT_MS` | Expected frontend Axios timeout; server refuses to start if the budget meets or exceeds it | `370000` |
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
| `VITE_API_TIMEOUT_MS` | Axios request timeout; must exceed `CHAT_REQUEST_BUDGET_MS` | `370000` |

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

**Citation validation status:** live testing showed the verification pipeline working in both directions — some Deep Research responses passed citation validation with verified markers, while others correctly produced zero-citation reports when the model's citations could not be matched to retrieved sources. Citation integrity is **not** fully solved: the model can still omit citations, and verification results vary between runs. Treat the Research Verification section as a signal, not proof, and consider this an area requiring further improvement.

## Ollama Error Handling

The backend provides user-friendly errors for:

- Ollama not running or unreachable (`OLLAMA_UNAVAILABLE`)
- Missing model (`OLLAMA_MODEL_NOT_FOUND`, includes `ollama pull` guidance)
- Timeouts (`OLLAMA_TIMEOUT` for a single attempt, `CHAT_REQUEST_BUDGET_EXCEEDED` when the overall request budget expires, `SUPABASE_OPERATION_TIMEOUT` when a single database operation hits its own cap)
- Empty/invalid responses (`OLLAMA_EMPTY_RESPONSE`, `OLLAMA_INVALID_RESPONSE`)
- Rate limiting and temporary upstream failures with bounded retries
- Client cancellation through `AbortController`

Tune `OLLAMA_TIMEOUT_MS`, `OLLAMA_MAX_RETRIES`, and `OLLAMA_RETRY_DELAY_MS` for your hardware.

### Request deadline and retry budget

`requireAuth` runs before the chat-route handler creates the request deadline, so Supabase Auth verification is not covered by `CHAT_REQUEST_BUDGET_MS`.

Four separate timeouts apply to a chat request:

- `OLLAMA_TIMEOUT_MS` limits **one** Ollama inference attempt (default 300s).
- `SUPABASE_TIMEOUT_MS` caps **each individual** Supabase PostgREST call (default 10s). Five regular chat-route operations — the ownership check, user-message insert, title update, history fetch, and assistant-message insert — use the smaller of this cap and the remaining `CHAT_REQUEST_BUDGET_MS` and inherit client cancellation. When only this per-operation cap fires while the request budget remains, the request fails with `SUPABASE_OPERATION_TIMEOUT` (HTTP 504) — it is **not** reported as budget exhaustion, and no subsequent regular database operations run.
- The cancellation-cleanup `DELETE` is a sixth chat-route database operation, but it intentionally does **not** share the cancelled request signal or the overall deadline. It receives its own `SUPABASE_TIMEOUT_MS` cap so best-effort cleanup can finish after cancellation even when the request budget has expired or the client connection is gone. Cleanup is scoped to the assistant message ID and conversation ID, errors are logged rather than thrown, and a cleanup failure cannot change the cancelled response.
- `CHAT_REQUEST_BUDGET_MS` is the **overall** backend budget for one chat request (default 360s), measured on a monotonic clock. The clock starts inside the route handler after `requireAuth` and route middleware, and every normal route stage shares it — Ollama attempts, retry delays, the five regular PostgREST operations, the SearXNG query, webpage retrieval, and response-body consumption. Each bounded operation only gets the remaining budget (capped at its own timeout), and when the budget itself expires the request fails with `CHAT_REQUEST_BUDGET_EXCEEDED` (HTTP 504).
- `VITE_API_TIMEOUT_MS` is the **frontend** Axios timeout (default 370s). It intentionally exceeds the backend budget by a small transport buffer so the server always responds before the client abandons the request. `EXPECTED_FRONTEND_TIMEOUT_MS` tells the backend which frontend timeout to expect; `assertServerConfig` refuses to start when `CHAT_REQUEST_BUDGET_MS >= EXPECTED_FRONTEND_TIMEOUT_MS`, so an override cannot silently invert the ordering. **The frontend and backend timeout configuration must remain compatible**: if you raise `CHAT_REQUEST_BUDGET_MS`, raise `VITE_API_TIMEOUT_MS` and `EXPECTED_FRONTEND_TIMEOUT_MS` to match, or the server will refuse to start.

**Retry behaviour:** Ollama inference retries only transient failures (connection errors, 5xx, rate limits) with exponential backoff starting at `OLLAMA_RETRY_DELAY_MS`. Retry delays are capped by the remaining request budget, so retries can never extend a request past `CHAT_REQUEST_BUDGET_MS`, and no retry resets the shared deadline.

**Cancellation:** when a user cancels (Stop Generation), the backend aborts the in-flight fetch and body reader, stops further retries, propagates the abort into in-flight regular PostgREST calls, closes any pinned dispatcher, and does not send a completed assistant response. If cancellation races with the assistant-message insert, the route attempts a best-effort `DELETE` scoped to that assistant message ID and conversation ID; cleanup errors are logged, not thrown. Because cancellation can still race with the database commit, this cleanup is not a guarantee: a cancelled request can occasionally leave an assistant-message row. A client abort is never classified as a timeout and is never retried.

## Local Model Limitations

- Granite `granite4.1:3b` is a small local model. It may struggle with very long contexts, highly technical reasoning, or nuanced multi-step research.
- Responses are non-streaming; the UI shows a typing indicator until the backend returns.
- First-token latency and total latency depend on CPU/GPU, model size, context length, and concurrent requests.
- Deep Research quality depends on SearXNG availability, search-engine results, and page accessibility. Some sites block scraping or return JavaScript-only content.
- Page extraction is intentionally conservative: scripts/styles are removed and text is truncated. It is not a full browser rendering pipeline.
- Weather depends on Open-Meteo availability and the accuracy of browser geolocation/city search.
- Rate limits are per-process memory; restart resets counters.

## Hardware Requirements and Limitations

The implementation was developed and live-tested on:

- **CPU:** Intel Core i5-1135G7
- **RAM:** 8 GB
- **OS:** Windows 11
- **Container runtime:** WSL 2 + Docker Desktop (for SearXNG/Valkey)
- **Model runtime:** Local Ollama serving Granite `granite4.1:3b`

This is a modest configuration: Ollama inference, the backend, the frontend dev server, and Docker all share the same 8 GB of RAM, so performance depends heavily on available RAM and CPU resources. Expect slower responses — and more frequent `CHAT_REQUEST_BUDGET_EXCEEDED`/`OLLAMA_TIMEOUT` results on long prompts — on weaker hardware or when other applications are running. Closing unused applications, reducing `MAX_MESSAGE_LENGTH` in practice (shorter prompts), or increasing `CHAT_REQUEST_BUDGET_MS`/`VITE_API_TIMEOUT_MS`/`EXPECTED_FRONTEND_TIMEOUT_MS` together can help, at the cost of longer worst-case waits. More RAM or a GPU-backed Ollama install significantly improves latency.

## Testing

Test evidence below is separated into automated verification, local live smoke testing, previously tested integrations, and outstanding production checks.

### Backend

```bash
cd server
npm test
```

Covers validation, research normalization/citation/link checks, Ollama retry/error/cancellation behavior, fetch timeouts and parent cancellation, DNS rebinding and IP address classification (`pinnedFetch.test.js`), redirect rejection, API health/auth/404 behavior, Supabase per-operation timeouts vs. shared request-budget expiry (`chatDbDeadline.test.js`, `chatDbDeadlineBudget.test.js`), and input validation.

Verified results (automated, mocked network/service boundaries): **61/61 backend tests pass** (`node --test`). `docker compose config` validation for `infra/searxng` passes.

These are automated unit/regression tests. They do **not** by themselves verify live integrations; live smoke results and outstanding checks are reported separately below.

### Frontend

```bash
cd client
npm test
npm run build
```

Verified locally by the automated suite: **9/9 frontend tests pass** (`vitest run`) and the production build (`npm run build`) succeeds. Vite emits a chunk-size warning for `SyntaxHighlighterBlock` — approximately **625.52 KB minified / 223.49 KB gzipped** — because syntax highlighting is intentionally lazy-loaded; it does not block the build.

### Local live smoke testing

The latest local live smoke session confirmed these chat flows against the real local stack:

- **Normal Chat:** successful smoke test — login, message send, and non-streamed assistant response.
- **Reasoning:** successful smoke test — structured reasoning-mode response.
- **Deep Research:** successful research response, followed by a citation retest. Citation validation remains inconsistent (see the Deep Research Reliability section).

These results verify only the named smoke flows. They do not mean that every Supabase RLS, weather, deployment, or integration scenario was exercised in that session.

### Previously tested integrations

Earlier manual validation exercised live Supabase authentication/PostgreSQL, Open-Meteo weather lookups, SearXNG-backed Deep Research, and local Ollama inference outside the latest smoke-test summary. Treat those as previously tested integrations rather than latest-session results; individual scenarios such as RLS enforcement and weather behavior still need the checks below when validating a deployment.

### Known limitations and unverified areas

- Deep Research citation validation is still inconsistent — both verified-citation and zero-citation outcomes have been observed.
- Complex reasoning can produce incorrect results; Granite `granite4.1:3b` is a small local model.
- Earlier testing sessions experienced repeated request timeouts before the shared-deadline work; long Deep Research runs remain the most timeout-prone path.
- **Live production deployment has not been verified.**
- **GitHub Actions remote execution has not been confirmed** — the workflow file exists, but a green remote run has not been observed.

### Manual production validation checklist

Passing the automated and local smoke tests above does **not** verify a production deployment. The following still require separate verification for the target environment:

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
- [ ] Stop an in-flight response and confirm the client receives no completed assistant response; separately verify the best-effort assistant-message cleanup behavior.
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
- Run `ollama pull granite4.1:3b` if missing (`OLLAMA_MODEL_NOT_FOUND`).
- Confirm `OLLAMA_BASE_URL` points to the Ollama API, usually `http://localhost:11434` (`OLLAMA_UNAVAILABLE` means Ollama is not running or unreachable).
- Increase `OLLAMA_TIMEOUT_MS` for slower hardware, and `CHAT_REQUEST_BUDGET_MS` for long Deep Research runs — but keep `CHAT_REQUEST_BUDGET_MS < EXPECTED_FRONTEND_TIMEOUT_MS = VITE_API_TIMEOUT_MS` or the server refuses to start.
- `SUPABASE_OPERATION_TIMEOUT` means a single database call exceeded `SUPABASE_TIMEOUT_MS`; `CHAT_REQUEST_BUDGET_EXCEEDED` means the whole request ran out of `CHAT_REQUEST_BUDGET_MS`. Both return HTTP 504 — check the `code` field to tell them apart.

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
