// ============================================================
// HOMUNCULUS — SHARED CONFIG
// ============================================================
// One source of truth for tolerances, scoring, landmark indices and
// storage keys. Every mode (Mirror / Learn / Flow / Studio) reads
// these so the puppet and the person are judged identically.

export const CONFIG = {
  // --- pose detection & matching (visual cortex tolerances) ---
  DETECTION_CONFIDENCE: 0.5, // landmark visibility required per joint triplet
  ANGLE_TOLERANCE_DEG: 30, // how far outside a range you may drift and still score
  CONFIRM_FRAMES: 6, // ~0.2 s of sustained match before it counts

  // --- Flow mode scoring (reward loop) ---
  PERFECT_ACCURACY: 0.6, // fraction of a window's frames correct for PERFECT
  GOOD_ACCURACY: 0.3, // fraction required for GOOD (below = MISS)
  POINTS_PERFECT: 100,
  POINTS_GOOD: 50,
  POINTS_MISS: 0,
  COMBO_STEP: 0.1, // multiplier gained per consecutive non-miss window
  COMBO_MAX_MULTIPLIER: 2,
  JUDGEMENT_DISPLAY_MS: 900,
  COUNTDOWN_SECONDS: 3,

  // --- Learn mode (deliberate practice) ---
  LEARN_GOOD_THRESHOLD: 0.7, // overall score above this counts as "in pose"
  LEARN_STREAK_TO_ADVANCE: 30, // ~1 s of sustained good form before Next unlocks
  GHOST_OPACITY: 0.35, // target-pose overlay drawn over the camera feed

  // --- Serial link (corticospinal tract) ---
  SERIAL_BAUD: 115200,
  SEND_INTERVAL_MS: 40, // throttle: at most one pose line per tick (~25 Hz)

  // --- Rig limits ---
  ANGLE_MIN: 0,
  ANGLE_MAX: 180,

  // --- Storage keys (long-term memory) ---
  SETTINGS_KEY: 'hmc-settings',
  LB_PREFIX: 'hmc-leaderboard-',
  SEQUENCES_KEY: 'hmc-sequences',
};

// MediaPipe PoseLandmarker landmark indices we care about.
// 33 landmarks exist; these eleven build all six joint angles.
export const LM = {
  LEFT_SHOULDER: 11,
  RIGHT_SHOULDER: 12,
  LEFT_ELBOW: 13,
  RIGHT_ELBOW: 14,
  LEFT_WRIST: 15,
  RIGHT_WRIST: 16,
  LEFT_HIP: 23,
  RIGHT_HIP: 24,
  LEFT_KNEE: 25,
  RIGHT_KNEE: 26,
};

// Named-point edges used to draw the skeleton overlay on the camera.
export const BONES = [
  ['leftShoulder', 'rightShoulder'],
  ['leftShoulder', 'leftElbow'],
  ['leftElbow', 'leftWrist'],
  ['rightShoulder', 'rightElbow'],
  ['rightElbow', 'rightWrist'],
  ['leftShoulder', 'leftHip'],
  ['rightShoulder', 'rightHip'],
  ['leftHip', 'rightHip'],
  ['leftHip', 'leftKnee'],
  ['rightHip', 'rightKnee'],
];

// Which landmark each named point maps to (index into the 33-array).
export const LANDMARK_INDEX = {
  leftShoulder: LM.LEFT_SHOULDER,
  rightShoulder: LM.RIGHT_SHOULDER,
  leftElbow: LM.LEFT_ELBOW,
  rightElbow: LM.RIGHT_ELBOW,
  leftWrist: LM.LEFT_WRIST,
  rightWrist: LM.RIGHT_WRIST,
  leftHip: LM.LEFT_HIP,
  rightHip: LM.RIGHT_HIP,
  leftKnee: LM.LEFT_KNEE,
  rightKnee: LM.RIGHT_KNEE,
};
