import { supabase } from '../config/supabase.js';
import { Language } from './user-service.js';

export interface ConversationSession {
  id: string;
  user_id: string;
  language: Language;
  scenario?: string;
  started_at: string;
  ended_at?: string;
  duration?: number;
  message_count: number;
}

export interface ChatMessage {
  id: string;
  session_id: string;
  user_id: string;
  role: 'user' | 'assistant';
  content: string;
  audio_url?: string;
  timestamp: string;
  metadata?: Record<string, any>;
}

export class ConversationService {
  /**
   * Start a new conversation session
   */
  static async startSession(
    userId: string,
    language: Language,
    scenario?: string
  ): Promise<ConversationSession | null> {
    const { data, error } = await supabase
      .from('conversation_sessions')
      .insert({
        user_id: userId,
        language,
        scenario,
      })
      .select()
      .single();

    if (error) {
      console.error('Error starting conversation session:', error);
      return null;
    }

    return data;
  }

  /**
   * End a conversation session
   */
  static async endSession(sessionId: string): Promise<void> {
    // Get session start time
    const { data: session } = await supabase
      .from('conversation_sessions')
      .select('started_at')
      .eq('id', sessionId)
      .single();

    if (!session) {
      console.error('Session not found');
      return;
    }

    const duration = Math.floor(
      (new Date().getTime() - new Date(session.started_at).getTime()) / 1000
    );

    const { error } = await supabase
      .from('conversation_sessions')
      .update({
        ended_at: new Date().toISOString(),
        duration,
      })
      .eq('id', sessionId);

    if (error) {
      console.error('Error ending conversation session:', error);
    }
  }

  /**
   * Add a message to the conversation
   */
  static async addMessage(
    sessionId: string,
    userId: string,
    role: 'user' | 'assistant',
    content: string,
    audioUrl?: string,
    metadata?: Record<string, any>
  ): Promise<ChatMessage | null> {
    const { data, error } = await supabase
      .from('chat_messages')
      .insert({
        session_id: sessionId,
        user_id: userId,
        role,
        content,
        audio_url: audioUrl,
        metadata,
      })
      .select()
      .single();

    if (error) {
      console.error('Error adding chat message:', error);
      return null;
    }

    // Update message count in session
    await this.incrementMessageCount(sessionId);

    return data;
  }

  /**
   * Get conversation history for a session
   */
  static async getSessionHistory(sessionId: string): Promise<ChatMessage[]> {
    const { data, error } = await supabase
      .from('chat_messages')
      .select('*')
      .eq('session_id', sessionId)
      .order('timestamp', { ascending: true });

    if (error) {
      console.error('Error fetching session history:', error);
      return [];
    }

    return data || [];
  }

  /**
   * Get all sessions for a user
   */
  static async getUserSessions(
    userId: string,
    language?: Language,
    limit: number = 20
  ): Promise<ConversationSession[]> {
    let query = supabase
      .from('conversation_sessions')
      .select('*')
      .eq('user_id', userId)
      .order('started_at', { ascending: false })
      .limit(limit);

    if (language) {
      query = query.eq('language', language);
    }

    const { data, error } = await query;

    if (error) {
      console.error('Error fetching user sessions:', error);
      return [];
    }

    return data || [];
  }

  /**
   * Get recent messages for learning material generation
   */
  static async getRecentMessagesForUser(
    userId: string,
    language: Language,
    limit: number = 50
  ): Promise<ChatMessage[]> {
    // Get recent sessions for this language
    const sessions = await this.getUserSessions(userId, language, 5);

    if (sessions.length === 0) {
      return [];
    }

    const sessionIds = sessions.map((s) => s.id);

    const { data, error } = await supabase
      .from('chat_messages')
      .select('*')
      .in('session_id', sessionIds)
      .order('timestamp', { ascending: false })
      .limit(limit);

    if (error) {
      console.error('Error fetching recent messages:', error);
      return [];
    }

    return data || [];
  }

  /**
   * Private: Increment message count for a session
   */
  private static async incrementMessageCount(sessionId: string): Promise<void> {
    const { data: session } = await supabase
      .from('conversation_sessions')
      .select('message_count')
      .eq('id', sessionId)
      .single();

    if (!session) return;

    await supabase
      .from('conversation_sessions')
      .update({
        message_count: session.message_count + 1,
      })
      .eq('id', sessionId);
  }

  /**
   * Get conversation context for AI (last N messages)
   */
  static async getConversationContext(
    sessionId: string,
    messageLimit: number = 10
  ): Promise<Array<{ role: 'user' | 'assistant'; content: string }>> {
    const messages = await this.getSessionHistory(sessionId);

    // Return last N messages
    return messages
      .slice(-messageLimit)
      .map((msg) => ({
        role: msg.role,
        content: msg.content,
      }));
  }
}
