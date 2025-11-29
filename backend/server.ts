import express, { Request, Response } from 'express';
import { WebSocketServer, WebSocket } from 'ws';
import { createServer } from 'http';
import cors from 'cors';
import dotenv from 'dotenv';
import { validateInworldConfig } from './config/inworld.js';
import { conversationController } from './controllers/conversation-controller.js';
import { UserService, Language, ProficiencyLevel } from './services/user-service.js';
import { VocabularyService } from './services/vocabulary-service.js';
import { AudioProcessor } from './helpers/audio-processor.js';

dotenv.config();

const app = express();
const server = createServer(app);
const wss = new WebSocketServer({ server });

const PORT = process.env.PORT || 3000;

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.static('frontend'));

// Validate configuration on startup
try {
  validateInworldConfig();
  console.log('✓ Inworld AI configuration validated');
} catch (error) {
  console.error('Configuration error:', error);
  process.exit(1);
}

// REST API Routes

/**
 * Health check
 */
app.get('/api/health', (req: Request, res: Response) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

/**
 * Get or create user profile
 */
app.post('/api/users/profile', async (req: Request, res: Response) => {
  const { userId, username, displayName } = req.body;

  if (!userId || !username) {
    return res.status(400).json({ error: 'userId and username are required' });
  }

  const profile = await UserService.createOrGetProfile(userId, username, displayName);

  if (!profile) {
    return res.status(500).json({ error: 'Failed to create profile' });
  }

  res.json(profile);
});

/**
 * Get language progress
 */
app.get('/api/users/:userId/progress/:language', async (req: Request, res: Response) => {
  const { userId, language } = req.params;

  if (!['mandarin', 'french'].includes(language)) {
    return res.status(400).json({ error: 'Invalid language' });
  }

  const progress = await UserService.getLanguageProgress(userId, language as Language);

  if (!progress) {
    return res.status(404).json({ error: 'Progress not found' });
  }

  res.json(progress);
});

/**
 * Initialize language progress
 */
app.post('/api/users/:userId/progress', async (req: Request, res: Response) => {
  const { userId } = req.params;
  const { language, proficiencyLevel } = req.body;

  if (!['mandarin', 'french'].includes(language)) {
    return res.status(400).json({ error: 'Invalid language' });
  }

  if (!['beginner', 'intermediate', 'advanced'].includes(proficiencyLevel)) {
    return res.status(400).json({ error: 'Invalid proficiency level' });
  }

  const progress = await UserService.initializeLanguageProgress(
    userId,
    language as Language,
    proficiencyLevel as ProficiencyLevel
  );

  if (!progress) {
    return res.status(500).json({ error: 'Failed to initialize progress' });
  }

  res.json(progress);
});

/**
 * Get conversation history
 */
app.get('/api/sessions/:sessionId/history', async (req: Request, res: Response) => {
  const { sessionId } = req.params;
  const history = await conversationController.getHistory(sessionId);
  res.json(history);
});

/**
 * Get user sessions
 */
app.get('/api/users/:userId/sessions', async (req: Request, res: Response) => {
  const { userId } = req.params;
  const { language } = req.query;

  const sessions = await conversationController.getUserSessions(
    userId,
    language as Language | undefined
  );

  res.json(sessions);
});

/**
 * Get user vocabulary
 */
app.get('/api/users/:userId/vocabulary/:language', async (req: Request, res: Response) => {
  const { userId, language } = req.params;

  if (!['mandarin', 'french'].includes(language)) {
    return res.status(400).json({ error: 'Invalid language' });
  }

  const vocabulary = await VocabularyService.getUserVocabulary(
    userId,
    language as Language
  );

  res.json(vocabulary);
});

/**
 * Add vocabulary
 */
app.post('/api/users/:userId/vocabulary', async (req: Request, res: Response) => {
  const { userId } = req.params;
  const { language, word, translation, pronunciation, contextSentence } = req.body;

  if (!['mandarin', 'french'].includes(language)) {
    return res.status(400).json({ error: 'Invalid language' });
  }

  const vocab = await VocabularyService.addVocabulary(
    userId,
    language as Language,
    word,
    translation,
    {
      pronunciation,
      contextSentence,
    }
  );

  if (!vocab) {
    return res.status(500).json({ error: 'Failed to add vocabulary' });
  }

  res.json(vocab);
});

// WebSocket handling
interface WebSocketMessage {
  type: 'start' | 'text' | 'audio' | 'end' | 'ping';
  sessionId?: string;
  userId?: string;
  language?: Language;
  scenario?: string;
  text?: string;
  audio?: string; // base64 encoded
  data?: any;
}

wss.on('connection', (ws: WebSocket) => {
  console.log('New WebSocket connection');

  let currentSessionId: string | null = null;

  ws.on('message', async (data: Buffer) => {
    try {
      const message: WebSocketMessage = JSON.parse(data.toString());

      switch (message.type) {
        case 'start':
          if (!message.userId || !message.language) {
            ws.send(JSON.stringify({ error: 'userId and language are required' }));
            return;
          }

          const state = await conversationController.startConversation(
            message.userId,
            message.language,
            message.scenario
          );

          if (!state) {
            ws.send(JSON.stringify({ error: 'Failed to start conversation' }));
            return;
          }

          currentSessionId = state.sessionId;

          ws.send(
            JSON.stringify({
              type: 'started',
              sessionId: state.sessionId,
              language: state.language,
              proficiencyLevel: state.proficiencyLevel,
            })
          );
          break;

        case 'text':
          if (!currentSessionId || !message.text) {
            ws.send(JSON.stringify({ error: 'Invalid message' }));
            return;
          }

          const textResult = await conversationController.sendTextMessage(
            currentSessionId,
            message.userId!,
            message.text
          );

          if (!textResult.success) {
            ws.send(JSON.stringify({ error: 'Failed to send message' }));
            return;
          }

          // Send responses back to client
          for (const response of textResult.responses || []) {
            ws.send(
              JSON.stringify({
                type: 'response',
                text: response.text,
                audio: response.audio
                  ? response.audio.toString('base64')
                  : undefined,
                emotions: response.emotions,
              })
            );
          }
          break;

        case 'audio':
          if (!currentSessionId || !message.audio) {
            ws.send(JSON.stringify({ error: 'Invalid message' }));
            return;
          }

          const audioBuffer = Buffer.from(message.audio, 'base64');

          const audioResult = await conversationController.sendAudioMessage(
            currentSessionId,
            message.userId!,
            audioBuffer,
            message.text
          );

          if (!audioResult.success) {
            ws.send(JSON.stringify({ error: 'Failed to send audio' }));
            return;
          }

          // Send responses back to client
          for (const response of audioResult.responses || []) {
            ws.send(
              JSON.stringify({
                type: 'response',
                text: response.text,
                audio: response.audio
                  ? response.audio.toString('base64')
                  : undefined,
                emotions: response.emotions,
              })
            );
          }
          break;

        case 'end':
          if (currentSessionId) {
            await conversationController.endConversation(currentSessionId);
            ws.send(JSON.stringify({ type: 'ended' }));
            currentSessionId = null;
          }
          break;

        case 'ping':
          ws.send(JSON.stringify({ type: 'pong' }));
          break;

        default:
          ws.send(JSON.stringify({ error: 'Unknown message type' }));
      }
    } catch (error) {
      console.error('WebSocket error:', error);
      ws.send(JSON.stringify({ error: 'Internal server error' }));
    }
  });

  ws.on('close', async () => {
    console.log('WebSocket connection closed');
    if (currentSessionId) {
      await conversationController.endConversation(currentSessionId);
    }
  });

  ws.on('error', (error) => {
    console.error('WebSocket error:', error);
  });
});

// Start server
server.listen(PORT, () => {
  console.log(`\n🚀 Language Learning Server started`);
  console.log(`📡 HTTP Server: http://localhost:${PORT}`);
  console.log(`🔌 WebSocket Server: ws://localhost:${PORT}`);
  console.log(`\n✨ Ready to learn Mandarin and French!\n`);
});

// Graceful shutdown
process.on('SIGTERM', () => {
  console.log('SIGTERM received, shutting down gracefully');
  server.close(() => {
    console.log('Server closed');
    process.exit(0);
  });
});
