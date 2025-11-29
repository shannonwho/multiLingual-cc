# Quick Setup Guide

This guide will walk you through setting up the MultiLingual language learning app from scratch.

## Part 1: Inworld AI Setup (15 minutes)

### Step 1: Create Inworld Account
1. Go to https://www.inworld.ai/
2. Click "Get Started" or "Sign Up"
3. Complete the registration process

### Step 2: Create Workspace
1. Log into [Inworld Studio](https://studio.inworld.ai/)
2. Create a new workspace or select an existing one
3. Note your **Workspace ID** (found in Settings → Integrations)

### Step 3: Create Mandarin Scene
1. Click "Create" → "New Scene"
2. Name it "Mandarin Tutor"
3. Configure the character:
   - **Name**: "Ling" (or your choice)
   - **Role**: Language tutor
   - **Language**: Chinese (Mandarin)
   - **Voice**: Select a native Mandarin voice
4. Add this persona prompt:
   ```
   You are a friendly and patient Mandarin language tutor. You help students practice conversational Mandarin Chinese at their proficiency level. Provide corrections gently and encourage students to speak more. Adapt your vocabulary and grammar complexity based on the student's level (beginner, intermediate, or advanced).
   ```
5. **Publish** the scene
6. Copy the **Scene ID** from the URL or scene settings

### Step 4: Create French Scene
1. Create another new scene
2. Name it "French Tutor"
3. Configure the character:
   - **Name**: "Marie" (or your choice)
   - **Role**: Language tutor
   - **Language**: French
   - **Voice**: Select a native French voice
4. Add this persona prompt:
   ```
   You are a friendly and patient French language tutor. You help students practice conversational French at their proficiency level. Provide corrections gently and encourage students to speak more. Adapt your vocabulary and grammar complexity based on the student's level (beginner, intermediate, or advanced).
   ```
5. **Publish** the scene
6. Copy the **Scene ID**

### Step 5: Get API Credentials
1. Navigate to Settings → Integrations
2. Create a new API Key (if needed)
3. Copy your **API Key** (it's Base64 encoded)
4. Keep these credentials safe!

## Part 2: Supabase Setup (10 minutes)

### Step 1: Create Supabase Project
1. Go to https://supabase.com/
2. Click "Start your project"
3. Sign in with GitHub (recommended) or email
4. Click "New Project"
5. Fill in:
   - **Name**: multilingual-app
   - **Database Password**: (generate a strong password and save it)
   - **Region**: Choose closest to you
6. Click "Create new project"
7. Wait 2-3 minutes for provisioning

### Step 2: Get API Credentials
1. Once project is ready, go to Settings → API
2. Copy these values:
   - **Project URL**: `https://xxxxx.supabase.co`
   - **Anon/Public Key**: `eyJhbGc...` (long string)
   - **Service Role Key**: `eyJhbGc...` (different long string - keep secret!)

### Step 3: Set Up Database
1. Go to SQL Editor in the left sidebar
2. Click "New Query"
3. Open `supabase/schema.sql` from this project
4. Copy the entire contents and paste into the query editor
5. Click "Run" to execute
6. You should see: "Success. No rows returned"
7. Go to Table Editor - you should now see all your tables!

### Step 4: Configure Authentication (Optional)
For now, we're using simple user IDs. If you want full auth:
1. Go to Authentication → Settings
2. Enable Email provider
3. Configure email templates as desired

## Part 3: Application Setup (5 minutes)

### Step 1: Install Dependencies
```bash
cd multiLingual-cc
npm install
```

### Step 2: Configure Environment Variables
```bash
# Copy the example file
cp .env.example .env

# Edit with your favorite editor
nano .env  # or: code .env, vim .env, etc.
```

Fill in your credentials:
```env
# From Inworld AI (Part 1)
INWORLD_API_KEY=eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...
INWORLD_WORKSPACE_ID=workspaces/xxxxx-xxxxx-xxxxx
INWORLD_SCENE_MANDARIN=workspaces/xxxxx/scenes/mandarin-tutor
INWORLD_SCENE_FRENCH=workspaces/xxxxx/scenes/french-tutor

# From Supabase (Part 2)
SUPABASE_URL=https://xxxxxxxxxxxxx.supabase.co
SUPABASE_ANON_KEY=eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...
SUPABASE_SERVICE_KEY=eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...

# Server settings
PORT=3000
NODE_ENV=development
```

### Step 3: Run the Application
```bash
# Development mode (auto-reload on changes)
npm run dev
```

You should see:
```
🚀 Language Learning Server started
📡 HTTP Server: http://localhost:3000
🔌 WebSocket Server: ws://localhost:3000

✨ Ready to learn Mandarin and French!
```

### Step 4: Test the Application
1. Open your browser to http://localhost:3000
2. You should see the welcome screen
3. Select a language (Mandarin or French)
4. Choose proficiency level
5. Enter your name
6. Click "Start Learning"
7. Try sending a message!

## Part 4: Verification Checklist

- [ ] Inworld AI workspace created
- [ ] Mandarin scene created and published
- [ ] French scene created and published
- [ ] Inworld API credentials copied
- [ ] Supabase project created
- [ ] Database schema executed successfully
- [ ] Supabase credentials copied
- [ ] `.env` file created and filled
- [ ] Dependencies installed (`npm install`)
- [ ] Server starts without errors (`npm run dev`)
- [ ] Can access http://localhost:3000
- [ ] Can select language and start conversation
- [ ] Can send and receive messages
- [ ] Audio recording works (microphone permission granted)

## Common Issues

### "Missing Inworld API Key" Error
- Double-check `.env` file has `INWORLD_API_KEY`
- Ensure no quotes around the key
- Verify the key is Base64 encoded (starts with `eyJ`)

### "Failed to connect to Supabase" Error
- Verify `SUPABASE_URL` and keys are correct
- Check URL doesn't have trailing slash
- Ensure keys are complete (very long strings)

### "Scene not found" Error
- Verify scene IDs in `.env` are correct
- Ensure scenes are **published** in Inworld Studio
- Check workspace ID matches your scenes

### WebSocket Connection Failed
- Ensure port 3000 is not in use: `lsof -i :3000`
- Try a different port in `.env`: `PORT=3001`
- Check firewall isn't blocking the connection

### Microphone Not Working
- Grant microphone permissions in browser
- Use HTTPS in production (HTTP only works on localhost)
- Try a different browser (Chrome/Edge recommended)

## Next Steps

Once everything is working:

1. **Test Both Languages**: Try conversations in both Mandarin and French
2. **Check Vocabulary**: Add some words and view them in the vocabulary modal
3. **Review History**: End a session and check the history modal
4. **Monitor Database**: Go to Supabase Table Editor and see data being created
5. **Customize**: Modify the tutor personas in Inworld Studio
6. **Deploy**: Consider deploying to Vercel, Railway, or similar

## Getting Help

If you're stuck:
1. Check the main README.md for detailed documentation
2. Review error messages in browser console (F12)
3. Check server logs in terminal
4. Verify all credentials are correct
5. Open an issue on GitHub with:
   - Error message
   - Steps to reproduce
   - Environment (OS, Node version, etc.)

---

**Congratulations!** You've successfully set up your AI language learning platform! 🎉
