# MultiLingual - AI Language Learning Platform

An interactive language learning application powered by Inworld AI's TTS/STT models and Supabase for persistent user data and chat history. Currently supports **Mandarin Chinese** and **French** with real-time conversational practice.

## Features

### Core Functionality

- **Multi-Language Support**: Practice Mandarin and French with native-quality AI tutors
- **Real-Time Voice Conversations**: Speak naturally with TTS/STT capabilities
- **Persistent Chat History**: All conversations stored in Supabase for review
- **User Profiles**: Track progress across multiple languages
- **Vocabulary Management**: Automatically save and review new words
- **Progress Tracking**: Monitor learning streaks, practice time, and vocabulary growth
- **Proficiency Levels**: Beginner, Intermediate, and Advanced modes
- **Scenario-Based Learning**: Practice specific situations (restaurant, travel, etc.)

### Technical Features

- TypeScript/Node.js backend with Express
- Real-time WebSocket communication
- Inworld AI SDK integration for natural conversations
- Supabase for authentication and data persistence
- Modern, responsive web interface
- Audio processing and voice activity detection

## Project Structure

```
multiLingual-cc/
├── backend/
│   ├── config/
│   │   ├── inworld.ts          # Inworld AI configuration
│   │   └── supabase.ts         # Supabase client setup
│   ├── controllers/
│   │   └── conversation-controller.ts  # Main conversation logic
│   ├── services/
│   │   ├── user-service.ts             # User management
│   │   ├── conversation-service.ts     # Chat history
│   │   ├── vocabulary-service.ts       # Vocabulary tracking
│   │   └── inworld-service.ts          # Inworld AI integration
│   ├── helpers/
│   │   └── audio-processor.ts          # Audio utilities
│   └── server.ts                       # Express server & WebSocket
├── frontend/
│   ├── index.html
│   ├── styles/
│   │   └── main.css
│   └── js/
│       ├── app.js                      # Main application logic
│       ├── websocket-client.js         # WebSocket client
│       └── audio-handler.js            # Audio recording/playback
├── supabase/
│   └── schema.sql                      # Database schema
├── package.json
├── tsconfig.json
└── .env.example
```

## Prerequisites

- **Node.js** v20 or higher
- **Inworld AI Account**: [Sign up here](https://www.inworld.ai/)
- **Supabase Account**: [Sign up here](https://supabase.com/)

## Setup Instructions

### 1. Clone and Install Dependencies

```bash
git clone <your-repo-url>
cd multiLingual-cc
npm install
```

### 2. Configure Inworld AI

1. Go to [Inworld Studio](https://studio.inworld.ai/)
2. Create a new workspace or use an existing one
3. Create two scenes (or characters):
   - **Mandarin Scene**: Configure with Mandarin language support
   - **French Scene**: Configure with French language support
4. Get your API credentials:
   - Navigate to Settings → Integrations
   - Copy your API Key (Base64 encoded)
   - Copy your Workspace ID
   - Copy the Scene IDs for both languages

### 3. Configure Supabase

1. Create a new Supabase project at [supabase.com](https://supabase.com/)
2. Navigate to Settings → API to get:
   - Project URL
   - Anon/Public Key
   - Service Role Key (keep this secret!)
3. Run the database schema:
   - Go to SQL Editor in Supabase dashboard
   - Copy and paste the contents of `supabase/schema.sql`
   - Execute the SQL to create all tables

### 4. Environment Variables

Create a `.env` file in the root directory:

```bash
cp .env.example .env
```

Edit `.env` with your credentials:

```env
# Inworld AI Configuration
INWORLD_API_KEY=your_base64_encoded_api_key_here
INWORLD_WORKSPACE_ID=your_workspace_id
INWORLD_SCENE_MANDARIN=your_mandarin_scene_id
INWORLD_SCENE_FRENCH=your_french_scene_id

# Supabase Configuration
SUPABASE_URL=https://your-project.supabase.co
SUPABASE_ANON_KEY=your_anon_key_here
SUPABASE_SERVICE_KEY=your_service_role_key_here

# Server Configuration
PORT=3000
NODE_ENV=development
```

### 5. Run the Application

**Development Mode** (with auto-reload):
```bash
npm run dev
```

**Production Mode**:
```bash
npm run build
npm start
```

The application will be available at:
- **HTTP**: http://localhost:3000
- **WebSocket**: ws://localhost:3000

## Usage Guide

### Starting a Conversation

1. Open http://localhost:3000 in your browser
2. Select your target language (Mandarin or French)
3. Choose your proficiency level
4. Enter your name and click "Start Learning"
5. Begin conversing via text or voice!

### Voice Features

- Click the **microphone button** to start recording
- Speak naturally in your target language
- Click again to stop and send the audio
- The AI will respond with both text and audio

### Vocabulary Management

- Click the **book icon** to view your saved vocabulary
- Words are automatically extracted from conversations
- Track mastery levels and review context

### Conversation History

- Click the **clock icon** to view past conversations
- Review previous sessions and practice materials
- Track your progress over time

## API Endpoints

### User Management

- `POST /api/users/profile` - Create or get user profile
- `GET /api/users/:userId/progress/:language` - Get language progress
- `POST /api/users/:userId/progress` - Initialize language progress

### Conversations

- `GET /api/sessions/:sessionId/history` - Get conversation history
- `GET /api/users/:userId/sessions` - Get user sessions

### Vocabulary

- `GET /api/users/:userId/vocabulary/:language` - Get user vocabulary
- `POST /api/users/:userId/vocabulary` - Add vocabulary word

### WebSocket Events

**Client → Server:**
- `start` - Start new conversation
- `text` - Send text message
- `audio` - Send audio message
- `end` - End conversation
- `ping` - Health check

**Server → Client:**
- `started` - Conversation started
- `response` - AI response (text + audio)
- `ended` - Conversation ended
- `error` - Error message

## Database Schema

### Tables

- **user_profiles**: User account information
- **language_progress**: Learning progress per language
- **conversation_sessions**: Conversation metadata
- **chat_messages**: Individual messages
- **vocabulary**: User's learned words
- **flashcards**: Shared flashcard resources
- **user_flashcard_progress**: Spaced repetition tracking
- **learning_analytics**: Daily learning statistics

See `supabase/schema.sql` for complete schema details.

## Customization

### Adding More Languages

1. Configure a new scene in Inworld AI for the target language
2. Add the scene ID to `.env`:
   ```env
   INWORLD_SCENE_SPANISH=your_spanish_scene_id
   ```
3. Update the `Language` type in `backend/services/user-service.ts`
4. Add language option to frontend in `frontend/index.html`

### Scenario-Based Learning

Modify the `startConversation` function to include scenarios:

```javascript
wsClient.startConversation(
  state.userId,
  state.selectedLanguage,
  'restaurant' // or 'travel', 'business', etc.
);
```

## Troubleshooting

### WebSocket Connection Failed
- Ensure the backend server is running
- Check that PORT is not in use
- Verify firewall settings

### Inworld AI Not Responding
- Verify API credentials in `.env`
- Check scene IDs are correct
- Ensure scenes are published in Inworld Studio

### Supabase Connection Issues
- Verify URL and keys in `.env`
- Check RLS policies are correctly set
- Ensure database schema was executed

### Audio Not Working
- Check browser microphone permissions
- Ensure HTTPS is used in production (required for microphone access)
- Test with different browsers

## Contributing

1. Fork the repository
2. Create a feature branch: `git checkout -b feature/my-feature`
3. Commit changes: `git commit -am 'Add new feature'`
4. Push to branch: `git push origin feature/my-feature`
5. Submit a pull request

## License

MIT License - see LICENSE file for details

## Acknowledgments

- [Inworld AI](https://www.inworld.ai/) for conversational AI platform
- [Supabase](https://supabase.com/) for backend infrastructure
- Inspired by the [Inworld Language Learning Example](https://github.com/inworld-ai/language-learning-node)

## Support

For issues and questions:
- Open an issue on GitHub
- Check the documentation at `/docs`
- Contact support at your-email@example.com

---

**Happy Learning!** 🌍✨
