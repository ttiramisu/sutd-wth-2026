// ============================================================
// HOMUNCULUS — SCORING (the reward system)
// ============================================================
// Judgement math shared by Learn mode (deliberate practice) and Flow
// mode (performance). A pose is scored criterion-by-criterion: each
// criterion is either a joint-angle band (e.g. leftElbow in [20,60])
// or a normalized distance band (e.g. handsGap), softened by a
// tolerance shoulder so noisy vision never produces cliff-edge
// feedback. Dopamine optional.

import { CONFIG } from './config.js';

// Score a value against a [lo, hi] band. Returns 1.0 inside the band,
// falling linearly to 0 across `tolerance` outside it.
export function scoreRange(value, range, tolerance = CONFIG.ANGLE_TOLERANCE_DEG) {
  if (value === null || value === undefined || Number.isNaN(value)) return 0;
  const [lo, hi] = range;
  if (value >= lo && value <= hi) return 1;
  const distance = value < lo ? lo - value : value - hi;
  if (tolerance <= 0) return 0;
  return Math.max(0, 1 - distance / tolerance);
}

// Direction a criterion failed in, for hint rendering: 'low' means
// "increase it", 'high' means "decrease it", null means "in band".
export function failureDirection(value, range) {
  if (value === null || value === undefined) return 'low';
  const [lo, hi] = range;
  if (value >= lo && value <= hi) return null;
  return value < lo ? 'low' : 'high';
}

// Distance between wrists (or any two named points) in normalized
// units. ~0.08 when palms touch, ~1.5 at full wingspan.
export function distanceBetween(a, b) {
  if (!a || !b) return null;
  return Math.hypot(a.x - b.x, a.y - b.y);
}

// Score a measured pose against an expression definition.
// measured: { leftShoulder, ..., leftHip, rightHip } (ints or nulls)
// points:   named landmark points (optional, enables handsGap)
// Returns:
//   { overall, criteria: { name: { score, direction, weight } } }
export function scorePose(measured, expression, points = null) {
  const criteria = {};
  const ranges = expression.ranges ?? {};
  let weighted = 0;
  let totalWeight = 0;

  for (const [name, range] of Object.entries(ranges)) {
    const value =
      name === 'handsGap'
        ? points
          ? distanceBetween(points.leftWrist, points.rightWrist)
          : null
        : measured
          ? measured[name]
          : null;
    const score = scoreRange(value, range, name === 'handsGap' ? 0.25 : CONFIG.ANGLE_TOLERANCE_DEG);
    const direction = failureDirection(value, range);
    const weight = name === 'handsGap' ? 0.5 : 1;
    criteria[name] = { score, direction, weight, value };
    weighted += score * weight;
    totalWeight += weight;
  }

  const overall = totalWeight > 0 ? weighted / totalWeight : 0;
  return { overall, criteria };
}

// Learn-mode helper: does this frame count as "good form"?
export function isGoodForm(score) {
  return score.overall >= CONFIG.LEARN_GOOD_THRESHOLD;
}

// Flow-mode window judging: what fraction of a window's frames were
// matched, and what judgement that earns.
export function judgeWindow(matchedFrames, totalFrames) {
  if (totalFrames <= 0) return 'miss';
  const accuracy = matchedFrames / totalFrames;
  if (accuracy >= CONFIG.PERFECT_ACCURACY) return 'perfect';
  if (accuracy >= CONFIG.GOOD_ACCURACY) return 'good';
  return 'miss';
}

export function pointsForJudgement(judgement, comboMultiplier = 1) {
  const base =
    judgement === 'perfect'
      ? CONFIG.POINTS_PERFECT
      : judgement === 'good'
        ? CONFIG.POINTS_GOOD
        : CONFIG.POINTS_MISS;
  return Math.round(base * comboMultiplier);
}
