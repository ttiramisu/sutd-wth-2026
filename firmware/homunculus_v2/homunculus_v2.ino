// ================================================================
// HOMUNCULUS v2 — Single-file firmware for ESP32-WROOM-32
// ================================================================
// A marionette with a borrowed mind: 6 servos via PCA9685.
//
// ROOT CAUSE of v1 crash: GPIO8/9 are connected to the internal
// flash chip on ESP32-WROOM-32 modules. Using them for I2C
// corrupts flash communication → TG1WDT bootloop.
// I2C is now on GPIO21 (SDA) / GPIO22 (SCL).
//
// PROTOCOL v1 (115200 baud, LF-terminated ASCII):
//   90,88,45,120,10,170    full-pose target (eased, no ack)
//   S<j> <deg>             set joint → "# OK S<j> <deg>"
//   T<j> <trim>            trim (persisted) → "# OK T<j> <trim>"
//   M<0|1>                 mirror (persisted) → "# OK M<0|1>"
//   R                      relax (limp) → "# OK R"
//   N                      neutral (ease to 90°) → "# OK N"
//   ?                      status query
//   #...                   comment (ignored)
//
// Libraries: "Adafruit PWM Servo Driver Library" (Library Manager)
// ================================================================

#include <Arduino.h>
#include <Wire.h>
#include <Adafruit_PWMServoDriver.h>
#include <Preferences.h>

// ================================================================
// CONFIGURATION
// ================================================================

#define FW_VERSION "2.0.0"
#define SERIAL_BAUD 115200

// I2C pins — SAFE on ESP32-WROOM-32 (GPIO21/22 are the standard I2C pins)
#define I2C_SDA_PIN 21
#define I2C_SCL_PIN 22
#define I2C_CLOCK_HZ 400000

// PCA9685
#define PCA9685_ADDR 0x40
#define PCA9685_OSC_HZ 27000000
#define PWM_FREQ_HZ 50

// Servo pulse range (microseconds)
#define PULSE_MIN_US 500
#define PULSE_MAX_US 2500

// Motion easing
#define TICK_MS 20
#define SMOOTH_TAU_MS 180.0

// LED and BOOT button
#define LED_PIN 2
#define BUTTON_PIN 0

// Joint table — order is FIXED (protocol): L Shoulder, R Shoulder,
// L Elbow, R Elbow, L Hip, R Hip
#define JOINT_COUNT 6

typedef struct {
  const char *name;
  uint8_t channel;  // PCA9685 output channel
  bool invert;
  int16_t minDeg;
  int16_t maxDeg;
} JointSpec;

static const JointSpec JOINTS[JOINT_COUNT] = {
  { "leftShoulder", 2, true, 0, 180 },
  { "rightShoulder", 3, false, 0, 180 },
  { "leftElbow", 7, true, 0, 180 },
  { "rightElbow", 6, false, 0, 180 },
  { "leftHip", 1, true, 0, 180 },
  { "rightHip", 0, false, 0, 180 },
};

#define TRIM_MIN (-45)
#define TRIM_MAX 45
#define ANGLE_MIN 0
#define ANGLE_MAX 180
#define MAX_LINE 64

// ================================================================
// GLOBALS
// ================================================================

static Adafruit_PWMServoDriver pwm(PCA9685_ADDR);
static bool pca_ok = false;

static Preferences prefs;

static int8_t trims[JOINT_COUNT];
static bool mirror = false;

typedef struct {
  float current;
  float target;
  int lastPulse;
} JointState;

static JointState joints[JOINT_COUNT];
static bool allRelaxed = false;

static const float EASE_ALPHA =
  1.0 - exp(-(float)TICK_MS / SMOOTH_TAU_MS);

// ================================================================
// NVS (persisted calibration)
// ================================================================

// Factory-default trims — used when NVS has no stored value.
// These are the calibrated zero-offsets for this build's servos.
static const int8_t DEFAULT_TRIMS[JOINT_COUNT] = { 9, 26, 45, -45, 45, -21 };

static void nvsLoad() {
  prefs.begin("hmc", true);
  for (int i = 0; i < JOINT_COUNT; i++) {
    char key[4];
    snprintf(key, sizeof(key), "t%d", i);
    trims[i] = (int8_t)prefs.getChar(key, DEFAULT_TRIMS[i]);
  }
  mirror = prefs.getBool("mirror", false);
  prefs.end();
}

static void nvsSaveTrims() {
  prefs.begin("hmc", false);
  for (int i = 0; i < JOINT_COUNT; i++) {
    char key[4];
    snprintf(key, sizeof(key), "t%d", i);
    prefs.putChar(key, (int8_t)trims[i]);
  }
  prefs.end();
}

static void nvsSaveMirror() {
  prefs.begin("hmc", false);
  prefs.putBool("mirror", mirror);
  prefs.end();
}

// ================================================================
// JOINT CONTROL
// ================================================================

// Map protocol joint index through the mirror flag
static int mirrorIdx(int i) {
  return mirror ? (i ^ 1) : i;
}

// Convert a joint angle (degrees) to a PCA9685 12-bit counter value (0–4095).
// At 50Hz, one full cycle is 20ms = 4096 steps, so each step is 4.88µs.
// A standard servo pulse of 1000–2000µs maps to counter ~205–410.
static int angleToCount(int j, float deg) {
  deg += trims[j];

  const JointSpec &spec = JOINTS[j];
  if (spec.invert) deg = 180.0 - deg;

  deg = constrain(deg, 0.0, 180.0);
  float frac = deg / 180.0;
  int pulse_us = (int)(PULSE_MIN_US + frac * (PULSE_MAX_US - PULSE_MIN_US));
  // Convert microseconds to 12-bit PCA9685 count
  return (int)((float)pulse_us * 4096.0 * PWM_FREQ_HZ / 1000000.0);
}

// Set a joint target (protocol index, not mirror-mapped)
static void setTarget(int i, int deg) {
  int j = mirrorIdx(i);
  const JointSpec &spec = JOINTS[j];
  joints[j].target = constrain((float)deg,
                               (float)spec.minDeg,
                               (float)spec.maxDeg);
  if (allRelaxed) allRelaxed = false;
}

// Easing tick — called every TICK_MS
static void jointsTick() {
  if (allRelaxed || !pca_ok) return;
  for (int i = 0; i < JOINT_COUNT; i++) {
    joints[i].current += EASE_ALPHA * (joints[i].target - joints[i].current);
    int count = angleToCount(i, joints[i].current);
    if (count != joints[i].lastPulse) {
      pwm.setPWM(JOINTS[i].channel, 0, (uint16_t)count);
      joints[i].lastPulse = count;
    }
  }
}

// Relax all joints — servos go limp
static void jointsRelax() {
  allRelaxed = true;
  if (!pca_ok) return;
  for (int i = 0; i < JOINT_COUNT; i++) {
    pwm.setPin(JOINTS[i].channel, 0);
  }
}

// Neutral — ease all joints to 90°
static void jointsNeutral() {
  allRelaxed = false;
  for (int i = 0; i < JOINT_COUNT; i++) {
    joints[i].target = 90.0;
  }
}

// ================================================================
// SERIAL PROTOCOL
// ================================================================

static void emit(const String &line) {
  Serial.println(line);
}

static void emitStatus() {
  String trimsStr = "";
  for (int i = 0; i < JOINT_COUNT; i++) {
    if (i > 0) trimsStr += ",";
    trimsStr += String(trims[i]);
  }
  emit("# HOMUNCULUS fw=" + String(FW_VERSION) + " joints=" + String(JOINT_COUNT) + " mirror=" + String(mirror ? 1 : 0) + " trims=" + trimsStr + " pca9685=" + String(pca_ok ? "ok" : "missing"));
}

static void handleLine(char *line) {
  // Trim leading/trailing whitespace
  char *s = line;
  while (*s == ' ' || *s == '\t') s++;
  int len = strlen(s);
  while (len > 0 && (s[len - 1] == ' ' || s[len - 1] == '\t')) s[--len] = '\0';

  if (len == 0 || s[0] == '#') return;

  // Check if it's a CSV pose line (starts with a digit or '-')
  if (isdigit(s[0]) || s[0] == '-') {
    // Parse comma-separated values
    int vals[JOINT_COUNT];
    int count = 0;
    char *p = s;
    while (p && count < JOINT_COUNT) {
      vals[count++] = atoi(p);
      p = strchr(p, ',');
      if (p) p++;  // skip the comma
    }

    if (count == JOINT_COUNT && !p) {
      // Valid pose
      bool valid = true;
      for (int i = 0; i < JOINT_COUNT; i++) {
        if (vals[i] < ANGLE_MIN || vals[i] > ANGLE_MAX) valid = false;
      }
      if (valid) {
        for (int i = 0; i < JOINT_COUNT; i++) setTarget(i, vals[i]);
        return;  // no ack for streamed poses
      }
      emit("# ERR angle out of range");
      return;
    }
    // Fall through to command parsing if CSV parse failed
  }

  // Single-letter commands (also allow single-char: R, N, ?)
  char verb = toupper(s[0]);

  switch (verb) {
    case 'S':
      {
        int j = atoi(s + 1);
        char *sp = strchr(s + 1, ' ');
        if (sp) {
          int d = atoi(sp + 1);
          if (j >= 0 && j < JOINT_COUNT && d >= ANGLE_MIN && d <= ANGLE_MAX) {
            setTarget(j, d);
            emit("# OK S" + String(j) + " " + String(d));
          } else {
            emit("# ERR out of range");
          }
        } else {
          emit("# ERR parse error");
        }
        break;
      }

    case 'T':
      {
        int j = atoi(s + 1);
        char *sp = strchr(s + 1, ' ');
        if (sp) {
          int v = atoi(sp + 1);
          if (j >= 0 && j < JOINT_COUNT && v >= TRIM_MIN && v <= TRIM_MAX) {
            trims[j] = (int8_t)v;
            nvsSaveTrims();
            emit("# OK T" + String(j) + " " + String(v));
          } else {
            emit("# ERR trim out of range");
          }
        } else {
          emit("# ERR parse error");
        }
        break;
      }

    case 'M':
      {
        if (len >= 2 && (s[1] == '0' || s[1] == '1')) {
          mirror = (s[1] == '1');
          nvsSaveMirror();
          emit("# OK M" + String(s[1]));
        } else {
          emit("# ERR parse error");
        }
        break;
      }

    case 'R':
      jointsRelax();
      emit("# OK R");
      break;

    case 'N':
      jointsNeutral();
      emit("# OK N");
      break;

    case '?':
      emitStatus();
      break;

    default:
      emit("# ERR unknown command");
      break;
  }
}

// ================================================================
// PCA9685 INITIALIZATION
// ================================================================

static void pcaInit() {
  Wire.begin(I2C_SDA_PIN, I2C_SCL_PIN, I2C_CLOCK_HZ);

  Wire.beginTransmission(PCA9685_ADDR);
  if (Wire.endTransmission() != 0) {
    pca_ok = false;
    return;
  }

  pwm.begin();
  pwm.setOscillatorFrequency(PCA9685_OSC_HZ);
  pwm.setPWMFreq(PWM_FREQ_HZ);
  pca_ok = true;
}

// ================================================================
// BOOT BUTTON ("faint reflex")
// ================================================================

static bool buttonWasPressed = false;

static void pollButton() {
  bool pressed = (digitalRead(BUTTON_PIN) == LOW);
  if (pressed && !buttonWasPressed) {
    if (allRelaxed) jointsNeutral();
    else jointsRelax();
  }
  buttonWasPressed = pressed;
}

// ================================================================
// ARDUINO SETUP / LOOP
// ================================================================

void setup() {
  Serial.begin(SERIAL_BAUD);

  pinMode(LED_PIN, OUTPUT);
  digitalWrite(LED_PIN, LOW);
  pinMode(BUTTON_PIN, INPUT_PULLUP);

  nvsLoad();
  pcaInit();

  for (int i = 0; i < JOINT_COUNT; i++) {
    joints[i].current = 90.0;
    joints[i].target = 90.0;
    joints[i].lastPulse = -1;
  }

  emitStatus();
}

void loop() {
  static char lineBuf[MAX_LINE + 1];
  static int lineLen = 0;
  static unsigned long lastTick = 0;
  static unsigned long lastPcaRetry = 0;
  static bool ledState = false;
  static unsigned long lastLedToggle = 0;

  unsigned long now = millis();

  // 1) Serial input (non-blocking)
  while (Serial.available() > 0) {
    char c = Serial.read();
    if (c == '\n') {
      lineBuf[lineLen] = '\0';
      if (lineLen > 0) handleLine(lineBuf);
      lineLen = 0;
    } else if (lineLen < MAX_LINE) {
      lineBuf[lineLen++] = c;
    } else {
      emit("# ERR line too long");
      lineLen = 0;
    }
  }

  // 2) Easing tick
  if (now - lastTick >= TICK_MS) {
    lastTick = now;
    jointsTick();
  }

  // 3) PCA9685 retry every 2s
  if (!pca_ok && now - lastPcaRetry >= 2000) {
    lastPcaRetry = now;
    pcaInit();
  }

  // 4) Button
  pollButton();

  // 5) LED heartbeat (1 Hz when running, dark when relaxed)
  if (allRelaxed) {
    digitalWrite(LED_PIN, LOW);
  } else if (now - lastLedToggle >= 500) {
    lastLedToggle = now;
    ledState = !ledState;
    digitalWrite(LED_PIN, ledState ? HIGH : LOW);
  }
}
