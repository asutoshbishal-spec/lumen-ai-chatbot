import dns from 'node:dns/promises'
import net from 'node:net'
import ipaddr from 'ipaddr.js'
import { Agent, fetch as undiciFetch } from 'undici'
import { fetchWithTimeout } from './fetch.js'

export const isPrivateIp = (ip) => {
  try {
    const address = ipaddr.process(ip)

    // Only globally routable unicast addresses are allowed.
    // Reject private, loopback, link-local, reserved,
    // multicast, and other special-purpose address ranges.
    return address.range() !== 'unicast'
  } catch {
    // Fail closed when an address cannot be parsed.
    return true
  }
}

export const isBlockedHostname = (hostname) => {
  const normalized = hostname.toLowerCase().replace(/^\[|\]$/g, '')

  return (
    normalized === 'localhost' ||
    normalized.endsWith('.localhost') ||
    normalized.endsWith('.local') ||
    normalized.endsWith('.internal') ||
    normalized.endsWith('.home.arpa')
  )
}

const toAddressEntry = ({ address, family }) => ({
  address,
  family: family || net.isIP(address) || 0,
})

// Returns a dns.lookup()-compatible function that always answers with the
// addresses that were validated beforehand. Because the connector never
// performs its own resolution, a hostname cannot return a different
// (e.g. private) address between validation and connection — DNS rebinding.
export const createPinnedLookup = (addresses) => {
  const entries = addresses.map(toAddressEntry)

  return (hostname, options, callback) => {
    if (typeof options === 'function') {
      callback = options
      options = {}
    }

    try {
      if (entries.length === 0) {
        const error = new Error(`No pinned addresses for ${hostname}`)
        error.code = 'ENOTFOUND'
        callback(error)
        return
      }

      let candidates = entries
      const family = options?.family

      if (family === 4 || family === 6) {
        const matching = entries.filter((entry) => entry.family === family)
        if (matching.length > 0) candidates = matching
      }

      if (options?.all) {
        callback(
          null,
          candidates.map(({ address, family: entryFamily }) => ({
            address,
            family: entryFamily,
          }))
        )
      } else {
        const first = candidates[0]
        callback(null, first.address, first.family)
      }
    } catch (error) {
      callback(error)
    }
  }
}

// Resolves a URL once and validates every resulting address. Returns
// { url, addresses, isIpLiteral } or null when the URL must not be fetched.
// dnsLookup is injectable for tests; it must match dns.lookup(host, opts).
export const resolvePublicHttpTarget = async (url, { dnsLookup } = {}) => {
  let parsed

  try {
    parsed = new URL(url)
  } catch {
    return null
  }

  if (!['http:', 'https:'].includes(parsed.protocol)) return null
  if (parsed.username || parsed.password) return null

  const hostname = parsed.hostname.replace(/^\[|\]$/g, '')

  if (isBlockedHostname(hostname)) return null

  const ipFamily = net.isIP(hostname)

  if (ipFamily !== 0) {
    return isPrivateIp(hostname)
      ? null
      : {
          url: parsed,
          addresses: [{ address: hostname, family: ipFamily }],
          isIpLiteral: true,
        }
  }

  const lookup = dnsLookup || ((host, options) => dns.lookup(host, options))

  let records

  try {
    records = await lookup(hostname, { all: true, verbatim: true })
  } catch {
    return null
  }

  if (!Array.isArray(records) || records.length === 0) return null

  const addresses = records.map(toAddressEntry)

  if (addresses.some(({ address }) => !address || isPrivateIp(address))) {
    return null
  }

  return { url: parsed, addresses, isIpLiteral: false }
}

// Fetches a public http(s) URL with DNS pinning: the addresses validated by
// resolvePublicHttpTarget are the only addresses the socket may connect to.
// Returns null when the URL fails validation; throws on network/timeout
// errors. For IP literals no DNS is involved, so no pinning is needed.
export const fetchPublicHttpUrl = async (url, options = {}) => {
  const { dnsLookup, fetchImpl, ...fetchOptions } = options
  const target = await resolvePublicHttpTarget(url, { dnsLookup })

  if (!target) return null

  if (target.isIpLiteral) {
    return fetchWithTimeout(target.url, fetchOptions)
  }

  const agent = new Agent({
    connect: { lookup: createPinnedLookup(target.addresses) },
  })

  let closed = false
  const closeAgent = () => {
    if (closed) return
    closed = true
    void agent.close().catch(() => {})
  }

  try {
    return await fetchWithTimeout(target.url, {
      ...fetchOptions,
      // The npm undici dispatcher is not compatible with Node's bundled
      // global fetch, so pinned requests go through undici's own fetch.
      fetchImpl: fetchImpl ?? undiciFetch,
      dispatcher: agent,
      onCleanup: closeAgent,
    })
  } catch (error) {
    closeAgent()
    throw error
  }
}
