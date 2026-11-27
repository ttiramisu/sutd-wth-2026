// ============================================================
// HOMUNCULUS — THE RIG (anatomical model)
// ============================================================
// The puppet's body is six joints:
//
//   leftShoulder / rightShoulder   arm lifting (at the shoulder)
//   leftElbow    / rightElbow      arm folding (at the elbow)
//   leftHip      / rightHip        leg swinging (at the hip)
//
// Every joint is expressed as an interior angle 0..180 — the angle at
// the middle landmark of a body triplet (e.g. shoulder-elbow-wrist).
// The same convention is used by the firmware, the ghost overlays and
// the physical servos, so "one number" always means "one posture".
//
// Joint order on the wire (protocol order, must match firmware
// JOINTS[] in firmware/include/config.h):
//   [0] leftShoulder [1] rightShoulder
//   [2] leftElbow    [3] rightElbow
//   [4] leftHip      [5] rightHip

import { CONFIG, LANDMARK_INDEX } from './config.js';

export const ANGLE_KEYS = [
  'leftShoulder',
  'rightShoulder',
  'leftElbow',
  'rightElbow',
  'leftHip',
  'rightHip',
];

// Human-readable labels + protocol ids for the six joints.
export const JOINTS = [
  { id: 0, key: 'leftShoulder', label: 'L Shoulder', channel: 0, triplet: ['leftHip', 'leftShoulder', 'leftElbow'] },
  { id: 1, key: 'rightShoulder', label: 'R Shoulder', channel: 1, triplet: ['rightHip', 'rightShoulder', 'rightElbow'] },
  { id: 2, key: 'leftElbow', label: 'L Elbow', channel: 2, triplet: ['leftShoulder', 'leftElbow', 'leftWrist'] },
  { id: 3, key: 'rightElbow', label: 'R Elbow', channel: 3, triplet: ['rightShoulder', 'rightElbow', 'rightWrist'] },
  { id: 4, key: 'leftHip', label: 'L Hip', channel: 4, triplet: ['leftShoulder', 'leftHip', 'leftKnee'] },
  { id: 5, key: 'rightHip', label: 'R Hip', channel: 5, triplet: ['rightShoulder', 'rightHip', 'rightKnee'] },
];

export const NEUTRAL_POSE = makePose(90);

// ------------------------------------------------------------------
// geometry
// ------------------------------------------------------------------

// Interior angle (degrees) at vertex `b` between vectors b->a and b->c.
// Works on normalized 2-D {x, y} points; vision noise is absorbed by
// the tolerance bands used in scoring.
export function angleAtVertex(a, b, c) {
  if (!a || !b || !c) return null;
  const v1x = a.x - b.x;
  const v1y = a.y - b.y;
  const v2x = c.x - b.x;
  const v2y = c.y - b.y;
  const mag1 = Math.hypot(v1x, v1y);
  const mag2 = Math.hypot(v2x, v2y);
  if (mag1 === 0 || mag2 === 0) return null;
  const cos = Math.min(1, Math.max(-1, (v1x * v2x + v1y * v2y) / (mag1 * mag2)));
  return (Math.acos(cos) * 180) / Math.PI;
}

export function clampAngle(deg) {
  if (deg === null || deg === undefined || Number.isNaN(deg)) return null;
  return Math.round(
    Math.min(CONFIG.ANGLE_MAX, Math.max(CONFIG.ANGLE_MIN, deg)),
  );
}

// ------------------------------------------------------------------
// pose plumbing
// ------------------------------------------------------------------

// Build a full pose object from a partial one, defaulting to 90.
export function makePose(value) {
  const pose = {};
  for (const key of ANGLE_KEYS) pose[key] = value;
  return pose;
}

export function poseToArray(pose) {
  return ANGLE_KEYS.map((key) => Math.round(pose[key]));
}

export function poseFromArray(arr) {
  const pose = {};
  ANGLE_KEYS.forEach((key, i) => {
    pose[key] = clampAngle(arr[i]) ?? 90;
  });
  return pose;
}

// Clamp every angle of a pose into 0..180 (rounds to integers).
export function clampPose(pose) {
  const out = {};
  for (const key of ANGLE_KEYS) out[key] = clampAngle(pose[key]) ?? 90;
  return out;
}

// Linear interpolation between two poses, t in [0, 1].
export function lerpPose(from, to, t) {
  const out = {};
  for (const key of ANGLE_KEYS) {
    out[key] = from[key] + (to[key] - from[key]) * t;
  }
  return out;
}

// Exponential easing toward `to` — the "cerebellum" of the screen
// puppet. alpha = fraction of the remaining distance to close per
// call (0 < alpha <= 1); derive it from a time constant if needed.
export function easePose(current, target, alpha) {
  const a = Math.min(1, Math.max(0, alpha));
  return lerpPose(current, target, a);
}

// ------------------------------------------------------------------
// vision -> rig
// ------------------------------------------------------------------

// Convert MediaPipe's raw 33-landmark array into the ten named points
// our triplets reference. Returns null when the shoulder/hip core is
// not confidently visible.
export function namedPointsFromLandmarks(landmarks) {
  if (!landmarks || landmarks.length < 33) return null;
  const pts = {};
  let coreVisible = 0;
  for (const [name, index] of Object.entries(LANDMARK_INDEX)) {
    const lm = landmarks[index];
    if (!lm) return null;
    pts[name] = { x: lm.x, y: lm.y, v: lm.visibility ?? 1 };
    if (
      (name === 'leftShoulder' || name === 'rightShoulder' || name === 'leftHip' || name === 'rightHip') &&
      (lm.visibility ?? 1) >= CONFIG.DETECTION_CONFIDENCE
    ) {
      coreVisible += 1;
    }
  }
  if (coreVisible < 3) return null;
  return pts;
}

// Six joint angles (rounded ints or nulls) from ten named points.
export function anglesFromPoints(points) {
  if (!points) return null;
  const angles = {};
  for (const joint of JOINTS) {
    const [aName, bName, cName] = joint.triplet;
    const a = points[aName];
    const b = points[bName];
    const c = points[cName];
    const visible =
      !a || !b || !c
        ? 0
        : Math.min(a.v ?? 1, b.v ?? 1, c.v ?? 1) >= CONFIG.DETECTION_CONFIDENCE;
    angles[joint.key] = visible
      ? clampAngle(angleAtVertex(a, b, c))
      : null;
  }
  return angles;
}

// Both of the above in one step: raw landmarks -> six angles.
export function anglesFromLandmarks(landmarks) {
  return anglesFromPoints(namedPointsFromLandmarks(landmarks));
}

// Screen-space mirror of a named-points object (flip x). Handy when
// the camera is not in selfie mode.
export function mirrorPoints(points) {
  if (!points) return null;
  const out = {};
  for (const [name, p] of Object.entries(points)) {
    out[name] = { ...p, x: 1 - p.x };
  }
  return out;
}

// Swap left/right of a pose. When the puppet faces you it mirrors
// you: your right shoulder drives its left shoulder, like a mirror
// image. Studio/manual control sends poses un-swapped.
export function swapLRPose(pose) {
  if (!pose) return pose;
  return {
    leftShoulder: pose.rightShoulder,
    rightShoulder: pose.leftShoulder,
    leftElbow: pose.rightElbow,
    rightElbow: pose.leftElbow,
    leftHip: pose.rightHip,
    rightHip: pose.leftHip,
  };
}
