// =============================================================================
//  protocol.cpp — ASCII serial protocol v1: parser + dispatcher + status
//
//  Deterministic: fixed-size buffers only, no Arduino String, no dynamic
//  allocation, never blocks.  Every outbound line terminates in a bare LF
//  and goes to BOTH streams (USB CDC and UART0 bridge).
// =============================================================================

#include "protocol.h"

#include <ctype.h>
#include <stdio.h>
#include <stdlib.h>

#include <Arduino.h>

#include "calib.h"
#include "config.h"
#include "joints.h"
#include "servo_driver.h"

namespace protocol {
namespace {

// ---- shared line assembler (both streams feed this one) ----------------------
constexpr uint8_t kLineMaxLen = 64;  // spec: reset + "# ERR line too long"
char lineBuf[kLineMaxLen + 1];
uint8_t lineLen = 0;
bool overflowed = false;

// ---- small parse helpers ------------------------------------------------------

void skipWs(const char*& p) {
  while (*p == ' ' || *p == '\t') {
    ++p;
  }
}

// strtol-based signed integer parse; advances the cursor past the digits.
bool parseLong(const char*& p, long& out) {
  skipWs(p);
  char* end = nullptr;
  const long value = strtol(p, &end, 10);
  if (end == p) {
    return false;  // no digits where a number was required
  }
  p = end;
  out = value;
  return true;
}

bool atEnd(const char* p) {
  skipWs(p);
  return *p == '\0';
}

// Mirror (device-side left/right swap) applies to INCOMING pose/single
// commands only: joint 0↔1, 2↔3, 4↔5.  Trims stay per-joint.
uint8_t mirrorIndex(uint8_t joint) {
  return calib::mirror() ? (uint8_t)(joint ^ 1u) : joint;
}

// ---- emission -----------------------------------------------------------------

// One line, bare LF, on both streams (native-USB chips only have two).
void emitLine(const char* line) {
  Serial.print(line);
  Serial.print('\n');
#if HMC_HAS_USB_CDC
  Serial0.print(line);
  Serial0.print('\n');
#endif
}

// ---- command handlers ----------------------------------------------------------

// Full pose: exactly JOINT_COUNT comma-separated integers, no verb letter,
// e.g. "90,88,45,120,10,170".  These are TARGET angles; easing moves the
// joints there.  NO ack — the app streams pose lines at up to ~30 Hz.
void handlePose(const char* p) {
  long values[JOINT_COUNT];
  for (uint8_t i = 0; i < JOINT_COUNT; ++i) {
    if (i > 0) {
      skipWs(p);
      if (*p != ',') {
        emitError("pose needs exactly 6 comma-separated values");
        return;
      }
      ++p;
    }
    if (!parseLong(p, values[i])) {
      emitError("pose needs exactly 6 comma-separated values");
      return;
    }
    if (values[i] < ANGLE_MIN || values[i] > ANGLE_MAX) {
      emitError("angle out of range");
      return;
    }
  }
  if (!atEnd(p)) {
    emitError("pose needs exactly 6 comma-separated values");
    return;
  }

  for (uint8_t i = 0; i < JOINT_COUNT; ++i) {
    joints::setTarget(mirrorIndex(i), (int16_t)values[i]);
  }
}

// S<j> <deg> — set single joint (mirror-indexed like pose lines).
void handleSetJoint(const char* p) {
  long joint = 0;
  long deg = 0;

  if (!parseLong(p, joint)) {
    emitError("expected joint index");
    return;
  }
  if (joint < 0 || joint >= JOINT_COUNT) {
    emitError("joint index out of range");
    return;
  }
  if (!parseLong(p, deg)) {
    emitError("expected angle");
    return;
  }
  if (deg < ANGLE_MIN || deg > ANGLE_MAX) {
    emitError("angle out of range");
    return;
  }
  if (!atEnd(p)) {
    emitError("unexpected characters after command");
    return;
  }

  joints::setTarget(mirrorIndex((uint8_t)joint), (int16_t)deg);

  // Ack echoes the command as issued (pre-mirror index).
  char line[32];
  snprintf(line, sizeof(line), "# OK S%ld %ld", joint, deg);
  emitLine(line);
}

// T<j> <trim> — persisted per-joint trim.  Trims are NOT mirrored.
void handleTrim(const char* p) {
  long joint = 0;
  long trim = 0;

  if (!parseLong(p, joint)) {
    emitError("expected joint index");
    return;
  }
  if (joint < 0 || joint >= JOINT_COUNT) {
    emitError("joint index out of range");
    return;
  }
  if (!parseLong(p, trim)) {
    emitError("expected trim");
    return;
  }
  if (trim < TRIM_MIN || trim > TRIM_MAX) {
    emitError("trim out of range");
    return;
  }
  if (!atEnd(p)) {
    emitError("unexpected characters after command");
    return;
  }

  calib::setTrim((uint8_t)joint, (int8_t)trim);

  char line[32];
  snprintf(line, sizeof(line), "# OK T%ld %ld", joint, trim);
  emitLine(line);
}

// M<0|1> — mirror flag, persisted.
void handleMirror(const char* p) {
  long value = 0;

  if (!parseLong(p, value)) {
    emitError("expected mirror value");
    return;
  }
  if (value != 0 && value != 1) {
    emitError("mirror must be 0 or 1");
    return;
  }
  if (!atEnd(p)) {
    emitError("unexpected characters after command");
    return;
  }

  calib::setMirror(value != 0);

  char line[16];
  snprintf(line, sizeof(line), "# OK M%ld", value);
  emitLine(line);
}

// R — relax: release all 6 servos (go limp).
void handleRelax(const char* p) {
  if (!atEnd(p)) {
    emitError("unexpected characters after command");
    return;
  }
  joints::setRelaxed(true);

  emitLine("# OK R");
}

// N — neutral: all joints ease to 90°.
void handleNeutral(const char* p) {
  if (!atEnd(p)) {
    emitError("unexpected characters after command");
    return;
  }
  joints::setNeutral();

  emitLine("# OK N");
}

// ? — request status.
void handleStatus(const char* p) {
  if (!atEnd(p)) {
    emitError("unexpected characters after command");
    return;
  }
  emitStatus();
}

// ---- dispatcher -----------------------------------------------------------------

void handleLine(const char* line) {
  const char* p = line;
  skipWs(p);

  if (*p == '\0') {
    return;  // blank line — ignore silently
  }
  if (*p == '#') {
    return;  // app comment — ignore silently
  }

  // Bare CSV pose line: starts with a (possibly signed) integer.
  const char first = *p;
  const bool signedNumber =
      (first == '-' || first == '+') && isdigit((unsigned char)p[1]) != 0;
  if (isdigit((unsigned char)first) != 0 || signedNumber) {
    handlePose(p);
    return;
  }

  const char verb = (char)toupper((unsigned char)first);
  ++p;  // consume the verb letter; the rest is arguments

  switch (verb) {
    case 'S':
      handleSetJoint(p);
      break;
    case 'T':
      handleTrim(p);
      break;
    case 'M':
      handleMirror(p);
      break;
    case 'R':
      handleRelax(p);
      break;
    case 'N':
      handleNeutral(p);
      break;
    case '?':
      handleStatus(p);
      break;
    default:
      emitError("unknown command");
      break;
  }
}

// ---- shared assembler --------------------------------------------------------------

// Feed one received character; buffers until LF, then dispatches.
// CR is ignored (whitespace tolerance for CRLF senders).
void feed(char c) {
  if (c == '\r') {
    return;
  }
  if (c == '\n') {
    if (!overflowed && lineLen > 0) {
      lineBuf[lineLen] = '\0';
      handleLine(lineBuf);
    }
    lineLen = 0;
    overflowed = false;
    return;
  }
  if (overflowed) {
    return;  // swallow the rest of an over-long line
  }
  if (lineLen >= kLineMaxLen) {
    lineLen = 0;  // reset the line buffer
    overflowed = true;
    emitError("line too long");
    return;
  }
  lineBuf[lineLen++] = c;
}

}  // namespace

// ---- public API ---------------------------------------------------------------------

void poll() {
  while (Serial.available() > 0) {
    const int c = Serial.read();
    if (c < 0) {
      break;
    }
    feed((char)c);
  }
#if HMC_HAS_USB_CDC
  while (Serial0.available() > 0) {
    const int c = Serial0.read();
    if (c < 0) {
      break;
    }
    feed((char)c);
  }
#endif
}

void emitStatus() {
  char line[128];
  int n = snprintf(line, sizeof(line), "# HOMUNCULUS fw=%s joints=%u mirror=%u trims=",
                   FW_VERSION, (unsigned)JOINT_COUNT,
                   calib::mirror() ? 1u : 0u);
  if (n < 0 || n >= (int)sizeof(line)) {
    emitError("status line too long");
    return;
  }
  for (uint8_t j = 0; j < JOINT_COUNT && n > 0 && n < (int)sizeof(line); ++j) {
    n += snprintf(line + n, sizeof(line) - (size_t)n,
                  (j == 0) ? "%d" : ",%d", (int)calib::trim(j));
  }
  if (n > 0 && n < (int)sizeof(line)) {
    snprintf(line + n, sizeof(line) - (size_t)n, " pca9685=%s",
             servo_driver::present() ? "ok" : "missing");
  }
  emitLine(line);
}

void emitError(const char* message) {
  char line[96];
  const int n = snprintf(line, sizeof(line), "# ERR %s", message);
  if (n < 0 || n >= (int)sizeof(line)) {
    emitLine("# ERR message too long");
    return;
  }
  emitLine(line);
}

}  // namespace protocol
