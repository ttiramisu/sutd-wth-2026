import { describe, expect, it } from 'vitest';
import { COMMANDS, matchCommand } from './voice.js';

describe('the voice vocabulary', () => {
  it('has unique command ids', () => {
    const ids = new Set(COMMANDS.map((c) => c.id));
    expect(ids.size).toBe(COMMANDS.length);
  });

  it('every command has at least one pattern and an action', () => {
    for (const command of COMMANDS) {
      expect(command.patterns.length).toBeGreaterThan(0);
      expect(command.action.type).toBeTruthy();
      expect(command.label).toBeTruthy();
    }
  });
});

describe('matchCommand', () => {
  it('matches wushu words to the taiji performance', () => {
    expect(matchCommand('do some wushu')?.id).toBe('taiji');
    expect(matchCommand('hey, do some wu shu')?.id).toBe('taiji');
    expect(matchCommand('show me tai chi')?.id).toBe('taiji');
    expect(matchCommand('TAIJI please')?.id).toBe('taiji');
    expect(matchCommand('kungfu time')?.id).toBe('taiji');
  });

  it('matches mandarin utterances', () => {
    expect(matchCommand('来一段武术')?.id).toBe('taiji');
    expect(matchCommand('打太极')?.id).toBe('taiji');
    expect(matchCommand('停')?.id).toBe('stop');
  });

  it('matches simple commands', () => {
    expect(matchCommand('relax')?.id).toBe('relax');
    expect(matchCommand('hello there')?.id).toBe('greet');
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

  it('returns null for silence and unrelated speech', () => {
    expect(matchCommand('')).toBeNull();
    expect(matchCommand(null)).toBeNull();
    expect(matchCommand('the weather is nice today')).toBeNull();
  });
});
