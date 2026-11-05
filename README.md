# Multi-User AI Chatbot

A full-stack multi-user AI chatbot application built with React, Vite, Supabase Auth, Supabase PostgreSQL, Node.js, Express, and Groq AI (free tier).

## Features

- User authentication (signup, login, logout) using Supabase Auth
- Multi-user support with secure conversation isolation
- Real-time chat interface with sidebar for conversation management
- Message history storage in Supabase PostgreSQL
- AI-powered responses using Groq AI (Llama 3 - FREE)
- Row-Level Security (RLS) to ensure users can only access their own data
- Responsive design with modern UI
- Demo mode for testing without authentication

## Tech Stack

### Frontend
- React 18
- Vite
- React Router
- Supabase JS Client
- Axios

### Backend
- Node.js
- Express
- Supabase JS Client
- OpenAI SDK (configured for Groq API - FREE)
- CORS

### Database
- Supabase PostgreSQL
- Row-Level Security (RLS)

## Project Structure

```
chatbot-app/
│
├── client/                         # React application
│   ├── public/
│   ├── src/
│   │   ├── components/
│   │   │   ├── Navbar.jsx
│   │   │   ├── ProtectedRoute.jsx
│   │   │   ├── ChatSidebar.jsx
│   │   │   ├── ChatWindow.jsx
│   │   │   └── MessageInput.jsx
│   │   │
│   │   ├── pages/
│   │   │   ├── Login.jsx
│   │   │   ├── Signup.jsx
│   │   │   └── ChatPage.jsx
│   │   │
│   │   ├── services/
│   │   │   ├── supabase.js
│   │   │   └── chatApi.js
│   │   │
│   │   ├── contexts/
│   │   │   └── AuthContext.jsx
│   │   │
│   │   ├── App.jsx
│   │   ├── main.jsx
│   │   └── index.css
│   │
│   ├── .env.local
│   ├── package.json
│   ├── vite.config.js
│   └── index.html
│
├── server/                         # Node.js backend
│   ├── src/
│   │   ├── middleware/
│   │   │   └── requireAuth.js
│   │   ├── routes/
│   │   │   ├── conversations.js
│   │   │   └── chat.js
│   │   ├── services/
│   │   │   ├── supabase.js
│   │   │   └── aiService.js
│   │   └── index.js
│   │
│   ├── .env
│   ├── .gitignore
│   └── package.json
│
├── database-schema.sql             # SQL schema for Supabase
└── README.md
```

## Setup Instructions

### Prerequisites

- Node.js (v18 or higher)
- npm or yarn
- Supabase account
- Groq API key (FREE - get it at https://console.groq.com/keys)

### 1. Create Supabase Project

1. Go to [supabase.com](https://supabase.com) and create a new project
2. Wait for the project to be set up
3. Go to the SQL Editor in your Supabase dashboard
4. Copy and run the SQL from `database-schema.sql` to create the required tables and security policies

### 2. Get Supabase Credentials

1. In your Supabase project, go to Settings → API
2. Copy the following:
   - Project URL
   - anon/public key
   - service_role key (for backend)

### 3. Get Groq API Key (FREE)

1. Go to [console.groq.com](https://console.groq.com/keys)
2. Create a free account
3. Generate an API key (it's completely free!)
4. Copy the API key

### 4. Backend Setup

1. Navigate to the server directory:
```bash
cd server
```

2. Install dependencies:
```bash
npm install
```

3. Create a `.env` file in the server directory:
```env
PORT=3001
SUPABASE_URL=your_supabase_project_url
SUPABASE_SERVICE_ROLE_KEY=your_supabase_service_role_key
GROQ_API_KEY=your_groq_api_key
GROQ_BASE_URL=https://api.groq.com/openai/v1
GROQ_MODEL=llama-3.3-70b-versatile
```

4. Start the server:
```bash
npm run dev
```

The server will run on `http://localhost:3001`

### 5. Frontend Setup

1. Navigate to the client directory:
```bash
cd client
```

2. Install dependencies:
```bash
npm install
```

3. Create a `.env.local` file in the client directory:
```env
VITE_SUPABASE_URL=your_supabase_project_url
VITE_SUPABASE_ANON_KEY=your_supabase_anon_key
VITE_API_URL=http://localhost:3001
```

4. Start the development server:
```bash
npm run dev
```

The frontend will run on `http://localhost:5173`

### 6. Enable Email Auth in Supabase

1. In your Supabase project, go to Authentication → Providers
2. Enable Email provider
3. Disable "Confirm email" (optional, for development)

## Usage

1. Open `http://localhost:5173` in your browser
2. Click "Sign up" to create a new account
3. After signup, you'll be redirected to the chat page
4. Click "+ New Chat" to start a conversation
5. Type your message and click "Send"
6. The AI will respond using OpenAI GPT-3.5-turbo

## Security Features

- **Authentication**: Supabase Auth handles user authentication securely
- **Row-Level Security (RLS)**: Database policies ensure users can only access their own conversations and messages
- **Protected Routes**: Frontend routes are protected using React Router
- **Auth Middleware**: Backend API routes require valid JWT tokens
- **Service Role Key**: Backend uses service role key for elevated permissions (never exposed to frontend)

## API Endpoints

### Conversations
- `GET /api/conversations` - Get all user conversations
- `POST /api/conversations` - Create a new conversation
- `GET /api/conversations/:id/messages` - Get messages for a conversation

### Chat
- `POST /api/conversations/:id/messages` - Send a message and get AI response

## Database Schema

### conversations
- `id` (UUID, Primary Key)
- `user_id` (UUID, Foreign Key to auth.users)
- `title` (VARCHAR)
- `created_at` (TIMESTAMP)
- `updated_at` (TIMESTAMP)

### messages
- `id` (UUID, Primary Key)
- `conversation_id` (UUID, Foreign Key to conversations)
- `role` (VARCHAR: 'user', 'assistant', 'system')
- `content` (TEXT)
- `created_at` (TIMESTAMP)

## Development

### Running in Development

Backend:
```bash
cd server
npm run dev
```

Frontend:
```bash
cd client
npm run dev
```

### Building for Production

Frontend:
```bash
cd client
npm run build
```

## Troubleshooting

### CORS Errors
If you encounter CORS errors, ensure your backend CORS configuration allows requests from your frontend URL.

### Auth Errors
- Verify your Supabase credentials are correct
- Check that email auth is enabled in Supabase
- Ensure the service role key is used in the backend

### Database Errors
- Ensure you've run the SQL schema in Supabase
- Check that RLS policies are correctly configured
- Verify the user has proper permissions

### OpenAI API Errors
- Ensure your OpenAI API key is valid
- Check that you have sufficient credits in your OpenAI account

## Future Enhancements

- WebSocket support for real-time updates
- File upload support
- Conversation sharing/collaboration
- Message editing and deletion
- Multiple AI model support
- Rate limiting
- Conversation export
- Dark mode
- Mobile app

## License

ISC
