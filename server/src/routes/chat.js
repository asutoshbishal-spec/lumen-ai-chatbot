
import express from 'express'
import { requireAuth } from '../middleware/requireAuth.js'
import { supabase } from '../services/supabase.js'
import { generateAIResponse } from '../services/aiService.js'

const router = express.Router()

// Send a message and get AI response
router.post('/:conversationId/messages', requireAuth, async (req, res) => {
  const controller = new AbortController()

  // Detect when the client disconnects or cancels the request
  const abortGeneration = () => {
    if (!res.writableEnded) {
      controller.abort()
    }
  }

  req.on('aborted', abortGeneration)
  res.on('close', abortGeneration)

  try {
    const { conversationId } = req.params
    const { content, weatherContext } = req.body

    // Verify the conversation belongs to the user
    const { data: conversation, error: convError } = await supabase
      .from('conversations')
      .select('*')
      .eq('id', conversationId)
      .eq('user_id', req.user.id)
      .single()

    if (convError || !conversation) {
      return res.status(404).json({ error: 'Conversation not found' })
    }

    // Save user message
    const { data: userMessage, error: userError } = await supabase
      .from('messages')
      .insert([
        {
          conversation_id: conversationId,
          role: 'user',
          content,
        },
      ])
      .select()
      .single()

    if (userError) throw userError

    // Update conversation title if it's still "New Chat"
    if (conversation.title === 'New Chat') {
      const truncatedTitle = content.length > 50
        ? content.substring(0, 50) + '...'
        : content

      await supabase
        .from('conversations')
        .update({ title: truncatedTitle })
        .eq('id', conversationId)
    }

    // Get conversation history for context
    const { data: history } = await supabase
      .from('messages')
      .select('role, content')
      .eq('conversation_id', conversationId)
      .order('created_at', { ascending: true })

    // Generate AI response with cancellation support
    const aiResponse = await generateAIResponse(
      history || [],
      weatherContext || null,
      controller.signal
    )

    // Do not save an AI response after cancellation
    if (controller.signal.aborted || res.destroyed) return

    // Save AI response
    const { data: assistantMessage, error: assistantError } = await supabase
      .from('messages')
      .insert([
        {
          conversation_id: conversationId,
          role: 'assistant',
          content: aiResponse,
        },
      ])
      .select()
      .single()

    if (assistantError) throw assistantError

    if (!controller.signal.aborted && !res.destroyed) {
      res.status(201).json(assistantMessage)
    }
  } catch (error) {
    // Handle cancellation separately from regular errors
    if (controller.signal.aborted || error.name === 'AbortError') {
      console.log('AI generation cancelled by user.')
      return
    }

    console.error('Chat route error:', error)

    if (!res.headersSent && !res.destroyed) {
      res.status(500).json({ error: error.message })
    }
  }
})

export default router
