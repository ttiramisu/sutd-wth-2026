// =============================================================================
//  servo_driver.h — PCA9685 "spinal cord" driver wrapper
//
//  All efferent (brain → muscle) traffic funnels through here: the PCA9685
//  generates the 50 Hz PWM frames for up to 16 "motor neurons".  The wrapper
//  is deliberately thin, deterministic and non-blocking:
//    - one I²C write per *changed* pulse (redundant commands are suppressed)
//    - safe to re-begin() at any time (used by supervision retry)
// =============================================================================

#ifndef HOMUNCULUS_SERVO_DRIVER_H
#define HOMUNCULUS_SERVO_DRIVER_H

#include <stdint.h>

namespace servo_driver {

// Start the I²C bus, probe the PCA9685 at its configured address and, when
// found, configure oscillator + 50 Hz PWM.  Idempotent: safe to re-call for
// retry/recovery.  Returns true when the PCA9685 answered.
bool begin();

// True if the PCA9685 answered the most recent probe.
bool present();

// Drive one channel with a pulse of `pulseUs` microseconds (converted to
// PCA9685 ticks at PWM_FREQ_HZ with the 4095-step counter).  Unchanged
// rounded tick values do not touch the bus.
void setPulseUs(uint8_t channel, uint32_t pulseUs);

// Convenience: command a raw angle (no trim / no invert / no per-joint
// limits — those belong to joints).  Linear angle → pulse map, clamped to
// the configured angle range.
void setServoPosition(uint8_t channel, int16_t degrees);

// Release one "muscle": set the full-off bit (no PWM) so the servo goes
// limp.  Used by the faint reflex.
void releaseServo(uint8_t channel);

// Forget the change-tracking cache so the next setPulseUs()/releaseServo()
// on every channel reaches the chip (used after (re)initialisation).
void invalidateOutputs();

}  // namespace servo_driver

#endif  // HOMUNCULUS_SERVO_DRIVER_H
