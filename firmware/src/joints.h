// =============================================================================
//  joints.h — joint state, cerebellar easing, degree→pulse math
//
//  Each joint pairs motor-cortex *intent* (target) with a cerebellar
//  integrator (current) that eases toward it; the eased value passes through
//  the proprioceptive calibration (per-joint trim, mirroring) before it
//  reaches the spinal cord (servo_driver) as a pulse width.
// =============================================================================

#ifndef HOMUNCULUS_JOINTS_H
#define HOMUNCULUS_JOINTS_H

#include <stdint.h>

namespace joints {

// Bring every joint up at neutral with current == target (no boot jump).
// Honors RELAXED_ON_BOOT (power up limp, all outputs released).
void begin();

// Command one joint (ANGLE_MIN..ANGLE_MAX; mechanically clamped at output
// time against the joint table's minDeg/maxDeg).  The joint eases there.
void setTarget(uint8_t joint, int16_t degrees);

// All joints ease to neutral (90° with the default 0–180 range).
void setNeutral();

// One cerebellar step:
//   joint.current += alpha * (target - current),
//   alpha = 1 - exp(-TICK_MS / SMOOTH_TAU_MS),
// then write a pulse for every joint whose rounded ticks changed.
void tick();

// Faint reflex.  Relaxed: servos released (limp) and easing frozen.
// Resume: easing continues from wherever the currents froze; targets keep
// whatever they were last set to.
void setRelaxed(bool relaxed);
bool relaxed();

}  // namespace joints

#endif  // HOMUNCULUS_JOINTS_H
