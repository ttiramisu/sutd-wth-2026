# Homunculus — firmware (ESP32 “brainstem”)

**For the simplest experience, use the single-file firmware:**
[`homunculus_v2/homunculus_v2.ino`](homunculus_v2/homunculus_v2.ino) —
one file, open in Arduino IDE, upload. Fixes the I²C pin bug (GPIO8/9 → GPIO21/22).

PlatformIO build (v1, multi-file): for the Arduino IDE mirror see
[`../firmware-arduino`](../firmware-arduino). These are the older
multi-file versions kept for reference; v2 is recommended.

Firmware half of the Homunculus project ([project docs](../docs/)) — a study
of human intelligence expressed as a 6-servo marionette.  Nervous-system map
kept in code comments throughout:

| Nervous system | Here |
|---|---|
| brainstem | ESP32-WROOM-32 (or S3): command parsing + supervision (`src/main.cpp`, `src/protocol.*`) |
| spinal cord / motor neurons | PCA9685 over I²C, 16-ch 50 Hz PWM (`src/servo_driver.*`) |
| muscles / skeleton | 6 servos on the puppet frame — 2 per arm, 1 per leg (`src/joints.*` easing) |
| cerebellum | exponential easing toward commanded targets, error-free arrival |
| proprioception | per-joint trims ±45° + mirror flag persisted in NVS flash (`src/calib.*`) |
| faint reflex | BOOT button falling edge → relax (all servos go limp) |

## Build & flash

Install [PlatformIO](https://platformio.org/) (CLI or VS Code extension),
then from this `firmware/` directory:

```sh
pio run                  # build only
pio run -t upload        # build + flash over the board's USB port
pio device monitor       # 115200 8N1 monitor (exit: Ctrl-])
```

## Two boards, two environments

| Env | Board | USB story |
|---|---|---|
| `[env:homunculus]` (default) | **ESP32-WROOM-32** (`esp32dev`) | No native USB — the web app's Web Serial link goes through the devkit's USB-UART bridge chip into UART0 (`Serial`). Nothing to configure. |
| `[env:homunculus-s3]` | ESP32-S3 (e.g. WROOM-1) | `-DARDUINO_USB_CDC_ON_BOOT=1` makes `Serial` the native USB CDC port so single-port carrier boards work directly; every line is mirrored to `Serial0` (UART0). |

`pio run` builds the default (WROOM-32) environment; the S3 variant is
`pio run -e homunculus-s3`. `HMC_HAS_USB_CDC` in
[`include/config.h`](include/config.h) switches the serial plumbing at
compile time — the rest of the firmware is board-agnostic.

## Configuration

Every user-configurable hardware constant lives in
[`include/config.h`](include/config.h): I²C pins/address/clock, PWM
frequency, servo pulse limits, LED & button pins, easing tick and time
constant, the joint table (name / PCA9685 channel / invert / mechanical
limits) and the persisted-trim range.  The joint table is the single place
to rewire which servo hangs off which channel.

## Serial protocol v1 (summary)

All lines are LF-terminated ASCII, 115200 8N1. On boards with native USB CDC
(S3), the line-parser feeds from **both** `Serial` (USB CDC) and `Serial0`
(UART0) and every reply is emitted on both; the classic WROOM-32 has only
`Serial` (UART0 through the bridge).  Verbs are case-insensitive; whitespace
is tolerated; lines >64 chars are rejected (`# ERR line too long`).  Lines
starting with `#` are app comments, ignored silently.

| App → device | Meaning | Device → app |
|---|---|---|
| `90,88,45,120,10,170` | full-pose targets, joint order `[leftShoulder, rightShoulder, leftElbow, rightElbow, leftHip, rightHip]` | *(no ack — app streams up to ~30 Hz)* |
| `S<j> <deg>` | set single joint target | `# OK S<j> <deg>` |
| `T<j> <trim>` | per-joint trim (±45), persisted to NVS | `# OK T<j> <trim>` |
| `M<0\|1>` | persist mirror flag (swaps 0↔1, 2↔3, 4↔5 on incoming pose/S commands) | `# OK M<0\|1>` |
| `R` | relax: release all 6 servos (go limp) | `# OK R` |
| `N` | neutral: all joints ease to 90 | `# OK N` |
| `?` | request status | `# HOMUNCULUS fw=1.0.0 joints=6 mirror=0 trims=0,0,0,0,0,0 pca9685=ok` |
| anything unparseable / out of range / wrong field count | | `# ERR <message>` |

The identical status line is emitted on boot once the brainstem is up.

## Host compile check (no toolchain needed)

```sh
cd test && bash compile_check.sh
```

Syntax-checks every `src/*.cpp` with
`g++ -std=c++17 -fsyntax-only -Wall -Wextra -I test/mocks -I include`
against the mock Arduino/PCA9685 headers; exits nonzero on *any* error **or
warning**.  The mocks are for syntax checking only — they contain no logic.

## Upload troubleshooting

**"could not open port /dev/cu.DY38: No such file or directory"** — the
port doesn't exist; PlatformIO's auto-detect latched onto a *Bluetooth*
device (earbuds…), meaning no real USB serial port was present.

1. Plug the board with a USB **data** cable (charge-only cables are the
   #1 cause).
2. Find the real port: `ls /dev/cu.* | grep -viE 'bluetooth|buds|debug'`
   — expect `/dev/cu.usbserial-*` (CP2102), `/dev/cu.wchusbserial*`
   (CH340), or `/dev/cu.usbmodem*`.
3. Upload with it explicitly:

   ```sh
   pio run -t upload --upload-port /dev/cu.usbserial-XXXX
   ```

Still stuck? No new port when plugging in → driver (check the square IC
near the USB port: CP2102 needs the Silicon Labs VCP driver, CH340 the
WCH driver). `Connecting...` dots fail → hold **BOOT** while it connects.
"Resource busy" → close whatever else holds the port (web app, Serial
Monitor, another terminal).

## Hardware gotchas (read before wiring)

- **Servo power is not ESP32 power.**  Six 9 g servos can peak well over
  3 A.  Power the servo rail from a dedicated 5 V (≥3 A) supply into the
  PCA9685's V+ terminal — never from the dev board's 3V3/5V pins — and tie
  grounds (servo supply, PCA9685, ESP32) together.  A 470–1000 µF bulk
  capacitor across servo power absorbs stall spikes; without it the
  ESP32 brown-outs and the USB port drops.
- **Strapping pins.**  WROOM-32: GPIO0 (BOOT), 2, 5, 12, 15 strap at
  reset.  ESP32-S3: GPIO0, 3, 45, 46.  Defaults keep I²C on GPIO8/9 (safe
  on both) and BOOT (GPIO0) doubles as the “faint reflex” button, held
  LOW only at reset to enter the bootloader.
- **The PCA9685 is 3.3 V logic-safe**; the Adafruit breakout's I²C pull-ups
  (10 kΩ) are fine at 400 kHz on short runs.
- **LED** is a plain digital LED on `LED_PIN 2` (NOT a WS2812; some
  devkits wire an addressable RGB LED — if GPIO2 is used differently on
  your carrier board, set `LED_PIN -1`).
- **Boot comportment.**  With `RELAXED_ON_BOOT false`, joints power up at
  neutral (90°) — physically attach horns at neutral to avoid a snap.
  Set `RELAXED_ON_BOOT true` to power up limp instead.
- After flashing, if the web app does not see the board, press RESET and
  send `?` from the app's Options screen to fetch status.
