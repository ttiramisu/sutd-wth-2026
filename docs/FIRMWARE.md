# Firmware

*The brainstem: what runs on the ESP32-S3-WROOM-1, why, and how to change it.*

---

## 1. Overview

The firmware is a PlatformIO (Arduino framework) project targeting `esp32-s3-devkitc-1`. It:

- parses ASCII commands from **two serial streams simultaneously** (native USB CDC + UART0 bridge) through one shared line assembler,
- eases six joints toward their targets on a 50 Hz tick (exponential smoothing, never stepping),
- maps angles to PWM pulses on a PCA9685 over I²C at 400 kHz,
- persists per-joint **trims** and the **mirror flag** in NVS flash (`Preferences`),
- supervises the PCA9685 (re-probes every 2 s while missing, says so at most once per attempt),
- runs a status LED heartbeat (1 Hz run / off relaxed / 5 Hz fault) and a **faint reflex** on the BOOT button,
- never blocks, never allocates, uses no RTOS tasks and no `String`.

Libraries: `Adafruit PWM Servo Driver` (pulled via `platformio.ini`), `Wire`, `Preferences` (both from the Arduino-ESP32 core).

---

## 2. Architecture

```
┌───────────────────────────────────────────────────────────────┐
│                        main.cpp (loop)                        │
│  1 poll serial (both streams) → protocol::feed                │
│  2 every TICK_MS (20 ms)      → joints::tick (easing + PWM)   │
│  3 every PCA9685_RETRY_MS     → servo_driver::begin (probe)   │
│  4 LED heartbeat + BOOT button (faint reflex)                 │
├───────────────────────────────────────────────────────────────┤
│ protocol.cpp                       joints.cpp                 │
│  line assembler (64-char cap)       current += α(target−cur)  │
│  pose CSV / S T M R N ?            deg → trim → invert → µs   │
│  mirror swap on inbound indices                                │
├───────────────────────────────────────────────────────────────┤
│ calib.cpp (NVS: trims, mirror)    servo_driver.cpp            │
│                                    PCA9685 µs→ticks→setPWM    │
└───────────────────────────────────────────────────────────────┘
```

**Data flow for one pose line** `90,88,45,120,10,170\n`:

1. `main.cpp` loop → `protocol::poll()` — both `Serial` and `Serial0` drained char by char.
2. The shared assembler fills a 64-byte line buffer; LF dispatches `handleLine()`.
3. It starts with a digit → `handlePose()`: six `strtol`s, each validated against `ANGLE_MIN/MAX`.
4. `mirrorIndex()` swaps 0↔1, 2↔3, 4↔5 if the device mirror flag is set (persisted; see `calib.cpp`).
5. `joints::setTarget(j, value)` stores the intent. **No PWM yet** — easing handles the motion.
6. On the next tick, each `current` eases toward `target` by `α = 1 − exp(−TICK_MS/SMOOTH_TAU_MS)`, and only if the **rounded pulse value changed** does the driver write to the chip.

That last point matters: the I²C bus only carries bytes for joints that actually moved. Six joints at full chatter stay well under a millisecond per tick at 400 kHz.

---

## 3. Building & flashing

### 3.1 With the CLI (as written here)

```bash
cd firmware
python3 -m venv .venv
.venv/bin/pip install platformio
.venv/bin/pio run                    # compile
.venv/bin/pio run --target upload    # flash over USB
.venv/bin/pio device monitor         # 115200, see the boot line
```

The very first `pio run` downloads the ESP32 toolchain (~1 GB).

### 3.2 With VS Code

Install the **PlatformIO IDE** extension, open the `firmware/` folder, and the project appears in the IDE's project tab. The usual ✓ (build), → (upload), and 🔌 (monitor) buttons do the same as the CLI commands above.

### 3.3 With the Arduino IDE

The PlatformIO layout and the Arduino sketch layout are interchangeable. To use the Arduino IDE instead: create a sketch named `homunculus`, copy the contents of `firmware/src/` into it, drag `firmware/include/config.h` into the sketch folder too (Arduino auto-includes the folder), select an "ESP32S3 Dev Module" board, and install **Adafruit PWM Servo Driver Library** from the Library Manager.

### 3.4 Expected boot line

```
# HOMUNCULUS fw=1.0.0 joints=6 mirror=0 trims=0,0,0,0,0,0 pca9685=ok
```

If the PCA9685 is not answering: `pca9685=missing`, LED at 5 Hz, auto-re-probe every 2 s.

---

## 4. `config.h` — every knob

Everything a builder might change lives in [`firmware/include/config.h`](../firmware/include/config.h). The important groups:

| Constant | Default | Meaning |
|---|---|---|
| `I2C_SDA_PIN` / `I2C_SCL_PIN` | `8` / `9` | Where the "spinal cord" plugs into the brainstem. Clear of strapping pins; check [HARDWARE.md §2.1](HARDWARE.md#21-esp32-s3--pca9685-the-i2c-cord) before changing |
| `I2C_CLOCK_HZ` | `400000` | Fast-mode I²C. Drop to `100000` on long or messy wires |
| `PCA9685_ADDR` | `0x40` | All six address jumpers open; `0x41`–`0x7F` selectable |
| `PWM_FREQ_HZ` | `50` | Standard analog-servo frame rate |
| `PULSE_MIN_US` / `PULSE_MAX_US` | `500` / `2500` | Wide-end pulse range (SG90-class). Narrow if your servos buzz at the extremes |
| `LED_PIN` | `2` | Heartbeat LED; `-1` disables entirely |
| `BUTTON_PIN` | `0` | BOOT button = faint reflex; `-1` disables |
| `TICK_MS` | `20` | Cerebellar tick — easing and PWM update rate |
| `SMOOTH_TAU_MS` | `180` | Easing time constant; bigger = floatier |
| `RELAXED_ON_BOOT` | `false` | `true` = power up limp (recommended for first assembly!) |
| `JOINTS[]` | — | The joint table: name, PCA9685 channel, invert, minDeg, maxDeg, per joint |

### 4.1 The joint table

```cpp
static constexpr JointSpec JOINTS[JOINT_COUNT] = {
    {"leftShoulder",  0, false, ANGLE_MIN, ANGLE_MAX},
    {"rightShoulder", 1, true,  ANGLE_MIN, ANGLE_MAX},
    // ...
};
```

The order is fixed by the serial protocol (pose lines are positional). The `invert` field handles servos mounted mirrored: the firmware maps `angle → (min + max − angle)` before computing the pulse. If a joint runs the wrong way, flip its `invert` — that is the intended iteration loop during first assembly, no rewiring needed.

`minDeg`/`maxDeg` are **soft mechanical limits** in commanded-angle space. If a limb binds at 150° instead of 180°, cap that joint — the servo stops trying, the gear train survives.

### 4.2 What is deliberately *not* configurable

The protocol's field order and the joint count baked into the app's `ANGLE_KEYS`. Changing `JOINT_COUNT` means ALSO changing the app side ([`app/src/components/rig.js`](../app/src/components/rig.js)) — the two are a matched pair by design, like a rmotor cortex and the muscles it enervates. The serial protocol ([PROTOCOL.md](PROTOCOL.md)) is the contract between them.

---

## 5. Behavior guarantees

1. **No jump on boot.** `begin()` initializes `current == target == 90` for every joint; the first PWM pulse fired is the neutral pulse. Nothing twitches unless commanded.
2. **No blocking.** No `delay()`, no RTOS tasks, no `String`. The loop is a fixed schedule via `millis()`; a tick that runs long resyncs instead of accumulating debt.
3. **Relax is total.** `setPin(chan, 0, false)` — full-off on every channel. Servos go limp; the puppet slumps; the LED goes out. The faint reflex is wired to the BOOT button precisely because it must work when everything else has failed.
4. **Trims survive reboots.** NVS writes go through `Preferences`; partition tables are the Arduino default for the S3.
5. **Overflow is handled.** A line longer than 64 chars emits `# ERR line too long`, resets, swallows the rest of the line silently.

---

## 6. Testing

The firmware ships with a **host-side syntax check** that compiles all sources against mock Arduino/Wire/Adafruit headers:

```bash
cd firmware/test && bash compile_check.sh
```

```
$ g++ -std=c++17 -fsyntax-only -Wall -Wextra -I test/mocks -I include src/*.cpp
compile_check.sh: PASS (0 errors, 0 warnings)
```

This catches syntax errors, unused variables, and type mismatches on the host within seconds — it is not a behavioral test. The behavioral surface is small enough that the best test is the physical one: flash, open the app, and watch the puppet. For protocol-level testing from a terminal, see [PROTOCOL.md §6](PROTOCOL.md#6-testing-from-a-terminal).

---

## 7. File map

```
firmware/
├── platformio.ini        esp32-s3-devkitc-1, arduino framework
├── include/config.h      every pin + constant (see §4)
├── src/
│   ├── main.cpp          loop: serial poll, tick, PCA retry, LED, button
│   ├── protocol.{h,cpp}  line assembler, command dispatch, status line
│   ├── joints.{h,cpp}    easing, angle → pulse math, relax/neutral
│   ├── servo_driver.{h,cpp}  PCA9685 wrapper, change-cache on writes
│   └── calib.{h,cpp}     trims + mirror persisted in NVS
└── test/
    ├── mocks/            Arduino.h, Wire.h, Adafruit_PWMServoDriver.h, Preferences.h
    └── compile_check.sh  g++ syntax gate
```

*Next:* [`PROTOCOL.md`](PROTOCOL.md) — the contract between this firmware and the app.
