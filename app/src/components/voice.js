// ============================================================
// HOMUNCULUS — VOICE COMMANDS (the dorsal stream)
// ============================================================
// Heard words become motor programs: the browser's speech
// recognizer transcribes the mic, matchCommand maps the utterance
// to one of the commands below, and the VoiceScreen turns that into
// a performance, an expression, or a device reflex.
//
// Patterns are word-boundary regexes over the final transcript,
// case-insensitive. The vocabulary is quadrilingual — English,
// 中文, Bahasa Melayu, தமிழ் — because a Singapore-flavoured study
// of human intelligence should listen like one. The recognizer's
// language (settings.voiceLang) decides what usually arrives, but
// the matcher never needs to know: Latin-script patterns cover
// English + Malay, script patterns cover 中文 and தமிழ்.

export const VOICE_LANGUAGES = [
  { code: 'en-US', label: 'English (US)' },
  { code: 'en-GB', label: 'English (UK)' },
  { code: 'zh-CN', label: '中文 (普通话)' },
  { code: 'ms-MY', label: 'Bahasa Melayu' },
  { code: 'ta-IN', label: 'தமிழ்' },
];

export const COMMANDS = [
  {
    id: 'taiji',
    label: 'do some wushu',
    phrases: ['do some wushu', 'buat silat', 'வுஷு'],
    patterns: [
      /\bwushu\b/i,
      /\bwu\s?shu\b/i,
      /\bta[iy]\s?ji\b/i,
      /\bta[iy]\s?chi\b/i,
      /\bkung\s?fu\b/i,
      /\bmartial\s+arts?\b/i,
      /武术|功夫|太极|打拳/,
      /\bsilat\b/i,
      /\bseni\s+(mempertahankan\s+diri|bela\s+diri)\b/i,
      /வுஷு|குங்ஃபு|சிலம்பம்|தைச்சி/,
    ],
    action: { type: 'performance', id: 'taiji-quan' },
  },
  {
    id: 'greet',
    label: 'greet me',
    phrases: ['greet me', 'apa khabar', 'வணக்கம்'],
    patterns: [
      /\bgreet(?:ing|s)?\b/i,
      /\bsay hello\b/i,
      /\bhello\b/i,
      /\bhi\b/i,
      /\bwave\b/i,
      /你好|问好|哈啰|哈罗|喂/,
      /\b(apa\s+khabar|salam|selamat)\b/i,
      /வணக்கம்|ஹலோ/,
    ],
    action: { type: 'performance', id: 'greeting' },
  },
  {
    id: 'thinker',
    label: 'think',
    phrases: ['thinker', 'berfikir', 'யோசி'],
    patterns: [
      /\bthink(er)?\b/i,
      // 听课 is how Chrome's zh recognizer transcribes the *sound*
      // of English "thinker" spoken into a Chinese-language session.
      /思考|沉思|听课|思想家/,
      /fikir|pemikir/i,
      /நினை|யோசி|சிந்தி/,
    ],
    action: { type: 'expression', id: 'thinker' },
  },
  {
    id: 'eureka',
    label: 'eureka',
    phrases: ['eureka', 'terjumpa', 'கிடைத்து'],
    patterns: [
      /\beureka\b/i,
      /\binsight\b/i,
      // 有了 (yǒu le) is the natural Chinese "got it!"; 尤里卡 is
      // the phonetic transcription of "eureka".
      /灵感|顿悟|有了|尤里卡/,
      /\b(terjumpa|inspirasi|idea\s+baru)\b/i,
      /கிடைத்த|ஐடியா/,
    ],
    action: { type: 'expression', id: 'eureka' },
  },
  {
    id: 'relax',
    label: 'relax',
    phrases: ['relax', 'berehat', 'ஓய்வு'],
    patterns: [
      /\brelax\b/i,
      /\bfaint\b/i,
      /\bsleep\b/i,
      /\bcalm\s+down\b/i,
      /放松|休息/,
      /\b(relaks|berehat|tidur|santai)\b/i,
      /ஓய்வு|தூங்கு|நிதான/,
    ],
    action: { type: 'relax' },
  },
  {
    id: 'neutral',
    label: 'center',
    phrases: ['center', 'sedia', 'ரெடி'],
    patterns: [
      /\b(center|centre|neutral|reset|home|ready)\b/i,
      /归位|回中|准备/,
      /\b(sedia|kembali|pulang)\b/i,
      /ரெடி|நேரா/,
    ],
    action: { type: 'neutral' },
  },
  {
    id: 'stop',
    label: 'stop',
    phrases: ['stop', 'berhenti', 'நிறுத்து'],
    patterns: [
      /\bstop\b/i,
      /\bhalt\b/i,
      /\bfreeze\b/i,
      /\benough\b/i,
      /停|别动/,
      /\b(berhenti|henti|jangan|cukup)\b/i,
      /நிறுத்து|நில்லு|போதும்/,
    ],
    action: { type: 'stop' },
  },
];

// Map an utterance to the first command whose pattern matches.
export function matchCommand(utterance) {
  const text = String(utterance ?? '').trim();
  if (!text) return null;
  for (const command of COMMANDS) {
    for (const pattern of command.patterns) {
      if (pattern.test(text)) return command;
    }
  }
  return null;
}
