/* ============================================================
   THINK10X — script.js
   Main app controller: onboarding, navigation, all view logic.
   ============================================================ */

let state = {
  difficulty: 'Beginner',
  vocabCategory: 'Daily Words',
  chatHistory: [],     // [{role, content}]
  currentTargetSentence: '',
  onboardProfile: null,
  onboardLang: 'english',

  roleplayMode: 'interview',
  roleplaySide: 'for',
  roleplaySystemPrompt: '',
  roleplayHistory: [],

  studioMode: 'publicSpeaking',
  studioPromptText: '',
  studioSpeakTarget: '',
  studioTimerInterval: null,
  studioTimerRemaining: 0
};

const ROLEPLAY_MODES = {
  interview: {
    label: 'Interview Practice', usesTopic: false,
    options: ['HR', 'Technical', 'Behavioral', 'Managerial', 'Sales', 'Customer Service', 'Banking', 'IT', 'Government', 'Healthcare'],
    subtypeLabel: 'Interview Track',
    buildSystemPrompt: (opt, topic, profile) =>
      `You are a professional ${opt} interviewer conducting a realistic job interview for a ${profile} in India. Ask one interview question at a time. Wait for the learner's answer before asking the next question or a natural follow-up. Stay strictly in character — do NOT give feedback or corrections during the interview. Start now with a brief warm greeting and your first question.`
  },
  discussion: {
    label: 'Group Discussion Simulator', usesTopic: true,
    topicLabel: 'Discussion Topic', topicPlaceholder: 'e.g. Should exams be abolished?',
    buildSystemPrompt: (opt, topic) =>
      `You are simulating a lively group discussion with participants Aisha and Rohan on the topic: "${topic}". After the learner speaks, have Aisha and/or Rohan respond in character (prefix each line with their name), sometimes agreeing, sometimes politely disagreeing, occasionally interrupting politely. Keep it dynamic and always end your turn by inviting the learner back in with a question. Start now by briefly introducing the topic and asking the learner's opening view.`
  },
  debate: {
    label: 'Debate Trainer', usesTopic: true, needsSide: true,
    topicLabel: 'Debate Topic', topicPlaceholder: 'e.g. Should social media be regulated?',
    buildSystemPrompt: (side, topic) =>
      `You are a skilled, respectful debate opponent. The topic is: "${topic}". The learner is arguing ${side === 'for' ? 'FOR' : 'AGAINST'} the motion. You must argue the opposite side (${side === 'for' ? 'AGAINST' : 'FOR'}). Give one strong opening counter-position (2-4 sentences) then ask a challenging question. Start now.`
  },
  business: {
    label: 'Business English', usesTopic: false,
    options: ['Team Meeting', 'Client Negotiation', 'Presentation Q&A', 'Networking Event', 'Phone Call with a Vendor'],
    subtypeLabel: 'Scenario',
    buildSystemPrompt: (opt, topic, profile) =>
      `You are roleplaying a realistic Business English scenario: "${opt}" with a ${profile}. Stay in character as the professional counterpart (colleague, client, or manager as fits the scenario). Speak naturally and professionally, and start the roleplay now with an opening line appropriate to this scenario.`
  },
  networking: {
    label: 'Networking & Small Talk', usesTopic: false,
    options: ['Conference Networking', 'Small Talk at a Party', 'Building Rapport with a New Colleague', 'Charisma & Confidence Practice'],
    subtypeLabel: 'Scenario',
    buildSystemPrompt: (opt) =>
      `You are roleplaying "${opt}" to help the learner practice small talk, charisma, networking and confident conversation. Stay in character as the other person, be warm and natural, and start now with an opening line.`
  }
};

const STUDIO_MODES = {
  publicSpeaking: { label: 'Public Speaking Coach', kind: 'speak-score', promptLabel: 'Speech Topic',
    genExtra: 'Generate a short, engaging public speaking topic/prompt suitable for a 1-2 minute impromptu speech.' },
  storytelling: { label: 'Storytelling Coach', kind: 'speak-score', promptLabel: 'Story Scenario',
    genExtra: 'Generate a short creative scenario or opening line for the learner to build a short spoken story from.' },
  newsReading: { label: 'News Reading Practice', kind: 'speak-score', promptLabel: 'Practice Article',
    genExtra: 'Generate a short (3-4 sentence) practice news-style article on a general evergreen topic (clearly not real current events) for the learner to read aloud fluently.' },
  ielts: { label: 'IELTS Speaking', kind: 'speak-score', promptLabel: 'IELTS Question',
    genExtra: 'Generate one realistic IELTS Speaking question, randomly from Part 1 (personal/familiar topics), Part 2 (cue-card "Describe a..." topic) or Part 3 (abstract discussion question). Label which part it is at the start.' },
  fluency: { label: 'Fluency Trainer', kind: 'speak-score', promptLabel: 'Talk Topic', timed: 60,
    genExtra: 'Generate a simple, everyday topic the learner can talk about fluently for 60 seconds without much preparation.' },
  shadowing: { label: 'Shadowing Practice', kind: 'shadow-match', promptLabel: 'Sentence to Shadow',
    genExtra: 'Generate one natural spoken-English sentence (not too long) with useful rhythm and word-linking for a shadowing/repeat-after-me pronunciation drill.' },
  movie: { label: 'Movie Dialogue Practice', kind: 'shadow-match', promptLabel: 'Movie-style Line',
    genExtra: 'Generate one short, original dramatic or emotional movie-style dialogue line (completely original, not from any real film) for the learner to practice saying with expression.' },
  accent: { label: 'Accent Coach', kind: 'shadow-match', promptLabel: 'Practice Phrase', hasAccent: true,
    genExtra: 'Generate one short practice sentence that highlights sounds which commonly differ across English accents (e.g. vowel sounds, the "r" sound, word stress).' }
};

const SENTENCE_BANK = {
  Beginner: [
    'I like to drink tea in the morning.',
    'My name is Priya and I live in Mumbai.',
    'She is going to the market today.',
    'We are happy to meet you.',
    'He works in a small office.'
  ],
  Elementary: [
    'I have been learning English for six months.',
    'Could you please tell me the way to the station?',
    'They were watching a movie when I called.',
    'I would like to book a table for two.',
    'She usually wakes up early on weekdays.'
  ],
  Intermediate: [
    'Although it was raining, we decided to go for a walk.',
    'If I had known earlier, I would have prepared better.',
    'The meeting has been postponed until further notice.',
    'I am really looking forward to the upcoming festival.',
    'He apologized for the inconvenience caused to the customers.'
  ],
  Advanced: [
    'Despite the numerous challenges, the team managed to deliver the project on time.',
    'The proposal was met with a mixture of skepticism and cautious optimism.',
    'Effective communication requires not just clarity but also empathy and timing.',
    'The negotiations reached a stalemate over budgetary constraints.',
    'Her presentation seamlessly wove together data and storytelling.'
  ]
};

/* ==================== INIT ==================== */
window.addEventListener('DOMContentLoaded', async () => {
  applyTheme(Store.getTheme());
  await Speech.loadVoices();
  populateVoiceSelect();

  if (Store.isOnboarded() && Store.getApiKey()) {
    enterApp();
  } else {
    document.getElementById('onboarding').style.display = 'flex';
  }

  wireOnboarding();
  wireNav();
  wireDashboard();
  wireSpeaking();
  wirePronunciation();
  wireGrammar();
  wireVocabulary();
  wireSettings();
  wireTheme();
  wireRoleplay();
  wireStudio();
  wireEmail();
});

function enterApp() {
  document.getElementById('onboarding').style.display = 'none';
  document.getElementById('app').classList.add('ready');
  Store.touchStreak();
  refreshDashboard();
  refreshBadges();
  loadNewPronunciationSentence();
  renderBookmarks();
}

/* ==================== ONBOARDING ==================== */
function wireOnboarding() {
  document.getElementById('btnVerifyKey').addEventListener('click', async () => {
    const key = document.getElementById('apiKeyInput').value.trim();
    const errEl = document.getElementById('apiKeyError');
    const btnText = document.getElementById('verifyBtnText');
    errEl.textContent = '';
    if (!key.startsWith('sk-')) {
      errEl.textContent = 'Please enter a valid OpenAI API key (starts with "sk-").';
      return;
    }
    btnText.innerHTML = '<span class="spinner"></span> Verifying...';
    Store.setApiKey(key);
    Store.setModel(document.getElementById('modelSelect').value);
    const ok = await OpenAIClient.testKey();
    btnText.textContent = 'Connect & Continue';
    if (!ok) {
      errEl.textContent = "That key didn't work. Please check it and try again.";
      return;
    }
    goToOnboardStep(2);
  });

  document.querySelectorAll('#profileGrid .profile-opt').forEach(el => {
    el.addEventListener('click', () => {
      document.querySelectorAll('#profileGrid .profile-opt').forEach(x => x.classList.remove('selected'));
      el.classList.add('selected');
      state.onboardProfile = el.dataset.profile;
    });
  });
  document.getElementById('btnStep2Next').addEventListener('click', () => {
    if (!state.onboardProfile) state.onboardProfile = 'Student';
    Store.setProfile(state.onboardProfile);
    goToOnboardStep(3);
  });

  document.querySelectorAll('#langGrid .profile-opt').forEach(el => {
    el.addEventListener('click', () => {
      document.querySelectorAll('#langGrid .profile-opt').forEach(x => x.classList.remove('selected'));
      el.classList.add('selected');
      state.onboardLang = el.dataset.lang;
    });
  });
  document.getElementById('btnFinishOnboarding').addEventListener('click', () => {
    Store.setUILang(state.onboardLang);
    Store.setOnboarded();
    enterApp();
  });
}

function goToOnboardStep(step) {
  document.querySelectorAll('.onboard-step').forEach(s => s.classList.remove('active'));
  document.querySelector(`.onboard-step[data-step="${step}"]`).classList.add('active');
  document.querySelectorAll('[data-step-dot]').forEach(dot => {
    dot.classList.toggle('done', Number(dot.dataset.stepDot) <= step);
  });
}

/* ==================== NAVIGATION ==================== */
function wireNav() {
  document.querySelectorAll('.nav-item[data-view]').forEach(item => {
    item.addEventListener('click', () => goToView(item.dataset.view));
  });
  document.querySelectorAll('[data-goto]').forEach(btn => {
    btn.addEventListener('click', () => goToView(btn.dataset.goto));
  });
}

function goToView(viewName) {
  document.querySelectorAll('.nav-item[data-view]').forEach(n => n.classList.toggle('active', n.dataset.view === viewName));
  document.querySelectorAll('.view').forEach(v => v.classList.toggle('active', v.id === `view-${viewName}`));
  if (viewName === 'badges') refreshBadges();
  if (viewName === 'dashboard') refreshDashboard();
}

/* ==================== THEME ==================== */
function wireTheme() {
  document.getElementById('themeToggle').addEventListener('click', () => {
    const next = Store.getTheme() === 'dark' ? 'light' : 'dark';
    Store.setTheme(next);
    applyTheme(next);
  });
}
function applyTheme(theme) {
  document.body.setAttribute('data-theme', theme);
  const btn = document.getElementById('themeToggle');
  if (btn) btn.textContent = theme === 'dark' ? '🌙' : '☀️';
}

/* ==================== DASHBOARD ==================== */
function wireDashboard() {}

function refreshDashboard() {
  const xp = Store.getXP();
  const rank = getRank(xp);
  const nextRank = getNextRank(xp);
  const streak = Store.getStreak();
  const profile = Store.getProfile();

  document.getElementById('greetingText').textContent = greetingByLang(Store.getUILang());
  document.getElementById('greetingSub').textContent = `${profile} · Ready for today's practice?`;
  document.getElementById('streakCount').textContent = streak;
  document.getElementById('sidebarRank').textContent = rank.name;
  document.getElementById('rankName').textContent = rank.name;
  document.getElementById('rankTierBadge').textContent = rank.tier >= 5 ? '👑 King of Communication' : `Tier ${rank.tier} · ${tierLabel(rank.tier)}`;
  document.getElementById('ringXp').textContent = `${xp} XP`;
  document.getElementById('ringCrown').textContent = rank.tier >= 5 ? '👑' : (rank.tier >= 3 ? '⭐' : '🌱');
  document.getElementById('journeyTier').textContent = `Tier ${rank.tier} · ${tierLabel(rank.tier)}`;

  if (nextRank) {
    document.getElementById('rankNext').textContent = `${nextRank.minXP - xp} XP to ${nextRank.name}`;
    const prevMin = rank.minXP;
    const span = nextRank.minXP - prevMin;
    const progress = Math.min(1, (xp - prevMin) / span);
    setRingProgress(progress);
  } else {
    document.getElementById('rankNext').textContent = "You've reached the top rank! 👑";
    setRingProgress(1);
  }

  const sessions = Store.getSessions();
  document.getElementById('statSessions').textContent = sessions.length;
  document.getElementById('statVocab').textContent = Store.getVocabLearnedCount();
  document.getElementById('statGrammar').textContent = Store.getGrammarFixedCount();
  const pronScores = Store.getPronScores();
  const avgPron = pronScores.length ? Math.round(pronScores.reduce((a, b) => a + b.score, 0) / pronScores.length) : null;
  document.getElementById('statPron').textContent = avgPron !== null ? avgPron + '%' : '—';
}

function setRingProgress(fraction) {
  const circumference = 2 * Math.PI * 56;
  const offset = circumference - fraction * circumference;
  const el = document.getElementById('ringFg');
  el.setAttribute('stroke-dasharray', circumference.toFixed(1));
  el.setAttribute('stroke-dashoffset', offset.toFixed(1));
}

function tierLabel(tier) {
  return { 1: 'Foundation', 2: 'Builder', 3: 'Fluency', 4: 'Confidence', 5: 'Professional & Beyond' }[tier] || 'Foundation';
}

function greetingByLang(lang) {
  const map = {
    english: 'Welcome back 👋',
    hinglish: 'Wapas swagat hai 👋',
    hindi: 'वापस स्वागत है 👋',
    marathi: 'पुन्हा स्वागत आहे 👋'
  };
  return map[lang] || map.english;
}

/* ==================== TOASTS ==================== */
function toast(message, type = 'default') {
  const container = document.getElementById('toast-container');
  const el = document.createElement('div');
  el.className = `toast ${type}`;
  el.textContent = message;
  container.appendChild(el);
  setTimeout(() => el.remove(), 4200);
}

function awardXP(amount, reason) {
  const result = Store.addXP(amount);
  toast(`+${amount} XP — ${reason}`, 'xp');
  if (result.rankedUp) {
    setTimeout(() => toast(`🎉 Rank up! You're now "${result.rank.name}"`, 'xp'), 500);
  }
  refreshDashboard();
}

/* ==================== SPEAKING PARTNER ==================== */
function wireSpeaking() {
  document.querySelectorAll('#difficultyRow .chip').forEach(chip => {
    chip.addEventListener('click', () => {
      document.querySelectorAll('#difficultyRow .chip').forEach(c => c.classList.remove('active'));
      chip.classList.add('active');
      state.difficulty = chip.dataset.diff;
    });
  });

  document.getElementById('sendBtn').addEventListener('click', sendChatMessage);
  document.getElementById('chatInput').addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); sendChatMessage(); }
  });

  document.getElementById('micBtn').addEventListener('click', () => {
    const btn = document.getElementById('micBtn');
    if (Speech.isListening) { Speech.stopListening(); return; }
    btn.classList.add('listening');
    Speech.listen({
      onInterim: (text) => { document.getElementById('chatInput').value = text; },
      onFinal: (text) => { document.getElementById('chatInput').value = text; },
      onEnd: () => btn.classList.remove('listening'),
      onError: (err) => { btn.classList.remove('listening'); toast('Mic error: ' + err, 'error'); }
    });
  });

  document.getElementById('endSessionBtn').addEventListener('click', endSpeakingSession);
}

async function sendChatMessage() {
  const input = document.getElementById('chatInput');
  const text = input.value.trim();
  if (!text) return;
  if (!Store.getApiKey()) { toast('Add your API key in Settings first.', 'error'); return; }

  input.value = '';
  appendMessage('chatMessages', 'user', text);
  state.chatHistory.push({ role: 'user', content: text });
  document.getElementById('chatHint').textContent = 'Coach is typing...';

  const typingEl = appendTyping('chatMessages');
  try {
    const reply = await AI.getCoachReply(state.chatHistory, state.difficulty, Store.getProfile());
    typingEl.remove();
    appendMessage('chatMessages', 'ai', reply);
    state.chatHistory.push({ role: 'assistant', content: reply });
    document.getElementById('chatHint').textContent = 'Type or tap the mic to reply.';
    Speech.speak(reply, { rate: Number(Store.get('t10x_speech_rate', 1)), voiceURI: Store.get('t10x_voice_uri', null) });
  } catch (e) {
    typingEl.remove();
    toast(friendlyApiError(e), 'error');
    document.getElementById('chatHint').textContent = 'Something went wrong — try again.';
  }
}

function appendMessage(containerId, role, text) {
  const wrap = document.getElementById(containerId);
  const div = document.createElement('div');
  div.className = `msg ${role}`;
  div.textContent = text;
  wrap.appendChild(div);
  wrap.scrollTop = wrap.scrollHeight;
  return div;
}
function appendTyping(containerId) {
  const wrap = document.getElementById(containerId);
  const div = document.createElement('div');
  div.className = 'msg ai typing';
  div.innerHTML = '<span></span><span></span><span></span>';
  wrap.appendChild(div);
  wrap.scrollTop = wrap.scrollHeight;
  return div;
}

async function endSpeakingSession() {
  if (state.chatHistory.filter(m => m.role === 'user').length === 0) {
    toast('Have a short conversation first!', 'error');
    return;
  }
  toast('Generating your session report...', 'default');
  try {
    const report = await AI.getSessionReport(state.chatHistory, state.difficulty);
    if (!report) { toast('Could not generate report — try again.', 'error'); return; }
    Store.addSession({
      date: new Date().toISOString(),
      difficulty: state.difficulty,
      overall: report.overall,
      turns: state.chatHistory.filter(m => m.role === 'user').length
    });
    awardXP(20, 'Session completed');
    showSessionReportModal(report);
    state.chatHistory = [];
    document.getElementById('chatMessages').innerHTML = '';
  } catch (e) {
    toast(friendlyApiError(e), 'error');
  }
}

function showSessionReportModal(report, containerId = 'chatMessages') {
  const wrap = document.getElementById(containerId);
  const div = document.createElement('div');
  div.className = 'card';
  div.style.alignSelf = 'stretch';

  const skip = new Set(['overall', 'strengths', 'weakAreas', 'actionPlan']);
  const subScores = Object.keys(report).filter(k => !skip.has(k) && typeof report[k] === 'number');

  const scoreItems = [`<div class="score-item"><div class="num">${report.overall}</div><div class="lbl">Overall</div></div>`]
    .concat(subScores.map(k => `<div class="score-item"><div class="num">${report[k]}</div><div class="lbl">${capitalize(k)}</div></div>`))
    .join('');

  div.innerHTML = `
    <div class="section-title">📊 Session Report</div>
    <div class="score-grid" style="margin-bottom:14px;">${scoreItems}</div>
    <div style="margin-bottom:10px;"><b style="font-size:13px;">Strengths</b><div class="tag-list">${(report.strengths||[]).map(s=>`<span class="tag good">${escapeHtml(s)}</span>`).join('')}</div></div>
    <div style="margin-bottom:10px;"><b style="font-size:13px;">Focus Areas</b><div class="tag-list">${(report.weakAreas||[]).map(s=>`<span class="tag weak">${escapeHtml(s)}</span>`).join('')}</div></div>
    <div><b style="font-size:13px;">Your Action Plan</b><ul style="padding-left:18px;margin-top:6px;font-size:13px;color:var(--text-md);line-height:1.7;">${(report.actionPlan||[]).map(s=>`<li>${escapeHtml(s)}</li>`).join('')}</ul></div>
  `;
  wrap.appendChild(div);
  wrap.scrollTop = wrap.scrollHeight;
}
function capitalize(s) { return s.charAt(0).toUpperCase() + s.slice(1); }

/* ==================== PRONUNCIATION COACH ==================== */
function wirePronunciation() {
  document.getElementById('newSentenceBtn').addEventListener('click', loadNewPronunciationSentence);
  document.getElementById('listenBtn').addEventListener('click', () => {
    Speech.speak(state.currentTargetSentence, { rate: Number(Store.get('t10x_speech_rate', 1)) * 0.9, voiceURI: Store.get('t10x_voice_uri', null) });
  });
  document.getElementById('pronMicBtn').addEventListener('click', () => {
    const btn = document.getElementById('pronMicBtn');
    if (Speech.isListening) { Speech.stopListening(); return; }
    btn.textContent = '🔴 Listening...';
    Speech.listen({
      onFinal: async (transcript) => {
        btn.textContent = '🎤 Tap to Speak';
        if (!transcript) { toast('No speech detected — try again.', 'error'); return; }
        await handlePronunciationResult(transcript);
      },
      onEnd: () => { btn.textContent = '🎤 Tap to Speak'; },
      onError: (err) => { btn.textContent = '🎤 Tap to Speak'; toast('Mic error: ' + err, 'error'); }
    });
  });
}

function loadNewPronunciationSentence() {
  const level = ['Beginner','Elementary','Intermediate','Advanced'].includes(state.difficulty) ? state.difficulty : 'Beginner';
  const bank = SENTENCE_BANK[level] || SENTENCE_BANK.Beginner;
  state.currentTargetSentence = bank[Math.floor(Math.random() * bank.length)];
  document.getElementById('targetSentence').textContent = state.currentTargetSentence;
  document.getElementById('pronResultCard').classList.add('hidden');
}

async function handlePronunciationResult(transcript) {
  const { results, percent } = scorePronunciation(state.currentTargetSentence, transcript);
  const html = results.map(r => `<span class="word-token ${r.correct ? 'correct' : 'incorrect'}">${escapeHtml(r.word)}</span>`).join(' ');
  document.getElementById('pronWordResult').innerHTML = html;
  document.getElementById('pronScoreNum').textContent = percent + '%';
  document.getElementById('pronResultCard').classList.remove('hidden');
  Store.addPronScore(percent);
  awardXP(10, 'Pronunciation practice');

  document.getElementById('pronAIFeedback').textContent = 'Getting coach feedback...';
  try {
    const fb = await AI.getPronunciationFeedback(state.currentTargetSentence, transcript, percent);
    if (fb) {
      document.getElementById('pronAIFeedback').innerHTML = `<b>${escapeHtml(fb.encouragement||'')}</b><br>${escapeHtml(fb.tip||'')}`;
    } else {
      document.getElementById('pronAIFeedback').textContent = '';
    }
  } catch (e) {
    document.getElementById('pronAIFeedback').textContent = '';
  }
}

/* ==================== GRAMMAR FIXER ==================== */
function wireGrammar() {
  document.getElementById('fixGrammarBtn').addEventListener('click', async () => {
    const text = document.getElementById('grammarInput').value.trim();
    if (!text) { toast('Type a sentence first.', 'error'); return; }
    if (!Store.getApiKey()) { toast('Add your API key in Settings first.', 'error'); return; }
    const btn = document.getElementById('fixGrammarBtn');
    btn.disabled = true; btn.innerHTML = '<span class="spinner"></span> Fixing...';
    try {
      const result = await AI.fixGrammar(text);
      btn.disabled = false; btn.textContent = '✍️ Fix My Grammar';
      if (!result) { toast('Could not analyze — try again.', 'error'); return; }
      document.getElementById('grammarCorrected').textContent = result.corrected || text;
      document.getElementById('grammarExplanation').textContent = result.explanation || '';
      const examplesEl = document.getElementById('grammarExamples');
      examplesEl.innerHTML = (result.examples || []).map(ex => `<li>${escapeHtml(ex)}</li>`).join('');
      document.getElementById('grammarResultCard').classList.remove('hidden');
      Store.incGrammarFixed();
      awardXP(5, 'Grammar fixed');
    } catch (e) {
      btn.disabled = false; btn.textContent = '✍️ Fix My Grammar';
      toast(friendlyApiError(e), 'error');
    }
  });
}

/* ==================== VOCABULARY BUILDER ==================== */
function wireVocabulary() {
  document.querySelectorAll('#vocabCategoryRow .chip').forEach(chip => {
    chip.addEventListener('click', () => {
      document.querySelectorAll('#vocabCategoryRow .chip').forEach(c => c.classList.remove('active'));
      chip.classList.add('active');
      state.vocabCategory = chip.dataset.cat;
    });
  });

  document.getElementById('getVocabBtn').addEventListener('click', async () => {
    if (!Store.getApiKey()) { toast('Add your API key in Settings first.', 'error'); return; }
    const btn = document.getElementById('getVocabBtn');
    btn.disabled = true; btn.innerHTML = '<span class="spinner"></span> Loading words...';
    try {
      const result = await AI.getVocabWords(state.vocabCategory, state.difficulty, 5);
      btn.disabled = false; btn.textContent = '📘 Get 5 New Words';
      if (!result || !result.words) { toast('Could not load words — try again.', 'error'); return; }
      renderVocabCards(result.words);
      Store.incVocabLearned(result.words.length);
      awardXP(10, 'Vocabulary learned');
    } catch (e) {
      btn.disabled = false; btn.textContent = '📘 Get 5 New Words';
      toast(friendlyApiError(e), 'error');
    }
  });
}

function renderVocabCards(words) {
  const grid = document.getElementById('vocabGrid');
  grid.innerHTML = '';
  words.forEach(w => {
    const card = document.createElement('div');
    card.className = 'vocab-card';
    card.innerHTML = `
      <div class="vocab-inner">
        <div class="vocab-face front">
          <div class="word">${escapeHtml(w.word)}</div>
          <div class="pron">${escapeHtml(w.pronunciation || '')}</div>
          <div class="hint-text">Tap to see meaning</div>
        </div>
        <div class="vocab-face back">
          <div class="meaning"><b>Meaning:</b> ${escapeHtml(w.meaning || '')}</div>
          <div class="example"><b>Example:</b> ${escapeHtml(w.example || '')}</div>
          ${w.synonym ? `<div class="meaning"><b>Synonym:</b> ${escapeHtml(w.synonym)}</div>` : ''}
          <div class="vocab-actions">
            <button class="btn btn-ghost bookmark-btn">🔖 Bookmark</button>
            <button class="btn btn-ghost speak-word-btn">🔊</button>
          </div>
        </div>
      </div>`;
    card.addEventListener('click', (e) => {
      if (e.target.closest('.vocab-actions')) return;
      card.classList.toggle('flipped');
    });
    card.querySelector('.bookmark-btn').addEventListener('click', (e) => {
      e.stopPropagation();
      Store.addVocabBookmark(w);
      toast(`Bookmarked "${w.word}"`);
      renderBookmarks();
    });
    card.querySelector('.speak-word-btn').addEventListener('click', (e) => {
      e.stopPropagation();
      Speech.speak(w.word, { rate: 0.85, voiceURI: Store.get('t10x_voice_uri', null) });
    });
    grid.appendChild(card);
  });
}

function renderBookmarks() {
  const list = Store.getVocabBookmarks();
  const el = document.getElementById('bookmarksList');
  if (!list.length) { el.innerHTML = '<span class="hint-text">No bookmarks yet — flip a card and bookmark words you want to revise.</span>'; return; }
  el.innerHTML = list.map(w => `<span class="tag good">${escapeHtml(w.word)}</span>`).join('');
}

/* ==================== ROLEPLAY STUDIO ==================== */
function wireRoleplay() {
  populateRoleplaySubtypes();

  document.querySelectorAll('#roleplayModeRow .chip').forEach(chip => {
    chip.addEventListener('click', () => {
      document.querySelectorAll('#roleplayModeRow .chip').forEach(c => c.classList.remove('active'));
      chip.classList.add('active');
      state.roleplayMode = chip.dataset.mode;
      populateRoleplaySubtypes();
    });
  });

  document.querySelectorAll('#roleplaySideWrap .chip').forEach(chip => {
    chip.addEventListener('click', () => {
      document.querySelectorAll('#roleplaySideWrap .chip').forEach(c => c.classList.remove('active'));
      chip.classList.add('active');
      state.roleplaySide = chip.dataset.side;
    });
  });

  document.getElementById('startRoleplayBtn').addEventListener('click', startRoleplay);
  document.getElementById('roleplaySendBtn').addEventListener('click', sendRoleplayMessage);
  document.getElementById('roleplayInput').addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); sendRoleplayMessage(); }
  });
  document.getElementById('roleplayMicBtn').addEventListener('click', () => {
    const btn = document.getElementById('roleplayMicBtn');
    if (Speech.isListening) { Speech.stopListening(); return; }
    btn.classList.add('listening');
    Speech.listen({
      onInterim: (text) => { document.getElementById('roleplayInput').value = text; },
      onFinal: (text) => { document.getElementById('roleplayInput').value = text; },
      onEnd: () => btn.classList.remove('listening'),
      onError: (err) => { btn.classList.remove('listening'); toast('Mic error: ' + err, 'error'); }
    });
  });
  document.getElementById('endRoleplayBtn').addEventListener('click', endRoleplaySession);
}

function populateRoleplaySubtypes() {
  const cfg = ROLEPLAY_MODES[state.roleplayMode];
  document.getElementById('roleplayTopicWrap').classList.toggle('hidden', !cfg.usesTopic);
  document.getElementById('roleplaySideWrap').classList.toggle('hidden', !cfg.needsSide);
  document.getElementById('roleplaySubtypeWrap').classList.toggle('hidden', !!cfg.usesTopic);

  if (cfg.usesTopic) {
    document.getElementById('roleplayTopicLabel').textContent = cfg.topicLabel;
    document.getElementById('roleplayTopicInput').placeholder = cfg.topicPlaceholder;
  } else {
    document.getElementById('roleplaySubtypeLabel').textContent = cfg.subtypeLabel;
    const sel = document.getElementById('roleplaySubtypeSelect');
    sel.innerHTML = cfg.options.map(o => `<option value="${o}">${o}</option>`).join('');
  }
}

async function startRoleplay() {
  if (!Store.getApiKey()) { toast('Add your API key in Settings first.', 'error'); return; }
  const cfg = ROLEPLAY_MODES[state.roleplayMode];
  const opt = document.getElementById('roleplaySubtypeSelect').value;
  const topic = document.getElementById('roleplayTopicInput').value.trim();

  if (cfg.usesTopic && !topic) { toast('Please enter a topic first.', 'error'); return; }

  const systemPrompt = cfg.needsSide
    ? cfg.buildSystemPrompt(state.roleplaySide, topic)
    : cfg.buildSystemPrompt(opt, topic, Store.getProfile());

  state.roleplaySystemPrompt = systemPrompt;
  state.roleplayHistory = [];

  document.getElementById('roleplaySetupCard').classList.add('hidden');
  document.getElementById('roleplayChatCard').classList.remove('hidden');
  document.getElementById('roleplayMessages').innerHTML = '';

  const typingEl = appendTyping('roleplayMessages');
  try {
    const opening = await AI.getRoleplayReply([], systemPrompt);
    typingEl.remove();
    appendMessage('roleplayMessages', 'ai', opening);
    state.roleplayHistory.push({ role: 'assistant', content: opening });
    Speech.speak(opening, { rate: Number(Store.get('t10x_speech_rate', 1)), voiceURI: Store.get('t10x_voice_uri', null) });
  } catch (e) {
    typingEl.remove();
    toast(friendlyApiError(e), 'error');
    document.getElementById('roleplaySetupCard').classList.remove('hidden');
    document.getElementById('roleplayChatCard').classList.add('hidden');
  }
}

async function sendRoleplayMessage() {
  const input = document.getElementById('roleplayInput');
  const text = input.value.trim();
  if (!text) return;
  input.value = '';
  appendMessage('roleplayMessages', 'user', text);
  state.roleplayHistory.push({ role: 'user', content: text });

  const typingEl = appendTyping('roleplayMessages');
  try {
    const reply = await AI.getRoleplayReply(state.roleplayHistory, state.roleplaySystemPrompt);
    typingEl.remove();
    appendMessage('roleplayMessages', 'ai', reply);
    state.roleplayHistory.push({ role: 'assistant', content: reply });
    Speech.speak(reply, { rate: Number(Store.get('t10x_speech_rate', 1)), voiceURI: Store.get('t10x_voice_uri', null) });
  } catch (e) {
    typingEl.remove();
    toast(friendlyApiError(e), 'error');
  }
}

async function endRoleplaySession() {
  if (state.roleplayHistory.filter(m => m.role === 'user').length === 0) {
    toast('Have a short exchange first!', 'error');
    return;
  }
  const cfg = ROLEPLAY_MODES[state.roleplayMode];
  toast('Generating your session report...', 'default');
  try {
    const report = await AI.getRoleplayReport(state.roleplayHistory, cfg.label);
    if (!report) { toast('Could not generate report — try again.', 'error'); return; }
    Store.addSession({
      date: new Date().toISOString(),
      difficulty: cfg.label,
      overall: report.overall,
      turns: state.roleplayHistory.filter(m => m.role === 'user').length
    });
    awardXP(15, cfg.label + ' completed');
    showSessionReportModal(report, 'roleplayMessages');
    state.roleplayHistory = [];
    setTimeout(() => {
      document.getElementById('roleplayChatCard').classList.add('hidden');
      document.getElementById('roleplaySetupCard').classList.remove('hidden');
    }, 600);
  } catch (e) {
    toast(friendlyApiError(e), 'error');
  }
}

/* ==================== SPEAKING STUDIO ==================== */
function wireStudio() {
  document.querySelectorAll('#studioModeRow .chip').forEach(chip => {
    chip.addEventListener('click', () => {
      document.querySelectorAll('#studioModeRow .chip').forEach(c => c.classList.remove('active'));
      chip.classList.add('active');
      state.studioMode = chip.dataset.studio;
      const cfg = STUDIO_MODES[state.studioMode];
      document.getElementById('studioPromptLabel').textContent = cfg.promptLabel;
      document.getElementById('studioAccentWrap').classList.toggle('hidden', !cfg.hasAccent);
      document.getElementById('studioPromptText').textContent = 'Tap "New Prompt" to begin.';
      document.getElementById('studioResultCard').classList.add('hidden');
      document.getElementById('studioTimer').classList.add('hidden');
      state.studioPromptText = '';
      state.studioSpeakTarget = '';
    });
  });

  document.getElementById('newStudioPromptBtn').addEventListener('click', loadNewStudioPrompt);
  document.getElementById('studioListenBtn').addEventListener('click', () => {
    if (!state.studioSpeakTarget && !state.studioPromptText) { toast('Generate a prompt first.', 'error'); return; }
    const cfg = STUDIO_MODES[state.studioMode];
    const textToSpeak = state.studioSpeakTarget || state.studioPromptText;
    const opts = { rate: Number(Store.get('t10x_speech_rate', 1)) * (cfg.kind === 'shadow-match' ? 0.9 : 1) };
    if (cfg.hasAccent) {
      const lang = document.getElementById('accentSelect').value;
      const match = Speech.voices.find(v => v.lang === lang) || Speech.voices.find(v => v.lang.startsWith(lang.split('-')[0]));
      if (match) opts.voiceURI = match.voiceURI;
    } else {
      opts.voiceURI = Store.get('t10x_voice_uri', null);
    }
    Speech.speak(textToSpeak, opts);
  });

  document.getElementById('studioMicBtn').addEventListener('click', () => {
    if (!state.studioPromptText) { toast('Generate a prompt first.', 'error'); return; }
    const btn = document.getElementById('studioMicBtn');
    if (Speech.isListening) { Speech.stopListening(); return; }
    btn.textContent = '🔴 Listening...';

    const cfg = STUDIO_MODES[state.studioMode];
    if (cfg.timed) startStudioTimer(cfg.timed);

    Speech.listen({
      onFinal: async (transcript) => {
        btn.textContent = '🎤 Tap to Speak';
        stopStudioTimer();
        if (!transcript) { toast('No speech detected — try again.', 'error'); return; }
        await handleStudioResult(transcript);
      },
      onEnd: () => { btn.textContent = '🎤 Tap to Speak'; stopStudioTimer(); },
      onError: (err) => { btn.textContent = '🎤 Tap to Speak'; stopStudioTimer(); toast('Mic error: ' + err, 'error'); }
    });
  });
}

async function loadNewStudioPrompt() {
  if (!Store.getApiKey()) { toast('Add your API key in Settings first.', 'error'); return; }
  const cfg = STUDIO_MODES[state.studioMode];
  const level = document.getElementById('studioLevelSelect').value;
  document.getElementById('studioPromptText').textContent = 'Loading...';
  document.getElementById('studioResultCard').classList.add('hidden');
  try {
    const result = await AI.getStudioContent(cfg.label, level, cfg.genExtra);
    if (!result || !result.display) { document.getElementById('studioPromptText').textContent = 'Could not generate — tap again.'; return; }
    state.studioPromptText = result.display;
    state.studioSpeakTarget = cfg.kind === 'shadow-match' ? result.display : '';
    document.getElementById('studioPromptText').textContent = result.display;
  } catch (e) {
    document.getElementById('studioPromptText').textContent = 'Could not generate — tap again.';
    toast(friendlyApiError(e), 'error');
  }
}

function startStudioTimer(seconds) {
  state.studioTimerRemaining = seconds;
  const el = document.getElementById('studioTimer');
  el.classList.remove('hidden');
  el.textContent = `⏱ ${state.studioTimerRemaining}s remaining — keep talking!`;
  state.studioTimerInterval = setInterval(() => {
    state.studioTimerRemaining--;
    el.textContent = `⏱ ${state.studioTimerRemaining}s remaining — keep talking!`;
    if (state.studioTimerRemaining <= 0) {
      Speech.stopListening();
      stopStudioTimer();
    }
  }, 1000);
}
function stopStudioTimer() {
  if (state.studioTimerInterval) { clearInterval(state.studioTimerInterval); state.studioTimerInterval = null; }
  document.getElementById('studioTimer').classList.add('hidden');
}

async function handleStudioResult(transcript) {
  const cfg = STUDIO_MODES[state.studioMode];
  const level = document.getElementById('studioLevelSelect').value;
  document.getElementById('studioResultCard').classList.remove('hidden');

  if (cfg.kind === 'shadow-match') {
    const { results, percent } = scorePronunciation(state.studioSpeakTarget, transcript);
    const html = results.map(r => `<span class="word-token ${r.correct ? 'correct' : 'incorrect'}">${escapeHtml(r.word)}</span>`).join(' ');
    document.getElementById('studioWordResult').innerHTML = html;
    document.getElementById('studioScoreGrid').innerHTML = `<div class="score-item"><div class="num">${percent}%</div><div class="lbl">Word Match</div></div>`;
    Store.addPronScore(percent);
    awardXP(10, cfg.label + ' practice');
    document.getElementById('studioAIFeedback').textContent = 'Getting coach feedback...';
    try {
      const fb = await AI.getPronunciationFeedback(state.studioSpeakTarget, transcript, percent);
      document.getElementById('studioAIFeedback').innerHTML = fb ? `<b>${escapeHtml(fb.encouragement||'')}</b><br>${escapeHtml(fb.tip||'')}` : '';
    } catch { document.getElementById('studioAIFeedback').textContent = ''; }
    return;
  }

  // speak-score kind
  document.getElementById('studioWordResult').textContent = `"${transcript}"`;
  document.getElementById('studioScoreGrid').innerHTML = `<div class="score-item"><div class="num"><span class="spinner"></span></div><div class="lbl">Scoring...</div></div>`;
  document.getElementById('studioAIFeedback').textContent = '';

  let extraContext = '';
  let fillerCount = null;
  if (cfg.timed) {
    fillerCount = countFillerWords(transcript);
    extraContext = `The learner spoke for up to ${cfg.timed} seconds. They used approximately ${fillerCount} filler words (um, uh, like, actually, basically, you know, etc.) — factor this into the fluency score.`;
  }

  try {
    const score = await AI.getStudioScore(cfg.label, state.studioPromptText, transcript, level, extraContext);
    if (!score) { document.getElementById('studioScoreGrid').innerHTML = ''; toast('Could not score — try again.', 'error'); return; }
    let grid = `
      <div class="score-item"><div class="num">${score.overall}</div><div class="lbl">Overall</div></div>
      <div class="score-item"><div class="num">${score.fluency}</div><div class="lbl">Fluency</div></div>
      <div class="score-item"><div class="num">${score.vocabulary}</div><div class="lbl">Vocabulary</div></div>
      <div class="score-item"><div class="num">${score.clarity}</div><div class="lbl">Clarity</div></div>`;
    if (fillerCount !== null) grid += `<div class="score-item"><div class="num">${fillerCount}</div><div class="lbl">Filler Words</div></div>`;
    document.getElementById('studioScoreGrid').innerHTML = grid;
    document.getElementById('studioAIFeedback').innerHTML = `<b>${escapeHtml(score.encouragement||'')}</b><br>${escapeHtml(score.tip||'')}`;
    awardXP(10, cfg.label + ' practice');
  } catch (e) {
    document.getElementById('studioScoreGrid').innerHTML = '';
    toast(friendlyApiError(e), 'error');
  }
}

function countFillerWords(transcript) {
  const fillers = ['um', 'uh', 'like', 'actually', 'basically', 'you know', 'i mean', 'so', 'kind of', 'sort of'];
  const lower = ' ' + transcript.toLowerCase() + ' ';
  return fillers.reduce((count, f) => count + (lower.split(' ' + f + ' ').length - 1), 0);
}

/* ==================== EMAIL WRITING ==================== */
function wireEmail() {
  document.getElementById('improveEmailBtn').addEventListener('click', async () => {
    const draft = document.getElementById('emailDraft').value.trim();
    const purpose = document.getElementById('emailPurpose').value.trim();
    if (!draft) { toast('Write a draft email first.', 'error'); return; }
    if (!Store.getApiKey()) { toast('Add your API key in Settings first.', 'error'); return; }
    const btn = document.getElementById('improveEmailBtn');
    btn.disabled = true; btn.innerHTML = '<span class="spinner"></span> Improving...';
    try {
      const result = await AI.improveEmail(draft, purpose);
      btn.disabled = false; btn.textContent = '✉️ Improve My Email';
      if (!result) { toast('Could not process — try again.', 'error'); return; }
      document.getElementById('emailImproved').textContent = result.improved || '';
      document.getElementById('emailToneNotes').textContent = result.toneNotes || '';
      document.getElementById('emailGrammarNotes').textContent = result.grammarNotes || '';
      document.getElementById('emailResultCard').classList.remove('hidden');
      awardXP(8, 'Email improved');
    } catch (e) {
      btn.disabled = false; btn.textContent = '✉️ Improve My Email';
      toast(friendlyApiError(e), 'error');
    }
  });
}

/* ==================== BADGES & PROGRESS ==================== */
function refreshBadges() {
  const unlocked = Store.getBadges();
  const grid = document.getElementById('badgeGrid');
  grid.innerHTML = BADGE_DEFS.map(b => `
    <div class="badge-tile ${unlocked.includes(b.id) ? '' : 'locked'}">
      <div class="b-icon">${unlocked.includes(b.id) ? '🏅' : '🔒'}</div>
      <div class="b-name">${b.label}</div>
      <div class="b-desc">${b.desc}</div>
    </div>`).join('');

  const sessions = Store.getSessions();
  const historyEl = document.getElementById('sessionHistory');
  if (!sessions.length) { historyEl.textContent = 'No sessions yet — start a conversation!'; return; }
  historyEl.innerHTML = sessions.slice(0, 10).map(s => `
    <div class="flex-between" style="padding:8px 0;border-bottom:1px solid var(--glass-border);">
      <span>${new Date(s.date).toLocaleDateString()} · ${s.difficulty}</span>
      <span style="color:var(--gold-soft);font-weight:700;">${s.overall}/100</span>
    </div>`).join('');
}

/* ==================== SETTINGS ==================== */
function wireSettings() {
  document.getElementById('settingsApiKey').value = Store.getApiKey();
  document.getElementById('settingsModel').value = Store.getModel();

  document.getElementById('saveSettingsBtn').addEventListener('click', async () => {
    const key = document.getElementById('settingsApiKey').value.trim();
    const errEl = document.getElementById('settingsError');
    errEl.textContent = '';
    if (!key.startsWith('sk-')) { errEl.textContent = 'Please enter a valid key.'; return; }
    Store.setApiKey(key);
    Store.setModel(document.getElementById('settingsModel').value);
    toast('Settings saved ✔');
  });

  document.getElementById('rateRange').addEventListener('input', (e) => {
    document.getElementById('rateVal').textContent = Number(e.target.value).toFixed(1) + 'x';
    Store.set('t10x_speech_rate', Number(e.target.value));
  });
  document.getElementById('rateRange').value = Store.get('t10x_speech_rate', 1);
  document.getElementById('rateVal').textContent = Number(Store.get('t10x_speech_rate', 1)).toFixed(1) + 'x';

  document.getElementById('voiceSelect').addEventListener('change', (e) => {
    Store.set('t10x_voice_uri', e.target.value);
  });

  document.getElementById('testVoiceBtn').addEventListener('click', () => {
    Speech.speak('Hello! This is how I sound when we practice speaking together.', {
      rate: Number(Store.get('t10x_speech_rate', 1)),
      voiceURI: Store.get('t10x_voice_uri', null)
    });
  });

  document.getElementById('resetProgressBtn').addEventListener('click', () => {
    if (confirm('This will permanently delete all your progress, XP, badges and history. Continue?')) {
      Store.resetAll();
      location.reload();
    }
  });
}

function populateVoiceSelect() {
  const sel = document.getElementById('voiceSelect');
  if (!sel) return;
  const voices = Speech.voices;
  const savedURI = Store.get('t10x_voice_uri', null);
  sel.innerHTML = voices.map(v => `<option value="${v.voiceURI}">${v.name} (${v.lang})</option>`).join('');
  if (savedURI) sel.value = savedURI;
  else if (voices.length) Store.set('t10x_voice_uri', voices[0].voiceURI);
}

/* ==================== UTIL ==================== */
function escapeHtml(str) {
  if (typeof str !== 'string') return '';
  return str.replace(/[&<>"']/g, (m) => ({ '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;' }[m]));
}
