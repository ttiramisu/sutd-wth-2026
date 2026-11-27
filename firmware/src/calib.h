// =============================================================================
//  calib.h — persisted calibration ("proprioception")
//
//  Small pieces of body-knowledge the nervous system keeps in flash:
//    per-joint trim (±TRIM_MAX, int8) and the left/right mirror flag.
//  Stored in NVS under the "hmc" namespace via Preferences.
// =============================================================================

#ifndef HOMUNCULUS_CALIB_H
#define HOMUNCULUS_CALIB_H

#include <stdint.h>

namespace calib {

// Load trims + mirror from NVS.  Missing or short entries fall back to the
// config defaults (trim 0, mirror off).  Safe defaults, never blocks long.
void begin();

// Per-joint trim (degrees).  set() clamps to TRIM_MIN..TRIM_MAX and persists.
int8_t trim(uint8_t joint);
void setTrim(uint8_t joint, int8_t value);

// Device-side left/right mirror flag.  set() persists to NVS.
bool mirror();
void setMirror(bool enabled);

}  // namespace calib

#endif  // HOMUNCULUS_CALIB_H
