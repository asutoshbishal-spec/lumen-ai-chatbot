
import test from 'node:test'
import assert from 'node:assert/strict'
import { fetchWithTimeout } from '../src/utils/fetch.js'

const originalFetch = globalThis.fetch

test.after(() => {
  globalThis.fetch = originalFetch
})

test('fetchWithTimeout keeps timeout active while reading the response body', async () => {
  globalThis.fetch = async (_url, options = {}) => {
    const body = new ReadableStream({
      start(controller) {
        const bodyTimer = setTimeout(() => {
          controller.enqueue(
            new TextEncoder().encode('Late response body')
          )
          controller.close()
        }, 100)

        const handleAbort = () => {
          clearTimeout(bodyTimer)
          controller.error(
            new DOMException('Request aborted', 'AbortError')
          )
        }

        if (options.signal?.aborted) {
          handleAbort()
        } else {
          options.signal?.addEventListener(
            'abort',
            handleAbort,
            { once: true }
          )
        }
      },
    })

    return new Response(body, {
      status: 200,
      headers: {
        'Content-Type': 'text/plain',
      },
    })
  }

  const response = await fetchWithTimeout(
    'https://example.test',
    { timeoutMs: 20 }
  )

  await assert.rejects(
    response.text(),
    (error) => error.name === 'TimeoutError'
  )
})


test('fetchWithTimeout preserves parent cancellation while reading the response body', async () => {
  globalThis.fetch = async (_url, options = {}) => {
    const body = new ReadableStream({
      start(controller) {
        const abortRequest = () => {
          controller.error(
            new DOMException('Request aborted', 'AbortError')
          )
        }

        if (options.signal?.aborted) {
          abortRequest()
        } else {
          options.signal?.addEventListener(
            'abort',
            abortRequest,
            { once: true }
          )
        }
      },
    })

    return new Response(body, { status: 200 })
  }

  const parentController = new AbortController()

  const response = await fetchWithTimeout(
    'https://example.test',
    {
      signal: parentController.signal,
      timeoutMs: 5000,
    }
  )

  const bodyPromise = response.text()

  parentController.abort()

  await assert.rejects(
    bodyPromise,
    (error) => error.name === 'AbortError'
  )
})
