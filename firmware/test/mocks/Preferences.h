// =============================================================================
//  test/mocks/Preferences.h — mock ESP32 NVS Preferences
//  (SYNTAX-CHECK ONLY, no logic)
// =============================================================================

#ifndef HOMUNCULUS_TEST_MOCK_PREFERENCES_H
#define HOMUNCULUS_TEST_MOCK_PREFERENCES_H

#include <stddef.h>
#include <stdint.h>

class Preferences {
 public:
  bool begin(const char* name, bool readOnly = false,
             const char* partitionLabel = nullptr);
  void end();
  size_t putBytes(const char* key, const void* value, size_t length);
  size_t getBytes(const char* key, void* buffer, size_t maxLength);
  uint8_t getUChar(const char* key, uint8_t defaultValue = 0);
  size_t putUChar(const char* key, uint8_t value);
};

#endif  // HOMUNCULUS_TEST_MOCK_PREFERENCES_H
