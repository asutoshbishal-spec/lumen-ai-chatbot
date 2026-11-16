import dotenv from 'dotenv'
import { config } from '../config.js'
import { isAbortError } from '../utils/errors.js'
import { fetchWithTimeout } from '../utils/fetch.js'
import { fetchPublicHttpUrl } from '../utils/pinnedFetch.js'
import {
  RequestDeadlineError,
  isDeadlineError,
  timeoutWithinDeadline,
} from '../utils/deadline.js'

dotenv.config()

const DEFAULT_LIMIT = 5
const MAX_LIMIT = 10
const MAX_QUERY_LENGTH = 1000
const MAX_PAGE_BYTES = 200_000
const MAX_EXTRACTED_TEXT_CHARS = 12_000
const MAX_TITLE_CHARS = 300
const MAX_SNIPPET_CHARS = 1_800

const TRACKING_PARAMS = new Set([
  'fbclid',
  'gclid',
  'dclid',
  'msclkid',
  'mc_cid',
  'mc_eid',
  'igshid',
  'ref',
  'ref_src',
])

const cleanText = (value, maxLength) => {
  if (typeof value !== 'string') return ''

  return value
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#0?39;|&apos;/gi, "'")
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, maxLength)
}

const normalizeUrl = (value) => {
  const url = new URL(value)
  url.hash = ''

  for (const key of [...url.searchParams.keys()]) {
    const lowerKey = key.toLowerCase()
    if (TRACKING_PARAMS.has(lowerKey) || lowerKey.startsWith('utm_')) {
      url.searchParams.delete(key)
    }
  }

  return url
}

const getDomain = (url) => url.hostname.replace(/^www\./i, '')

const parsePublishedDate = (item) => {
  const candidate =
    item.publishedDate ??
    item.published_date ??
    item.date ??
    item.timestamp

  if (candidate === undefined || candidate === null || candidate === '') {
    return null
  }

  const date =
    typeof candidate === 'number'
      ? new Date(candidate > 10_000_000_000 ? candidate : candidate * 1000)
      : new Date(candidate)

  return Number.isNaN(date.getTime()) ? null : date.toISOString()
}

const readResponseText = async (response, maxBytes = MAX_PAGE_BYTES) => {
  if (!response.body?.getReader) {
    return (await response.text()).slice(0, maxBytes)
  }

  const reader = response.body.getReader()
  const decoder = new TextDecoder()
  let receivedBytes = 0
  let text = ''

  try {
    while (receivedBytes < maxBytes) {
      const { done, value } = await reader.read()

      if (done) break

      receivedBytes += value.byteLength
      text += decoder.decode(value, { stream: true })

      if (receivedBytes >= maxBytes) {
        await reader.cancel()
        break
      }
    }
  } finally {
    reader.releaseLock()
  }

  return `${text}${decoder.decode()}`
}

const decodeHtmlEntities = (value) =>
  cleanText(
    value
      .replace(/<[^>]*>/g, ' ')
      .replace(/&nbsp;/gi, ' ')
      .replace(/&amp;/gi, '&')
      .replace(/&lt;/gi, '<')
      .replace(/&gt;/gi, '>')
      .replace(/&quot;/gi, '"')
      .replace(/&#0?39;|&apos;/gi, "'"),
    Number.MAX_SAFE_INTEGER
  )

const extractPageContent = (html) => {
  const titleMatch = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)
  const title = titleMatch ? decodeHtmlEntities(titleMatch[1]) : ''

  const text = html
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<noscript[\s\S]*?<\/noscript>/gi, ' ')
    .replace(/<svg[\s\S]*?<\/svg>/gi, ' ')
    .replace(/<(nav|header|footer|aside|form|button)[\s\S]*?<\/\1>/gi, ' ')
    .replace(/<!--[\s\S]*?-->/g, ' ')
    .replace(/<[^>]*>/g, ' ')

  return {
    title,
    excerpt: cleanText(decodeHtmlEntities(text), MAX_EXTRACTED_TEXT_CHARS),
  }
}

const fetchSourcePage = async (source, { signal, deadline } = {}) => {
  try {
   const response = await fetchPublicHttpUrl(source.url, {
  signal,
  timeoutMs: timeoutWithinDeadline(deadline, config.researchPageTimeoutMs),
  redirect: 'manual',
  headers: {
    Accept: 'text/html,application/xhtml+xml',
    'User-Agent': 'LumenAI-ResearchBot/1.0',
  },
})

if (!response) {
  return {
    ...source,
    contentStatus: 'blocked',
    contentError: 'URL did not pass public-address validation.',
  }
}

// Block redirects to prevent unvalidated destinations.
if (response.status >= 300 && response.status < 400) {
  if (response.body) {
    await response.body.cancel().catch(() => {})
  }

  return {
    ...source,
    contentStatus: 'blocked',
    contentError:
      'Redirect response was blocked to prevent access to unvalidated destinations.',
  }
}
    if (!response.ok) {
      return {
        ...source,
        contentStatus: 'unavailable',
        contentError: `HTTP ${response.status}`,
      }
    }

    const contentType = response.headers.get('content-type') || ''

    if (
      contentType &&
      !/text\/html|application\/xhtml\+xml/i.test(contentType)
    ) {
      return {
        ...source,
        contentStatus: 'unsupported',
        contentError: `Unsupported content type: ${contentType}`,
      }
    }

    const html = await readResponseText(response)
    const page = extractPageContent(html)

    return {
      ...source,
      title: page.title || source.title,
      content: page.excerpt || source.snippet,
      contentStatus: page.excerpt ? 'fetched' : 'empty',
      contentFetchedAt: new Date().toISOString(),
    }
  } catch (error) {
    if (isAbortError(error) || signal?.aborted || isDeadlineError(error)) {
      throw error
    }

    return {
      ...source,
      contentStatus: 'unavailable',
      contentError: error.message,
    }
  }
}

const buildSource = (item, id) => {
  let url

  try {
    url = normalizeUrl(item.url)
  } catch {
    return null
  }

  if (!['http:', 'https:'].includes(url.protocol)) return null
  if (url.username || url.password) return null

  const title = cleanText(item.title, MAX_TITLE_CHARS)
  const snippet = cleanText(item.content, MAX_SNIPPET_CHARS)

  if (!title && !snippet) return null

  return {
    id,
    title: title || url.hostname,
    url: url.href,
    domain: getDomain(url),
    snippet,
    content: '',
    contentStatus: 'snippet',
    engine: cleanText(item.engine, 80) || 'Unknown',
    publishedDate: parsePublishedDate(item),
  }
}

export const searchWeb = async (
  query,
  { signal, limit = DEFAULT_LIMIT, deadline } = {}
) => {
  if (typeof query !== 'string' || !query.trim()) {
    throw new Error('A valid research query is required.')
  }

  const normalizedQuery = query.trim()

  if (normalizedQuery.length > MAX_QUERY_LENGTH) {
    throw new Error(
      `Research query cannot exceed ${MAX_QUERY_LENGTH} characters.`
    )
  }

  const resultLimit = Number.isInteger(limit)
    ? Math.min(Math.max(limit, 1), MAX_LIMIT)
    : DEFAULT_LIMIT

  try {
    const baseUrl = config.searxngBaseUrl
    const searchUrl = new URL('/search', baseUrl)

    searchUrl.searchParams.set('q', normalizedQuery)
    searchUrl.searchParams.set('format', 'json')
    searchUrl.searchParams.set('language', 'en')
    searchUrl.searchParams.set('safesearch', '1')

    const response = await fetchWithTimeout(searchUrl, {
      signal,
      timeoutMs: timeoutWithinDeadline(deadline, config.searxngTimeoutMs),
      headers: { Accept: 'application/json' },
    })

    if (!response.ok) {
      throw new Error(
        `SearXNG returned HTTP ${response.status}. Check that the search service is running and JSON output is enabled.`
      )
    }

    const data = await response.json()

    if (!Array.isArray(data.results)) {
      throw new Error('SearXNG returned an invalid search response.')
    }

    const seenUrls = new Set()
    const seenTitles = new Set()
    const results = []

    for (const item of data.results) {
      if (results.length >= resultLimit) break
      if (!item || typeof item !== 'object') continue

      const source = buildSource(item, results.length + 1)
      if (!source) continue

      const normalizedTitle = source.title.toLowerCase().slice(0, 120)
      const titleKey = `${source.domain}:${normalizedTitle}`

      if (seenUrls.has(source.url) || seenTitles.has(titleKey)) {
        continue
      }

      seenUrls.add(source.url)
      seenTitles.add(titleKey)
      results.push(source)
    }

    // The shared request deadline bounds the whole research stage: page
    // fetches get only the remaining budget and expiry fails the request.
    if (deadline?.expired()) {
      throw new RequestDeadlineError(deadline.budgetMs)
    }

    if (config.researchFetchPages && config.researchPageFetchLimit > 0) {
      const pagesToFetch = results.slice(0, config.researchPageFetchLimit)
      const fetchedPages = await Promise.all(
        pagesToFetch.map((source) => fetchSourcePage(source, { signal, deadline }))
      )

      fetchedPages.forEach((source, index) => {
        results[index] = source
      })
    }

    if (deadline?.expired()) {
      throw new RequestDeadlineError(deadline.budgetMs)
    }

    return {
      query: normalizedQuery,
      totalResults: data.results.length,
      usableResults: results.length,
      results,
      fetchedAt: new Date().toISOString(),
    }
  } catch (error) {
    if (isAbortError(error) || signal?.aborted || isDeadlineError(error)) {
      throw error
    }

    console.error('SearXNG search error:', error.message)

    throw new Error(`Web search failed: ${error.message}`)
  }
}

export const extractCitationIds = (text) => {
  const citations = new Map()
  const citationPattern = /\[(\d+(?:\s*,\s*\d+)*)\]/g

  for (const match of String(text).matchAll(citationPattern)) {
    for (const rawId of match[1].split(',')) {
      const id = Number.parseInt(rawId.trim(), 10)

      if (Number.isInteger(id) && id > 0) {
        citations.set(id, (citations.get(id) || 0) + 1)
      }
    }
  }

  return citations
}

const normalizeFigure = (value) =>
  value.replace(/[$€£\s,]/g, '').replace(/%$/, '')

const figureVariants = (value) => {
  const normalized = normalizeFigure(value)
  const variants = new Set([normalized])

  if (/^\d+$/.test(normalized)) {
    const numeric = Number(normalized)
    variants.add(numeric.toString())

    if (numeric >= 1000) {
      variants.add(numeric.toLocaleString('en-US'))
    }
  }

  return [...variants].filter(Boolean)
}

const findUnsupportedFigures = (answer, sources) => {
  const sourceText = sources
    .map((source) =>
      [source.title, source.snippet, source.content]
        .filter(Boolean)
        .join(' ')
    )
    .join('\n')
    .toLowerCase()

  const figurePattern = /(?:[$€£]\s?\d[\d,]*(?:\.\d+)?|\b\d+(?:\.\d+)?%)/g
  const unsupported = new Set()

  for (const match of answer.matchAll(figurePattern)) {
    const figure = match[0]
    const isSupported = figureVariants(figure).some((variant) =>
      sourceText.includes(variant.toLowerCase())
    )

    if (!isSupported) {
      unsupported.add(figure)
    }

    if (unsupported.size >= 8) break
  }

  return [...unsupported]
}

export const validateResearchAnswer = (answer, sources = []) => {
  const validSourceIds = new Set(sources.map((source) => source.id))
  let removedCitationCount = 0
  let removedLinkCount = 0

  const withoutInvalidCitations = String(answer).replace(
    /\[(\d+(?:\s*,\s*\d+)*)\]/g,
    (match, idList) => {
      const ids = idList
        .split(',')
        .map((id) => Number.parseInt(id.trim(), 10))
        .filter((id) => validSourceIds.has(id))

      const requestedCount = idList.split(',').length
      removedCitationCount += requestedCount - ids.length

      if (ids.length === 0) return ''

      return `[${[...new Set(ids)].join(', ')}]`
    }
  )

  const sourceUrls = new Set(sources.map((source) => source.url))
  const markdownLinkPattern = /!?\[([^\]]*)\]\(([^)\s]+)(?:\s+"[^"]*")?\)/g

  const sanitizedAnswer = withoutInvalidCitations.replace(
    markdownLinkPattern,
    (match, label, href) => {
      let normalizedHref

      try {
        normalizedHref = normalizeUrl(href).href
      } catch {
        normalizedHref = href
      }

      if (sourceUrls.has(normalizedHref)) {
        return match
      }

      removedLinkCount += 1
      return label
    }
  )

  const citations = extractCitationIds(sanitizedAnswer)
  const citedSourceIds = [...citations.keys()]
    .filter((id) => validSourceIds.has(id))
    .sort((a, b) => a - b)

  const unsupportedFigures = findUnsupportedFigures(
    sanitizedAnswer,
    sources
  )

  const warnings = []

  if (citedSourceIds.length === 0) {
    warnings.push(
      'The generated report did not contain valid source citations.'
    )
  }

  if (removedCitationCount > 0) {
    warnings.push(
      `${removedCitationCount} invalid citation reference(s) were removed.`
    )
  }

  if (removedLinkCount > 0) {
    warnings.push(
      `${removedLinkCount} unsupported link(s) were converted to plain text.`
    )
  }

  if (unsupportedFigures.length > 0) {
    warnings.push(
      `These figures could not be matched directly to retrieved source text and should be independently verified: ${unsupportedFigures.join(', ')}.`
    )
  }

  return {
    content: sanitizedAnswer.trim(),
    citedSourceIds,
    removedCitationCount,
    removedLinkCount,
    unsupportedFigures,
    warnings,
    hasCitations: citedSourceIds.length > 0,
  }
}

export const formatResearchSources = (sources = []) => {
  if (sources.length === 0) return ''

  const sourceList = sources
    .map((source) => {
      const details = [
        source.domain,
        source.publishedDate ? `published ${source.publishedDate}` : null,
        source.contentStatus === 'fetched' ? 'page text retrieved' : 'search snippet',
      ].filter(Boolean)

      return `${source.id}. [${source.title}](${source.url})${details.length ? ` — ${details.join(' · ')}` : ''}`
    })
    .join('\n')

  return `### Sources

${sourceList}

*Source text was retrieved from search results${sources.some((source) => source.contentStatus === 'fetched') ? ' and selected public webpages' : ''}. Snippets and extracted page text may be incomplete; independently verify important claims before relying on them.*`
}

export const formatResearchVerification = (verification = {}, researchContext = {}) => {
  const lines = [
    '### Research Verification',
    '',
    `- Search query: ${researchContext.query || 'Unavailable'}`,
    `- Retrieved sources: ${researchContext.usableResults ?? researchContext.results?.length ?? 0}`,
    `- Cited sources: ${verification.citedSourceIds?.length || 0}`,
    `- Invalid citations removed: ${verification.removedCitationCount || 0}`,
    `- Unsupported links converted to text: ${verification.removedLinkCount || 0}`,
  ]

  if (verification.warnings?.length > 0) {
    lines.push('', 'Verification notes:')
    verification.warnings.forEach((warning) => lines.push(`- ${warning}`))
  } else {
    lines.push('', 'No citation or link integrity issues were detected.')
  }

  return lines.join('\n')
}
