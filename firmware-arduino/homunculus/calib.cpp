// =============================================================================
//  calib.cpp — persisted calibration ("proprioception") in NVS
//
//  Namespace "hmc", keys:
//    "trims"  — JOINT_COUNT × int8, putBytes/getBytes
//    "mirror" — uint8 (0/1), putUChar/getUChar
//  Loads over config defaults at boot; saves on every T/M command.
// =============================================================================

#include "calib.h"

#include <Preferences.h>

#include "config.h"

namespace calib {
namespace {

constexpr const char* kNamespace = "hmc";
constexpr const char* kTrimsKey = "trims";
constexpr const char* kMirrorKey = "mirror";

int8_t trims[JOINT_COUNT];
bool mirrorFlag = false;

int8_t clampTrim(long value) {
  if (value < (long)TRIM_MIN) {
    return (int8_t)TRIM_MIN;
  }
  if (value > (long)TRIM_MAX) {
    return (int8_t)TRIM_MAX;
  }
  return (int8_t)value;
}

}  // namespace

// Load the body's stored self-knowledge.  Anything missing, short or absent
// NVS leaves the config defaults in place — the puppet never fails to boot.
void begin() {
  for (uint8_t j = 0; j < JOINT_COUNT; ++j) {
    trims[j] = 0;
  }
  mirrorFlag = false;

  Preferences prefs;
  if (!prefs.begin(kNamespace, true)) {  // read-only load
    return;
  }

  uint8_t buf[JOINT_COUNT];
  const size_t got = prefs.getBytes(kTrimsKey, buf, sizeof(buf));
  if (got == sizeof(buf)) {
    for (uint8_t j = 0; j < JOINT_COUNT; ++j) {
      trims[j] = clampTrim((long)(int8_t)buf[j]);  // re-sanitise old data
    }
  }
  mirrorFlag = (prefs.getUChar(kMirrorKey, 0) != 0);

  prefs.end();
}

int8_t trim(uint8_t joint) {
  return (joint < JOINT_COUNT) ? trims[joint] : 0;
}

void setTrim(uint8_t joint, int8_t value) {
  if (joint >= JOINT_COUNT) {
    return;
  }
  trims[joint] = clampTrim((long)value);

  Preferences prefs;
  if (!prefs.begin(kNamespace, false)) {
    return;  // NVS unavailable: runtime value still applies, just not saved
  }
  prefs.putBytes(kTrimsKey, trims, sizeof(trims));
  prefs.end();
}

bool mirror() {
  return mirrorFlag;
}

void setMirror(bool enabled) {
  mirrorFlag = enabled;

  Preferences prefs;
  if (!prefs.begin(kNamespace, false)) {
    return;  // NVS unavailable: runtime value still applies, just not saved
  }
  prefs.putUChar(kMirrorKey, enabled ? 1 : 0);
  prefs.end();
}

}  // namespace calib
