import { supabase, supabaseAdmin } from '../config/supabase.js';

export type Language = 'mandarin' | 'french';
export type ProficiencyLevel = 'beginner' | 'intermediate' | 'advanced';

export interface UserProfile {
  id: string;
  username: string;
  display_name?: string;
  created_at: string;
  updated_at: string;
}

export interface LanguageProgress {
  id: string;
  user_id: string;
  language: Language;
  proficiency_level: ProficiencyLevel;
  vocabulary_count: number;
  total_practice_time: number;
  current_streak: number;
  longest_streak: number;
  last_practice_date?: string;
  created_at: string;
  updated_at: string;
}

export class UserService {
  /**
   * Create or get user profile
   */
  static async createOrGetProfile(
    userId: string,
    username: string,
    displayName?: string
  ): Promise<UserProfile | null> {
    // Check if profile exists
    const { data: existingProfile } = await supabase
      .from('user_profiles')
      .select('*')
      .eq('id', userId)
      .single();

    if (existingProfile) {
      return existingProfile;
    }

    // Create new profile
    const { data, error } = await supabaseAdmin
      .from('user_profiles')
      .insert({
        id: userId,
        username,
        display_name: displayName || username,
      })
      .select()
      .single();

    if (error) {
      console.error('Error creating user profile:', error);
      return null;
    }

    return data;
  }

  /**
   * Get user's language progress
   */
  static async getLanguageProgress(
    userId: string,
    language: Language
  ): Promise<LanguageProgress | null> {
    const { data, error } = await supabase
      .from('language_progress')
      .select('*')
      .eq('user_id', userId)
      .eq('language', language)
      .single();

    if (error && error.code !== 'PGRST116') {
      // PGRST116 is "not found" error
      console.error('Error fetching language progress:', error);
      return null;
    }

    return data;
  }

  /**
   * Initialize language progress for a user
   */
  static async initializeLanguageProgress(
    userId: string,
    language: Language,
    proficiencyLevel: ProficiencyLevel = 'beginner'
  ): Promise<LanguageProgress | null> {
    const { data, error } = await supabase
      .from('language_progress')
      .insert({
        user_id: userId,
        language,
        proficiency_level: proficiencyLevel,
      })
      .select()
      .single();

    if (error) {
      console.error('Error initializing language progress:', error);
      return null;
    }

    return data;
  }

  /**
   * Update practice time and streak
   */
  static async updatePracticeStats(
    userId: string,
    language: Language,
    practiceTimeSeconds: number
  ): Promise<void> {
    const progress = await this.getLanguageProgress(userId, language);

    if (!progress) {
      console.error('Language progress not found');
      return;
    }

    const today = new Date().toISOString().split('T')[0];
    const lastPracticeDate = progress.last_practice_date;

    let newStreak = progress.current_streak;

    // Calculate streak
    if (!lastPracticeDate) {
      newStreak = 1;
    } else {
      const daysSinceLastPractice = Math.floor(
        (new Date(today).getTime() - new Date(lastPracticeDate).getTime()) / (1000 * 60 * 60 * 24)
      );

      if (daysSinceLastPractice === 0) {
        // Same day, keep streak
        newStreak = progress.current_streak;
      } else if (daysSinceLastPractice === 1) {
        // Consecutive day, increment streak
        newStreak = progress.current_streak + 1;
      } else {
        // Streak broken
        newStreak = 1;
      }
    }

    const { error } = await supabase
      .from('language_progress')
      .update({
        total_practice_time: progress.total_practice_time + practiceTimeSeconds,
        current_streak: newStreak,
        longest_streak: Math.max(newStreak, progress.longest_streak),
        last_practice_date: today,
      })
      .eq('id', progress.id);

    if (error) {
      console.error('Error updating practice stats:', error);
    }
  }

  /**
   * Increment vocabulary count
   */
  static async incrementVocabularyCount(
    userId: string,
    language: Language,
    count: number = 1
  ): Promise<void> {
    const progress = await this.getLanguageProgress(userId, language);

    if (!progress) {
      console.error('Language progress not found');
      return;
    }

    const { error } = await supabase
      .from('language_progress')
      .update({
        vocabulary_count: progress.vocabulary_count + count,
      })
      .eq('id', progress.id);

    if (error) {
      console.error('Error incrementing vocabulary count:', error);
    }
  }
}
