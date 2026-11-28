// =============================================================================
//  joints.cpp — cerebellum: joint state, easing, angle→pulse math
//
//  Flow (all deterministic, no allocation, no RTOS):
//    command → target (per joint)
//    tick()  → current += alpha*(target-current)    [exponential smoothing]
//    output  → clamp to mechanical range → + persisted trim → invert for
//              mirrored mounting → clamp to angle range → linear map to
//              PULSE_MIN_US..PULSE_MAX_US → servo_driver (µs → ticks → PWM)
// =============================================================================

#include "joints.h"

#include <math.h>

#include "calib.h"
#include "config.h"
#include "servo_driver.h"

namespace joints {
namespace {

// Per-joint motion state, in commanded-angle space (degrees).
struct JointState {
  float current;  // cerebellar integrator output (eased)
  float target;   // motor-cortex intent
};

JointState state[JOINT_COUNT];

// Faint reflex state: while relaxed, outputs are released and easing frozen.
bool relaxedFlag = RELAXED_ON_BOOT;

// One easing step per TICK_MS: alpha = 1 - exp(-T / tau).
const float kEasingAlpha =
    1.0f - expf(-((float)TICK_MS / (float)SMOOTH_TAU_MS));

// Commanded neutral: mid-range (90° with the default 0–180 range).
const float kNeutralDeg = ((float)ANGLE_MIN + (float)ANGLE_MAX) / 2.0f;

// Commanded angle guard: clamp to [ANGLE_MIN, ANGLE_MAX].
float clampAngle(float value) {
  if (value < (float)ANGLE_MIN) {
    return (float)ANGLE_MIN;
  }
  if (value > (float)ANGLE_MAX) {
    return (float)ANGLE_MAX;
  }
  return value;
}

// Degree → pulse math (the joint's full efferent transform).
//
//    commanded deg
//      → clamp to joint mechanical range [minDeg, maxDeg]
//      → + persisted proprioceptive trim (already clamped to TRIM_MIN..TRIM_MAX)
//      → invert for mirrored mounting: angle = (max + min - angle)
//      → clamp to [ANGLE_MIN, ANGLE_MAX]
//      → linear map to PULSE_MIN_US..PULSE_MAX_US
uint32_t pulseUsFor(uint8_t joint, float commandedDeg) {
  const JointSpec& spec = JOINTS[joint];

  float deg = commandedDeg;
  if (deg < (float)spec.minDeg) {
    deg = (float)spec.minDeg;  // mechanical soft limit (defense in depth)
  }
  if (deg > (float)spec.maxDeg) {
    deg = (float)spec.maxDeg;
  }

  long v = lroundf(deg);
  v += calib::trim(joint);  // proprioception

  if (spec.invert) {
    v = (ANGLE_MAX + ANGLE_MIN) - v;  // mirrored mounting
  }

  if (v < ANGLE_MIN) {
    v = ANGLE_MIN;  // wide trims can push past the ends
  }
  if (v > ANGLE_MAX) {
    v = ANGLE_MAX;
  }

  return (uint32_t)llround(
      (double)PULSE_MIN_US + (double)(v - ANGLE_MIN) *
                                 (double)(PULSE_MAX_US - PULSE_MIN_US) /
                                 (double)(ANGLE_MAX - ANGLE_MIN));
}

}  // namespace

void begin() {
  relaxedFlag = RELAXED_ON_BOOT;
  for (uint8_t j = 0; j < JOINT_COUNT; ++j) {
    // Boot at neutral with current == target: no jump on power-up.
    state[j].current = kNeutralDeg;
    state[j].target = kNeutralDeg;
  }
  if (relaxedFlag) {
    // Power up limp: every muscle released before it can twitch.
    for (uint8_t j = 0; j < JOINT_COUNT; ++j) {
      servo_driver::releaseServo(JOINTS[j].pcaChannel);
    }
  }
}

void setTarget(uint8_t joint, int16_t degrees) {
  if (joint >= JOINT_COUNT) {
    return;  // no such nerve root
  }
  state[joint].target = clampAngle((float)degrees);
}

void setNeutral() {
  for (uint8_t j = 0; j < JOINT_COUNT; ++j) {
    state[j].target = kNeutralDeg;
  }
}

void tick() {
  if (relaxedFlag) {
    return;  // faint reflex: efferent output suppressed, easing frozen
  }
  for (uint8_t j = 0; j < JOINT_COUNT; ++j) {
    JointState& st = state[j];
    st.current += kEasingAlpha * (st.target - st.current);
    // Writes only reach the wire when the rounded tick values change.
    servo_driver::setPulseUs(JOINTS[j].pcaChannel, pulseUsFor(j, st.current));
  }
}

void setRelaxed(bool relaxed) {
  if (relaxed == relaxedFlag) {
    return;
  }
  relaxedFlag = relaxed;
  if (relaxedFlag) {
    // Go limp: full-off on every muscle.
    for (uint8_t j = 0; j < JOINT_COUNT; ++j) {
      servo_driver::releaseServo(JOINTS[j].pcaChannel);
    }
  }
  // Resuming: releaseServo() already invalidated the driver's per-channel
  // change cache, so the next tick re-energises each muscle exactly where
  // its frozen current left it (targets unchanged).
}

bool relaxed() {
  return relaxedFlag;
}

}  // namespace joints
