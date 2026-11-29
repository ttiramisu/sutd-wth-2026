// =============================================================================
//  Homunculus firmware — user configuration
//
//  Nervous-system map (this project is a study of human intelligence):
//    brainstem            ESP32-S3-WROOM-1 (command parsing, supervision)
//    spinal cord          PCA9685 over I²C — efferent 50 Hz PWM, 16 channels
//    motor neurons        PCA9685 output channels 0..5
//    muscles / skeleton   6 hobby servos on the puppet frame
//    cerebellum           easing toward targets (joints)
//    proprioception       calibration trims persisted in NVS (calib)
//    faint reflex         BOOT button → relax (go limp)
//
//  Every user-configurable hardware constant lives here.  All firmware
//  sources include this file; there are no other magic numbers.
// =============================================================================

#ifndef HOMUNCULUS_CONFIG_H
#define HOMUNCULUS_CONFIG_H

#include <stdint.h>

// ---- Serial ------------------------------------------------------------------
// Both mouths of the brainstem run the same 8N1 protocol at the same baud:
//   Serial  — native USB CDC (Web Serial in the app; needs the "USB" port)
//   Serial0 — UART0 bridge (default TX=GPIO43 / RX=GPIO44 on the ESP32-S3)
#define FW_VERSION   "1.0.0"    // reported in the boot/status line
#define SERIAL_BAUD  115200     // both streams

// ---- I²C / PCA9685 "spinal cord" ----------------------------------------------
// ESP32-S3 GPIO8/GPIO9 are safe general-purpose pins, clear of the strapping
// pins (0, 3, 45, 46) — do not casually move I²C onto one of those.
#define I2C_SDA_PIN   21   // GPIO21 — standard I2C SDA on ESP32 (safe on all modules)
#define I2C_SCL_PIN   22   // GPIO22 — standard I2C SCL on ESP32 (safe on all modules)
#define I2C_CLOCK_HZ  400000    // fast mode; drop to 100000 on long wires
#define PCA9685_ADDR  0x40      // A0..A5 jumpers open; 0x41..0x7F selectable
#define PWM_FREQ_HZ   50        // standard analog-servo frame rate
// Deliberately wide pulse range: "Micro Servo 9g" (SG90-class) extends to
// 500–2500 µs even though the datasheet says 1000–2000.  Narrow it if your
// servos buzz at the extremes.
#define PULSE_MIN_US  500
#define PULSE_MAX_US  2500
// Calibrated internal-oscillator value for µs-accurate pulses (Adafruit
// recommends 27000000; per-chip variance is what the T trims compensate).
#define PCA9685_OSC_HZ 27000000

// ---- USB CDC (native USB) -------------------------------------------
// ESP32-S3/S2/C3: with ARDUINO_USB_CDC_ON_BOOT=1, `Serial` becomes the
// native USB CDC port (the one the web app opens via Web Serial) and
// `Serial0` is UART0 (the bridge port on two-port devkits).
// Classic ESP32-WROOM-32: NO native USB. `Serial` IS UART0 through the
// devkit's USB-UART bridge chip; the web app talks through the bridge.
// Serial0 doesn't exist there, so the protocol code guards its use.
#if defined(ARDUINO_USB_CDC_ON_BOOT) && ARDUINO_USB_CDC_ON_BOOT
#define HMC_HAS_USB_CDC 1
#else
#define HMC_HAS_USB_CDC 0
#endif

// ---- Status LED / reflex button -----------------------------------------------
#define LED_PIN    2    // plain digital LED (NOT WS2812); -1 to disable
#define BUTTON_PIN 0    // BOOT button, active LOW (INPUT_PULLUP); -1 to disable

// ---- Motion (cerebellum) -------------------------------------------------------
#define TICK_MS       20    // servo update tick (50 Hz)
#define SMOOTH_TAU_MS 180   // exponential smoothing time constant

// ---- Commanded-angle limits ----------------------------------------------------
#define ANGLE_MIN 0         // valid commanded angle range
#define ANGLE_MAX 180
#define TRIM_MIN  (-45)     // persisted per-joint trim range (proprioception)
#define TRIM_MAX  45

#define RELAXED_ON_BOOT false  // true: power up limp (all servos released)

// ---- Supervision (brainstem timings) --------------------------------------------
#define PCA9685_RETRY_MS         2000   // re-probe interval while cord is missing
#define LED_RUN_HALF_PERIOD_MS   500    // heartbeat: slow 1 Hz blink while running
#define LED_FAULT_HALF_PERIOD_MS 100    // fast 5 Hz blink while PCA9685 is missing
#define BUTTON_DEBOUNCE_MS       50     // BOOT-button debounce window

// ---- Joint table (skeleton map) ---------------------------------------------------
// Pose order is FIXED by the serial protocol v1:
//   [0]=leftShoulder [1]=rightShoulder [2]=leftElbow
//   [3]=rightElbow   [4]=leftHip       [5]=rightHip
// Default invert values are chosen so a rising commanded angle reads as the
// SAME body-direction on both sides for a marionette facing the viewer;
// user-editable per build.
#define JOINT_COUNT 6

struct JointSpec {
  const char* name;    // joint name (informational; appears in docs/debug logs)
  uint8_t pcaChannel;  // PCA9685 output channel ("nerve root")
  bool invert;         // mirrored mounting: map angle to (max+min-angle)
  int16_t minDeg;      // mechanical soft limit in commanded-angle space
  int16_t maxDeg;
};

static constexpr JointSpec JOINTS[JOINT_COUNT] = {
    // name          pcaChannel (board wiring, 2026-11-28)
    {"leftShoulder", 2, false, ANGLE_MIN, ANGLE_MAX},   // ch2
    {"rightShoulder", 3, true, ANGLE_MIN, ANGLE_MAX},   // ch3
    {"leftElbow", 6, false, ANGLE_MIN, ANGLE_MAX},      // ch6
    {"rightElbow", 7, true, ANGLE_MIN, ANGLE_MAX},      // ch7
    {"leftHip", 1, false, ANGLE_MIN, ANGLE_MAX},        // ch1
    {"rightHip", 0, true, ANGLE_MIN, ANGLE_MAX},        // ch0
};

#endif  // HOMUNCULUS_CONFIG_H
