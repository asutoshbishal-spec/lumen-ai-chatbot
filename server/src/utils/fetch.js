
export const createTimedSignal = (parentSignal, timeoutMs) => {
  const controller = new AbortController()
  let timedOut = false

  const timeout = setTimeout(() => {
    timedOut = true
    controller.abort()
  }, timeoutMs)

  const abortFromParent = () => controller.abort()

  if (parentSignal) {
    if (parentSignal.aborted) {
      controller.abort()
    } else {
      parentSignal.addEventListener('abort', abortFromParent, {
        once: true,
      })
    }
  }

  return {
    signal: controller.signal,
    didTimeout: () => timedOut,
    cleanup: () => {
      clearTimeout(timeout)
      parentSignal?.removeEventListener('abort', abortFromParent)
    },
  }
}

const createTimeoutError = () => {
  const error = new Error('Request timed out')
  error.name = 'TimeoutError'
  return error
}

export const fetchWithTimeout = async (url, options = {}) => {
  const {
    signal,
    timeoutMs = 10000,
    onCleanup,
    fetchImpl = fetch,
    ...fetchOptions
  } = options
  const timed = createTimedSignal(signal, timeoutMs)

  let settled = false
  const cleanup = () => {
    if (settled) return
    settled = true
    timed.cleanup()
    onCleanup?.()
  }

  try {
    const response = await fetchImpl(url, {
      ...fetchOptions,
      signal: timed.signal,
    })

    // There is no response body to consume.
    if (!response.body) {
      cleanup()
      return response
    }

    // Keep the timer active until the original response body is consumed.
    const reader = response.body.getReader()

    const timedBody = new ReadableStream({
      async pull(controller) {
        try {
          const { done, value } = await reader.read()

          if (done) {
            cleanup()
            controller.close()
            return
          }

          controller.enqueue(value)
        } catch (error) {
          cleanup()

          if (timed.didTimeout() && !signal?.aborted) {
            controller.error(createTimeoutError())
          } else {
            controller.error(error)
          }
        }
      },

      async cancel(reason) {
        try {
          await reader.cancel(reason)
        } finally {
          cleanup()
        }
      },
    })

    // Preserve the response properties used by our existing services.
    // Headers are re-created because a dispatcher fetch may return a
    // Headers implementation from a different undici version.
    return new Response(timedBody, {
      status: response.status,
      statusText: response.statusText,
      headers: new Headers(response.headers),
    })
  } catch (error) {
    cleanup()

    if (timed.didTimeout() && !signal?.aborted) {
      throw createTimeoutError()
    }

    throw error
  }
}
