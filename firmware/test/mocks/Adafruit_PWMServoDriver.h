// =============================================================================
//  test/mocks/Adafruit_PWMServoDriver.h — mock PCA9685 driver
//  (SYNTAX-CHECK ONLY, no logic)
// =============================================================================

#ifndef HOMUNCULUS_TEST_MOCK_ADAFRUIT_PWMSERVODRIVER_H
#define HOMUNCULUS_TEST_MOCK_ADAFRUIT_PWMSERVODRIVER_H

#include <stdint.h>

#include "Wire.h"

class Adafruit_PWMServoDriver {
 public:
  Adafruit_PWMServoDriver(const uint8_t addr = 0x40, TwoWire& i2c = Wire);
  bool begin(uint8_t prescale = 0);
  void reset();
  void setOscillatorFrequency(uint32_t frequency);
  void setPWMFreq(uint16_t frequency);
  void setPWM(uint8_t num, uint16_t on, uint16_t off);
  void setPin(uint8_t num, uint16_t value, bool invert = false);
};

#endif  // HOMUNCULUS_TEST_MOCK_ADAFRUIT_PWMSERVODRIVER_H
