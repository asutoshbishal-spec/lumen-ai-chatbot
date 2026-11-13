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

const router = express.Router()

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
      const conversationId = validateUuidParam(
        req.params.conversationId,
        'conversationId'
      )
      const { content, weatherLocation } = validateMessageBody(req.body)

      // Verify the conversation belongs to the user
      const { data: conversation, error: convError } = await supabase
        .from('conversations')
        .select('id, title, mode')
        .eq('id', conversationId)
        .eq('user_id', req.user.id)
        .single()

      if (convError || !conversation) {
        return res.status(404).json({ error: 'Conversation not found' })
      }

      // Save user message
      const { error: userError } = await supabase
        .from('messages')
        .insert([
          {
            conversation_id: conversationId,
            role: 'user',
            content,
          },
        ])

      if (userError) throw userError

      // Update conversation title if it's still "New Chat"
      if (conversation.title === 'New Chat') {
        const truncatedTitle =
          content.length > 50 ? `${content.substring(0, 50)}...` : content

        await supabase
          .from('conversations')
          .update({ title: truncatedTitle })
          .eq('id', conversationId)
      }

      // Get conversation history for context
      const { data: history, error: historyError } = await supabase
        .from('messages')
        .select('role, content')
        .eq('conversation_id', conversationId)
        .order('created_at', { ascending: true })

      if (historyError) throw historyError

      // Weather data is fetched server-side so clients cannot inject prompt
      // instructions through a fabricated weatherContext payload.
      let weatherContext = null

      if (WEATHER_QUESTION_REGEX.test(content) && weatherLocation) {
        try {
          const weatherData = await getWeather(
            weatherLocation.latitude,
            weatherLocation.longitude,
            { signal: controller.signal }
          )

          if (!controller.signal.aborted) {
            weatherContext = buildWeatherContext(weatherLocation, weatherData)
          }
        } catch (weatherError) {
          if (controller.signal.aborted) return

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
          })
        } catch (searchError) {
          if (controller.signal.aborted) return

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
            researchContext
          )
        }
      } else {
        // Normal chat and reasoning conversations use Ollama directly
        aiResponse = await generateAIResponse(
          history || [],
          weatherContext,
          controller.signal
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
      const { data: assistantMessage, error: assistantError } = await supabase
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

      if (assistantError) throw assistantError

      if (!controller.signal.aborted && !res.destroyed) {
        res.status(201).json(assistantMessage)
      }
    } catch (error) {
      sendRouteError(res, error, 'Chat route error')
    } finally {
      cleanup()
    }
  }
)

export default router
