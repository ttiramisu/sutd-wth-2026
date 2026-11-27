import { describe, expect, it } from 'vitest';
import {
  angleAtVertex,
  clampAngle,
  clampPose,
  anglesFromPoints,
  makePose,
  mirrorPoints,
  poseToArray,
  swapLRPose,
  ANGLE_KEYS,
  JOINTS,
  NEUTRAL_POSE,
} from './rig.js';
import { LANDMARK_INDEX } from './config.js';

describe('angleAtVertex', () => {
  it('returns 0 for collinear same-direction vectors', () => {
    const a = { x: 0, y: 2 };
    const b = { x: 0, y: 0 };
    const c = { x: 0, y: 5 };
    expect(angleAtVertex(a, b, c)).toBeCloseTo(0, 5);
  });

  it('returns 180 for opposite vectors', () => {
    const a = { x: 0, y: -1 };
    const b = { x: 0, y: 0 };
    const c = { x: 0, y: 1 };
    expect(angleAtVertex(a, b, c)).toBeCloseTo(180, 5);
  });

  it('returns 90 for a right angle', () => {
    const a = { x: 1, y: 0 };
    const b = { x: 0, y: 0 };
    const c = { x: 0, y: 1 };
    expect(angleAtVertex(a, b, c)).toBeCloseTo(90, 5);
  });

  it('returns null on degenerate inputs', () => {
    expect(angleAtVertex(null, { x: 0, y: 0 }, { x: 1, y: 1 })).toBeNull();
    expect(angleAtVertex({ x: 0, y: 0 }, { x: 0, y: 0 }, { x: 0, y: 0 })).toBeNull();
  });
});

describe('clamping', () => {
  it('clamps angles into 0..180', () => {
    expect(clampAngle(-40)).toBe(0);
    expect(clampAngle(250)).toBe(180);
    expect(clampAngle(90)).toBe(90);
    expect(clampAngle(null)).toBeNull();
  });

  it('clamps full poses and nulls default to 90', () => {
    const pose = clampPose({ leftShoulder: 200, rightShoulder: -5, leftElbow: null });
    expect(pose.leftShoulder).toBe(180);
    expect(pose.rightShoulder).toBe(0);
    expect(pose.leftElbow).toBe(90);
  });
});

describe('anglesFromPoints', () => {
  // A stick figure, normalized coords: head up, arms hanging down.
  // leftShoulder at (0.4, 0.3); hip below at (0.4, 0.55); elbow below shoulder at (0.4, 0.42)
  const points = (elbowDown = true) => ({
    leftShoulder: { x: 0.4, y: 0.3, v: 0.99 },
    rightShoulder: { x: 0.6, y: 0.3, v: 0.99 },
    leftElbow: { x: 0.4, y: elbowDown ? 0.42 : 0.18, v: 0.99 },
    rightElbow: { x: 0.6, y: 0.42, v: 0.99 },
    leftWrist: { x: 0.4, y: elbowDown ? 0.55 : 0.1, v: 0.99 },
    rightWrist: { x: 0.6, y: 0.55, v: 0.99 },
    leftHip: { x: 0.45, y: 0.55, v: 0.99 },
    rightHip: { x: 0.55, y: 0.55, v: 0.99 },
    leftKnee: { x: 0.45, y: 0.8, v: 0.99 },
    rightKnee: { x: 0.55, y: 0.8, v: 0.99 },
  });

  it('measures ~180 for the elbow when the arm hangs straight', () => {
    const angles = anglesFromPoints(points(true));
    expect(angles.leftElbow).toBeGreaterThan(160);
    expect(angles.rightElbow).toBeGreaterThan(160);
  });

  it('measures ~0 for the shoulder when the arm hangs', () => {
    const angles = anglesFromPoints(points(true));
    // shoulder -> hip points down, shoulder -> elbow points down: ~0
    expect(angles.leftShoulder).toBeLessThan(25);
  });

  it('measures ~180 for the shoulder with the arm straight up', () => {
    const angles = anglesFromPoints(points(false));
    // shoulder -> hip down, shoulder -> elbow up: ~180
    expect(angles.leftShoulder).toBeGreaterThan(155);
  });

  it('measures ~180 for hips when standing straight', () => {
    const angles = anglesFromPoints(points(true));
    expect(angles.leftHip).toBeGreaterThan(160);
    expect(angles.rightHip).toBeGreaterThan(160);
  });

  it('drops joints whose landmarks are not visible', () => {
    const dim = { ...points(true), leftWrist: { x: 0.4, y: 0.55, v: 0.1 } };
    const angles = anglesFromPoints(dim);
    expect(angles.leftElbow).toBeNull();
    expect(angles.rightElbow).not.toBeNull();
  });
});

describe('pose utilities', () => {
  it(' serializes in protocol order', () => {
    const pose = makePose(90);
    pose.leftShoulder = 10;
    pose.leftElbow = 20;
    pose.leftHip = 30;
    pose.rightShoulder = 40;
    pose.rightElbow = 50;
    pose.rightHip = 60;
    expect(poseToArray(pose)).toEqual([10, 40, 20, 50, 30, 60]);
  });

  it('swaps left and right', () => {
    const pose = makePose(0);
    pose.leftShoulder = 11;
    pose.rightShoulder = 22;
    pose.leftElbow = 33;
    pose.rightElbow = 44;
    pose.leftHip = 55;
    pose.rightHip = 66;
    const swapped = swapLRPose(pose);
    expect(swapped.leftShoulder).toBe(22);
    expect(swapped.rightShoulder).toBe(11);
    expect(swapped.leftElbow).toBe(44);
    expect(swapped.rightElbow).toBe(33);
    expect(swapped.leftHip).toBe(66);
    expect(swapped.rightHip).toBe(55);
  });

  it('mirrors points across x', () => {
    const pts = { nose: { x: 0.25, y: 0.5, v: 1 } };
    const mirrored = mirrorPoints(pts);
    expect(mirrored.nose.x).toBeCloseTo(0.75, 6);
  });
});

describe('dataset plumbing', () => {
  it('exposes six joints in protocol order with unique channels', () => {
    expect(JOINTS.map((j) => j.key)).toEqual(ANGLE_KEYS);
    expect(new Set(JOINTS.map((j) => j.channel)).size).toBe(6);
    expect(new Set(JOINTS.map((j) => j.id)).size).toBe(6);
  });

  it('terrain: every joint triplet references known landmarks', () => {
    const known = new Set(Object.keys(LANDMARK_INDEX));
    for (const joint of JOINTS) {
      for (const name of joint.triplet) {
        expect(known.has(name), `${joint.key} references ${name}`).toBe(true);
      }
    }
  });

  it('neutral pose is all 90', () => {
    for (const key of ANGLE_KEYS) {
      expect(NEUTRAL_POSE[key]).toBe(90);
    }
  });
});
