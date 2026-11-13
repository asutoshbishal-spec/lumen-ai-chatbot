import express from 'express'
import { requireAuth } from '../middleware/requireAuth.js'
import { supabase } from '../services/supabase.js'
import { sendRouteError } from '../utils/routeError.js'
import {
  validateConversationBody,
  validateUuidParam,
} from '../utils/validation.js'

const router = express.Router()

// Get all conversations for the authenticated user
router.get('/', requireAuth, async (req, res) => {
  try {
    const { data, error } = await supabase
      .from('conversations')
      .select('*')
      .eq('user_id', req.user.id)
      .order('created_at', { ascending: false })

    if (error) throw error

    res.json(data)
  } catch (error) {
    sendRouteError(res, error)
  }
})

// Create a new conversation
router.post('/', requireAuth, async (req, res) => {
  try {
    const { title, mode } = validateConversationBody(req.body)

    const { data, error } = await supabase
      .from('conversations')
      .insert([
        {
          user_id: req.user.id,
          title,
          mode,
        },
      ])
      .select()
      .single()

    if (error) throw error

    res.status(201).json(data)
  } catch (error) {
    sendRouteError(res, error)
  }
})

// Get messages for a specific conversation
router.get('/:conversationId/messages', requireAuth, async (req, res) => {
  try {
    const conversationId = validateUuidParam(
      req.params.conversationId,
      'conversationId'
    )

    // Verify the conversation belongs to the user
    const { data: conversation, error: convError } = await supabase
      .from('conversations')
      .select('id')
      .eq('id', conversationId)
      .eq('user_id', req.user.id)
      .single()

    if (convError || !conversation) {
      return res.status(404).json({ error: 'Conversation not found' })
    }

    const { data, error } = await supabase
      .from('messages')
      .select('*')
      .eq('conversation_id', conversationId)
      .order('created_at', { ascending: true })

    if (error) throw error

    res.json(data)
  } catch (error) {
    sendRouteError(res, error)
  }
})

// Update all "New Chat" conversation titles with first message content
router.post('/update-titles', requireAuth, async (req, res) => {
  try {
    // Get all conversations with "New Chat" title for this user
    const { data: conversations, error: convError } = await supabase
      .from('conversations')
      .select('id, title')
      .eq('user_id', req.user.id)
      .eq('title', 'New Chat')

    if (convError) throw convError

    let updatedCount = 0

    for (const conversation of conversations) {
      // Get the first user message for this conversation
      const { data: messages, error: msgError } = await supabase
        .from('messages')
        .select('content')
        .eq('conversation_id', conversation.id)
        .eq('role', 'user')
        .order('created_at', { ascending: true })
        .limit(1)

      if (msgError) continue

      if (messages && messages.length > 0) {
        const firstMessage = messages[0].content
        const truncatedTitle = firstMessage.length > 50
          ? firstMessage.substring(0, 50) + '...'
          : firstMessage

        // Update the conversation title
        const { error: updateError } = await supabase
          .from('conversations')
          .update({ title: truncatedTitle })
          .eq('id', conversation.id)

        if (!updateError) {
          updatedCount++
        }
      }
    }

    res.json({ message: `Updated ${updatedCount} conversation titles` })
  } catch (error) {
    sendRouteError(res, error)
  }
})

// Delete a conversation
router.delete('/:conversationId', requireAuth, async (req, res) => {
  try {
    const conversationId = validateUuidParam(
      req.params.conversationId,
      'conversationId'
    )

    // Verify the conversation belongs to the user
    const { data: conversation, error: convError } = await supabase
      .from('conversations')
      .select('id')
      .eq('id', conversationId)
      .eq('user_id', req.user.id)
      .single()

    if (convError || !conversation) {
      return res.status(404).json({ error: 'Conversation not found' })
    }

    // Delete the conversation (messages will be deleted due to CASCADE)
    const { error } = await supabase
      .from('conversations')
      .delete()
      .eq('id', conversationId)

    if (error) throw error

    res.json({ message: 'Conversation deleted successfully' })
  } catch (error) {
    sendRouteError(res, error)
  }
})

export default router
