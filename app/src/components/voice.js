// ============================================================
// HOMUNCULUS — VOICE COMMANDS (the dorsal stream)
// ============================================================
// Heard words become motor programs: the browser's speech
// recognizer transcribes the mic, matchCommand maps the utterance
// to one of the commands below, and the VoiceScreen turns that into
// a performance, an expression, or a device reflex.
//
// Patterns are word-boundary regexes over the final transcript,
// case-insensitive. English and 中文 both matched — the recognizer's
// language (settings.voiceLang) decides what usually arrives, but
// the matcher never needs to know.

export const COMMANDS = [
  {
    id: 'taiji',
    label: 'do some wushu',
    patterns: [
      /\bwushu\b/i,
      /\bwu\s?shu\b/i,
      /\bta[iy]\s?ji\b/i,
      /\bta[iy]\s?chi\b/i,
      /\bkung\s?fu\b/i,
      /武术|功夫|太极/,
    ],
    action: { type: 'performance', id: 'taiji-quan' },
  },
  {
    id: 'greet',
    label: 'greet me',
    patterns: [/\bgreet\b/i, /\bhello\b/i, /\bhi\b/i, /\bsay hi\b/i, /你好|问好/],
    action: { type: 'performance', id: 'greeting' },
  },
  {
    id: 'thinker',
    label: 'think',
    patterns: [/\bthink(er)?\b/i, /沉思/],
    action: { type: 'expression', id: 'thinker' },
  },
  {
    id: 'eureka',
    label: 'eureka',
    patterns: [/\beureka\b/i, /\binsight\b/i, /灵感|顿悟/],
    action: { type: 'expression', id: 'eureka' },
  },
  {
    id: 'relax',
    label: 'relax',
    patterns: [/\brelax\b/i, /\bfaint\b/i, /\bsleep\b/i, /\bfall asleep\b/i, /放松/],
    action: { type: 'relax' },
  },
  {
    id: 'neutral',
    label: 'center',
    patterns: [/\b(center|centre|neutral|reset|home)\b/i, /归位|回中/],
    action: { type: 'neutral' },
  },
  {
    id: 'stop',
    label: 'stop',
    patterns: [/\bstop\b/i, /\bhalt\b/i, /\bfreeze\b/i, /\benough\b/i, /停/],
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
