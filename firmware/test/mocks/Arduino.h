// =============================================================================
//  test/mocks/Arduino.h — mock Arduino core (SYNTAX-CHECK ONLY, no logic)
//
//  Just enough API surface for:
//      g++ -std=c++17 -fsyntax-only -Wall -Wextra -I test/mocks -I include src/*.cpp
//  Nothing here is meant to run; bodies are trivial stubs.
// =============================================================================

#ifndef HOMUNCULUS_TEST_MOCK_ARDUINO_H
#define HOMUNCULUS_TEST_MOCK_ARDUINO_H

#include <stddef.h>
#include <stdint.h>

// ---- digital levels / pin modes -------------------------------------------------
#define HIGH 1
#define LOW 0
#define INPUT 0
#define OUTPUT 1
#define INPUT_PULLUP 2
#define FALLING 2
#define RISING 3
#define CHANGE 4

// ---- time ----------------------------------------------------------------------
unsigned long millis();

// ---- digital I/O ------------------------------------------------------------------
void pinMode(uint8_t pin, uint8_t mode);
int digitalRead(uint8_t pin);
void digitalWrite(uint8_t pin, uint8_t value);

// ---- falling-edge detection helper (mock convenience) -----------------------------
inline bool fallingEdge(bool previousLevel, bool currentLevel) {
  return previousLevel && !currentLevel;
}

// ---- Serial-compatible Stream -----------------------------------------------------
class Stream {
 public:
  void begin(unsigned long baud);
  void setTimeout(unsigned long timeout);
  int available();
  int read();
  size_t print(const char* text);
  size_t print(char value);
  size_t print(int value);
  size_t print(unsigned int value);
  size_t print(long value);
  size_t print(unsigned long value);
  size_t print(double value);
  size_t println(const char* text);
  size_t println(char value);
  size_t println(int value);
  size_t println(unsigned int value);
  size_t println(long value);
  size_t println(unsigned long value);
  size_t println(double value);
  size_t println();
  operator bool() const;
};

// Serial   — native USB CDC (HWCDC on ESP32-S3 with ARDUINO_USB_CDC_ON_BOOT=1)
// Serial0  — UART0 bridge (HardwareSerial on the same pins/baud)
extern Stream Serial;
extern Stream Serial0;

#endif  // HOMUNCULUS_TEST_MOCK_ARDUINO_H
