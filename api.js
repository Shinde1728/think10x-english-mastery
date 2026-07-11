/* ============================================================
   THINK10X — api.js
   All calls to the OpenAI Chat Completions API.
   ============================================================ */

const OpenAIClient = {
  async chat(messages, { json = false, temperature = 0.7, maxTokens = 700 } = {}) {
    const apiKey = Store.getApiKey();
    if (!apiKey) throw new Error('NO_API_KEY');
    const model = Store.getModel();

    const body = {
      model,
      messages,
      temperature,
      max_tokens: maxTokens
    };
    if (json) body.response_format = { type: 'json_object' };

    let res;
    try {
      res = await fetch('https://api.openai.com/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${apiKey}`
        },
        body: JSON.stringify(body)
      });
    } catch (e) {
      throw new Error('NETWORK_ERROR');
    }

    if (res.status === 401) throw new Error('INVALID_KEY');
    if (res.status === 429) throw new Error('RATE_LIMIT');
    if (!res.ok) {
      const errText = await res.text().catch(() => '');
      throw new Error('API_ERROR: ' + errText.slice(0, 200));
    }

    const data = await res.json();
    const text = data?.choices?.[0]?.message?.content ?? '';
    return text;
  },

  async testKey() {
    try {
      await this.chat([{ role: 'user', content: 'Reply with the single word: OK' }], { maxTokens: 5 });
      return true;
    } catch (e) {
      return false;
    }
  }
};

const AI = {
  /* ---------- 1. AI Speaking Partner ---------- */
  async getCoachReply(history, difficulty, profile) {
    const system = {
      role: 'system',
      content:
`You are an expert, warm, encouraging English speaking coach inside THINK10X, an app for Indian English learners (many are native Marathi/Hindi speakers).
Difficulty level: ${difficulty}. Learner profile: ${profile}.
Rules:
- Speak naturally like a human tutor, never robotic.
- Match your vocabulary and sentence complexity to the difficulty level.
- Keep replies conversational and SHORT (2-4 sentences), then ask a natural follow-up question to keep the conversation going.
- If the learner makes a grammar or word-choice mistake, gently weave in ONE short correction in your reply (e.g. "Nice! Just a small tip — we say 'I have been' not 'I am since'."). Do not correct every single time, only when it meaningfully helps.
- Never break character or mention you are an AI model.`
    };
    const messages = [system, ...history];
    return await this.chat_(messages, 0.8, 300);
  },

  async chat_(messages, temperature, maxTokens) {
    return await OpenAIClient.chat(messages, { temperature, maxTokens });
  },

  /* ---------- Session report / scoring ---------- */
  async getSessionReport(history, difficulty) {
    const transcript = history.map(m => `${m.role === 'user' ? 'Learner' : 'Coach'}: ${m.content}`).join('\n');
    const system = {
      role: 'system',
      content: `You are an English communication assessor. Analyze the learner's turns only (ignore the coach's turns) from the transcript below, at difficulty level "${difficulty}".
Return ONLY a JSON object with this exact shape:
{
  "overall": <0-100 integer>,
  "grammar": <0-100 integer>,
  "vocabulary": <0-100 integer>,
  "fluency": <0-100 integer>,
  "confidence": <0-100 integer>,
  "strengths": ["short phrase", "short phrase"],
  "weakAreas": ["short phrase", "short phrase"],
  "actionPlan": ["one specific tip", "one specific tip", "one specific tip"]
}`
    };
    const user = { role: 'user', content: transcript };
    const raw = await this.chat_([system, user], 0.3, 500);
    return safeJson(raw);
  },

  /* ---------- 4. Grammar Fixer ---------- */
  async fixGrammar(sentence) {
    const system = {
      role: 'system',
      content: `You are an English grammar coach for Indian learners. Given a learner's sentence, return ONLY a JSON object:
{
  "original": "...",
  "corrected": "...",
  "hasErrors": true/false,
  "explanation": "1-2 simple sentences explaining the main fix, in plain simple English",
  "examples": ["a second correct example sentence using the same grammar point", "another example"]
}`
    };
    const user = { role: 'user', content: sentence };
    const raw = await this.chat_([system, user], 0.3, 400);
    return safeJson(raw);
  },

  /* ---------- 5. Vocabulary Builder ---------- */
  async getVocabWords(category, level, count = 5) {
    const system = {
      role: 'system',
      content: `Generate ${count} useful English vocabulary items for an Indian English learner.
Category: ${category}. Learner level: ${level}.
Return ONLY a JSON object: { "words": [ { "word": "...", "meaning": "...", "example": "...", "synonym": "...", "pronunciation": "simple phonetic spelling like 'bə-NAA-nə'" } ] }`
    };
    const raw = await this.chat_([system, { role: 'user', content: 'Generate the list now.' }], 0.6, 700);
    return safeJson(raw);
  },

  /* ---------- Roleplay Studio (Interview / Discussion / Debate / Business / Networking) ---------- */
  async getRoleplayReply(history, systemPrompt) {
    const system = { role: 'system', content: systemPrompt };
    const messages = history.length ? [system, ...history] : [system, { role: 'user', content: 'Begin the roleplay now.' }];
    return await this.chat_(messages, 0.85, 320);
  },

  async getRoleplayReport(history, contextLabel) {
    const transcript = history.map(m => `${m.role === 'user' ? 'Learner' : 'Other Party'}: ${m.content}`).join('\n');
    const system = {
      role: 'system',
      content: `You are an English communication assessor evaluating a "${contextLabel}" roleplay. Analyze the learner's turns only (ignore the other party's lines). Return ONLY a JSON object:
{
  "overall": <0-100>, "confidence": <0-100>, "grammar": <0-100>, "vocabulary": <0-100>, "professionalism": <0-100>, "clarity": <0-100>,
  "strengths": ["short phrase","short phrase"],
  "weakAreas": ["short phrase","short phrase"],
  "actionPlan": ["one specific tip","one specific tip","one specific tip"]
}`
    };
    const raw = await this.chat_([system, { role: 'user', content: transcript }], 0.3, 500);
    return safeJson(raw);
  },

  /* ---------- Speaking Studio (Public Speaking / Storytelling / News / IELTS / Fluency / Shadowing / Movie / Accent) ---------- */
  async getStudioContent(modeLabel, level, genExtra) {
    const system = {
      role: 'system',
      content: `You generate short practice content for an English speaking app module called "${modeLabel}" at ${level} level. ${genExtra}
Return ONLY a JSON object: { "display": "the topic/question/article/sentence text shown to the learner (1-4 sentences, or a short paragraph for article-style content)" }`
    };
    const raw = await this.chat_([system, { role: 'user', content: 'Generate now.' }], 0.85, 350);
    return safeJson(raw);
  },

  async getStudioScore(modeLabel, promptText, transcript, level, extraContext = '') {
    const system = {
      role: 'system',
      content: `You are coaching an English learner (${level} level) on the module "${modeLabel}". The prompt given was: "${promptText}". The learner's spoken response (transcribed by speech recognition, may contain minor recognition errors) was: "${transcript}". ${extraContext}
Return ONLY a JSON object:
{ "overall": <0-100>, "fluency": <0-100>, "vocabulary": <0-100>, "clarity": <0-100>, "encouragement": "one warm short sentence", "tip": "one specific practical tip" }`
    };
    const raw = await this.chat_([system, { role: 'user', content: 'Score now.' }], 0.4, 300);
    return safeJson(raw);
  },

  /* ---------- Email Writing ---------- */
  async improveEmail(draft, purpose) {
    const system = {
      role: 'system',
      content: `You are a Business English email coach for Indian professionals. Improve the learner's email draft for the purpose: "${purpose || 'general professional email'}".
Return ONLY a JSON object:
{ "improved": "the improved email with a proper greeting and sign-off", "toneNotes": "1-2 sentences on tone/professionalism improvements made", "grammarNotes": "1-2 sentences on grammar or clarity fixes made" }`
    };
    const raw = await this.chat_([system, { role: 'user', content: draft }], 0.4, 550);
    return safeJson(raw);
  },

  /* ---------- Pronunciation feedback (AI layer on top of transcript diff) ---------- */
  async getPronunciationFeedback(targetSentence, transcript, wordScorePercent) {
    const system = {
      role: 'system',
      content: `You are a pronunciation coach. The learner tried to say: "${targetSentence}".
Speech recognition heard: "${transcript}".
Word-match score: ${wordScorePercent}%.
Return ONLY a JSON object:
{
  "encouragement": "one warm short sentence",
  "tip": "one specific, practical pronunciation tip based on likely differences between target and transcript (e.g. sounds, word stress, linking)",
  "practiceAgain": true/false
}`
    };
    const raw = await this.chat_([system, { role: 'user', content: 'Give feedback now.' }], 0.4, 250);
    return safeJson(raw);
  }
};

function safeJson(raw) {
  if (!raw) return null;
  let cleaned = raw.trim().replace(/^```json/i, '').replace(/^```/, '').replace(/```$/, '').trim();
  try {
    return JSON.parse(cleaned);
  } catch {
    const match = cleaned.match(/\{[\s\S]*\}/);
    if (match) {
      try { return JSON.parse(match[0]); } catch { return null; }
    }
    return null;
  }
}

function friendlyApiError(e) {
  const msg = e?.message || '';
  if (msg === 'NO_API_KEY') return 'No API key found. Please add your OpenAI API key in Settings.';
  if (msg === 'INVALID_KEY') return 'Your API key was rejected. Please check it in Settings.';
  if (msg === 'RATE_LIMIT') return 'OpenAI rate limit reached. Please wait a moment and try again.';
  if (msg === 'NETWORK_ERROR') return 'Network error — check your internet connection.';
  return 'Something went wrong talking to the AI. Please try again.';
}
