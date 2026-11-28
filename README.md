# HOMUNCULUS

**A marionette with a borrowed mind — an interactive study of human intelligence, in six joints.**

Homunculus is a small humanoid puppet: two servos in each arm (shoulder + elbow), one in each leg (hip), hung from a beam like a marionette and driven by a **PCA9685** over I²C from an **ESP32-WROOM-32** (an ESP32-S3 variant is also supported). It has no mind of its own. Every movement it makes is a faithful, live copy of a human's — your joint angles are read by a webcam, streamed over Web Serial at 115200 baud, eased twice (once in the browser, once on the microcontroller), and fired as 50 Hz PWM down six "nerves" into its muscles. 

The project is built around one question from cognitive science: **what is the simplest machine that can learn movement the way a human does — by watching, imitating, practicing, and rehearsing?**

```
  ┌────────────────┐   webcam    ┌──────────────────┐   Web Serial   ┌───────────────┐
  │      YOU       │──────────►  │    BROWSER APP   │──────────────► │     ESP32      │
  │  (the teacher) │  MediaPipe  │  mirror · learn ·│   115200 8N1   │   (brainstem) │
  └────────────────┘  pose model │  flow · studio   │                └───────┬───────┘
                                 └──────────────────┘                        │ I²C @ 400 kHz
                                                                             ┌───────▼───────┐
                                                                             │   PCA9685     │
                                                                             │ (spinal cord) │
                                                                             └──┬─┬─┬─┬─┬─┬──┘
                                                                              50 Hz PWM ×6
                                                                        L▲ R▲ L◄ R◄ L● R●  (▲ shoulder ◄ elbow ● hip)
```

## Modes

| Mode | What you do | The human-intelligence angle |
|---|---|---|
| **MIRROR** | Stand in front of the camera; the puppet copies your body in real time (~25 Hz). | The mirror system: how humans and some primates learn movement by imitation. |
| **LEARN** | Practice the expression vocabulary (The Thinker, Eureka!, Applause…) with per-joint feedback and a one-second streak to advance. | Deliberate practice with immediate, specific feedback — how every human skill is actually built. |
| **FLOW** | Perform a routine to an original synthesized track; posture windows are judged perfect/good/miss with a combo multiplier; the puppet leads each move. | The reward loop: dopamine-laced reinforcement that consolidates motor learning. |
| **STUDIO** | Pose the puppet joint-by-joint with sliders, capture key poses into sequences, loop them, export them as JSON. | Procedural memory: once shown, the body remembers — the circuit that lets you ride a bike. |
| **VOICE** | Say "do some wushu" and the puppet runs its Taiji Quan slow form (18 moves). Also: greet, think, eureka, relax, center, stop — in **English, 中文, Bahasa Melayu, தமிழ்**. | The dorsal stream: heard words retrieved directly as motor programs — "do as I say." |
| **RECALL** | Local leaderboards per routine. | Memory consolidation — what got rehearsed got remembered. |
| **OPTIONS** | Live serial console, per-joint trims (persisted in the device's flash), mirror flag, smoothing, synth volume. | Proprioception: the body's self-model, tuned and re-tuned. |

## Repository map

```
homunculus/
├── app/            React 19 + Vite 8 web app ("the control room")
│   ├── public/
│   │   ├── models/pose_landmarker_lite.task   MediaPipe pose model (vendored, offline)
│   │   └── vendor/mediapipe/wasm/             MediaPipe WASM runtime (vendored, offline)
│   └── src/components/
│       ├── rig.js                 anatomical model: 6 joints, landmark triplets
│       ├── protocol.js            serial line builders + device-line parser
│       ├── expressions.js         the gesture vocabulary (8 expressions)
│       ├── routines.js            3 synthesized routines + step patterns
│       ├── synth.js               WebAudio engine (kick/hat/snare/clap/bass/pluck)
│       ├── scoring.js             tolerance-band scoring shared by learn + flow
│       └── screens/               main, mirror, learn, select, flow, studio, …
├── firmware/       PlatformIO (Arduino) project for the ESP32-WROOM-32 (+ S3 env)
│   ├── include/config.h           ALL user-configurable pins & constants
│   └── src/                       brainstem, protocol, joints, servo driver, calib
├── docs/
│   ├── HUMAN_INTELLIGENCE.md      the theme essay (start here)
│   ├── HARDWARE.md                BOM, wiring tables, power safety, assembly
│   ├── FIRMWARE.md                firmware architecture, config, build & flash
│   ├── PROTOCOL.md                the serial protocol, command by command
│   ├── APP.md                     app architecture and how to extend it
│   └── CALIBRATION.md             centering, trimming, and range calibration
└── LICENSE                        MIT
```

## Quickstart

### 1. Firmware — ARDUINO IDE or VS CODE (PLATFORMIO)

Arduino IDE ([`firmware-arduino/`](firmware-arduino)): open the sketch
[`firmware-arduino/homunculus`](firmware-arduino/homunculus), set **Tools →
Board → ESP32 Dev Module** (the WROOM-32), install the *Adafruit PWM Servo
Driver Library* from the Library Manager, then Upload. On an ESP32-S3 use
*ESP32S3 Dev Module* + **USB CDC On Boot → Enabled** instead.

VS Code + PlatformIO ([`firmware/`](firmware)):

```bash
cd firmware
python3 -m venv .venv && .venv/bin/pip install platformio   # or install the VS Code extension
.venv/bin/pio run                                           # compiles for esp32dev (WROOM-32)
.venv/bin/pio run --target upload                           # flash over USB
.venv/bin/pio device monitor                                # see the boot line
```

Both build the same brainstem — [`firmware/`](firmware) is canonical,
[`firmware-arduino/`](firmware-arduino) mirrors it sketch-for-sketch.

Every pin lives in `config.h` (I²C SDA/SCL, PCA9685 address and PWM frequency,
LED and button pins, per-joint channel/invert/limits, smoothing constants).
Change, rebuild, done.

Expected boot line (115200 baud):

```
# HOMUNCULUS fw=1.0.0 joints=6 mirror=0 trims=0,0,0,0,0,0 pca9685=ok
```

### 2. App (Chrome or Edge — Web Serial and the camera both need a Chromium browser)

```bash
cd app
npm install
npm run dev                                   # http://localhost:5173
```

The MediaPipe WASM runtime (`public/vendor/mediapipe/wasm/`) and the pose model (`public/models/pose_landmarker_lite.task`) are **vendored in this repository** — the app never touches a CDN and works offline. If you ever change the `@mediapipe/tasks-vision` version, re-sync them:

```bash
npm run setup:vendor                          # re-copy wasm from node_modules
npm run setup:models                          # re-download the pose model if missing
```

### 3. Wire it up

Power off first. Six servos into PCA9685 channels 0–5 (left shoulder, right shoulder, left elbow, right elbow, left hip, right hip), PCA9685 SDA→GPIO8, SCL→GPIO9, VCC→3.3 V, V+→ a **separate 5 V ≥3 A supply**, grounds all tied together. Full tables and the safety notes: [`docs/HARDWARE.md`](docs/HARDWARE.md).

### 4. Play

Open the app → **Options → connect puppet** → put the ESP32 on its beam, plug in servo power, and go to **MIRROR**. Stand back until your whole body is in frame. Start the camera. It copies you.

## Documentation

| Document | Contents |
|---|---|
| [`docs/HUMAN_INTELLIGENCE.md`](docs/HUMAN_INTELLIGENCE.md) | The theme: what this project says about human intelligence, and the neuroscience the architecture borrows. |
| [`docs/HARDWARE.md`](docs/HARDWARE.md) | Bill of materials, wiring tables, power budget, common-ground rules, assembly tips. |
| [`docs/FIRMWARE.md`](docs/FIRMWARE.md) | Firmware architecture, every config constant explained, build & flash, behavior guarantees. |
| [`docs/PROTOCOL.md`](docs/PROTOCOL.md) | The serial protocol v1: every command, every reply, worked examples. |
| [`docs/APP.md`](docs/APP.md) | App architecture, data flow, dev commands, how to add expressions/routines. |
| [`docs/CALIBRATION.md`](docs/CALIBRATION.md) | Centering horns, trimming zeros, verifying range — on the device and from the app. |
| [`docs/SETTINGS.md`](docs/SETTINGS.md) | **The complete settings guide** — every firmware pin/constant, app preference, and device runtime command, with worked examples and symptom→fix recipes. |

## Safety notes (read before powering servos)

1. **Never power the six servos from the ESP32's 3.3 V regulator.** Six 9 g servos can peak above 3 A; the regulator will brown out and the USB connection will drop. Use a dedicated 5 V (or 6 V, check your servo spec) supply rated ≥3 A on the PCA9685's V+ terminal, with a 470–1000 µF bulk capacitor across it.
2. **All grounds common**: ESP32 GND, PCA9685 GND, and servo supply GND must be tied together, or the I²C lines float.
3. **First centering**: attach servo horns at the neutral (90°) pose before powering, or set `RELAXED_ON_BOOT true` in `firmware/include/config.h` to boot limp.
4. The BOOT button on the dev board is wired as a **faint reflex** — press it to release all servos instantly if a limb goes somewhere it shouldn't.

## Credits & license

Firmware: Arduino framework on the ESP32-WROOM-32, Adafruit PWM Servo Driver library, Preferences (NVS). App: React, Vite, MediaPipe Tasks Vision, Web Serial, Web Audio. The pose model (`pose_landmarker_lite.task`) is Google's MediaPipe model, vendored for offline use under its own terms.

Code in this repository is released under the MIT license — see [`LICENSE`](LICENSE).
