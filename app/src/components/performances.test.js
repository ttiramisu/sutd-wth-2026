import { describe, expect, it } from 'vitest';
import {
  PERFORMANCES,
  getPerformance,
  performanceDuration,
} from './performances.js';

const ANGLE_KEYS = [
  'leftShoulder',
  'rightShoulder',
  'leftElbow',
  'rightElbow',
  'leftHip',
  'rightHip',
];

describe('the performance library', () => {
  it('has a taiji form and a greeting', () => {
    expect(PERFORMANCES['taiji-quan']).toBeTruthy();
    expect(PERFORMANCES.greeting).toBeTruthy();
    expect(getPerformance('nope')).toBeNull();
  });

  it('every step is a well-formed pose with a positive duration', () => {
    for (const perf of Object.values(PERFORMANCES)) {
      expect(perf.steps.length).toBeGreaterThan(0);
      for (const step of perf.steps) {
        expect(Object.keys(step.pose).sort()).toEqual([...ANGLE_KEYS].sort());
        for (const value of Object.values(step.pose)) {
          expect(value).toBeGreaterThanOrEqual(0);
          expect(value).toBeLessThanOrEqual(180);
        }
        expect(step.dur).toBeGreaterThan(300);
        expect(step.label).toBeTruthy();
      }
    }
  });

  it('the taiji form is a real form: >= 15 moves, <= 90 s', () => {
    const taiji = PERFORMANCES['taiji-quan'];
    expect(taiji.steps.length).toBeGreaterThanOrEqual(15);
    const total = performanceDuration(taiji);
    expect(total).toBeGreaterThan(15000);
    expect(total).toBeLessThanOrEqual(90000);
  });

  it('the taiji form closes where it opened (a closed form)', () => {
    const steps = PERFORMANCES['taiji-quan'].steps;
    const opening = steps[0].pose;
    const final = steps.at(-1).pose;
    for (const key of ANGLE_KEYS) {
      expect(Math.abs(final[key] - opening[key])).toBeLessThanOrEqual(25);
    }
  });

  it('durations sum correctly', () => {
    const greeting = PERFORMANCES.greeting;
    const sum = greeting.steps.reduce((acc, s) => acc + s.dur, 0);
    expect(performanceDuration(greeting)).toBe(sum);
  });
});
