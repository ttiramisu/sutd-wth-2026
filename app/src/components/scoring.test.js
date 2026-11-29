import { describe, expect, it } from 'vitest';
import {
  scoreRange,
  failureDirection,
  scorePose,
  judgeWindow,
  pointsForJudgement,
} from './scoring.js';
import { EXPRESSIONS, getExpression, hintForCriterion } from './expressions.js';

describe('scoreRange', () => {
  it('scores 1 inside the band', () => {
    expect(scoreRange(90, [60, 120])).toBe(1);
    expect(scoreRange(60, [60, 120])).toBe(1);
    expect(scoreRange(120, [60, 120])).toBe(1);
  });

  it('falls off linearly outside the band', () => {
    expect(scoreRange(130, [60, 120], 30)).toBeCloseTo(1 - 10 / 30, 5);
    expect(scoreRange(50, [60, 120], 30)).toBeCloseTo(1 - 10 / 30, 5);
    expect(scoreRange(200, [60, 120], 30)).toBe(0);
  });

  it('treats null as a miss', () => {
    expect(scoreRange(null, [60, 120])).toBe(0);
  });
});

describe('failureDirection', () => {
  it('reports which way to move', () => {
    expect(failureDirection(10, [60, 120])).toBe('low');
    expect(failureDirection(200, [60, 120])).toBe('high');
    expect(failureDirection(90, [60, 120])).toBeNull();
    expect(failureDirection(null, [60, 120])).toBe('low');
  });
});

describe('scorePose on the real vocabulary', () => {
  const thinker = getExpression('thinker');

  it('scores a perfect thinker pose highly', () => {
    const angles = { ...thinker.target };
    const points = {
      leftWrist: { x: 0.45, y: 0.4 },
      rightWrist: { x: 0.55, y: 0.4 },
    };
    const result = scorePose(angles, thinker, points);
    expect(result.overall).toBeGreaterThanOrEqual(0.9);
  });

  it('scores a neutral standing pose badly', () => {
    const result = scorePose(
      { leftShoulder: 10, rightShoulder: 10, leftElbow: 170, rightElbow: 170, leftHip: 175, rightHip: 175 },
      thinker,
      { leftWrist: { x: 0.3, y: 0.6 }, rightWrist: { x: 0.7, y: 0.6 } },
    );
    expect(result.overall).toBeLessThan(0.4);
  });

  it('never exceeds 1 nor drops below 0 for any expression', () => {
    for (const expression of EXPRESSIONS) {
      const result = scorePose(expression.target, expression, {
        leftWrist: { x: 0.45, y: 0.4 },
        rightWrist: { x: 0.55, y: 0.4 },
      });
      expect(result.overall).toBeLessThanOrEqual(1);
      expect(result.overall).toBeGreaterThanOrEqual(0);
    }
  });
});

describe('window judging', () => {
  it('labels windows by matched fraction', () => {
    expect(judgeWindow(70, 100)).toBe('perfect'); // 0.7 ≥ 0.6
    expect(judgeWindow(40, 100)).toBe('good'); // 0.4 ≥ 0.3
    expect(judgeWindow(10, 100)).toBe('miss');
    expect(judgeWindow(0, 0)).toBe('miss');
  });

  it('applies the combo multiplier to points', () => {
    expect(pointsForJudgement('perfect', 1)).toBe(100);
    expect(pointsForJudgement('perfect', 1.5)).toBe(150);
    expect(pointsForJudgement('good', 1)).toBe(50);
    expect(pointsForJudgement('miss', 2)).toBe(0);
  });
});

describe('expression dataset invariants', () => {
  it('has thirteen expressions with unique ids', () => {
    expect(EXPRESSIONS.length).toBe(13);
    const ids = new Set(EXPRESSIONS.map((e) => e.id));
    expect(ids.size).toBe(13);
  });

  it('has complete targets: six angles within 0..180', () => {
    for (const expression of EXPRESSIONS) {
      const target = expression.target;
      expect(Object.keys(target).sort()).toEqual(
        [
          'leftShoulder',
          'rightShoulder',
          'leftElbow',
          'rightElbow',
          'leftHip',
          'rightHip',
        ].sort(),
      );
      for (const value of Object.values(target)) {
        expect(value).toBeGreaterThanOrEqual(0);
        expect(value).toBeLessThanOrEqual(180);
      }
    }
  });

  it('defines well-formed ranges for every criterion', () => {
    for (const expression of EXPRESSIONS) {
      for (const [name, range] of Object.entries(expression.ranges)) {
        expect(Array.isArray(range), `${expression.id}.${name}`).toBe(true);
        expect(range.length, `${expression.id}.${name}`).toBe(2);
        expect(range[0], `${expression.id}.${name}`).toBeLessThanOrEqual(range[1]);
      }
    }
  });

  it('produces a textual hint for each failing direction', () => {
    expect(hintForCriterion('leftElbow', 'low')).toMatch(/left elbow/i);
    expect(hintForCriterion('handsGap', 'high')).toMatch(/closer/i);
    expect(hintForCriterion('rightShoulder', null)).toBeNull();
  });
});
