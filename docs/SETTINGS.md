# Settings & Configuration — The Complete Guide

*Every knob in the Homunculus project, what it does, how to change it, and what breaks if you get it wrong.*

The project has **three layers of settings**:

| Layer | Lives in | Changes take effect | Persistence |
|---|---|---|---|
| **Firmware** | `firmware/include/config.h` | After re-flash | Compile-time, baked into the binary |
| **Device runtime** | ESP32 NVS flash (`calib.cpp`) | Immediately | Survives reboots AND re-flashes (unless you erase flash) |
| **App runtime** | Browser localStorage (`settings.js`) | Immediately | Per-browser, per-`localhost` origin |

---

## Part 1 — Firmware settings (`config.h`)

Everything below is in [`firmware/include/config.h`](../firmware/include/config.h).
Edit → `pio run -t upload` → done. After ANY firmware change, re-verify with
`?` from the app's Options → live console.

### 1.1 I²C pins — where the "spinal cord" plugs in

```cpp
#define I2C_SDA_PIN   8     // data
#define I2C_SCL_PIN   9     // clock
#define I2C_CLOCK_HZ  400000
```

**What it controls:** which GPIOs talk to the PCA9685.

**How to change:** put any safe general-purpose GPIO numbers here. The
firmware calls `Wire.begin(I2C_SDA_PIN, I2C_SCL_PIN, I2C_CLOCK_HZ)` — the
ESP32 Arduino core routes I²C to ANY pins (they're muxed in software).

**Pins to avoid:**

| Board | Strapping pins (avoid) | Notes |
|---|---|---|
| ESP32-WROOM-32 | GPIO 0, 2, 5, 12, 15 | GPIO12 high at boot = 1.8 V flash voltage = no boot |
| ESP32-S3 | GPIO 0, 3, 45, 46 | GPIO19/20 are USB D−/D+ on single-port boards |

**Symptoms of wrong pins:** `pca9685=missing` in the boot line.

**Clock speed:** 400 kHz (fast mode) is correct for short wires. If your
I²C runs more than ~20 cm or through a ribbon cable with crosstalk, drop to
`100000` — slower but reliable.

### 1.2 PCA9685 address

```cpp
#define PCA9685_ADDR 0x40
```

The Adafruit PCA9685 breakout has 6 address jumpers (A0–A5). All open =
`0x40`. Each jumper you close adds its weight:

| Jumpers closed | Address |
|---|---|
| *(none)* | `0x40` |
| A0 | `0x41` |
| A1 | `0x42` |
| A0+A1 | `0x43` |
| A2 | `0x44` |
| ... | ... |
| all six | `0x7F` |

Change `PCA9685_ADDR` to match. Multiple PCA9685s can share one I²C bus
(each needs a unique address) — though this firmware drives only one.

### 1.3 Servo pulse range — the "muscle length"

```cpp
#define PULSE_MIN_US 500
#define PULSE_MAX_US 2500
```

**What it controls:** the pulse width sent at 0° and 180°. Every commanded
angle maps linearly between these two extremes.

**Symptoms of too wide:** servos buzz loudly at the extremes, or hit
internal stops (a grinding feel — stop immediately and narrow the range).
**Symptoms of too narrow:** reduced travel; the limb doesn't reach where the
screen says it should.

Most 9 g analog servos (SG90-class) accept 500–2500 µs at their extremes.
Some knockoffs are 1000–2000. If ANY servo buzzes at an extreme, narrow
PULSE_MIN_US/PULSE_MAX_US — **the same values apply to all six joints**, so
narrow for the worst servo or solve it per-joint with `minDeg`/`maxDeg`
(§1.5).

### 1.4 LED and button

```cpp
#define LED_PIN 2
#define BUTTON_PIN 0    // BOOT button
```

The heartbeat LED (1 Hz running / off when fainted / 5 Hz fault) and the
"faint reflex" button. Set to `-1` to disable either. On most devkits both
default to onboard parts, so nothing to wire.

### 1.5 The joint table — the most-edited settings

```cpp
static constexpr JointSpec JOINTS[JOINT_COUNT] = {
    // name          pcaChannel (board wiring)
    {"leftShoulder", 2, false, ANGLE_MIN, ANGLE_MAX},   // ch2
    {"rightShoulder", 3, true, ANGLE_MIN, ANGLE_MAX},   // ch3
    {"leftElbow",    6, false, ANGLE_MIN, ANGLE_MAX},   // ch6
    {"rightElbow",   7, true, ANGLE_MIN, ANGLE_MAX},    // ch7
    {"leftHip",      1, false, ANGLE_MIN, ANGLE_MAX},   // ch1
    {"rightHip",     0, true, ANGLE_MIN, ANGLE_MAX},    // ch0
};
```

Each field, in order:

1. **`name`** — informational; shows up in docs. Keep the protocol order
   FIXED: `[leftShoulder, rightShoulder, leftElbow, rightElbow, leftHip,
   rightHip]` — the serial protocol's pose line is positional, so this order
   is a contract with the web app.
2. **`pcaChannel`** — which of the PCA9685's 16 outputs this joint's servo
   is physically wired to. **This is the field you change when re-wiring.**
   Channels 6–15 are free.
3. **`invert`** — flips the servo's direction (a rising commanded angle
   reads as a falling physical angle). If a joint moves the WRONG WAY from
   the on-screen ghost, toggle this. The default `false/true/false/true/...`
   pattern assumes left-right mirrored servo mounting.
4. **`minDeg` / `maxDeg`** — soft mechanical limits in *commanded-angle*
   space. If a limb physically binds at 160° set `maxDeg` to 150 (headroom
   for servo slop); the firmware stops driving it past that with no
   buzzing.

**Worked example — moving the left shoulder from ch2 to ch10:**

Physical: unplug the servo from the PCA9685's channel-2 header, plug into
channel 10's header (signal on the inside pin, matching the silk). Firmware:

```cpp
{"leftShoulder", 10, false, ANGLE_MIN, ANGLE_MAX},   // ch10
```

Re-flash. Done — no app changes.

### 1.6 Motion feel — the cerebellum

```cpp
#define TICK_MS       20
#define SMOOTH_TAU_MS 180
```

**`TICK_MS`** — how often the easing loop runs (every 20 ms = 50 Hz). The
PCA9685 is written only when a joint's rounded pulse actually changes, so
raising TICK_MS reduces I²C traffic at the cost of jerkier motion. Leave at
20 unless you've measured an I²C bottleneck (you almost certainly haven't).

**`SMOOTH_TAU_MS`** — the exponential smoothing time constant. The puppet
`approaches` its target: after τ ms it has covered 63% of the gap, after 3τ
~95%. Lower = snappier, higher = floatier:

| Value | Feel |
|---|---|
| 80 | Twitchy — almost immediate |
| 180 (default) | Purposeful human-like motion |
| 400 | Taiji-style silk reeling |

Note there are TWO smoothing layers: the app has its own
(`settings.smoothTauMs`, default 140, Part 2). They compound — the
end-to-end feel is roughly τ_app + τ_firmware.

### 1.7 Angle/trim bounds

```cpp
#define ANGLE_MIN 0
#define ANGLE_MAX 180
#define TRIM_MIN  (-45)
#define TRIM_MAX  45
```

The valid commanded-angle range (the servos' 0–180° world) and the per-joint
trim bounds. Trims beyond ±45 would be masking a mechanical problem —
re-seat the horn instead (see CALIBRATION.md).

### 1.8 Boot behavior

```cpp
#define RELAXED_ON_BOOT false
```

`false` = power up at neutral, 90° on every joint, no jump (current equals
target — the easing never has anything to do). `true` = power up limp (all
outputs off). Neither jumps.

### 1.9 USB CDC (don't touch)

```cpp
#if defined(ARDUINO_USB_CDC_ON_BOOT) && ARDUINO_USB_CDC_ON_BOOT
#define HMC_HAS_USB_CDC 1
#else
#define HMC_HAS_USB_CDC 0
#endif
```

Auto-set from the build environment (`-DARDUINO_USB_CDC_ON_BOOT=1` in the
S3 env only). It routes the serial plumbing — leave it alone; the
platformio.ini envs already do the right thing per board.

---

## Part 2 — App settings

### 2.1 User preferences (Options screen → stored in localStorage)

Stored under the `hmc-settings` key (see `app/src/components/settings.js`).
Wipe with browser devtools → Application → Local Storage → delete the key.

| Setting | Default | What it does |
|---|---|---|
| `mirroredCam` | `true` | Mirror the camera preview (selfie feel). Pure display — angles are identical either way. |
| `showSkeleton` | `true` | Draw the skeleton overlay on the camera feed. |
| `swapLR` | `true` | **The mirror semantic:** your right side drives the puppet's left (it faces you). If the puppet *matches* your motion like a shadow instead of mirroring, toggle this. |
| `volume` | `0.8` | Synth + UI sound volume, 0–1. |
| `smoothTauMs` | `140` | On-screen puppet easing (τ, ms). Snappier ↔ floatier. |
| `voiceLang` | `en-US` | Speech recognition language (en/en-GB/zh-CN/ms-MY/ta-IN). Change BEFORE speaking — the recognizer reboots into the new language on change. |

**How to change in code:** edit `DEFAULT_SETTINGS` in
`app/src/components/settings.js`.

### 2.2 Vision + scoring (config.js)

All in `app/src/components/config.js`. These change how strictly the camera
"sees" you — tuning them changes difficulty without touching the
expressions themselves.

| Constant | Default | What it does / when to change |
|---|---|---|
| `DETECTION_CONFIDENCE` | `0.5` | Minimum MediaPipe landmark visibility to score a joint. Lower = score through partial occlusion; too low = garbage angles from noise. |
| `ANGLE_TOLERANCE_DEG` | `30` | How many degrees outside a pose band still counts (linear falloff). Raise for forgiveness (noisy camera), lower for strictness. |
| `CONFIRM_FRAMES` | `6` | ~0.2 s of sustained match before `isGoodForm` flips true. Raise to kill flicker. |
| `LEARN_GOOD_THRESHOLD` | `0.7` | Overall score above which Learn mode counts a frame as "in pose" (0–1). |
| `LEARN_STREAK_TO_ADVANCE` | `30` | Good frames (~1 s at 30 fps) before Next unlocks. |
| `PERFECT_ACCURACY` | `0.6` | Fraction of a FLOW window's frames that must match for PERFECT. |
| `GOOD_ACCURACY` | `0.3` | Fraction for GOOD (below = MISS). |
| `COMBO_STEP` / `COMBO_MAX_MULTIPLIER` | `0.1` / `2` | Combo multiplier growth per non-miss window and cap. |
| `SERIAL_BAUD` | `115200` | Web Serial baud — **must match the firmware's `SERIAL_BAUD`** or every command garbles. Both sides default to 115200; if you change one, change both. |
| `SEND_INTERVAL_MS` | `40` | Throttle for pose lines (~25 Hz). |

### 2.3 Adding or editing an expression (the pose vocabulary)

Expressions live in `app/src/components/expressions.js`. To edit an
existing one — say, make The Thinker easier:

```js
{
  id: 'thinker',
  ...
  ranges: {
    leftShoulder: [60, 115],   // ← widen these bands for leniency
    ...
    handsGap: [0, 0.3],        // normalized units: ~0.08 palms-touch
  },
  target: { ... },             // the pose the ghost/puppet strikes
  genericHint: '...',
}
```

**To add a new expression**, append an object with:

- `id` — unique key (used by routines + voice + tests),
- `label`, `essence`, `lore`, `genericHint` — display strings,
- `ranges` — the judging bands (omit a joint to not judge it),
- `target` — **all six angles**, in rig units:
  - shoulder: 0 = arm hanging, 90 = horizontal, 180 = overhead
  - elbow: 180 = straight limb, folding toward the body below
  - hip: 180 = standing, knee lifts as the angle falls

It appears automatically in LEARN mode and in STUDIO's preset chips. Then
re-run `npm test` — the dataset invariants will catch malformed entries.

### 2.4 Adding a routine (FLOW track)

Routines live in `app/src/components/routines.js`. A routine is:

```js
{
  id: 'first-light',
  title: 'First Light',
  bpm: 96,               // tempo
  seconds: 55,           // >= last window's end
  kick: [...16 steps],   // velocities 0..1 (percussion voices)
  bass: [...16 steps],   // semitone offsets (0 = rest) (melodic voices)
  timeline: [            // the posture windows
    { t: 2.5, dur: 5, expression: 'thinker' },
    ...
  ],
}
```

Timeline rules (enforced by `routines.test.js`): windows ascend, durations
> 0, seconds ≥ the last window's end, and every `expression` must exist.
Append to `ROUTINES` — it auto-appears in FLOW's select screen and RECALL.

### 2.5 Adding a voice command / performance

Commands in `app/src/components/voice.js`:

```js
{
  id: 'salute2',
  label: 'salute',
  phrases: ['salute', '敬礼'],
  patterns: [/\bsalute\b/i, /敬礼/],
  action: { type: 'expression', id: 'salute' },  // or 'performance'/'relax'/'neutral'/'stop'
}
```

`patterns` are regexes matched against the final transcript (word-boundary
`\b` for Latin scripts). Performances (the timed sequences) live in
`performances.js` — steps of `{ label, dur, pose }` in the same rig units
as §2.3. The player eases toward each step's pose in sequence.

### 2.6 Multiple browsers / machines

App settings are **per-browser** (localStorage is keyed by origin — so
`localhost:5173` and `localhost:4321` have separate settings). The
**device** settings (trims, mirror) live on the ESP32 and follow the board.
Set the trims once from whichever machine; they persist.

---

## Part 3 — Device runtime settings (serial commands, no re-flash)

These live in NVS on the ESP32 and survive reboots. Send them from the
app's Options → live console, or any serial terminal at 115200.

| Command | Effect | Range |
|---|---|---|
| `T<j> <trim>` | Offset joint `<j>`'s zero in degrees, persisted | −45..45 |
| `M<0\|1>` | Firmware-level mirror (swaps joint 0↔1, 2↔3, 4↔5) | 0/1 |
| `S<j> <deg>` | Set single joint (eased) | 0..180 |
| `N` | Neutral — ease all joints to 90° | — |
| `R` | Relax — all servos go limp | — |

**Note on `M`:** the web app does its own L/R mirroring in software
(the `swapLR` preference) and *normalizes M off on connect*, because the
two mirrors would cancel. `M` is for serial-terminal / headless use only.

---

## Part 4 — Quick recipes (symptom → setting)

| Symptom | Fix |
|---|---|
| Servo buzzes at extreme | Narrow `PULSE_MIN_US`/`PULSE_MAX_US` (§1.3) or that joint's `maxDeg` (§1.5) |
| Joint moves the wrong direction | Flip that joint's `invert` (§1.5) |
| Puppet matches instead of mirrors you | Toggle `swapLR` in Options (§2.1) |
| Re-wired a servo to a different header | Change that joint's `pcaChannel` (§1.5) |
| Camera judging too strict/lenient | `ANGLE_TOLERANCE_DEG`, `LEARN_GOOD_THRESHOLD` (§2.2) |
| `pca9685=missing` | Check `I2C_SDA_PIN`/`I2C_SCL_PIN` wiring matches config (§1.1), address jumpers (§1.2), common ground |
| Motion too twitchy / floaty | `SMOOTH_TAU_MS` firmware (§1.6) and/or `smoothTauMs` app (§2.1) |
| Limb binds before 180° | That joint's `maxDeg` (§1.5) |
| Every command garbled | `SERIAL_BAUD` mismatch between app config.js and firmware config.h (§2.2) |
| Servo lerps to the wrong joint | Cross-check `pcaChannel` map (§1.5) against physical wiring order |

---

*Related docs: [CALIBRATION.md](CALIBRATION.md) (hardware zeroing),
[PROTOCOL.md](PROTOCOL.md) (the full serial surface),
[HARDWARE.md](HARDWARE.md) (wiring & power).*
