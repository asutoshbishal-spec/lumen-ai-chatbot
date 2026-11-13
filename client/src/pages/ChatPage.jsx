import { useState, useEffect, useRef } from 'react'
import ChatSidebar from '../components/ChatSidebar'
import ChatWindow from '../components/ChatWindow'
import MessageInput from '../components/MessageInput'
import { getConversations, createConversation, getMessages, sendMessage, updateConversationTitles, deleteConversation } from '../services/chatApi'
import { useAuth } from '../contexts/AuthContext'
import { getCurrentLocation, searchCity } from '../services/locationService'


const isWeatherQuestion = (message) => {
  return /\b(weather|temperature|temp|forecast|rain|raining|rainfall|snow|snowfall|humidity|wind|sunny|cloudy|thunderstorm)\b/i.test(message)
}
const extractCity = (message) => {
  const match = message.match(
    /\b(?:in|for|at)\s+([A-Za-z][A-Za-z\s.'-]*?)(?=\s+(?:today|tomorrow|now|currently|this week|next week)\b|[?.!,]|$)/i
  )

  return match ? match[1].trim() : null
}
const ChatPage = () => {
  const { user, logout } = useAuth()
  const [conversations, setConversations] = useState([])
  const [selectedConversation, setSelectedConversation] = useState(null)
  const [messages, setMessages] = useState([])
  const [loading, setLoading] = useState(true)
  const [isAiResponding, setIsAiResponding] = useState(false)
  const [error, setError] = useState(null)
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false)
  const [sidebarWidth, setSidebarWidth] = useState(280)
  const [isResizing, setIsResizing] = useState(false)
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false)
  const [isMobileViewport, setIsMobileViewport] = useState(
    () => window.innerWidth <= 768
  )
  const [isSubmitting, setIsSubmitting] = useState(false)
  const chatWindowRef = useRef(null)
  const weatherLocationRef = useRef(null)
  const abortControllerRef = useRef(null)

    const fetchWeatherLocation = async (message) => {
    try {
      const city = extractCity(message)
      let location

      // If the user mentions a city, search for that city
      if (city) {
        const results = await searchCity(city)
        location = results[0]
      } else {
        // Otherwise, use the cached location or detect current location
        location = weatherLocationRef.current

        if (!location) {
          location = await getCurrentLocation()
        }
      }

      if (!location) return null

      // Save the location for future weather questions
      weatherLocationRef.current = location

      // Send only validated location data; the backend fetches weather itself.
      return {
        name: location.name,
        country: location.country || '',
        admin1: location.admin1 || '',
        latitude: location.latitude,
        longitude: location.longitude,
        source: location.source,
      }
    } catch (error) {
      console.error('Weather location lookup error:', error.message)
      return null
    }
  }

  useEffect(() => {
    loadConversations()
    // Update any existing "New Chat" titles
    updateConversationTitles().catch(err => console.log('No titles to update'))
    
    // Load sidebar state from localStorage
    const savedCollapsed = localStorage.getItem('sidebarCollapsed')
    const savedWidth = localStorage.getItem('sidebarWidth')
    if (savedCollapsed !== null) {
      setIsSidebarCollapsed(JSON.parse(savedCollapsed))
    }
    if (savedWidth !== null) {
      setSidebarWidth(JSON.parse(savedWidth))
    }
  }, [])

  useEffect(() => {
    if (selectedConversation) {
      loadMessages(selectedConversation.id)
    }
  }, [selectedConversation])

  const loadConversations = async () => {
    try {
      const data = await getConversations()

      setConversations(data)

      // Preserve the currently selected conversation after refreshing
      setSelectedConversation((currentSelected) => {
        if (!currentSelected) {
          return data[0] || null
        }

        // Find the selected conversation in the refreshed list
        return (
          data.find(
            (conversation) => conversation.id === currentSelected.id
          ) || data[0] || null
        )
      })
    } catch (error) {
      console.error('Error loading conversations:', error)
    } finally {
      setLoading(false)
    }
  }

  const loadMessages = async (conversationId) => {
    try {
      const data = await getMessages(conversationId)
      setMessages(data)
    } catch (error) {
      console.error('Error loading messages:', error)
    }
  }

const handleNewConversation = async () => {
    try {
      const newConversation = await createConversation('New Chat')

      setConversations((prevConversations) => [
        newConversation,
        ...prevConversations
      ])

      setSelectedConversation(newConversation)
      setMessages([])
    } catch (error) {
      console.error('Error creating conversation:', error)
    }
  }

  const handleStopGeneration = () => {
    const controller = abortControllerRef.current

    if (!controller) return

    controller.abort()
    abortControllerRef.current = null

    setIsAiResponding(false)
    setIsSubmitting(false)
  }

  
  const handleSendMessage = async (content) => {
    if (!selectedConversation || isSubmitting || isAiResponding) return

    const controller = new AbortController()
    abortControllerRef.current = controller

    setIsSubmitting(true)
    setError(null)

    const userMessage = { role: 'user', content }
    setMessages((prevMessages) => [...prevMessages, userMessage])
    setIsAiResponding(true)

    try {
      let weatherLocation = null

      if (isWeatherQuestion(content)) {
        weatherLocation = await fetchWeatherLocation(content)
      }

      // Do not send the request if generation was stopped during location lookup
      if (controller.signal.aborted) return

      const response = await sendMessage(
        selectedConversation.id,
        content,
        weatherLocation,
        controller.signal
      )

      setMessages((prevMessages) => [...prevMessages, response])

      loadConversations()
    } catch (error) {
      if (
        controller.signal.aborted ||
        error.code === 'ERR_CANCELED' ||
        error.name === 'CanceledError'
      ) {
        console.log('AI generation stopped by user.')
      } else {
        console.error('Error sending message:', error)

        const errorMessage =
          error.code === 'ECONNABORTED'
            ? 'The request timed out. Check that the backend and Ollama are running, then try again.'
            : error.response?.data?.error ||
              error.response?.data?.message ||
              'Failed to send message. Please try again.'

        setError(errorMessage)
      }
    } finally {
      // Do not reset state belonging to a newer request
      if (abortControllerRef.current === controller) {
        abortControllerRef.current = null
        setIsAiResponding(false)
        setIsSubmitting(false)
      }
    }
  }

  
  const handleFeatureSelect = async (feature) => {
    if (isSubmitting || isAiResponding) return

    let controller = null

    try {
      const mode =
  feature === 'reasoning'
    ? 'reasoning'
    : feature === 'deep-research'
      ? 'deep-research'
      : 'chat'

      const newConversation = await createConversation(
        `${feature.charAt(0).toUpperCase() + feature.slice(1)}`,
        mode
      )

      setConversations((prevConversations) => [
        newConversation,
        ...prevConversations
      ])

      setSelectedConversation(newConversation)
      setMessages([])

      // Send a prompt based on the selected feature
      let prompt = ''

      switch (feature) {
        case 'reasoning':
  prompt = `I want to work through a problem using structured reasoning.
Please help me by following this approach:
1. Identify the key facts and constraints.
2. Identify assumptions and missing information.
3. Break the problem into clear, manageable steps.
4. Compare possible approaches when relevant.
5. Check the conclusion for logical gaps or contradictions.
6. Present a clear conclusion with the important reasoning steps.

Important reasoning rules:
- Do not invent constraints, facts, or assumptions that the user has not provided.
- If an unstated assumption changes the answer, explain the possible outcomes or ask a focused clarifying question.
- Identify all task dependencies before calculating project completion time.
- Treat only explicitly stated dependencies as dependency relationships. Never assume one project depends on another merely because of its order in the question.
- Represent independent projects as separate parallel branches when they can start simultaneously.
- The critical path is the longest dependency path from project completion. Never include an independent project in the critical path unless an actual dependency connects it.
- Determine which tasks can run simultaneously and which tasks must wait.
- For scheduling problems, calculate the earliest start (ES) and earliest finish (EF) of every task.
- Use EF = ES + task duration.
- For dependent tasks, use ES = the maximum EF of all predecessor tasks.
- Calculate the overall completion time as the maximum EF across all tasks.
- Never omit the duration of a dependent task when calculating total completion time.
- Identify the critical path as the longest dependency path.
- Check all intermediate calculations against the final answer.
- Clearly distinguish facts, assumptions, calculations, and conclusions.
- Before solving a scheduling problem, list the exact predecessor dependencies explicitly stated in the question.
- Never change an independent task into a dependent task or invent a prerequisite.
- When describing parallel execution, compare actual start and finish times. Two projects can run in parallel only when their execution intervals overlap.
- Cross-check the facts, dependency list, project schedule, parallel execution explanation, and final conclusion. They must all agree without contradictions.
- If information is insufficient, explain what is missing rather than guessing.

If you need more information, ask focused questions instead of guessing.

Do not claim certainty when the available information is insufficient.`
          break
        case 'deep-research':
          // Wait for the user to enter an actual research question.
       return
        default:
          prompt = `I want to use the ${feature} feature.`
      }

      const userMessage = { role: 'user', content: prompt }
      setMessages([userMessage])

      // Create a cancellation controller
      controller = new AbortController()
      abortControllerRef.current = controller

      setIsSubmitting(true)
      setIsAiResponding(true)

      const response = await sendMessage(
        newConversation.id,
        prompt,
        null,
        controller.signal
      )

      if (controller.signal.aborted) return

      setMessages((prevMessages) => [...prevMessages, response])

      loadConversations()
      
    } catch (error) {
      if (
        controller?.signal.aborted ||
        error.code === 'ERR_CANCELED' ||
        error.name === 'CanceledError' ||
        error.name === 'AbortError'
      ) {
        console.log('Feature generation stopped by user.')
      } else {
        console.error('Error handling feature selection:', error)
        setError(
          error.response?.data?.error ||
          'Failed to start the selected feature. Please try again.'
        )
      }
    } finally {
      if (controller && abortControllerRef.current === controller) {
        abortControllerRef.current = null
        setIsAiResponding(false)
        setIsSubmitting(false)
      }
    }
  }

  const handleDeleteConversation = async (conversationId) => {
    try {
      await deleteConversation(conversationId)
      // Remove the deleted conversation from the list
      setConversations((prevConversations) =>
        prevConversations.filter((conv) => conv.id !== conversationId)
      )
      // If the deleted conversation was selected, clear it
      if (selectedConversation?.id === conversationId) {
        setSelectedConversation(null)
        setMessages([])
      }
    } catch (error) {
      console.error('Error deleting conversation:', error)
    }
  }

  const handleConversationSelect = (conversation) => {
    setSelectedConversation(conversation)
    closeMobileSidebar()
  }

  const toggleSidebar = () => {
    const newState = !isSidebarCollapsed
    setIsSidebarCollapsed(newState)
    localStorage.setItem('sidebarCollapsed', JSON.stringify(newState))
  }

  const toggleMobileSidebar = () => {
    setIsMobileSidebarOpen(!isMobileSidebarOpen)
  }

  const closeMobileSidebar = () => {
    setIsMobileSidebarOpen(false)
  }

  const handleResizeStart = (e) => {
    setIsResizing(true)
    e.preventDefault()
  }

  const handleResize = (e) => {
    if (!isResizing) return
    
    const newWidth = e.clientX
    if (newWidth >= 240 && newWidth <= 420) {
      setSidebarWidth(newWidth)
    }
  }

  const handleResizeEnd = () => {
    setIsResizing(false)
    localStorage.setItem('sidebarWidth', JSON.stringify(sidebarWidth))
  }

  const resizeSidebarBy = (delta) => {
    setSidebarWidth((currentWidth) => {
      const nextWidth = Math.min(420, Math.max(240, currentWidth + delta))
      localStorage.setItem('sidebarWidth', JSON.stringify(nextWidth))
      return nextWidth
    })
  }

  const handleSidebarResizeKeyDown = (event) => {
    if (event.key === 'ArrowLeft') {
      event.preventDefault()
      resizeSidebarBy(-16)
    } else if (event.key === 'ArrowRight') {
      event.preventDefault()
      resizeSidebarBy(16)
    } else if (event.key === 'Home') {
      event.preventDefault()
      setSidebarWidth(240)
      localStorage.setItem('sidebarWidth', '240')
    } else if (event.key === 'End') {
      event.preventDefault()
      setSidebarWidth(420)
      localStorage.setItem('sidebarWidth', '420')
    }
  }

  useEffect(() => {
    const updateMobileViewport = () => {
      setIsMobileViewport(window.innerWidth <= 768)
    }

    updateMobileViewport()
    window.addEventListener('resize', updateMobileViewport)

    return () => window.removeEventListener('resize', updateMobileViewport)
  }, [])

  useEffect(() => {
    if (isResizing) {
      document.addEventListener('mousemove', handleResize)
      document.addEventListener('mouseup', handleResizeEnd)
      return () => {
        document.removeEventListener('mousemove', handleResize)
        document.removeEventListener('mouseup', handleResizeEnd)
      }
    }
  }, [isResizing, sidebarWidth])

  // Lock body scroll and support Escape when mobile sidebar is open
  useEffect(() => {
    if (!isMobileSidebarOpen) return undefined

    document.body.style.overflow = 'hidden'

    const handleEscape = (event) => {
      if (event.key === 'Escape') {
        closeMobileSidebar()
      }
    }

    document.addEventListener('keydown', handleEscape)

    return () => {
      document.body.style.overflow = ''
      document.removeEventListener('keydown', handleEscape)
    }
  }, [isMobileSidebarOpen])

  // Auto-scroll to bottom when messages change
  useEffect(() => {
    if (chatWindowRef.current) {
      chatWindowRef.current.scrollTop = chatWindowRef.current.scrollHeight
    }
  }, [messages])

  if (loading) {
    return <div className="loading">Loading...</div>
  }

  const getUserName = () => {
    // Try to get name from user metadata first
    if (user?.user_metadata?.name) {
      return user.user_metadata.name
    }
    // Try to get from email
    if (user?.email) {
      return user.email.split('@')[0].charAt(0).toUpperCase() + user.email.split('@')[0].slice(1)
    }
    return 'User'
  }

  return (
    <div className={`chat-page ${isMobileSidebarOpen ? 'sidebar-open' : ''}`}>
      <ChatSidebar
        conversations={conversations}
        selectedConversation={selectedConversation}
        onSelectConversation={handleConversationSelect}
        onNewConversation={handleNewConversation}
        onDeleteConversation={handleDeleteConversation}
        user={user}
        isCollapsed={isSidebarCollapsed}
        isMobileOpen={isMobileSidebarOpen}
        width={sidebarWidth}
        onResizeStart={handleResizeStart}
        onResizeKeyDown={handleSidebarResizeKeyDown}
        isResizing={isResizing}
      />
      <div className="chat-main">
        <div className="chat-header">
          <button
            onClick={isMobileViewport ? toggleMobileSidebar : toggleSidebar}
            className="sidebar-toggle-btn"
            aria-label="Toggle sidebar"
          >
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <line x1="3" y1="12" x2="21" y2="12"></line>
              <line x1="3" y1="6" x2="21" y2="6"></line>
              <line x1="3" y1="18" x2="21" y2="18"></line>
            </svg>
          </button>
          <div className="chat-title-section">
            <h1 className="chat-title">
              {selectedConversation?.title || 'New Chat'}
            </h1>
            <span className="model-indicator">
              Granite 4.1 3B · Local Ollama
            </span>
          </div>
          <div className="chat-header-actions">
            <button onClick={handleNewConversation} className="new-chat-header-btn">
              + New Chat
            </button>
            <button onClick={logout} className="logout-header-btn">
              Logout
            </button>
            <div className="header-user-avatar">
              {getUserName().charAt(0)}
            </div>
          </div>
        </div>

        <ChatWindow
          messages={messages}
          user={user}
          onFeatureSelect={handleFeatureSelect}
          isAiResponding={isAiResponding}
          chatWindowRef={chatWindowRef}
        />
        {error && (
          <div className="error-message" role="alert" aria-live="assertive">
            <span>{error}</span>
            <button
              type="button"
              onClick={() => setError(null)}
              className="error-close-btn"
              aria-label="Dismiss error"
            >
              ✕
            </button>
          </div>
        )}
        <MessageInput
          onSendMessage={handleSendMessage}
          isAiResponding={isAiResponding}
          onStopGeneration={handleStopGeneration}
        />
      </div>
      {isMobileSidebarOpen && (
        <button
          type="button"
          className="mobile-backdrop"
          onClick={closeMobileSidebar}
          aria-label="Close sidebar"
        />
      )}
    </div>
  )
}

export default ChatPage
