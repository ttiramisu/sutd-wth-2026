// ============================================================
// HOMUNCULUS — THE EXPRESSIONS (gesture vocabulary)
// ============================================================
// The vocabulary the Homunculus — and the human in front of it —
// learns. Each expression is one surmountable idea from the study of
// human intelligence: a posture named after a cognitive act.
//
// Fields:
//   id        unique key
//   label     display name
//   essence   the human-intelligence concept it embodies
//   lore      one-line essay for Learn mode's lore panel
//   ranges    judging bands; joint angles in degrees (interior angle
//             convention from rig.js), plus optional `handsGap` in
//             normalized units (~0.08 palms-touch, ~1.5 full span)
//   target    six angles for the ghost overlay AND the physical
//             puppet's demonstration pose
//   genericHint  coaching fallback when no per-criterion hint matches

// Standing hips: judged generously everywhere unless overridden.
const HIP_TICK = [128, 180];

export const EXPRESSIONS = [
  {
    id: 'thinker',
    label: 'The Thinker',
    essence: 'deliberation',
    lore: 'Rodin cast it, you live it: the posture of a mind simulating a world before acting in it.',
    ranges: {
      leftShoulder: [60, 115], rightShoulder: [60, 115],
      leftElbow: [20, 65], rightElbow: [20, 65],
      handsGap: [0, 0.3],
      leftHip: HIP_TICK, rightHip: HIP_TICK,
    },
    target: { leftShoulder: 88, rightShoulder: 88, leftElbow: 42, rightElbow: 42, leftHip: 168, rightHip: 168 },
    genericHint: 'Knuckles under the chin, elbows in — fold both arms up tight and hold.',
  },
  {
    id: 'eureka',
    label: 'Eureka!',
    essence: 'insight',
    lore: 'Archimedes ran through the streets; you get one arm to the sky. Insight arrives all at once.',
    ranges: {
      rightShoulder: [145, 180], rightElbow: [140, 180],
      leftShoulder: [0, 45], leftElbow: [120, 180],
      handsGap: [0.35, 1.2],
      leftHip: HIP_TICK, rightHip: HIP_TICK,
    },
    target: { leftShoulder: 15, rightShoulder: 175, leftElbow: 168, rightElbow: 172, leftHip: 168, rightHip: 168 },
    genericHint: 'Right arm straight overhead like an exclamation mark; left arm loose at your side.',
  },
  {
    id: 'applause',
    label: 'Applause',
    essence: 'recognition',
    lore: 'Applause is social reinforcement learning — a whole crowd updating the value of what it just saw.',
    ranges: {
      leftShoulder: [50, 115], rightShoulder: [50, 115],
      leftElbow: [55, 125], rightElbow: [55, 125],
      handsGap: [0, 0.22],
      leftHip: HIP_TICK, rightHip: HIP_TICK,
    },
    target: { leftShoulder: 84, rightShoulder: 84, leftElbow: 92, rightElbow: 92, leftHip: 168, rightHip: 168 },
    genericHint: 'Elbows out, hands together mid-chest — ready to clap.',
  },
  {
    id: 'shrug',
    label: 'Shrug',
    essence: 'uncertainty',
    lore: 'The honest shrug is metacognition made visible: this body does not know, and shows it.',
    ranges: {
      leftShoulder: [20, 80], rightShoulder: [20, 80],
      leftElbow: [45, 115], rightElbow: [45, 115],
      handsGap: [0.08, 0.6],
      leftHip: HIP_TICK, rightHip: HIP_TICK,
    },
    target: { leftShoulder: 52, rightShoulder: 52, leftElbow: 82, rightElbow: 82, leftHip: 168, rightHip: 168 },
    genericHint: 'Upper arms down, forearms up, palms open — shoulders toward the ears.',
  },
  {
    id: 'embrace',
    label: 'Open Embrace',
    essence: 'connection',
    lore: 'Arms wide is the oldest bandwidth upgrade: nothing transfers knowledge between humans faster.',
    ranges: {
      leftShoulder: [100, 155], rightShoulder: [100, 155],
      leftElbow: [130, 180], rightElbow: [130, 180],
      handsGap: [0.55, 1.6],
      leftHip: HIP_TICK, rightHip: HIP_TICK,
    },
    target: { leftShoulder: 124, rightShoulder: 124, leftElbow: 168, rightElbow: 168, leftHip: 168, rightHip: 168 },
    genericHint: 'Both arms open wide, nearly straight — the whole world gets a hug.',
  },
  {
    id: 'salute',
    label: 'Salute',
    essence: 'attention',
    lore: 'A salute is attention made ceremonial — top-down control seizing every muscle below the neck.',
    ranges: {
      rightShoulder: [55, 115], rightElbow: [10, 55],
      leftShoulder: [0, 35], leftElbow: [130, 180],
      handsGap: [0.15, 0.8],
      leftHip: HIP_TICK, rightHip: HIP_TICK,
    },
    target: { leftShoulder: 12, rightShoulder: 88, leftElbow: 170, rightElbow: 30, leftHip: 168, rightHip: 168 },
    genericHint: 'Right hand sharp to the brow, left arm straight and still.',
  },
  {
    id: 'skyward',
    label: 'Skyward Reach',
    essence: 'aspiration',
    lore: 'Both arms overhead: the body language of goals — reaching for things that do not exist yet.',
    ranges: {
      leftShoulder: [145, 180], rightShoulder: [145, 180],
      leftElbow: [140, 180], rightElbow: [140, 180],
      handsGap: [0, 0.7],
      leftHip: HIP_TICK, rightHip: HIP_TICK,
    },
    target: { leftShoulder: 172, rightShoulder: 172, leftElbow: 174, rightElbow: 174, leftHip: 170, rightHip: 170 },
    genericHint: 'Both arms straight up — a body-length exclamation.',
  },
  {
    id: 'stride',
    label: 'Stride',
    essence: 'momentum',
    lore: 'Contralateral march: why walking involves opposite arm-to-leg coupling — spinal clocks doing arithmetic.',
    ranges: {
      rightShoulder: [40, 115], rightElbow: [20, 95],
      leftShoulder: [0, 40], leftElbow: [100, 180],
      rightHip: [85, 150], leftHip: [145, 180],
    },
    target: { leftShoulder: 18, rightShoulder: 76, leftElbow: 158, rightElbow: 52, leftHip: 168, rightHip: 168 },
    genericHint: 'March — right arm pumped up, left arm swung back, right knee lifted.',
  },
  // === Hands-only exercise expressions (arms only, legs neutral) ===
  {
    id: 'arms-up',
    label: 'Arms Up',
    essence: 'stretch',
    lore: 'Both arms overhead — the simplest full-body stretch.',
    ranges: {
      leftShoulder: [145, 180], rightShoulder: [145, 180],
      leftElbow: [140, 180], rightElbow: [140, 180],
      handsGap: [0, 0.5],
      leftHip: HIP_TICK, rightHip: HIP_TICK,
    },
    target: { leftShoulder: 170, rightShoulder: 170, leftElbow: 170, rightElbow: 170, leftHip: 168, rightHip: 168 },
    genericHint: 'Raise both arms straight up above your head.',
  },
  {
    id: 'arms-side',
    label: 'Arms Out',
    essence: 'reach',
    lore: 'Arms extended to the sides — the T-pose, opening the chest.',
    ranges: {
      leftShoulder: [80, 120], rightShoulder: [80, 120],
      leftElbow: [160, 180], rightElbow: [160, 180],
      handsGap: [1.0, 1.8],
      leftHip: HIP_TICK, rightHip: HIP_TICK,
    },
    target: { leftShoulder: 95, rightShoulder: 95, leftElbow: 175, rightElbow: 175, leftHip: 168, rightHip: 168 },
    genericHint: 'Extend both arms straight out to the sides.',
  },
  {
    id: 'arms-down',
    label: 'Arms Down',
    essence: 'rest',
    lore: 'Arms at your sides — the resting state between sets.',
    ranges: {
      leftShoulder: [0, 30], rightShoulder: [0, 30],
      leftElbow: [160, 180], rightElbow: [160, 180],
      handsGap: [0.4, 1.0],
      leftHip: HIP_TICK, rightHip: HIP_TICK,
    },
    target: { leftShoulder: 10, rightShoulder: 10, leftElbow: 175, rightElbow: 175, leftHip: 168, rightHip: 168 },
    genericHint: 'Let both arms hang relaxed at your sides.',
  },
  {
    id: 'left-arm-reach',
    label: 'Left Arm Reach',
    essence: ' unilateral',
    lore: 'One arm at a time — isolating each side of the body.',
    ranges: {
      leftShoulder: [150, 180], rightShoulder: [0, 30],
      leftElbow: [150, 180], rightElbow: [160, 180],
      leftHip: HIP_TICK, rightHip: HIP_TICK,
    },
    target: { leftShoulder: 170, rightShoulder: 10, leftElbow: 170, rightElbow: 175, leftHip: 168, rightHip: 168 },
    genericHint: 'Raise only your left arm overhead, right arm down.',
  },
  {
    id: 'right-arm-reach',
    label: 'Right Arm Reach',
    essence: 'unilateral',
    lore: 'One arm at a time — isolating each side of the body.',
    ranges: {
      rightShoulder: [150, 180], leftShoulder: [0, 30],
      rightElbow: [150, 180], leftElbow: [160, 180],
      leftHip: HIP_TICK, rightHip: HIP_TICK,
    },
    target: { leftShoulder: 10, rightShoulder: 170, leftElbow: 175, rightElbow: 170, leftHip: 168, rightHip: 168 },
    genericHint: 'Raise only your right arm overhead, left arm down.',
  },
  // === More hands-only exercises ===
  {
    id: 'cross-heart',
    label: 'Cross Heart',
    essence: 'compression',
    lore: 'Hands crossed over the chest — a self-hug, proprioceptive grounding.',
    ranges: {
      leftShoulder: [50, 100], rightShoulder: [50, 100],
      leftElbow: [15, 55], rightElbow: [15, 55],
      handsGap: [0, 0.25],
      leftHip: HIP_TICK, rightHip: HIP_TICK,
    },
    target: { leftShoulder: 75, rightShoulder: 75, leftElbow: 35, rightElbow: 35, leftHip: 168, rightHip: 168 },
    genericHint: 'Cross both arms over your chest, hands touching opposite shoulders.',
  },
  {
    id: 'wings-up',
    label: 'Wings Up',
    essence: 'elevation',
    lore: 'Arms bent at 90°, elbows high — like a bird preparing for flight.',
    ranges: {
      leftShoulder: [120, 170], rightShoulder: [120, 170],
      leftElbow: [70, 110], rightElbow: [70, 110],
      handsGap: [0.5, 1.5],
      leftHip: HIP_TICK, rightHip: HIP_TICK,
    },
    target: { leftShoulder: 150, rightShoulder: 150, leftElbow: 90, rightElbow: 90, leftHip: 168, rightHip: 168 },
    genericHint: 'Raise both arms to shoulder height, elbows bent at 90° — like wings.',
  },
  {
    id: 'overhead-clasp',
    label: 'Overhead Clasp',
    essence: 'extension',
    lore: 'Hands clasped overhead — a full posterior chain stretch.',
    ranges: {
      leftShoulder: [160, 180], rightShoulder: [160, 180],
      leftElbow: [130, 170], rightElbow: [130, 170],
      handsGap: [0, 0.2],
      leftHip: HIP_TICK, rightHip: HIP_TICK,
    },
    target: { leftShoulder: 175, rightShoulder: 175, leftElbow: 150, rightElbow: 150, leftHip: 168, rightHip: 168 },
    genericHint: 'Clasp your hands together above your head, elbows slightly bent.',
  },
  {
    id: 'side-stretch-left',
    label: 'Side Stretch L',
    essence: 'lateral',
    lore: 'Reaching left while bending right — spinal lateral flexion.',
    ranges: {
      leftShoulder: [155, 180], rightShoulder: [10, 40],
      leftElbow: [160, 180], rightElbow: [160, 180],
      handsGap: [0.4, 1.2],
      leftHip: HIP_TICK, rightHip: HIP_TICK,
    },
    target: { leftShoulder: 170, rightShoulder: 25, leftElbow: 175, rightElbow: 175, leftHip: 168, rightHip: 168 },
    genericHint: 'Reach your left arm overhead and lean left.',
  },
  {
    id: 'side-stretch-right',
    label: 'Side Stretch R',
    essence: 'lateral',
    lore: 'Reaching right while bending left — spinal lateral flexion.',
    ranges: {
      rightShoulder: [155, 180], leftShoulder: [10, 40],
      rightElbow: [160, 180], leftElbow: [160, 180],
      handsGap: [0.4, 1.2],
      leftHip: HIP_TICK, rightHip: HIP_TICK,
    },
    target: { leftShoulder: 25, rightShoulder: 170, leftElbow: 175, rightElbow: 175, leftHip: 168, rightHip: 168 },
    genericHint: 'Reach your right arm overhead and lean right.',
  },
  {
    id: 'circles',
    label: 'Arm Circles',
    essence: 'mobility',
    lore: 'Rotating the shoulder joint through its full range — the original warm-up.',
    ranges: {
      leftShoulder: [90, 150], rightShoulder: [90, 150],
      leftElbow: [140, 180], rightElbow: [140, 180],
      handsGap: [0.8, 1.6],
      leftHip: HIP_TICK, rightHip: HIP_TICK,
    },
    target: { leftShoulder: 120, rightShoulder: 120, leftElbow: 170, rightElbow: 170, leftHip: 168, rightHip: 168 },
    genericHint: 'Make big circles with both arms — forward, then backward.',
  },
  {
    id: 'prayer',
    label: 'Prayer Pose',
    essence: 'stillness',
    lore: 'Palms together at the chest — the pause between effort and rest.',
    ranges: {
      leftShoulder: [55, 95], rightShoulder: [55, 95],
      leftElbow: [25, 60], rightElbow: [25, 60],
      handsGap: [0, 0.1],
      leftHip: HIP_TICK, rightHip: HIP_TICK,
    },
    target: { leftShoulder: 70, rightShoulder: 70, leftElbow: 40, rightElbow: 40, leftHip: 168, rightHip: 168 },
    genericHint: 'Press your palms together in front of your chest.',
  },
];

export const EXPRESSION_BY_ID = Object.fromEntries(
  EXPRESSIONS.map((e) => [e.id, e]),
);

export function getExpression(id) {
  return EXPRESSION_BY_ID[id] ?? null;
}

// Auto-generated coaching hint for one criterion, mirrored from the
// joint's plain-language label. direction: 'low' | 'high' | null.
export function hintForCriterion(criterionKey, direction) {
  if (!direction) return null;
  const labels = {
    leftShoulder: 'left arm (lift)',
    rightShoulder: 'right arm (lift)',
    leftElbow: 'left elbow bend',
    rightElbow: 'right elbow bend',
    leftHip: 'left knee lift',
    rightHip: 'right knee lift',
    handsGap: 'hand separation',
  };
  const label = labels[criterionKey] ?? criterionKey;
  if (criterionKey === 'handsGap') {
    return direction === 'low'
      ? 'Move your hands further apart'
      : 'Bring your hands closer together';
  }
  return direction === 'low'
    ? `Increase your ${label}`
    : `Decrease your ${label}`;
}
