/* ============================================================
   THINK10X — speech.js
   Speech-to-Text (webkitSpeechRecognition) + Text-to-Speech
   ============================================================ */

const Speech = {
  recognition: null,
  isListening: false,
  voices: [],

  supportsSTT() {
    return 'webkitSpeechRecognition' in window || 'SpeechRecognition' in window;
  },
  supportsTTS() {
    return 'speechSynthesis' in window;
  },

  initSTT() {
    if (!this.supportsSTT()) return null;
    const Rec = window.SpeechRecognition || window.webkitSpeechRecognition;
    const rec = new Rec();
    rec.continuous = false;
    rec.interimResults = true;
    rec.lang = 'en-IN';
    return rec;
  },

  listen({ onStart, onInterim, onFinal, onEnd, onError }) {
    if (!this.supportsSTT()) {
      onError && onError('Speech recognition is not supported in this browser. Please use Google Chrome.');
      return;
    }
    if (this.isListening) return;
    this.recognition = this.initSTT();
    let finalTranscript = '';

    this.recognition.onstart = () => {
      this.isListening = true;
      onStart && onStart();
    };
    this.recognition.onresult = (event) => {
      let interim = '';
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const t = event.results[i][0].transcript;
        if (event.results[i].isFinal) finalTranscript += t;
        else interim += t;
      }
      onInterim && onInterim(interim || finalTranscript);
    };
    this.recognition.onerror = (event) => {
      onError && onError(event.error);
    };
    this.recognition.onend = () => {
      this.isListening = false;
      onFinal && onFinal(finalTranscript.trim());
      onEnd && onEnd();
    };
    this.recognition.start();
  },

  stopListening() {
    if (this.recognition && this.isListening) {
      this.recognition.stop();
    }
  },

  loadVoices() {
    return new Promise((resolve) => {
      let v = speechSynthesis.getVoices();
      if (v.length) {
        this.voices = v.filter(x => x.lang.startsWith('en'));
        resolve(this.voices);
        return;
      }
      speechSynthesis.onvoiceschanged = () => {
        v = speechSynthesis.getVoices();
        this.voices = v.filter(x => x.lang.startsWith('en'));
        resolve(this.voices);
      };
    });
  },

  speak(text, { rate = 1, voiceURI = null, onEnd = null } = {}) {
    if (!this.supportsTTS()) return;
    speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(text);
    utter.rate = rate;
    utter.pitch = 1;
    if (voiceURI) {
      const v = this.voices.find(x => x.voiceURI === voiceURI);
      if (v) utter.voice = v;
    }
    if (onEnd) utter.onend = onEnd;
    speechSynthesis.speak(utter);
  },

  stopSpeaking() {
    if (this.supportsTTS()) speechSynthesis.cancel();
  }
};

/* -------- Simple word-match scoring for pronunciation drills -------- */
function scorePronunciation(target, transcript) {
  const norm = (s) => s.toLowerCase().replace(/[^a-z0-9\s]/g, '').split(/\s+/).filter(Boolean);
  const targetWords = norm(target);
  const heardWords = norm(transcript);

  const results = targetWords.map((word) => {
    const found = heardWords.includes(word);
    return { word, correct: found };
  });

  const correctCount = results.filter(r => r.correct).length;
  const percent = targetWords.length ? Math.round((correctCount / targetWords.length) * 100) : 0;

  return { results, percent };
}
