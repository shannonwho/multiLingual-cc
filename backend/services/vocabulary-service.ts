import { supabase } from '../config/supabase.js';
import { Language } from './user-service.js';

export interface Vocabulary {
  id: string;
  user_id: string;
  language: Language;
  word: string;
  translation: string;
  pronunciation?: string;
  audio_url?: string;
  context_sentence?: string;
  learned_from_session_id?: string;
  times_reviewed: number;
  mastery_level: number;
  created_at: string;
  last_reviewed_at?: string;
}

export class VocabularyService {
  /**
   * Add new vocabulary word
   */
  static async addVocabulary(
    userId: string,
    language: Language,
    word: string,
    translation: string,
    options?: {
      pronunciation?: string;
      audioUrl?: string;
      contextSentence?: string;
      sessionId?: string;
    }
  ): Promise<Vocabulary | null> {
    const { data, error } = await supabase
      .from('vocabulary')
      .insert({
        user_id: userId,
        language,
        word,
        translation,
        pronunciation: options?.pronunciation,
        audio_url: options?.audioUrl,
        context_sentence: options?.contextSentence,
        learned_from_session_id: options?.sessionId,
      })
      .select()
      .single();

    if (error) {
      // If word already exists, update it instead
      if (error.code === '23505') {
        return await this.updateVocabulary(userId, language, word, translation, options);
      }
      console.error('Error adding vocabulary:', error);
      return null;
    }

    return data;
  }

  /**
   * Update existing vocabulary
   */
  static async updateVocabulary(
    userId: string,
    language: Language,
    word: string,
    translation: string,
    options?: {
      pronunciation?: string;
      audioUrl?: string;
      contextSentence?: string;
      sessionId?: string;
    }
  ): Promise<Vocabulary | null> {
    const { data, error } = await supabase
      .from('vocabulary')
      .update({
        translation,
        pronunciation: options?.pronunciation,
        audio_url: options?.audioUrl,
        context_sentence: options?.contextSentence,
      })
      .eq('user_id', userId)
      .eq('language', language)
      .eq('word', word)
      .select()
      .single();

    if (error) {
      console.error('Error updating vocabulary:', error);
      return null;
    }

    return data;
  }

  /**
   * Get user's vocabulary for a language
   */
  static async getUserVocabulary(
    userId: string,
    language: Language,
    options?: {
      minMasteryLevel?: number;
      maxMasteryLevel?: number;
      limit?: number;
    }
  ): Promise<Vocabulary[]> {
    let query = supabase
      .from('vocabulary')
      .select('*')
      .eq('user_id', userId)
      .eq('language', language)
      .order('created_at', { ascending: false });

    if (options?.minMasteryLevel) {
      query = query.gte('mastery_level', options.minMasteryLevel);
    }

    if (options?.maxMasteryLevel) {
      query = query.lte('mastery_level', options.maxMasteryLevel);
    }

    if (options?.limit) {
      query = query.limit(options.limit);
    }

    const { data, error } = await query;

    if (error) {
      console.error('Error fetching vocabulary:', error);
      return [];
    }

    return data || [];
  }

  /**
   * Update vocabulary review stats
   */
  static async recordReview(
    vocabularyId: string,
    correct: boolean
  ): Promise<void> {
    const { data: vocab } = await supabase
      .from('vocabulary')
      .select('*')
      .eq('id', vocabularyId)
      .single();

    if (!vocab) return;

    let newMasteryLevel = vocab.mastery_level;

    if (correct) {
      newMasteryLevel = Math.min(5, vocab.mastery_level + 1);
    } else {
      newMasteryLevel = Math.max(1, vocab.mastery_level - 1);
    }

    await supabase
      .from('vocabulary')
      .update({
        times_reviewed: vocab.times_reviewed + 1,
        mastery_level: newMasteryLevel,
        last_reviewed_at: new Date().toISOString(),
      })
      .eq('id', vocabularyId);
  }

  /**
   * Get vocabulary that needs review
   */
  static async getVocabularyForReview(
    userId: string,
    language: Language,
    limit: number = 10
  ): Promise<Vocabulary[]> {
    // Get words with low mastery level or not reviewed recently
    const { data, error } = await supabase
      .from('vocabulary')
      .select('*')
      .eq('user_id', userId)
      .eq('language', language)
      .lte('mastery_level', 3)
      .order('last_reviewed_at', { ascending: true, nullsFirst: true })
      .limit(limit);

    if (error) {
      console.error('Error fetching vocabulary for review:', error);
      return [];
    }

    return data || [];
  }
}
