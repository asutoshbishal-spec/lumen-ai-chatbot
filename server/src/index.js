import express from 'express'
import cors from 'cors'
import dotenv from 'dotenv'
import conversationsRouter from './routes/conversations.js'
import chatRouter from './routes/chat.js'

dotenv.config()

const app = express()
const PORT = process.env.PORT || 3001

// Middleware
app.use(cors())
app.use(express.json())

// Routes
app.use('/api/conversations', conversationsRouter)
app.use('/api/conversations', chatRouter)

// Health check
app.get('/health', (req, res) => {
  res.json({ status: 'ok' })
})

// Start server
app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`)
})
