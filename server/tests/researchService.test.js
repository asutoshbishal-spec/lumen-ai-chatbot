
import test from 'node:test'
import assert from 'node:assert/strict'

process.env.RESEARCH_FETCH_PAGES = 'false'

const {
  searchWeb,
  validateResearchAnswer,
  extractCitationIds,
  formatResearchSources,
} = await import('../src/services/researchService.js')

const originalFetch = globalThis.fetch

test.after(() => {
  globalThis.fetch = originalFetch
})

// 1. Search normalization, deduplication and unsafe URL filtering
test('searchWeb normalizes, deduplicates, and filters SearXNG results', async () => {
  globalThis.fetch = async (url) => {
    assert.match(String(url), /\/search\?/)

    return new Response(
      JSON.stringify({
        results: [
          {
            title: 'First result',
            url: 'https://example.com/a?utm_source=test#section',
            content: 'Useful snippet',
            engine: 'google',
            publishedDate: '2026-01-01',
          },
          {
            title: 'Duplicate normalized URL',
            url: 'https://example.com/a',
            content: 'Duplicate',
            engine: 'bing',
          },
          {
            title: 'Unsafe URL',
            url: 'javascript:alert(1)',
            content: 'Blocked',
          },
          {
            title: 'Second result',
            url: 'https://example.org/b',
            content: 'Another snippet',
            engine: 'duckduckgo',
          },
        ],
      }),
      {
        status: 200,
        headers: {
          'Content-Type': 'application/json',
        },
      }
    )
  }

  const result = await searchWeb('test query', { limit: 5 })

  assert.equal(result.query, 'test query')
  assert.equal(result.results.length, 2)
  assert.equal(result.results[0].id, 1)
  assert.equal(result.results[0].domain, 'example.com')
  assert.equal(result.results[0].publishedDate, '2026-01-01T00:00:00.000Z')
})

// 2. Citation validation and unsupported link removal
test('validateResearchAnswer removes invalid citations and unsupported links', () => {
  const sources = [
    { id: 1, title: 'Source A', url: 'https://example.com/a' },
    { id: 2, title: 'Source B', url: 'https://example.org/b' },
  ]

  const verification = validateResearchAnswer(
    'Supported claim [1]. Bad citation [3]. Mixed [1, 3]. Unsupported [link](https://evil.example). Growth was 42%.',
    sources
  )

  assert.deepEqual(verification.citedSourceIds, [1])
  assert.equal(verification.removedCitationCount, 2)
  assert.equal(verification.removedLinkCount, 1)
  assert.ok(verification.content.includes('Supported claim [1]'))
  assert.ok(!verification.content.includes('[3]'))
  assert.ok(!verification.content.includes('evil.example'))
  assert.deepEqual(verification.unsupportedFigures, ['42%'])
})

// 3. Citation extraction
test('extractCitationIds counts valid bracket citations', () => {
  const citations = extractCitationIds('Claim [1] and [2, 1].')

  assert.equal(citations.get(1), 2)
  assert.equal(citations.get(2), 1)
})

// 4. Research source formatting
test('formatResearchSources renders source metadata', () => {
  const markdown = formatResearchSources([
    {
      id: 1,
      title: 'Example',
      url: 'https://example.com',
      domain: 'example.com',
      publishedDate: '2026-01-01T00:00:00.000Z',
      contentStatus: 'fetched',
    },
  ])

  assert.match(markdown, /### Sources/)
  assert.match(markdown, /\[Example\]\(https:\/\/example\.com\)/)
  assert.match(markdown, /page text retrieved/)
})

// 5. Redirect protection
test('searchWeb blocks redirects to private network addresses', async () => {
  const { config } = await import('../src/config.js')

  const previousFetchPages = config.researchFetchPages
  const previousFetchLimit = config.researchPageFetchLimit

  const requests = []

  config.researchFetchPages = true
  config.researchPageFetchLimit = 1

  globalThis.fetch = async (url, options = {}) => {
    const requestUrl = String(url)

    requests.push({
      url: requestUrl,
      redirect: options.redirect,
    })

    if (requestUrl.includes('/search?')) {
      return new Response(
        JSON.stringify({
          results: [
            {
              title: 'Redirect security test',
              url: 'http://1.1.1.1/article',
              content: 'Example research snippet.',
            },
          ],
        }),
        {
          status: 200,
          headers: {
            'Content-Type': 'application/json',
          },
        }
      )
    }

    if (requestUrl === 'http://1.1.1.1/article') {
      return new Response(null, {
        status: 302,
        headers: {
          Location: 'http://127.0.0.1:3001/private',
        },
      })
    }

    throw new Error(`Unexpected request destination: ${requestUrl}`)
  }

  try {
    const result = await searchWeb('redirect security test', {
      limit: 1,
    })

    assert.equal(requests.length, 2)
    assert.equal(requests[1].redirect, 'manual')

    assert.equal(
      result.results[0].contentStatus,
      'blocked'
    )

    assert.match(
      result.results[0].contentError,
      /redirect/i
    )
  } finally {
    config.researchFetchPages = previousFetchPages
    config.researchPageFetchLimit = previousFetchLimit
  }
})

// 6. Hexadecimal IPv4-mapped IPv6 loopback protection
test('searchWeb blocks hexadecimal IPv4-mapped IPv6 loopback addresses', async () => {
  const { config } = await import('../src/config.js')

  const previousFetchPages = config.researchFetchPages
  const previousFetchLimit = config.researchPageFetchLimit

  const requests = []

  config.researchFetchPages = true
  config.researchPageFetchLimit = 1

  globalThis.fetch = async (url) => {
    const requestUrl = new URL(String(url))
    requests.push(requestUrl.href)

    if (requestUrl.pathname === '/search') {
      return new Response(
        JSON.stringify({
          results: [
            {
              title: 'IPv6 security test',
              url: 'http://[::ffff:7f00:1]/private',
              content: 'Security test snippet.',
            },
          ],
        }),
        {
          status: 200,
          headers: {
            'Content-Type': 'application/json',
          },
        }
      )
    }

    throw new Error('Private webpage must never be requested.')
  }

  try {
    const result = await searchWeb('IPv6 security test', {
      limit: 1,
    })

    assert.equal(
      requests.length,
      1,
      'The private webpage must be blocked before fetching.'
    )

    assert.equal(result.results[0].contentStatus, 'blocked')
  } finally {
    config.researchFetchPages = previousFetchPages
    config.researchPageFetchLimit = previousFetchLimit
  }
})

// 7. Reserved IPv4 address protection
test('searchWeb blocks reserved IPv4 addresses', async () => {
  const { config } = await import('../src/config.js')

  const previousFetchPages = config.researchFetchPages
  const previousFetchLimit = config.researchPageFetchLimit

  const requests = []

  config.researchFetchPages = true
  config.researchPageFetchLimit = 1

  globalThis.fetch = async (url) => {
    const requestUrl = new URL(String(url))
    requests.push(requestUrl.href)

    if (requestUrl.pathname === '/search') {
      return new Response(
        JSON.stringify({
          results: [
            {
              title: 'Reserved IPv4 security test',
              url: 'http://192.88.99.1/article',
              content: 'Reserved address test snippet.',
            },
          ],
        }),
        {
          status: 200,
          headers: {
            'Content-Type': 'application/json',
          },
        }
      )
    }

    return new Response(
      '<html><title>Unexpected page</title><body>Must not fetch.</body></html>',
      {
        status: 200,
        headers: {
          'Content-Type': 'text/html',
        },
      }
    )
  }

  try {
    const result = await searchWeb('reserved IPv4 security test', {
      limit: 1,
    })

    assert.equal(
      requests.length,
      1,
      'Reserved IPv4 webpage must be blocked before fetching.'
    )

    assert.equal(result.results[0].contentStatus, 'blocked')
  } finally {
    config.researchFetchPages = previousFetchPages
    config.researchPageFetchLimit = previousFetchLimit
  }
})
