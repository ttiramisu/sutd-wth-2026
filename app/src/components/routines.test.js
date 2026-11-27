import { describe, expect, it } from 'vitest';
import { ROUTINES, getRoutine, windowAt, stepSeconds } from './routines.js';
import { getExpression } from './expressions.js';

describe('the routine library', () => {
  it('has three routines with unique ids', () => {
    expect(ROUTINES.length).toBe(3);
    expect(new Set(ROUTINES.map((r) => r.id)).size).toBe(3);
  });

  it('looks routines up by id', () => {
    expect(getRoutine('first-light')?.title).toBe('First Light');
    expect(getRoutine('does-not-exist')).toBeNull();
  });

  it('converts tempo to 16th-note step seconds', () => {
    expect(stepSeconds(120)).toBeCloseTo(0.125, 6);
    expect(stepSeconds(96)).toBeCloseTo(0.15625, 6);
  });
});

describe('routine validity (every track must be playable)', () => {
  for (const routine of ROUTINES) {
    it(`${routine.id}: timeline is ascending and gapless-safe`, () => {
      // 0.001s epsilon: routine times are decimal literals and float
      // addition of `t + dur` may land a hair above the next literal.
      let lastEnd = 0;
      for (const w of routine.timeline) {
        expect(w.t + 0.001).toBeGreaterThanOrEqual(lastEnd);
        expect(w.dur).toBeGreaterThan(0);
        expect(w.t + w.dur).toBeLessThanOrEqual(routine.seconds + 0.001);
        lastEnd = w.t + w.dur;
      }
    });

    it(`${routine.id}: all windows reference defined expressions`, () => {
      for (const w of routine.timeline) {
        expect(getExpression(w.expression), `${routine.id}@${w.t}s`).not.toBeNull();
      }
    });

    it(`${routine.id}: patterns are 16 steps, well-formed`, () => {
      const percussive = ['kick', 'hat', 'snare', 'clap'];
      const melodic = ['bass', 'pluck'];
      for (const voice of percussive) {
        const pattern = routine[voice];
        if (!pattern) continue;
        expect(pattern.length, `${routine.id}.${voice}`).toBe(16);
        for (const v of pattern) {
          expect(v >= 0 && v <= 1.01, `${routine.id}.${voice}=${v}`).toBe(true);
        }
      }
      for (const voice of melodic) {
        const pattern = routine[voice];
        if (!pattern) continue;
        expect(pattern.length, `${routine.id}.${voice}`).toBe(16);
        for (const v of pattern) {
          expect(v >= 0 && v <= 36, `${routine.id}.${voice}=${v}`).toBe(true);
        }
      }
    });

    it(`${routine.id}: has at least one audible voice`, () => {
      const anyNoise =
        routine.kick?.some(Boolean) ||
        routine.hat?.some(Boolean) ||
        routine.snare?.some(Boolean) ||
        routine.clap?.some(Boolean) ||
        routine.bass?.some(Boolean) ||
        routine.pluck?.some(Boolean);
      expect(anyNoise).toBe(true);
    });
  }
});

describe('windowAt', () => {
  const routine = getRoutine('first-light');

  it('finds the active window', () => {
    const w = windowAt(routine, 3.0);
    expect(w).not.toBeNull();
    expect(w.expression).toBe('thinker');
  });

  it('returns null in the intro gap', () => {
    expect(windowAt(routine, 0.5)).toBeNull();
  });

  it('returns null past the last window', () => {
    expect(windowAt(routine, routine.seconds)).toBeNull();
  });
});
