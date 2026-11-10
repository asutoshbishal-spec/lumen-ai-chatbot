
# Lumen AI — Full-Stack AI Chatbot

Lumen AI is a full-stack, multi-user AI chatbot application built using React, Vite, Node.js, Express, and Supabase. It uses Ollama as its local AI runtime and Granite 4.1:3b as its language model to generate conversational responses.

The application combines secure user authentication, persistent chat history, AI-powered conversations, chat-based weather assistance, and current date and time awareness.

## Features

- **User Authentication:** Sign up, login, and logout using Supabase Auth.
- **Multi-User Support:** Individual users can access their own conversations and messages.
- **Conversation Management:** Create, view, and delete conversations with persistent message history.
- **AI-Powered Responses:** Uses the Granite 4.1:3b model through the locally running Ollama runtime.
- **Professional Chat Interface:** Supports Markdown rendering, code syntax highlighting, and copy functionality.
- **Weather Integration:** Retrieves current weather conditions and forecast information through Open-Meteo.
- **Automatic Location Detection:** Uses browser geolocation for weather questions, with city search as an alternative.
- **Date and Time Awareness:** Provides current date, weekday, and time using the Asia/Kolkata timezone.
- **Database Security:** Uses Supabase Row Level Security (RLS) and backend conversation ownership checks.

## Tech Stack

### Frontend
- React
- Vite
- React Router
- Supabase JavaScript Client
- Axios
- React Markdown
- Remark GFM
- Prism Syntax Highlighting

### Backend
- Node.js
- Express.js
- Supabase JavaScript Client
- Ollama HTTP API
- Node.js Fetch API
- CORS

### AI Runtime
- Ollama
- Granite 4.1:3b
- Model identifier: `granite4.1:3b`

### Database and Authentication
- Supabase PostgreSQL
- Supabase Auth
- Row Level Security (RLS)

### External Integrations
- Open-Meteo Weather API
- Open-Meteo Geocoding API
- Browser Geolocation API
- JavaScript Intl API for date and time handling



## Project Structure

```text
lumen-ai-chatbot/
│
├── client/                              # React frontend
│   ├── public/
│   ├── src/
│   │   ├── components/
│   │   │   ├── ChatSidebar.jsx
│   │   │   ├── ChatWindow.jsx
│   │   │   ├── LocationSelector.jsx
│   │   │   ├── MessageInput.jsx
│   │   │   ├── Navbar.jsx
│   │   │   ├── ProtectedRoute.jsx
│   │   │   └── WeatherCard.jsx
│   │   ├── contexts/
│   │   │   └── AuthContext.jsx
│   │   ├── pages/
│   │   │   ├── ChatPage.jsx
│   │   │   ├── ForgotPassword.jsx
│   │   │   ├── Login.jsx
│   │   │   ├── ResetPassword.jsx
│   │   │   └── Signup.jsx
│   │   ├── services/
│   │   │   ├── chatApi.js
│   │   │   ├── locationService.js
│   │   │   ├── supabase.js
│   │   │   └── weatherService.js
│   │   ├── App.jsx
│   │   ├── index.css
│   │   └── main.jsx
│   ├── package.json
│   ├── package-lock.json
│   ├── index.html
│   └── vite.config.js
│
├── server/                               # Node.js backend
│   ├── src/
│   │   ├── middleware/
│   │   │   └── requireAuth.js
│   │   ├── routes/
│   │   │   ├── chat.js
│   │   │   └── conversations.js
│   │   ├── services/
│   │   │   ├── aiService.js
│   │   │   ├── locationService.js
│   │   │   ├── supabase.js
│   │   │   └── weatherService.js
│   │   └── index.js
│   ├── .env.example
│   ├── .gitignore
│   ├── package.json
│   └── package-lock.json
│
├── docs/                                 # Project documentation
│   └── Lumen_AI_Project_Documentation.pdf
│
├── database-schema.sql                   # Supabase database schema
├── update-conversation-titles.sql         # Conversation title updates
├── .gitignore
└── README.md
```

## Setup Instructions

### Prerequisites

- Node.js (v18 or higher)
- npm
- Git
- A Supabase account and project
- Ollama installed on your machine

### 1. Create Supabase Project

1. Visit https://supabase.com and create a project.
2. Wait for the project setup to complete.
3. Open the SQL Editor in your Supabase dashboard.
4. Execute the SQL statements from `database-schema.sql`.
5. Confirm that the required tables and security policies are created.

### 2. Configure Supabase Credentials

In your Supabase project, obtain:

- Project URL
- Publishable key for the frontend
- Service role key for the backend

Keep the service role key private. Never expose it in frontend code.

### 3. Set Up Ollama and Granite 4.1:3b

1. Install Ollama from https://ollama.com.
2. Ensure the Ollama service is running.
3. Download the Granite model:

```bash
ollama pull granite4.1:3b
```

### 4. Backend Setup

1. Navigate to the server directory:

```bash
cd server
```

2. Install dependencies:

```bash
npm install
```

3. Create a `.env` file inside the server directory:

```env
PORT=3001
SUPABASE_URL=your_supabase_project_url
SUPABASE_SERVICE_ROLE_KEY=your_supabase_service_role_key
OLLAMA_BASE_URL=http://localhost:11434
OLLAMA_MODEL=granite4.1:3b
```

4. Start the backend:

```bash
npm run dev
```

The backend runs at `http://localhost:3001`.

### 5. Frontend Setup

Open a separate terminal from the project root.

1. Navigate to the client directory:

```bash
cd client
```

2. Install dependencies:

```bash
npm install
```

3. Create a `.env.local` file inside the client directory:

```env
VITE_SUPABASE_URL=your_supabase_project_url
VITE_SUPABASE_PUBLISHABLE_KEY=your_supabase_publishable_key
VITE_API_URL=http://localhost:3001
```

4. Start the frontend:

```bash
npm run dev
```

The frontend normally runs at `http://localhost:5173`.

### 6. Enable Email Authentication in Supabase

1. Open Authentication in your Supabase dashboard.
2. Navigate to the Email provider settings.
3. Ensure the Email provider is enabled.
4. Configure email confirmation according to your application requirements.

## Usage

1. Open `http://localhost:5173` in your browser.
2. Select Sign Up to create an account.
3. Log in to access the chatbot.
4. Select New Chat to start a conversation.
5. Enter a message and send it.
6. Lumen AI generates responses using Granite 4.1:3b through Ollama.
7. Ask weather-related questions directly through the normal chat interface.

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

### Authentication Errors

- Verify your Supabase credentials are correct.
- Check that Email Authentication is enabled in Supabase.
- Ensure the backend uses the correct Supabase service role key.
- Verify that authentication tokens are being handled correctly.

### Database Errors

- Ensure you've executed `database-schema.sql` in Supabase.
- Check that Row Level Security (RLS) policies are correctly configured.
- Verify conversation ownership and user permissions.

### Ollama / AI Response Errors

- Ensure Ollama is installed and running.
- Verify that Ollama is available at `http://localhost:11434`.
- Confirm that Granite 4.1:3b is installed:

```bash
ollama list
```

- If the model is missing, download it:

```bash
ollama pull granite4.1:3b
```

- Verify `OLLAMA_BASE_URL` and `OLLAMA_MODEL` in the backend `.env` file.
- Restart the backend after changing environment variables.
- Check the backend terminal for Ollama connection or model errors.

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
