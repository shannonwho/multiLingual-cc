// Application state
const state = {
  userId: null,
  username: null,
  selectedLanguage: null,
  proficiencyLevel: null,
  sessionId: null,
  isSessionActive: false
};

// Initialize services
const audioHandler = new AudioHandler();
const wsClient = new WebSocketClient();

// DOM elements
const welcomeScreen = document.getElementById('welcome-screen');
const chatScreen = document.getElementById('chat-screen');
const languageCards = document.querySelectorAll('.language-card');
const proficiencySelection = document.querySelector('.proficiency-selection');
const proficiencyBtns = document.querySelectorAll('.proficiency-btn');
const userInfo = document.querySelector('.user-info');
const usernameInput = document.getElementById('username-input');
const startLearningBtn = document.getElementById('start-learning-btn');
const messagesContainer = document.getElementById('messages-container');
const messageInput = document.getElementById('message-input');
const sendBtn = document.getElementById('send-btn');
const recordBtn = document.getElementById('record-btn');
const endSessionBtn = document.getElementById('end-session-btn');
const vocabularyBtn = document.getElementById('vocabulary-btn');
const historyBtn = document.getElementById('history-btn');
const selectedLanguageEl = document.getElementById('selected-language');
const userLevelEl = document.getElementById('user-level');
const statusIndicator = document.getElementById('status-indicator');
const vocabularyModal = document.getElementById('vocabulary-modal');
const historyModal = document.getElementById('history-modal');

// Generate unique user ID
state.userId = localStorage.getItem('userId') || `user_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
localStorage.setItem('userId', state.userId);

// Language selection
languageCards.forEach(card => {
  card.addEventListener('click', () => {
    languageCards.forEach(c => c.classList.remove('selected'));
    card.classList.add('selected');
    state.selectedLanguage = card.dataset.language;

    // Show proficiency selection
    proficiencySelection.classList.remove('hidden');
  });
});

// Proficiency level selection
proficiencyBtns.forEach(btn => {
  btn.addEventListener('click', () => {
    proficiencyBtns.forEach(b => b.classList.remove('selected'));
    btn.classList.add('selected');
    state.proficiencyLevel = btn.dataset.level;

    // Show user info
    userInfo.classList.remove('hidden');
  });
});

// Start learning
startLearningBtn.addEventListener('click', async () => {
  const username = usernameInput.value.trim();

  if (!username) {
    alert('Please enter your name');
    return;
  }

  if (!state.selectedLanguage || !state.proficiencyLevel) {
    alert('Please select a language and proficiency level');
    return;
  }

  state.username = username;

  // Initialize user profile
  await initializeUser();

  // Connect to WebSocket and start conversation
  await startConversation();
});

// Send text message
sendBtn.addEventListener('click', () => {
  sendTextMessage();
});

messageInput.addEventListener('keypress', (e) => {
  if (e.key === 'Enter') {
    sendTextMessage();
  }
});

// Voice recording
recordBtn.addEventListener('click', async () => {
  if (!audioHandler.isRecording) {
    // Start recording
    const initialized = await audioHandler.initialize();
    if (initialized) {
      audioHandler.startRecording();
      recordBtn.classList.add('recording');
      recordBtn.textContent = '⏹️';
    }
  } else {
    // Stop recording
    audioHandler.stopRecording();
    recordBtn.classList.remove('recording');
    recordBtn.textContent = '🎤';
  }
});

// Handle recorded audio
audioHandler.onRecordingComplete = async (audioBlob) => {
  if (state.isSessionActive) {
    showStatus('Processing audio...');
    await wsClient.sendAudio(state.userId, audioBlob);
  }
};

// End session
endSessionBtn.addEventListener('click', async () => {
  if (confirm('Are you sure you want to end this session?')) {
    await endConversation();
  }
});

// Vocabulary button
vocabularyBtn.addEventListener('click', async () => {
  await loadVocabulary();
  vocabularyModal.classList.remove('hidden');
});

// History button
historyBtn.addEventListener('click', async () => {
  await loadHistory();
  historyModal.classList.remove('hidden');
});

// Close modals
document.querySelectorAll('.close-modal').forEach(btn => {
  btn.addEventListener('click', () => {
    vocabularyModal.classList.add('hidden');
    historyModal.classList.add('hidden');
  });
});

// Click outside modal to close
[vocabularyModal, historyModal].forEach(modal => {
  modal.addEventListener('click', (e) => {
    if (e.target === modal) {
      modal.classList.add('hidden');
    }
  });
});

// Functions
async function initializeUser() {
  try {
    const response = await fetch('/api/users/profile', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        userId: state.userId,
        username: state.username,
        displayName: state.username
      })
    });

    if (!response.ok) {
      throw new Error('Failed to create user profile');
    }

    // Initialize language progress
    const progressResponse = await fetch(`/api/users/${state.userId}/progress`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        language: state.selectedLanguage,
        proficiencyLevel: state.proficiencyLevel
      })
    });

    if (!progressResponse.ok) {
      console.warn('Language progress may already exist');
    }
  } catch (error) {
    console.error('Error initializing user:', error);
    alert('Failed to initialize user. Please try again.');
  }
}

async function startConversation() {
  try {
    // Connect to WebSocket
    await wsClient.connect();

    // Set up message handlers
    wsClient.on('started', (message) => {
      state.sessionId = message.sessionId;
      state.isSessionActive = true;

      // Update UI
      selectedLanguageEl.textContent = state.selectedLanguage.toUpperCase();
      userLevelEl.textContent = state.proficiencyLevel;

      // Switch to chat screen
      welcomeScreen.classList.remove('active');
      chatScreen.classList.add('active');

      // Clear welcome message
      messagesContainer.innerHTML = '';

      addMessage('assistant', `Hello ${state.username}! I'm ready to help you practice ${state.selectedLanguage}. Let's start!`);
    });

    wsClient.on('response', (message) => {
      addMessage('assistant', message.text);

      if (message.audio) {
        audioHandler.playAudioQueue(message.audio);
      }

      hideStatus();
    });

    wsClient.on('ended', () => {
      state.isSessionActive = false;
      addMessage('assistant', 'Session ended. Great work today!');
    });

    wsClient.on('error', (message) => {
      console.error('WebSocket error:', message);
      alert('An error occurred. Please try again.');
      hideStatus();
    });

    // Start the conversation
    wsClient.startConversation(state.userId, state.selectedLanguage);

  } catch (error) {
    console.error('Error starting conversation:', error);
    alert('Failed to connect to server. Please try again.');
  }
}

function sendTextMessage() {
  const text = messageInput.value.trim();

  if (!text || !state.isSessionActive) {
    return;
  }

  addMessage('user', text);
  messageInput.value = '';

  showStatus('AI is typing...');
  wsClient.sendText(state.userId, text);
}

function addMessage(role, text, audioUrl) {
  const messageDiv = document.createElement('div');
  messageDiv.className = `message ${role}`;

  const bubble = document.createElement('div');
  bubble.className = 'message-bubble';
  bubble.textContent = text;

  if (audioUrl) {
    const audioDiv = document.createElement('div');
    audioDiv.className = 'message-audio';
    const audio = document.createElement('audio');
    audio.controls = true;
    audio.src = audioUrl;
    audioDiv.appendChild(audio);
    bubble.appendChild(audioDiv);
  }

  messageDiv.appendChild(bubble);
  messagesContainer.appendChild(messageDiv);

  // Scroll to bottom
  messagesContainer.scrollTop = messagesContainer.scrollHeight;
}

function showStatus(text) {
  statusIndicator.querySelector('.status-text').textContent = text;
  statusIndicator.classList.remove('hidden');
}

function hideStatus() {
  statusIndicator.classList.add('hidden');
}

async function endConversation() {
  if (state.isSessionActive) {
    wsClient.endConversation();
    state.isSessionActive = false;

    // Go back to welcome screen
    setTimeout(() => {
      chatScreen.classList.remove('active');
      welcomeScreen.classList.add('active');
      messagesContainer.innerHTML = '';

      // Reset selections
      languageCards.forEach(c => c.classList.remove('selected'));
      proficiencyBtns.forEach(b => b.classList.remove('selected'));
      proficiencySelection.classList.add('hidden');
      userInfo.classList.add('hidden');
      usernameInput.value = state.username;
    }, 1000);
  }
}

async function loadVocabulary() {
  try {
    const response = await fetch(`/api/users/${state.userId}/vocabulary/${state.selectedLanguage}`);
    const vocabulary = await response.json();

    const list = document.getElementById('vocabulary-list');
    list.innerHTML = '';

    if (vocabulary.length === 0) {
      list.innerHTML = '<p style="text-align: center; color: var(--text-secondary);">No vocabulary yet. Keep practicing!</p>';
      return;
    }

    vocabulary.forEach(item => {
      const div = document.createElement('div');
      div.className = 'vocabulary-item';
      div.innerHTML = `
        <h4>${item.word}</h4>
        <p>${item.translation}</p>
        ${item.pronunciation ? `<p style="font-style: italic; color: var(--text-secondary);">${item.pronunciation}</p>` : ''}
        ${item.context_sentence ? `<p style="margin-top: 0.5rem; font-size: 0.875rem;">"${item.context_sentence}"</p>` : ''}
        <p style="margin-top: 0.5rem; font-size: 0.75rem; color: var(--text-secondary);">Mastery: ${item.mastery_level}/5</p>
      `;
      list.appendChild(div);
    });
  } catch (error) {
    console.error('Error loading vocabulary:', error);
  }
}

async function loadHistory() {
  try {
    const response = await fetch(`/api/users/${state.userId}/sessions?language=${state.selectedLanguage}`);
    const sessions = await response.json();

    const list = document.getElementById('history-list');
    list.innerHTML = '';

    if (sessions.length === 0) {
      list.innerHTML = '<p style="text-align: center; color: var(--text-secondary);">No conversation history yet.</p>';
      return;
    }

    sessions.forEach(session => {
      const div = document.createElement('div');
      div.className = 'history-item';

      const date = new Date(session.started_at);
      const duration = session.duration ? `${Math.floor(session.duration / 60)}m` : 'In progress';

      div.innerHTML = `
        <h4>${session.scenario || 'General Conversation'}</h4>
        <div class="meta">
          <span>${date.toLocaleDateString()} ${date.toLocaleTimeString()}</span>
          <span>${session.message_count} messages • ${duration}</span>
        </div>
      `;

      div.addEventListener('click', () => {
        loadSessionHistory(session.id);
      });

      list.appendChild(div);
    });
  } catch (error) {
    console.error('Error loading history:', error);
  }
}

async function loadSessionHistory(sessionId) {
  try {
    const response = await fetch(`/api/sessions/${sessionId}/history`);
    const messages = await response.json();

    // Display messages (you could create a new modal or reuse existing)
    console.log('Session history:', messages);
    alert(`This session has ${messages.length} messages. Check console for details.`);
  } catch (error) {
    console.error('Error loading session history:', error);
  }
}

// Cleanup on page unload
window.addEventListener('beforeunload', () => {
  if (state.isSessionActive) {
    wsClient.endConversation();
  }
  wsClient.close();
  audioHandler.cleanup();
});
