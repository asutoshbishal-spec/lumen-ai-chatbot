import { useState, useEffect, useRef } from 'react'
import ChatSidebar from '../components/ChatSidebar'
import ChatWindow from '../components/ChatWindow'
import MessageInput from '../components/MessageInput'
import { getConversations, createConversation, getMessages, sendMessage, updateConversationTitles, deleteConversation } from '../services/chatApi'
import { useAuth } from '../contexts/AuthContext'
import { getCurrentLocation, searchCity } from '../services/locationService'
import { getWeather, getWeatherDescription } from '../services/weatherService'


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
  const [isSubmitting, setIsSubmitting] = useState(false)
  const chatWindowRef = useRef(null)
  const weatherLocationRef = useRef(null)
  const abortControllerRef = useRef(null)

    const fetchWeatherContext = async (message) => {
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

      // Save the location for future weather questions
      weatherLocationRef.current = location

      // Fetch live weather information
      const weatherData = await getWeather(
        location.latitude,
        location.longitude
      )

      // Prepare weather information for the AI
      return {
        city: location.name,
        country: location.country || '',
        timezone: weatherData.timezone,
        currentTemp: weatherData.current.temperature_2m,
        feelsLike: weatherData.current.apparent_temperature,
        humidity: weatherData.current.relative_humidity_2m,
        windSpeed: weatherData.current.wind_speed_10m,
        description: getWeatherDescription(
          weatherData.current.weather_code
        ),
      
       highTemp: weatherData.daily.temperature_2m_max[0],
lowTemp: weatherData.daily.temperature_2m_min[0],
precipitation: weatherData.daily.precipitation_probability_max[0],

dailyForecast: weatherData.daily.time.map((date, index) => ({
  date,
  description: getWeatherDescription(
    weatherData.daily.weather_code[index]
  ),
  highTemp: weatherData.daily.temperature_2m_max[index],
  lowTemp: weatherData.daily.temperature_2m_min[index],
  precipitation:
    weatherData.daily.precipitation_probability_max[index],
   })),
      }

    } catch (error) {
      console.error('Weather fetch error:', error.message)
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
      let weatherContext = null

      if (isWeatherQuestion(content)) {
        weatherContext = await fetchWeatherContext(content)
      }

      // Do not send the request if generation was stopped during weather lookup
      if (controller.signal.aborted) return

      const response = await sendMessage(
        selectedConversation.id,
        content,
        weatherContext,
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

        setError(
          error.response?.data?.message ||
          'Failed to send message. Please try again.'
        )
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
      const newConversation = await createConversation(
        `${feature.charAt(0).toUpperCase() + feature.slice(1)}`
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
          prompt = 'I need help with reasoning and logical analysis. Can you help me think through a problem?'
          break
        case 'create-image':
          prompt = 'I want to create an image. Please help me describe what I want to create.'
          break
        case 'deep-research':
          prompt = 'I need deep research on a topic. What would you like me to research?'
          break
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

  // Lock body scroll when mobile sidebar is open
  useEffect(() => {
    if (isMobileSidebarOpen) {
      document.body.style.overflow = 'hidden'
    } else {
      document.body.style.overflow = ''
    }
    return () => {
      document.body.style.overflow = ''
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
        width={sidebarWidth}
        onResizeStart={handleResizeStart}
        isResizing={isResizing}
      />
      <div className="chat-main">
        <div className="chat-header">
          <button
            onClick={window.innerWidth <= 768 ? toggleMobileSidebar : toggleSidebar}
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
          <div className="error-message">
            {error}
            <button onClick={() => setError(null)} className="error-close-btn">✕</button>
          </div>
        )}
        <MessageInput
          onSendMessage={handleSendMessage}
          isAiResponding={isAiResponding}
          onStopGeneration={handleStopGeneration}
        />
      </div>
      {isMobileSidebarOpen && (
        <div 
          className="mobile-backdrop"
          onClick={closeMobileSidebar}
        />
      )}
    </div>
  )
}

export default ChatPage
