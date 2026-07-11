/* ============================================================
   THINK10X — storage.js
   All localStorage read/write, XP, streaks, badges, bookmarks.
   ============================================================ */

const STORAGE_KEYS = {
  API_KEY: 't10x_api_key',
  MODEL: 't10x_model',
  PROFILE: 't10x_profile',
  UI_LANG: 't10x_ui_lang',
  THEME: 't10x_theme',
  XP: 't10x_xp',
  STREAK: 't10x_streak',
  LAST_ACTIVE: 't10x_last_active',
  BADGES: 't10x_badges',
  SESSIONS: 't10x_sessions',
  VOCAB_BOOKMARKS: 't10x_vocab_bookmarks',
  VOCAB_LEARNED_COUNT: 't10x_vocab_learned',
  GRAMMAR_FIXED_COUNT: 't10x_grammar_fixed',
  PRONUNCIATION_SCORES: 't10x_pron_scores',
  VOICE_URI: 't10x_voice_uri',
  SPEECH_RATE: 't10x_speech_rate',
  ONBOARDED: 't10x_onboarded'
};

const RANKS = [
  { name: 'Beginner Spark',      minXP: 0,    tier: 1 },
  { name: 'Word Warrior',        minXP: 150,  tier: 1 },
  { name: 'Sentence Builder',    minXP: 350,  tier: 2 },
  { name: 'Fluency Climber',     minXP: 650,  tier: 2 },
  { name: 'Confident Speaker',   minXP: 1000, tier: 3 },
  { name: 'Conversation Pro',    minXP: 1500, tier: 3 },
  { name: 'Communication Master',minXP: 2200, tier: 4 },
  { name: 'King of Communication', minXP: 3200, tier: 5 }
];

const BADGE_DEFS = [
  { id: 'first_step',    label: 'First Step',        desc: 'Completed your first session' },
  { id: 'streak_3',      label: '3-Day Streak',       desc: 'Practiced 3 days in a row' },
  { id: 'streak_7',      label: '7-Day Streak',       desc: 'Practiced 7 days in a row' },
  { id: 'streak_30',     label: '30-Day Streak',      desc: 'Practiced 30 days in a row' },
  { id: 'grammar_10',    label: 'Grammar Fixer x10',  desc: 'Fixed 10 sentences' },
  { id: 'vocab_25',      label: 'Vocabulary x25',     desc: 'Learned 25 words' },
  { id: 'pron_perfect',  label: 'Perfect Pronunciation', desc: 'Scored 100% on a pronunciation drill' },
  { id: 'rank_up',       label: 'Rank Up',            desc: 'Reached a new communication rank' }
];

const Store = {
  get(key, fallback = null) {
    const v = localStorage.getItem(key);
    if (v === null) return fallback;
    try { return JSON.parse(v); } catch { return v; }
  },
  set(key, value) {
    localStorage.setItem(key, typeof value === 'string' ? value : JSON.stringify(value));
  },
  remove(key) { localStorage.removeItem(key); },

  getApiKey() { return this.get(STORAGE_KEYS.API_KEY, ''); },
  setApiKey(k) { this.set(STORAGE_KEYS.API_KEY, k); },

  getModel() { return this.get(STORAGE_KEYS.MODEL, 'gpt-4o-mini'); },
  setModel(m) { this.set(STORAGE_KEYS.MODEL, m); },

  getProfile() { return this.get(STORAGE_KEYS.PROFILE, 'Student'); },
  setProfile(p) { this.set(STORAGE_KEYS.PROFILE, p); },

  getUILang() { return this.get(STORAGE_KEYS.UI_LANG, 'english'); },
  setUILang(l) { this.set(STORAGE_KEYS.UI_LANG, l); },

  getTheme() { return this.get(STORAGE_KEYS.THEME, 'dark'); },
  setTheme(t) { this.set(STORAGE_KEYS.THEME, t); },

  getXP() { return Number(this.get(STORAGE_KEYS.XP, 0)); },
  addXP(amount) {
    const cur = this.getXP();
    const before = getRank(cur);
    const next = cur + amount;
    this.set(STORAGE_KEYS.XP, next);
    const after = getRank(next);
    if (after.name !== before.name) {
      this.unlockBadge('rank_up');
      return { xp: next, rankedUp: true, rank: after };
    }
    return { xp: next, rankedUp: false, rank: after };
  },

  getBadges() { return this.get(STORAGE_KEYS.BADGES, []); },
  unlockBadge(id) {
    const badges = this.getBadges();
    if (!badges.includes(id)) {
      badges.push(id);
      this.set(STORAGE_KEYS.BADGES, badges);
      return true;
    }
    return false;
  },

  getStreak() { return Number(this.get(STORAGE_KEYS.STREAK, 0)); },
  touchStreak() {
    const today = new Date().toDateString();
    const last = this.get(STORAGE_KEYS.LAST_ACTIVE, null);
    let streak = this.getStreak();
    if (last === today) {
      // already counted today
      return streak;
    }
    if (last) {
      const lastDate = new Date(last);
      const diffDays = Math.round((new Date(today) - lastDate) / 86400000);
      streak = diffDays === 1 ? streak + 1 : 1;
    } else {
      streak = 1;
    }
    this.set(STORAGE_KEYS.STREAK, streak);
    this.set(STORAGE_KEYS.LAST_ACTIVE, today);
    if (streak >= 3) this.unlockBadge('streak_3');
    if (streak >= 7) this.unlockBadge('streak_7');
    if (streak >= 30) this.unlockBadge('streak_30');
    return streak;
  },

  getSessions() { return this.get(STORAGE_KEYS.SESSIONS, []); },
  addSession(session) {
    const sessions = this.getSessions();
    sessions.unshift(session);
    this.set(STORAGE_KEYS.SESSIONS, sessions.slice(0, 50));
    if (sessions.length === 1) this.unlockBadge('first_step');
  },

  getVocabBookmarks() { return this.get(STORAGE_KEYS.VOCAB_BOOKMARKS, []); },
  addVocabBookmark(word) {
    const list = this.getVocabBookmarks();
    if (!list.find(w => w.word.toLowerCase() === word.word.toLowerCase())) {
      list.push(word);
      this.set(STORAGE_KEYS.VOCAB_BOOKMARKS, list);
    }
  },
  removeVocabBookmark(wordText) {
    const list = this.getVocabBookmarks().filter(w => w.word.toLowerCase() !== wordText.toLowerCase());
    this.set(STORAGE_KEYS.VOCAB_BOOKMARKS, list);
  },

  getVocabLearnedCount() { return Number(this.get(STORAGE_KEYS.VOCAB_LEARNED_COUNT, 0)); },
  incVocabLearned(n = 1) {
    const c = this.getVocabLearnedCount() + n;
    this.set(STORAGE_KEYS.VOCAB_LEARNED_COUNT, c);
    if (c >= 25) this.unlockBadge('vocab_25');
    return c;
  },

  getGrammarFixedCount() { return Number(this.get(STORAGE_KEYS.GRAMMAR_FIXED_COUNT, 0)); },
  incGrammarFixed() {
    const c = this.getGrammarFixedCount() + 1;
    this.set(STORAGE_KEYS.GRAMMAR_FIXED_COUNT, c);
    if (c >= 10) this.unlockBadge('grammar_10');
    return c;
  },

  getPronScores() { return this.get(STORAGE_KEYS.PRONUNCIATION_SCORES, []); },
  addPronScore(score) {
    const list = this.getPronScores();
    list.unshift({ score, date: new Date().toISOString() });
    this.set(STORAGE_KEYS.PRONUNCIATION_SCORES, list.slice(0, 50));
    if (score >= 100) this.unlockBadge('pron_perfect');
  },

  isOnboarded() { return this.get(STORAGE_KEYS.ONBOARDED, false) === true; },
  setOnboarded() { this.set(STORAGE_KEYS.ONBOARDED, true); },

  resetAll() {
    Object.values(STORAGE_KEYS).forEach(k => this.remove(k));
  }
};

function getRank(xp) {
  let current = RANKS[0];
  for (const r of RANKS) {
    if (xp >= r.minXP) current = r;
  }
  return current;
}

function getNextRank(xp) {
  for (const r of RANKS) {
    if (xp < r.minXP) return r;
  }
  return null; // maxed out — King of Communication
}
