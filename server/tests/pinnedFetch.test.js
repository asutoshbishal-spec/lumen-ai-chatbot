import test from 'node:test'
import assert from 'node:assert/strict'
import http from 'node:http'

const {
  createPinnedLookup,
  resolvePublicHttpTarget,
  fetchPublicHttpUrl,
  isPrivateIp,
} = await import('../src/utils/pinnedFetch.js')

const PUBLIC_V4 = { address: '93.184.216.34', family: 4 }
const PUBLIC_V6 = { address: '2606:2800:220:1:248:1893:25c8:1946', family: 6 }
const PRIVATE_V4 = { address: '10.0.0.8', family: 4 }

const callLookup = (lookup, hostname, options) =>
  new Promise((resolve, reject) => {
    lookup(hostname, options, (error, address, family) => {
      if (error) reject(error)
      else resolve({ address, family })
    })
  })

const callLookupAll = (lookup, hostname, options) =>
  new Promise((resolve, reject) => {
    lookup(hostname, options, (error, addresses) => {
      if (error) reject(error)
      else resolve(addresses)
    })
  })

// 1. Pinned lookup always returns the validated addresses
test('createPinnedLookup returns only the pinned addresses', async () => {
  const lookup = createPinnedLookup([PUBLIC_V4, PUBLIC_V6])

  const single = await callLookup(lookup, 'rebind.attacker.test', {})
  assert.equal(single.address, PUBLIC_V4.address)
  assert.equal(single.family, 4)

  const all = await callLookupAll(lookup, 'rebind.attacker.test', { all: true })
  assert.deepEqual(
    all.map(({ address }) => address),
    [PUBLIC_V4.address, PUBLIC_V6.address]
  )
})

// 2. Pinned lookup honours the family hint used by Happy Eyeballs
test('createPinnedLookup filters by requested address family', async () => {
  const lookup = createPinnedLookup([PUBLIC_V4, PUBLIC_V6])

  const v6 = await callLookup(lookup, 'example.com', { family: 6 })
  assert.equal(v6.address, PUBLIC_V6.address)
  assert.equal(v6.family, 6)

  const v4All = await callLookupAll(lookup, 'example.com', {
    all: true,
    family: 4,
  })
  assert.deepEqual(
    v4All.map(({ address }) => address),
    [PUBLIC_V4.address]
  )
})

// 3. Pinned lookup supports the two-argument callback signature
test('createPinnedLookup supports lookup(hostname, callback)', async () => {
  const lookup = createPinnedLookup([PUBLIC_V4])

  const result = await new Promise((resolve, reject) => {
    lookup('example.com', (error, address, family) => {
      if (error) reject(error)
      else resolve({ address, family })
    })
  })

  assert.equal(result.address, PUBLIC_V4.address)
})

// 4. Empty pinned set fails closed
test('createPinnedLookup fails closed with no addresses', async () => {
  const lookup = createPinnedLookup([])

  await assert.rejects(
    callLookup(lookup, 'example.com', {}),
    (error) => error.code === 'ENOTFOUND'
  )
})

// 5. URL validation: private and reserved IP literals are rejected
test('resolvePublicHttpTarget rejects private IP literals', async () => {
  for (const url of [
    'http://127.0.0.1/admin',
    'http://10.1.2.3/internal',
    'http://[::1]/loopback',
    'http://[::ffff:7f00:1]/mapped',
    'http://192.88.99.1/reserved',
    'http://169.254.169.254/latest/meta-data',
  ]) {
    assert.equal(await resolvePublicHttpTarget(url), null, url)
  }
})

// 6. URL validation: blocked hostnames never reach DNS
test('resolvePublicHttpTarget rejects blocked hostnames without DNS', async () => {
  let dnsCalls = 0
  const dnsLookup = async () => {
    dnsCalls += 1
    return [PUBLIC_V4]
  }

  for (const url of [
    'http://localhost/x',
    'http://api.localhost/x',
    'http://printer.local/x',
    'http://service.internal/x',
    'http://router.home.arpa/x',
  ]) {
    assert.equal(
      await resolvePublicHttpTarget(url, { dnsLookup }),
      null,
      url
    )
  }

  assert.equal(dnsCalls, 0)
})

// 7. URL validation: credentials and non-http protocols are rejected
test('resolvePublicHttpTarget rejects credentials and bad protocols', async () => {
  assert.equal(await resolvePublicHttpTarget('http://user:pass@example.com/'), null)
  assert.equal(await resolvePublicHttpTarget('ftp://example.com/file'), null)
  assert.equal(await resolvePublicHttpTarget('file:///etc/passwd'), null)
  assert.equal(await resolvePublicHttpTarget('not a url'), null)
})

// 8. Mixed public/private DNS responses fail closed (rebinding vector)
test('resolvePublicHttpTarget rejects mixed public/private DNS answers', async () => {
  const target = await resolvePublicHttpTarget('http://sneaky.example/', {
    dnsLookup: async () => [PUBLIC_V4, PRIVATE_V4],
  })

  assert.equal(target, null)
})

// 9. DNS lookup failures fail closed
test('resolvePublicHttpTarget rejects DNS failures and empty answers', async () => {
  const failing = await resolvePublicHttpTarget('http://down.example/', {
    dnsLookup: async () => {
      throw new Error('ENOTFOUND')
    },
  })
  assert.equal(failing, null)

  const empty = await resolvePublicHttpTarget('http://empty.example/', {
    dnsLookup: async () => [],
  })
  assert.equal(empty, null)
})

// 10. DNS is resolved exactly once per validation (no check/connect gap)
test('resolvePublicHttpTarget resolves DNS exactly once', async () => {
  let dnsCalls = 0

  const target = await resolvePublicHttpTarget('http://example.com/', {
    dnsLookup: async () => {
      dnsCalls += 1
      return [PUBLIC_V4, PUBLIC_V6]
    },
  })

  assert.ok(target)
  assert.equal(dnsCalls, 1)
  assert.deepEqual(
    target.addresses.map(({ address }) => address),
    [PUBLIC_V4.address, PUBLIC_V6.address]
  )
  assert.equal(target.isIpLiteral, false)
})

// 11. End-to-end: undici connects to the pinned IP, not a fresh DNS answer
test('pinned dispatcher connects to the validated address only', async () => {
  const server = http.createServer((req, res) => {
    res.writeHead(200, { 'Content-Type': 'text/plain' })
    res.end('pinned-ok')
  })

  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve))
  const { port } = server.address()

  try {
    // 'pinned.test' does not exist in DNS; only the pinned lookup can
    // resolve it, proving the connector uses our addresses exclusively.
    const { Agent, fetch: undiciFetch } = await import('undici')
    const agent = new Agent({
      connect: {
        lookup: createPinnedLookup([{ address: '127.0.0.1', family: 4 }]),
      },
    })

    try {
      const response = await undiciFetch(
        `http://pinned.test:${port}/article`,
        { dispatcher: agent }
      )

      assert.equal(response.status, 200)
      assert.equal(await response.text(), 'pinned-ok')
    } finally {
      await agent.close()
    }
  } finally {
    await new Promise((resolve) => server.close(resolve))
  }
})

// 12. fetchPublicHttpUrl returns null for private targets without fetching
test('fetchPublicHttpUrl blocks private IPs before any request', async () => {
  const originalFetch = globalThis.fetch
  let fetchCalls = 0
  globalThis.fetch = async () => {
    fetchCalls += 1
    throw new Error('must not be called')
  }

  try {
    const response = await fetchPublicHttpUrl('http://127.0.0.1:9/x', {
      timeoutMs: 1000,
    })

    assert.equal(response, null)
    assert.equal(fetchCalls, 0)
  } finally {
    globalThis.fetch = originalFetch
  }
})

// 13. fetchPublicHttpUrl passes a pinned dispatcher for hostnames
test('fetchPublicHttpUrl uses a pinned dispatcher for DNS names', async () => {
  const seen = []
  const fetchImpl = async (url, options = {}) => {
    seen.push({ url: String(url), options })
    return new Response('ok', {
      status: 200,
      headers: { 'Content-Type': 'text/plain' },
    })
  }

  const response = await fetchPublicHttpUrl('http://example.com/page', {
    timeoutMs: 1000,
    dnsLookup: async () => [PUBLIC_V4],
    fetchImpl,
  })

  assert.ok(response)
  assert.equal(seen.length, 1)
  assert.equal(seen[0].url, 'http://example.com/page')
  assert.ok(seen[0].options.dispatcher, 'expected a pinned dispatcher')

  // Consume the body so the timed wrapper cleans up and closes the agent.
  await response.text()
})

// 14. isPrivateIp classification sanity checks
test('isPrivateIp classifies special-purpose ranges', () => {
  assert.equal(isPrivateIp('127.0.0.1'), true)
  assert.equal(isPrivateIp('10.0.0.1'), true)
  assert.equal(isPrivateIp('192.168.1.1'), true)
  assert.equal(isPrivateIp('169.254.169.254'), true)
  assert.equal(isPrivateIp('::1'), true)
  assert.equal(isPrivateIp('::ffff:127.0.0.1'), true)
  assert.equal(isPrivateIp('not-an-ip'), true)
  assert.equal(isPrivateIp('93.184.216.34'), false)
  assert.equal(isPrivateIp('8.8.8.8'), false)
})
