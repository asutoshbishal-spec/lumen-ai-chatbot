import axios from 'axios'

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:3001'
// Must exceed the backend CHAT_REQUEST_BUDGET_MS (default 360000) so the
// server always answers before the client gives up.
export const API_TIMEOUT_MS = Number(import.meta.env.VITE_API_TIMEOUT_MS) || 370000

const api = axios.create({
  baseURL: API_URL,
  timeout: API_TIMEOUT_MS,
  headers: {
    'Content-Type': 'application/json',
  },
})

// Add auth token to requests
api.interceptors.request.use(async (config) => {
  const token = localStorage.getItem('sb-access-token')
  if (token) {
    config.headers.Authorization = `Bearer ${token}`
  }
  return config
})

export const getConversations = async () => {
  const response = await api.get('/api/conversations')
  return response.data
}


export const createConversation = async (title, mode = 'chat') => {
  const response = await api.post('/api/conversations', {
    title,
    mode,
  })

  return response.data
}

export const getMessages = async (conversationId) => {
  const response = await api.get(`/api/conversations/${conversationId}/messages`)
  return response.data
}

export const sendMessage = async (
  conversationId,
  content,
  weatherLocation = null,
  signal
) => {
  const response = await api.post(
    `/api/conversations/${conversationId}/messages`,
    {
      content,
      weatherLocation,
    },
    {
      signal,
      timeout: API_TIMEOUT_MS,
    }
  )

  return response.data
}

export const updateConversationTitles = async () => {
  const response = await api.post('/api/conversations/update-titles')
  return response.data
}


export const deleteConversation = async (conversationId) => {
  const response = await api.delete(`/api/conversations/${conversationId}`)
  return response.data
}
