// =============================================================================
//  test/mocks/Wire.h — mock ESP32 TwoWire (SYNTAX-CHECK ONLY, no logic)
// =============================================================================

#ifndef HOMUNCULUS_TEST_MOCK_WIRE_H
#define HOMUNCULUS_TEST_MOCK_WIRE_H

#include <stdint.h>

class TwoWire {
 public:
  bool begin(int sda, int scl, uint32_t frequency);
  void beginTransmission(uint8_t address);
  uint8_t endTransmission(bool sendStop = true);
};

extern TwoWire Wire;

#endif  // HOMUNCULUS_TEST_MOCK_WIRE_H
