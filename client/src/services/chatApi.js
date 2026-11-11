import axios from 'axios'

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:3001'

const api = axios.create({
  baseURL: API_URL,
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

export const createConversation = async (title) => {
  const response = await api.post('/api/conversations', { title })
  return response.data
}

export const getMessages = async (conversationId) => {
  const response = await api.get(`/api/conversations/${conversationId}/messages`)
  return response.data
}

export const sendMessage = async (
  conversationId,
  content,
  weatherContext = null,
  signal
) => {
  const response = await api.post(
    `/api/conversations/${conversationId}/messages`,
    {
      content,
      weatherContext,
    },
    {
      signal,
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
