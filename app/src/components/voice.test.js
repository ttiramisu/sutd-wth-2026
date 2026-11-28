import { describe, expect, it } from 'vitest';
import { COMMANDS, VOICE_LANGUAGES, matchCommand } from './voice.js';

describe('the voice vocabulary', () => {
  it('has unique command ids', () => {
    const ids = new Set(COMMANDS.map((c) => c.id));
    expect(ids.size).toBe(COMMANDS.length);
  });

  it('every command has at least one pattern, an action, and phrases', () => {
    for (const command of COMMANDS) {
      expect(command.patterns.length).toBeGreaterThan(0);
      expect(command.action.type).toBeTruthy();
      expect(command.label).toBeTruthy();
      expect(command.phrases.length).toBeGreaterThan(0);
    }
  });

  it('offers the four languages a recognition code', () => {
    const codes = VOICE_LANGUAGES.map((l) => l.code);
    expect(codes).toEqual(
      expect.arrayContaining(['en-US', 'zh-CN', 'ms-MY', 'ta-IN']),
    );
    for (const lang of VOICE_LANGUAGES) {
      expect(lang.label).toBeTruthy();
    }
  });
});

describe('matchCommand — English', () => {
  it('matches wushu words to the taiji performance', () => {
    expect(matchCommand('do some wushu')?.id).toBe('taiji');
    expect(matchCommand('hey, do some wu shu')?.id).toBe('taiji');
    expect(matchCommand('show me tai chi')?.id).toBe('taiji');
    expect(matchCommand('TAIJI please')?.id).toBe('taiji');
    expect(matchCommand('kungfu time')?.id).toBe('taiji');
    expect(matchCommand('some martial arts please')?.id).toBe('taiji');
  });

  it('matches simple commands', () => {
    expect(matchCommand('relax')?.id).toBe('relax');
    expect(matchCommand('hello there')?.id).toBe('greet');
    expect(matchCommand('greet me')?.id).toBe('greet');
    expect(matchCommand('greeting')?.id).toBe('greet');
    expect(matchCommand('wave at me')?.id).toBe('greet');
    expect(matchCommand('say hello')?.id).toBe('greet');
    expect(matchCommand('center yourself')?.id).toBe('neutral');
    expect(matchCommand('now think')?.id).toBe('thinker');
    expect(matchCommand('eureka!')?.id).toBe('eureka');
    expect(matchCommand('make it stop')?.id).toBe('stop');
  });

  it('respects word boundaries', () => {
    // 'thinking' contains 'think' but the \b stops it
    expect(matchCommand('thinking out loud')).toBeNull();
    expect(matchCommand('histamine')).toBeNull();
    expect(matchCommand('wavelet')).toBeNull();
  });
});

describe('matchCommand — 中文', () => {
  it('matches mandarin utterances', () => {
    expect(matchCommand('来一段武术')?.id).toBe('taiji');
    expect(matchCommand('打太极')?.id).toBe('taiji');
    expect(matchCommand('打拳')?.id).toBe('taiji');
    expect(matchCommand('你好呀')?.id).toBe('greet');
    expect(matchCommand('哈啰')?.id).toBe('greet');
    expect(matchCommand('放松一下')?.id).toBe('relax');
    expect(matchCommand('停')?.id).toBe('stop');
    expect(matchCommand('别动')?.id).toBe('stop');
    expect(matchCommand('归位')?.id).toBe('neutral');
    expect(matchCommand('有了')?.id).toBe('eureka');
    expect(matchCommand('尤里卡')?.id).toBe('eureka');
  });

  it('matches how the zh recognizer transcribes english words', () => {
    // Chrome's zh-CN session turns english "thinker" into 听课 —
    // that IS the thinker command in a chinese-mode session.
    expect(matchCommand('听课')?.id).toBe('thinker');
    expect(matchCommand('思考')?.id).toBe('thinker');
    expect(matchCommand('沉思')?.id).toBe('thinker');
  });
});

describe('matchCommand — Bahasa Melayu', () => {
  it('matches malay utterances', () => {
    expect(matchCommand('buat silat')?.id).toBe('taiji');
    expect(matchCommand('tunjuk seni mempertahankan diri')?.id).toBe('taiji');
    expect(matchCommand('apa khabar')?.id).toBe('greet');
    expect(matchCommand('salam sejahtera')?.id).toBe('greet');
    expect(matchCommand('relaks lah')?.id).toBe('relax');
    expect(matchCommand('dia mau berehat')?.id).toBe('relax');
    expect(matchCommand('berhenti')?.id).toBe('stop');
    expect(matchCommand('cukup sudah')?.id).toBe('stop');
    expect(matchCommand('sedia')?.id).toBe('neutral');
    expect(matchCommand('kembali')?.id).toBe('neutral');
    expect(matchCommand('saya nak berfikir')?.id).toBe('thinker');
  });
});

describe('matchCommand — தமிழ்', () => {
  it('matches tamil utterances', () => {
    expect(matchCommand('வுஷு காட்டு')?.id).toBe('taiji');
    expect(matchCommand('சிலம்பம்')?.id).toBe('taiji');
    expect(matchCommand('வணக்கம்')?.id).toBe('greet');
    expect(matchCommand('யோசி')?.id).toBe('thinker');
    expect(matchCommand('நினைத்து பார்')?.id).toBe('thinker');
    expect(matchCommand('அது எனக்கு கிடைத்துவிட்டது')?.id).toBe('eureka');
    expect(matchCommand('ஓய்வு எடு')?.id).toBe('relax');
    expect(matchCommand('தூங்கு')?.id).toBe('relax');
    expect(matchCommand('நிறுத்து')?.id).toBe('stop');
    expect(matchCommand('போதும்')?.id).toBe('stop');
    expect(matchCommand('ரெடி')?.id).toBe('neutral');
  });
});

describe('matchCommand — silence', () => {
  it('returns null for silence and unrelated speech', () => {
    expect(matchCommand('')).toBeNull();
    expect(matchCommand(null)).toBeNull();
    expect(matchCommand('the weather is nice today')).toBeNull();
  });
});
