import { ConversationService } from '../services/conversation-service.js';
import { UserService, Language, ProficiencyLevel } from '../services/user-service.js';
import { inworldService } from '../services/inworld-service.js';
import { VocabularyService } from '../services/vocabulary-service.js';

export interface ConversationState {
  sessionId: string;
  userId: string;
  language: Language;
  proficiencyLevel: ProficiencyLevel;
  scenario?: string;
  isActive: boolean;
  startedAt: Date;
}

export class ConversationController {
  private activeSessions: Map<string, ConversationState> = new Map();

  /**
   * Start a new conversation
   */
  async startConversation(
    userId: string,
    language: Language,
    scenario?: string
  ): Promise<ConversationState | null> {
    try {
      // Get or create user profile
      const profile = await UserService.createOrGetProfile(userId, userId);
      if (!profile) {
        throw new Error('Failed to create user profile');
      }

      // Get or initialize language progress
      let progress = await UserService.getLanguageProgress(userId, language);
      if (!progress) {
        progress = await UserService.initializeLanguageProgress(userId, language);
        if (!progress) {
          throw new Error('Failed to initialize language progress');
        }
      }

      // Create conversation session in database
      const session = await ConversationService.startSession(userId, language, scenario);
      if (!session) {
        throw new Error('Failed to start conversation session');
      }

      // Initialize Inworld conversation
      await inworldService.initializeConversation(session.id, language, {
        name: profile.display_name || profile.username,
        proficiencyLevel: progress.proficiency_level,
      });

      // Create conversation state
      const state: ConversationState = {
        sessionId: session.id,
        userId,
        language,
        proficiencyLevel: progress.proficiency_level,
        scenario,
        isActive: true,
        startedAt: new Date(),
      };

      this.activeSessions.set(session.id, state);

      return state;
    } catch (error) {
      console.error('Error starting conversation:', error);
      return null;
    }
  }

  /**
   * Send text message
   */
  async sendTextMessage(
    sessionId: string,
    userId: string,
    text: string
  ): Promise<{ success: boolean; responses?: any[] }> {
    const state = this.activeSessions.get(sessionId);
    if (!state || !state.isActive) {
      return { success: false };
    }

    try {
      // Save user message to database
      await ConversationService.addMessage(sessionId, userId, 'user', text);

      // Send to Inworld AI
      const responses = await inworldService.sendText(sessionId, state.language, text);

      // Save AI responses to database
      for (const response of responses) {
        await ConversationService.addMessage(
          sessionId,
          userId,
          'assistant',
          response.text,
          undefined,
          {
            emotions: response.emotions,
            conversationId: response.conversationId,
          }
        );
      }

      return { success: true, responses };
    } catch (error) {
      console.error('Error sending text message:', error);
      return { success: false };
    }
  }

  /**
   * Send audio message
   */
  async sendAudioMessage(
    sessionId: string,
    userId: string,
    audioBuffer: Buffer,
    transcribedText?: string
  ): Promise<{ success: boolean; responses?: any[] }> {
    const state = this.activeSessions.get(sessionId);
    if (!state || !state.isActive) {
      return { success: false };
    }

    try {
      // Save user message to database
      if (transcribedText) {
        await ConversationService.addMessage(
          sessionId,
          userId,
          'user',
          transcribedText,
          undefined,
          { hasAudio: true }
        );
      }

      // Send to Inworld AI
      const responses = await inworldService.sendAudio(
        sessionId,
        state.language,
        audioBuffer
      );

      // Save AI responses to database
      for (const response of responses) {
        await ConversationService.addMessage(
          sessionId,
          userId,
          'assistant',
          response.text,
          undefined,
          {
            emotions: response.emotions,
            conversationId: response.conversationId,
            hasAudio: !!response.audio,
          }
        );
      }

      return { success: true, responses };
    } catch (error) {
      console.error('Error sending audio message:', error);
      return { success: false };
    }
  }

  /**
   * End conversation
   */
  async endConversation(sessionId: string): Promise<void> {
    const state = this.activeSessions.get(sessionId);
    if (!state) return;

    try {
      // Calculate practice time
      const practiceTime = Math.floor(
        (new Date().getTime() - state.startedAt.getTime()) / 1000
      );

      // Update practice stats
      await UserService.updatePracticeStats(
        state.userId,
        state.language,
        practiceTime
      );

      // End session in database
      await ConversationService.endSession(sessionId);

      // Close Inworld session
      inworldService.closeSession(sessionId);

      // Mark as inactive
      state.isActive = false;
      this.activeSessions.delete(sessionId);
    } catch (error) {
      console.error('Error ending conversation:', error);
    }
  }

  /**
   * Get conversation history
   */
  async getHistory(sessionId: string) {
    return await ConversationService.getSessionHistory(sessionId);
  }

  /**
   * Get user sessions
   */
  async getUserSessions(userId: string, language?: Language) {
    return await ConversationService.getUserSessions(userId, language);
  }

  /**
   * Get active session state
   */
  getActiveSession(sessionId: string): ConversationState | undefined {
    return this.activeSessions.get(sessionId);
  }

  /**
   * Add vocabulary from conversation
   */
  async addVocabulary(
    sessionId: string,
    word: string,
    translation: string,
    options?: {
      pronunciation?: string;
      contextSentence?: string;
    }
  ): Promise<void> {
    const state = this.activeSessions.get(sessionId);
    if (!state) return;

    await VocabularyService.addVocabulary(
      state.userId,
      state.language,
      word,
      translation,
      {
        ...options,
        sessionId,
      }
    );

    // Increment vocabulary count
    await UserService.incrementVocabularyCount(state.userId, state.language);
  }
}

// Singleton instance
export const conversationController = new ConversationController();
