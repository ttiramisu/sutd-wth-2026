// =============================================================================
//  servo_driver.cpp — PCA9685 "spinal cord": efferent PWM path for all muscles
//
//  Technical: thin wrapper around Adafruit_PWMServoDriver.  Owns the I²C bus
//  (Wire) and the PCA9685 configuration; converts requested pulse widths to
//  12-bit tick counts and suppresses redundant writes so the bus carries
//  only efferent signals that actually changed.
// =============================================================================

#include "servo_driver.h"

#include <math.h>

#include <Adafruit_PWMServoDriver.h>
#include <Wire.h>

#include "config.h"

namespace servo_driver {
namespace {

// The whole CNS talks to exactly one PCA9685 "spinal cord".
Adafruit_PWMServoDriver pwm(PCA9685_ADDR);

constexpr uint16_t kPca9685Channels = 16;  // "nerve roots" per chip
constexpr uint16_t kPwmSteps = 4095;       // 12-bit per-frame counter
constexpr uint16_t kTicksNever = 0xFFFF;   // sentinel: "channel not driven"

// Microsecond → tick conversion is intrinsic to the PCA9685 at its
// configured PWM frequency, so it lives here rather than in joints.
uint16_t ticksForPulseUs(uint32_t pulseUs) {
  const double periodUs = 1000000.0 / (double)PWM_FREQ_HZ;
  return (uint16_t)llround((double)pulseUs * (double)kPwmSteps / periodUs);
}

// Last tick count written per channel (kTicksNever → not driven).  This is
// the "spinal cord" suppression: no I²C traffic when nothing changed.
uint16_t lastTicks[kPca9685Channels] = {
    kTicksNever, kTicksNever, kTicksNever, kTicksNever,
    kTicksNever, kTicksNever, kTicksNever, kTicksNever,
    kTicksNever, kTicksNever, kTicksNever, kTicksNever,
    kTicksNever, kTicksNever, kTicksNever, kTicksNever,
};

bool pcaPresent = false;

// Linear angle → pulse-width map over the configured ranges.
uint32_t pulseUsForDegrees(int16_t degrees) {
  const double frac =
      (double)(degrees - ANGLE_MIN) / (double)(ANGLE_MAX - ANGLE_MIN);
  return (uint32_t)llround((double)PULSE_MIN_US +
                           frac * (double)(PULSE_MAX_US - PULSE_MIN_US));
}

}  // namespace

// Start (or restart) the cord: I²C bus up, probe, configure, and forget any
// stale output state so the next writes reach the chip.
bool begin() {
  Wire.begin(I2C_SDA_PIN, I2C_SCL_PIN, I2C_CLOCK_HZ);

  // Peripheral probe: a 0-byte write that the PCA9685 must ACK.
  Wire.beginTransmission(PCA9685_ADDR);
  pcaPresent = (Wire.endTransmission() == 0);
  if (!pcaPresent) {
    return false;
  }

  pwm.begin();  // return value differs across library major versions; the
                // manual probe above is the authoritative presence check
  pwm.setOscillatorFrequency(PCA9685_OSC_HZ);  // µs-accurate pulses
  pwm.setPWMFreq(PWM_FREQ_HZ);                 // 50 Hz servo frames

  invalidateOutputs();
  return true;
}

bool present() {
  return pcaPresent;
}

void setPulseUs(uint8_t channel, uint32_t pulseUs) {
  if (!pcaPresent || channel >= kPca9685Channels) {
    return;
  }
  const uint16_t ticks = ticksForPulseUs(pulseUs);
  if (ticks == lastTicks[channel]) {
    return;  // efferent signal unchanged — no bus traffic
  }
  lastTicks[channel] = ticks;
  pwm.setPWM(channel, 0, ticks);
}

void setServoPosition(uint8_t channel, int16_t degrees) {
  if (degrees < ANGLE_MIN) {
    degrees = ANGLE_MIN;
  }
  if (degrees > ANGLE_MAX) {
    degrees = ANGLE_MAX;
  }
  setPulseUs(channel, pulseUsForDegrees(degrees));
}

void releaseServo(uint8_t channel) {
  if (channel >= kPca9685Channels) {
    return;
  }
  lastTicks[channel] = kTicksNever;  // next setPulseUs re-energises
  if (!pcaPresent) {
    return;
  }
  pwm.setPin(channel, 0, false);  // full-off bit → muscle limp
}

void invalidateOutputs() {
  for (uint16_t ch = 0; ch < kPca9685Channels; ++ch) {
    lastTicks[ch] = kTicksNever;
  }
}

}  // namespace servo_driver
