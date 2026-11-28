// =============================================================================
//  homunculus.ino — Arduino IDE entry point
//
//  Open the folder `firmware-arduino/homunculus` in Arduino IDE 2.x.
//
//  Tools menu (one-time setup):
//    Board:     “esp32” → “ESP32S3 Dev Module”
//    USB CDC On Boot:   “Enabled”   ← REQUIRED: makes `Serial` the native
//                                      USB port so Web Serial (the app) works
//    Flash Size:        “4MB” (default; match your module if it differs)
//    PSRAM:             “Disabled” (default)
//    Port:              the native USB port after flashing
//
//  Library (Sketch → Include Library → Manage Libraries):
//    “Adafruit PWM Servo Driver Library” (installs Adafruit BusIO too)
//
//  The PlatformIO tree in ../firmware is the canonical source; this folder
//  mirrors it for Arduino IDE users.  Keep them in sync.
//
//  Behavior: parses serial commands (protocol.*), supervises the PCA9685
//  "spinal cord" (retry while missing), drives the cerebellar easing tick
//  (joints.*), the LED heartbeat (slow = running, off = fainted, fast =
//  fault) and the BOOT button "faint reflex".  Deterministic, non-blocking:
//  fixed schedule via millis(), no delay(), no RTOS tasks, no allocation.
// =============================================================================

#include <stdio.h>

#include <Arduino.h>

#include "calib.h"
#include "config.h"
#include "joints.h"
#include "protocol.h"
#include "servo_driver.h"

namespace {

// ---- scheduler state ------------------------------------------------------------
unsigned long lastTickMs = 0;       // cerebellum tick (TICK_MS)
unsigned long lastPcaRetryMs = 0;   // spinal-cord re-probe (PCA9685_RETRY_MS)

// ---- LED heartbeat ----------------------------------------------------------------
unsigned long lastLedToggleMs = 0;
bool ledState = false;

// ---- faint reflex (BOOT button) -------------------------------------------------
bool buttonRaw = false;             // instantaneous level (post pull-up)
bool buttonStable = false;          // debounced state
unsigned long buttonLastChangeMs = 0;

// Spinal-cord supervision: while the PCA9685 is missing, re-probe on a fixed
// interval and say so (at most one error line per attempt).
void pollPca9685(unsigned long now) {
  if (servo_driver::present()) {
    return;
  }
  if (now - lastPcaRetryMs < (unsigned long)PCA9685_RETRY_MS) {
    return;
  }
  lastPcaRetryMs = now;

  if (servo_driver::begin()) {
    protocol::emitStatus();  // cord recovered: status line (pca9685=ok)
    return;
  }
  char message[64];
  snprintf(message, sizeof(message), "PCA9685 not found at 0x%02X (check wiring/power)",
           (unsigned)PCA9685_ADDR);
  protocol::emitError(message);
}

// Fault beats faint: 5 Hz blink while the cord is missing, steady OFF while
// relaxed, slow 1 Hz heartbeat while running.
void updateLed(unsigned long now) {
#if LED_PIN >= 0
  if (!servo_driver::present()) {
    if (now - lastLedToggleMs >= (unsigned long)LED_FAULT_HALF_PERIOD_MS) {
      lastLedToggleMs = now;
      ledState = !ledState;
    }
    digitalWrite(LED_PIN, ledState ? HIGH : LOW);
    return;
  }
  if (joints::relaxed()) {
    lastLedToggleMs = now;   // resume a full half-period after the faint
    ledState = false;        // steady OFF while limp
  } else if (now - lastLedToggleMs >= (unsigned long)LED_RUN_HALF_PERIOD_MS) {
    lastLedToggleMs = now;
    ledState = !ledState;
  }
  digitalWrite(LED_PIN, ledState ? HIGH : LOW);
#else
  (void)now;
#endif
}

// BOOT button (active LOW): a falling edge toggles relaxed <-> running.
// On un-relax, targets stay at the last pose; joints ease on from wherever
// their currents froze.  Software-debounced, never blocks.
void pollButton(unsigned long now) {
#if BUTTON_PIN >= 0
  const bool pressed = (digitalRead(BUTTON_PIN) == LOW);
  if (pressed != buttonRaw) {
    buttonRaw = pressed;
    buttonLastChangeMs = now;  // bounce: restart the settle window
    return;
  }
  if (pressed != buttonStable &&
      (now - buttonLastChangeMs) >= (unsigned long)BUTTON_DEBOUNCE_MS) {
    buttonStable = pressed;
    if (pressed) {
      joints::setRelaxed(!joints::relaxed());
    }
  }
#else
  (void)now;
#endif
}

}  // namespace

void setup() {
  // Both mouths of the brainstem, same 8N1 baud.
  Serial.begin(SERIAL_BAUD);
  Serial0.begin(SERIAL_BAUD);

#if LED_PIN >= 0
  pinMode(LED_PIN, OUTPUT);
  digitalWrite(LED_PIN, LOW);
#endif

#if BUTTON_PIN >= 0
  pinMode(BUTTON_PIN, INPUT_PULLUP);
  buttonRaw = (digitalRead(BUTTON_PIN) == LOW);
  buttonStable = buttonRaw;
  buttonLastChangeMs = millis();
#endif

  calib::begin();         // proprioception: load persisted trims + mirror
  servo_driver::begin();  // spinal cord: I²C bus + PCA9685 probe/config
  joints::begin();        // muscles: neutral pose, no jump on boot

  const unsigned long now = millis();
  lastTickMs = now;
  lastPcaRetryMs = now;
  lastLedToggleMs = now;

  protocol::emitStatus();  // boot line on both streams
}

void loop() {
  const unsigned long now = millis();

  // 1) Afferent: commands from both serial streams (shared assembler).
  protocol::poll();

  // 2) Cerebellar easing tick (drift-corrected to TICK_MS).
  if (now - lastTickMs >= (unsigned long)TICK_MS) {
    lastTickMs += (unsigned long)TICK_MS;
    if (now - lastTickMs >= (unsigned long)TICK_MS) {
      lastTickMs = now;  // long stall (debugger, flash write): resync
    }
    joints::tick();
  }

  // 3) Spinal-cord supervision: PCA9685 retry while missing.
  pollPca9685(now);

  // 4) LED heartbeat.
  updateLed(now);

  // 5) Faint reflex (BOOT button).
  pollButton(now);
}
