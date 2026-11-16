import express from 'express'
import { requireAuth } from '../middleware/requireAuth.js'
import { messageLimiter } from '../middleware/rateLimit.js'
import { supabase } from '../services/supabase.js'
import { generateAIResponse } from '../services/aiService.js'
import {
  searchWeb,
  validateResearchAnswer,
  formatResearchSources,
  formatResearchVerification,
} from '../services/researchService.js'
import { getWeather, buildWeatherContext } from '../services/weatherService.js'
import { sendRouteError } from '../utils/routeError.js'
import { validateMessageBody, validateUuidParam } from '../utils/validation.js'
import { config } from '../config.js'
import {
  createRequestDeadline,
  isDeadlineError,
  timeoutWithinDeadline,
  RequestDeadlineError,
  SupabaseOperationTimeoutError,
} from '../utils/deadline.js'
import { createTimedSignal } from '../utils/fetch.js'

const router = express.Router()

// Runs one PostgREST call bounded by both the per-operation cap and the
// remaining shared request budget, and propagates client cancellation into
// the fetch. postgrest-js resolves aborts as { error } instead of throwing,
// so a local timeout is translated back into an error: CHAT_REQUEST_BUDGET_
// EXCEEDED when the shared deadline genuinely expired, SUPABASE_OPERATION_
// TIMEOUT when only this operation's own cap fired. A client abort is never
// classified as a timeout.
const runBoundedQuery = async (deadline, signal, build) => {
  const timeoutMs = timeoutWithinDeadline(
    deadline,
    config.supabaseTimeoutMs
  )
  const timed = createTimedSignal(signal, timeoutMs)

  try {
    const result = await build(timed.signal)

    if (result?.error && timed.didTimeout() && !signal?.aborted) {
      if (deadline?.expired()) {
        throw new RequestDeadlineError(deadline.budgetMs)
      }
      throw new SupabaseOperationTimeoutError(timeoutMs)
    }

    return result
  } finally {
    timed.cleanup()
  }
}

const WEATHER_QUESTION_REGEX =
  /\b(weather|temperature|temp|forecast|rain|raining|rainfall|snow|snowfall|humidity|wind|sunny|cloudy|thunderstorm)\b/i

// Send a message and get AI response
router.post(
  '/:conversationId/messages',
  requireAuth,
  messageLimiter,
  async (req, res) => {
    const controller = new AbortController()

    // Detect when the client disconnects or cancels the request
    const abortGeneration = () => {
      if (!res.writableEnded) {
        controller.abort()
      }
    }

    const cleanup = () => {
      req.off('aborted', abortGeneration)
      res.off('close', abortGeneration)
    }

    req.on('aborted', abortGeneration)
    res.on('close', abortGeneration)

    try {
      // One overall budget per chat request; every Ollama attempt and retry
      // delay shares it and nothing resets it.
      const deadline = createRequestDeadline(config.chatRequestBudgetMs)

      const conversationId = validateUuidParam(
        req.params.conversationId,
        'conversationId'
      )
      const { content, weatherLocation } = validateMessageBody(req.body)

      // Verify the conversation belongs to the user
      const { data: conversation, error: convError } = await runBoundedQuery(
        deadline,
        controller.signal,
        (querySignal) =>
          supabase
            .from('conversations')
            .select('id, title, mode')
            .eq('id', conversationId)
            .eq('user_id', req.user.id)
            .single()
            .abortSignal(querySignal)
      )

      if (convError || !conversation) {
        return res.status(404).json({ error: 'Conversation not found' })
      }

      // Save user message
      const { error: userError } = await runBoundedQuery(
        deadline,
        controller.signal,
        (querySignal) =>
          supabase
            .from('messages')
            .insert([
              {
                conversation_id: conversationId,
                role: 'user',
                content,
              },
            ])
            .abortSignal(querySignal)
      )

      if (userError) throw userError

      // Update conversation title if it's still "New Chat"
      if (conversation.title === 'New Chat') {
        const truncatedTitle =
          content.length > 50 ? `${content.substring(0, 50)}...` : content

        await runBoundedQuery(deadline, controller.signal, (querySignal) =>
          supabase
            .from('conversations')
            .update({ title: truncatedTitle })
            .eq('id', conversationId)
            .abortSignal(querySignal)
        )
      }

      // Get conversation history for context
      const { data: history, error: historyError } = await runBoundedQuery(
        deadline,
        controller.signal,
        (querySignal) =>
          supabase
            .from('messages')
            .select('role, content')
            .eq('conversation_id', conversationId)
            .order('created_at', { ascending: true })
            .abortSignal(querySignal)
      )

      if (historyError) throw historyError

      // Weather data is fetched server-side so clients cannot inject prompt
      // instructions through a fabricated weatherContext payload.
      let weatherContext = null

      if (WEATHER_QUESTION_REGEX.test(content) && weatherLocation) {
        try {
          const weatherData = await getWeather(
            weatherLocation.latitude,
            weatherLocation.longitude,
            { signal: controller.signal, deadline }
          )

          if (!controller.signal.aborted) {
            weatherContext = buildWeatherContext(weatherLocation, weatherData)
          }
        } catch (weatherError) {
          if (controller.signal.aborted) return
          if (isDeadlineError(weatherError)) throw weatherError

          console.error('Weather context fetch failed:', weatherError.message)
        }
      }

      // Generate AI response with cancellation support
      let researchContext = null
      let aiResponse

      if (conversation.mode === 'deep-research') {
        try {
          researchContext = await searchWeb(content, {
            signal: controller.signal,
            limit: 5,
            deadline,
          })
        } catch (searchError) {
          if (controller.signal.aborted) return
          if (isDeadlineError(searchError)) throw searchError

          if (
            searchError.message.includes('Research query') ||
            searchError.message.includes('valid research query')
          ) {
            return res.status(400).json({ error: searchError.message })
          }

          if (!searchError.message.startsWith('Web search failed')) {
            throw searchError
          }

          console.error('Deep research search failed:', searchError)
          return res.status(503).json({
            error:
              'Deep Research search is unavailable. Start SearXNG with `docker compose -f infra/searxng/docker-compose.yml up -d`, enable JSON output, and try again.',
            code: 'RESEARCH_UNAVAILABLE',
          })
        }

        if (controller.signal.aborted) return

        if (researchContext.results.length === 0) {
          aiResponse =
            'I could not find usable web search results for this topic. Please try a more specific research question.'
        } else {
          aiResponse = await generateAIResponse(
            history || [],
            weatherContext,
            controller.signal,
            researchContext,
            deadline
          )
        }
      } else {
        // Normal chat and reasoning conversations use Ollama directly
        aiResponse = await generateAIResponse(
          history || [],
          weatherContext,
          controller.signal,
          null,
          deadline
        )
      }

      // Do not save an AI response after cancellation
      if (controller.signal.aborted || res.destroyed) return

      let assistantContent = aiResponse
      let researchVerification = null

      if (researchContext?.results?.length > 0) {
        researchVerification = validateResearchAnswer(
          aiResponse,
          researchContext.results
        )

        assistantContent =
          researchVerification.content ||
          'The research response was empty after citation validation.'

        assistantContent += `

---

${formatResearchSources(researchContext.results)}

---

${formatResearchVerification(researchVerification, researchContext)}
`
      }

      // Save AI response
      const { data: assistantMessage, error: assistantError } =
        await runBoundedQuery(deadline, controller.signal, (querySignal) =>
          supabase
            .from('messages')
            .insert([
              {
                conversation_id: conversationId,
                role: 'assistant',
                content: assistantContent,
              },
            ])
            .select()
            .single()
            .abortSignal(querySignal)
        )

      if (assistantError) throw assistantError

      // A cancellation that raced with persistence must not leave a partial
      // assistant answer stored as a completed response. Scope the delete to
      // this conversation and never fail the request because cleanup failed.
      if (controller.signal.aborted || res.destroyed) {
        if (assistantMessage?.id) {
          try {
            // Cleanup is best-effort: it must not share the (likely expired)
            // request budget or the cancelled client signal, but it still
            // gets its own per-operation timeout.
            const { error: deleteError } = await runBoundedQuery(
              null,
              null,
              (querySignal) =>
                supabase
                  .from('messages')
                  .delete()
                  .eq('id', assistantMessage.id)
                  .eq('conversation_id', conversationId)
                  .abortSignal(querySignal)
            )

            if (deleteError) {
              console.error(
                'Failed to remove assistant message after cancellation:',
                deleteError
              )
            }
          } catch (cleanupError) {
            console.error(
              'Failed to remove assistant message after cancellation:',
              cleanupError
            )
          }
        }
        return
      }

      res.status(201).json(assistantMessage)
    } catch (error) {
      sendRouteError(res, error, 'Chat route error')
    } finally {
      cleanup()
    }
  }
)

export default router
