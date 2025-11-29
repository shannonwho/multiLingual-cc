-- Enable UUID extension
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- Users table (extends Supabase auth.users)
CREATE TABLE public.user_profiles (
    id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
    username TEXT UNIQUE NOT NULL,
    display_name TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Language proficiency tracking
CREATE TABLE public.language_progress (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL REFERENCES public.user_profiles(id) ON DELETE CASCADE,
    language TEXT NOT NULL CHECK (language IN ('mandarin', 'french')),
    proficiency_level TEXT NOT NULL CHECK (proficiency_level IN ('beginner', 'intermediate', 'advanced')),
    vocabulary_count INTEGER DEFAULT 0,
    total_practice_time INTEGER DEFAULT 0, -- in seconds
    current_streak INTEGER DEFAULT 0,
    longest_streak INTEGER DEFAULT 0,
    last_practice_date DATE,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE(user_id, language)
);

-- Conversation sessions
CREATE TABLE public.conversation_sessions (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL REFERENCES public.user_profiles(id) ON DELETE CASCADE,
    language TEXT NOT NULL CHECK (language IN ('mandarin', 'french')),
    scenario TEXT, -- e.g., 'restaurant', 'travel', 'business'
    started_at TIMESTAMPTZ DEFAULT NOW(),
    ended_at TIMESTAMPTZ,
    duration INTEGER, -- in seconds
    message_count INTEGER DEFAULT 0
);

-- Chat messages (conversation history)
CREATE TABLE public.chat_messages (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    session_id UUID NOT NULL REFERENCES public.conversation_sessions(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES public.user_profiles(id) ON DELETE CASCADE,
    role TEXT NOT NULL CHECK (role IN ('user', 'assistant')),
    content TEXT NOT NULL,
    audio_url TEXT, -- URL to stored audio file if applicable
    timestamp TIMESTAMPTZ DEFAULT NOW(),
    metadata JSONB -- store additional info like pronunciation score, detected language, etc.
);

-- Flashcards
CREATE TABLE public.flashcards (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    language TEXT NOT NULL CHECK (language IN ('mandarin', 'french')),
    front_text TEXT NOT NULL,
    back_text TEXT NOT NULL,
    front_audio_url TEXT,
    back_audio_url TEXT,
    difficulty_level TEXT CHECK (difficulty_level IN ('beginner', 'intermediate', 'advanced')),
    category TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- User flashcard progress (for spaced repetition)
CREATE TABLE public.user_flashcard_progress (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL REFERENCES public.user_profiles(id) ON DELETE CASCADE,
    flashcard_id UUID NOT NULL REFERENCES public.flashcards(id) ON DELETE CASCADE,
    ease_factor DECIMAL DEFAULT 2.5,
    interval INTEGER DEFAULT 0, -- days until next review
    repetitions INTEGER DEFAULT 0,
    next_review_date DATE,
    last_reviewed_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE(user_id, flashcard_id)
);

-- Vocabulary learned
CREATE TABLE public.vocabulary (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL REFERENCES public.user_profiles(id) ON DELETE CASCADE,
    language TEXT NOT NULL CHECK (language IN ('mandarin', 'french')),
    word TEXT NOT NULL,
    translation TEXT NOT NULL,
    pronunciation TEXT,
    audio_url TEXT,
    context_sentence TEXT,
    learned_from_session_id UUID REFERENCES public.conversation_sessions(id) ON DELETE SET NULL,
    times_reviewed INTEGER DEFAULT 0,
    mastery_level INTEGER DEFAULT 1 CHECK (mastery_level BETWEEN 1 AND 5),
    created_at TIMESTAMPTZ DEFAULT NOW(),
    last_reviewed_at TIMESTAMPTZ,
    UNIQUE(user_id, language, word)
);

-- Learning analytics
CREATE TABLE public.learning_analytics (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL REFERENCES public.user_profiles(id) ON DELETE CASCADE,
    language TEXT NOT NULL CHECK (language IN ('mandarin', 'french')),
    date DATE NOT NULL,
    practice_time INTEGER DEFAULT 0, -- in seconds
    messages_sent INTEGER DEFAULT 0,
    new_words_learned INTEGER DEFAULT 0,
    flashcards_reviewed INTEGER DEFAULT 0,
    pronunciation_accuracy DECIMAL, -- average score for the day
    created_at TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE(user_id, language, date)
);

-- Indexes for performance
CREATE INDEX idx_chat_messages_session ON public.chat_messages(session_id);
CREATE INDEX idx_chat_messages_user ON public.chat_messages(user_id);
CREATE INDEX idx_chat_messages_timestamp ON public.chat_messages(timestamp DESC);
CREATE INDEX idx_conversation_sessions_user ON public.conversation_sessions(user_id);
CREATE INDEX idx_language_progress_user ON public.language_progress(user_id);
CREATE INDEX idx_vocabulary_user_language ON public.vocabulary(user_id, language);
CREATE INDEX idx_user_flashcard_progress_next_review ON public.user_flashcard_progress(user_id, next_review_date);

-- Row Level Security (RLS) Policies
ALTER TABLE public.user_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.language_progress ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.conversation_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.chat_messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_flashcard_progress ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.vocabulary ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.learning_analytics ENABLE ROW LEVEL SECURITY;

-- Policies: Users can only access their own data
CREATE POLICY "Users can view own profile" ON public.user_profiles
    FOR SELECT USING (auth.uid() = id);

CREATE POLICY "Users can update own profile" ON public.user_profiles
    FOR UPDATE USING (auth.uid() = id);

CREATE POLICY "Users can view own language progress" ON public.language_progress
    FOR ALL USING (auth.uid() = user_id);

CREATE POLICY "Users can view own conversation sessions" ON public.conversation_sessions
    FOR ALL USING (auth.uid() = user_id);

CREATE POLICY "Users can view own chat messages" ON public.chat_messages
    FOR ALL USING (auth.uid() = user_id);

CREATE POLICY "Users can view own flashcard progress" ON public.user_flashcard_progress
    FOR ALL USING (auth.uid() = user_id);

CREATE POLICY "Users can view own vocabulary" ON public.vocabulary
    FOR ALL USING (auth.uid() = user_id);

CREATE POLICY "Users can view own analytics" ON public.learning_analytics
    FOR ALL USING (auth.uid() = user_id);

-- Everyone can read flashcards (they're shared resources)
CREATE POLICY "Anyone can view flashcards" ON public.flashcards
    FOR SELECT USING (true);

-- Functions for automatic timestamp updates
CREATE OR REPLACE FUNCTION public.handle_updated_at()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Triggers for updated_at
CREATE TRIGGER set_updated_at_user_profiles
    BEFORE UPDATE ON public.user_profiles
    FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

CREATE TRIGGER set_updated_at_language_progress
    BEFORE UPDATE ON public.language_progress
    FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();
