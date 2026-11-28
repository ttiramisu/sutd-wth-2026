// ============================================================
// HOMUNCULUS — PERFORMANCES (voice-commanded motor programs)
// ============================================================
// A performance is a named sequence of keyframed poses — the verbal
// equivalent of STUDIO's procedural memory: hear the word, retrieve
// the program, run it. Angles follow rig.js convention:
//   shoulder 0 = arm hanging, 90 = horizontal, 180 = overhead
//   elbow 180 = straight limb, folded toward the body below
//   hip 180 = standing, knee lifts as the angle falls

const P = (ls, rs, le, re, lh, rh) => ({
  leftShoulder: ls,
  rightShoulder: rs,
  leftElbow: le,
  rightElbow: re,
  leftHip: lh,
  rightHip: rh,
});

export const PERFORMANCES = {
  'taiji-quan': {
    id: 'taiji-quan',
    name: 'Taiji Quan',
    subtitle: 'slow form · 太极拳',
    description:
      'A taiji short form for a six-joint body: parting the wild ' +
      "horse's mane, cloud hands, brush knee, single whip — every " +
      'transition eased like silk reeling.',
    // ~29 s at the written tempos
    steps: [
      { label: 'yu bei · preparation', dur: 1800, pose: P(70, 70, 145, 145, 172, 172) },
      { label: 'bao quan · salute', dur: 1600, pose: P(52, 52, 55, 55, 172, 172) },
      { label: "part the wild horse's mane · right", dur: 1800, pose: P(30, 128, 150, 168, 168, 172) },
      { label: "part the wild horse's mane · left", dur: 1800, pose: P(128, 30, 168, 150, 172, 168) },
      { label: 'cloud hands · right', dur: 1500, pose: P(82, 102, 112, 122, 172, 166) },
      { label: 'cloud hands · left', dur: 1500, pose: P(102, 82, 122, 112, 166, 172) },
      { label: 'cloud hands · right', dur: 1500, pose: P(82, 102, 112, 122, 172, 166) },
      { label: 'cloud hands · left', dur: 1500, pose: P(102, 82, 122, 112, 166, 172) },
      { label: 'brush knee and twist step · right', dur: 1700, pose: P(48, 102, 160, 118, 175, 160) },
      { label: 'brush knee and twist step · left', dur: 1700, pose: P(102, 48, 118, 160, 160, 175) },
      { label: 'single whip', dur: 2000, pose: P(138, 42, 168, 88, 170, 170) },
      { label: 'single whip · hold', dur: 1400, pose: P(142, 46, 165, 92, 171, 171) },
      { label: 'repulse the monkey · right', dur: 1600, pose: P(58, 108, 130, 142, 172, 164) },
      { label: 'repulse the monkey · left', dur: 1600, pose: P(108, 58, 142, 130, 164, 172) },
      { label: "grasp the bird's tail", dur: 1900, pose: P(86, 96, 130, 135, 170, 168) },
      { label: 'closing the clouds', dur: 1600, pose: P(76, 76, 132, 132, 172, 172) },
      { label: 'shou shi · closing salute', dur: 1500, pose: P(52, 52, 58, 58, 172, 172) },
      { label: 'return to stillness', dur: 1400, pose: P(88, 88, 150, 150, 170, 170) },
    ],
  },
  greeting: {
    id: 'greeting',
    name: 'Greeting',
    subtitle: 'bao quan · a small courtesy',
    description: 'A clear courtesy: arms sweep high, open wide, salute, settle.',
    steps: [
      { label: 'stand at ease', dur: 700, pose: P(88, 88, 150, 150, 170, 170) },
      { label: 'arms sweep high', dur: 1100, pose: P(152, 152, 168, 168, 172, 172) },
      { label: 'open wide', dur: 1000, pose: P(118, 118, 175, 175, 172, 172) },
      { label: 'bao quan · salute', dur: 1400, pose: P(50, 50, 50, 50, 172, 172) },
      { label: 'hold the salute', dur: 700, pose: P(46, 46, 46, 46, 172, 172) },
      { label: 'lower to stillness', dur: 900, pose: P(90, 90, 145, 145, 170, 170) },
    ],
  },
};

export function getPerformance(id) {
  return PERFORMANCES[id] ?? null;
}

// Total runtime of a performance in milliseconds.
export function performanceDuration(performance) {
  return (performance?.steps ?? []).reduce((acc, s) => acc + s.dur, 0);
}
