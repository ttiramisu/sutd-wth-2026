# Homunculus firmware (MicroPython)

The same brainstem as [`../firmware`](../firmware) (Arduino/PlatformIO), but in
MicroPython. Same protocol v1, same PCA9685 driver, same NVS-persisted trims
and mirror flag — the web app talks to it identically.

## Why MicroPython?

- **No toolchain needed** — no PlatformIO, no Arduino IDE, no compiler
- **Quick to iterate** — edit `main.py` and re-push in seconds
- **Same protocol** — the React app doesn't know (or care) which firmware is
  on the board; it speaks serial lines either way
- **Works on healthy ESP32 boards** (some cheap/counterfeit WROOM-32 modules
  have flash chips that can't sustain bootloader-speed reads and crash-loop
  regardless of firmware — MicroPython won't fix bad hardware, but it
  eliminates the build as a suspect)

## Quick start

### 1. Flash official MicroPython

Download the latest `ESP32_GENERIC-vX.XX.X.bin` from
[micropython.org/download/ESP32_GENERIC](https://micropython.org/download/ESP32_GENERIC/).

```bash
esptool --port /dev/cu.usbserial-XXXX erase_flash
esptool --port /dev/cu.usbserial-XXXX write_flash 0x1000 ESP32_GENERIC-v1.29.0.bin
```

(On macOS, use `/dev/cu.usbserial-*`; on Linux, `/dev/ttyUSB0`.)

### 2. Push the homunculus firmware

```bash
pip install mpremote  # or use the project venv: see below

mpremote connect /dev/cu.usbserial-XXXX \
  cp config.py pca9685.py main.py :

mpremote connect /dev/cu.usbserial-XXXX reset
```

Or, using the project's PlatformIO venv (which already has mpremote installed):

```bash
cd ../firmware  # the PlatformIO directory
.venv/bin/mpremote connect /dev/cu.usbserial-XXXX \
  cp ../firmware-micropython/config.py ../firmware-micropython/pca9685.py ../firmware-micropython/main.py :
.venv/bin/mpremote connect /dev/cu.usbserial-XXXX reset
```

### 3. Verify

Open the serial monitor (or the web app's Options → live console) and send:

```
?
```

You should see:

```
# HOMUNCULUS fw=1.0.0 joints=6 mirror=0 trims=0,0,0,0,0,0 pca9685=ok
```

(or `pca9685=missing` if the I²C device isn't wired up yet — it retries every
2 s and will find it when plugged in.)

## Updating the firmware

Edit any file in this directory, then:

```bash
mpremote connect /dev/cu.usbserial-XXXX cp main.py :
mpremote connect /dev/cu.usbserial-XXXX reset
```

The board reboots with the new firmware in ~2 seconds. No compile step.

## File layout

| File | Role |
|---|---|
| `config.py` | **Every user-configurable pin and constant** — joint table (channel, invert, limits), I²C pins, LED/button, easing constants |
| `pca9685.py` | PCA9685 driver — I²C register writes, prescaler config for 50 Hz |
| `main.py` | Protocol v1 parser + dispatcher + easing loop + NVS persistence |

## Protocol v1 (summary)

Identical to the Arduino firmware — the web app doesn't need any changes.

| Command | Effect | Response |
|---|---|---|
| `90,88,45,120,10,170` | Full-pose targets (eased, ~30 Hz) | *(silent)* |
| `S<j> <deg>` | Set single joint | `# OK S<j> <deg>` |
| `T<j> <trim>` | Per-joint trim, persisted to NVS | `# OK T<j> <trim>` |
| `M<0\|1>` | Mirror flag, persisted | `# OK M<0\|1>` |
| `R` | Relax — all servos go limp | `# OK R` |
| `N` | Neutral — ease all joints to 90° | `# OK N` |
| `?` | Status query | `# HOMUNCULUS fw=... joints=... mirror=... trims=... pca9685=ok\|missing` |
| `#...` | Comment, ignored | *(silent)* |
| Unknown / malformed | | `# ERR <message>` |

**Ctrl-C (0x03)** on the serial line exits to the MicroPython REPL, allowing
`mpremote` to push new files. The REPL is detached (via `uos.dupterm(None)`)
so protocol lines are never echoed or interpreted by the REPL.

## Configuration

Everything lives in [`config.py`](config.py) — the same philosophy as the
Arduino build's `config.h`, but in Python. Change the joint table, I²C pins,
LED pin, easing constants, then re-push `config.py` + `main.py` and reset.

## Troubleshooting

| Symptom | Fix |
|---|---|
| `pca9685=missing` in status | Check I²C wiring: SDA→GPIO8, SCL→GPIO9, VCC→3V3, GND common |
| No response to `?` | The board may be at the REPL — send Ctrl-C to return to the protocol loop |
| Continuous `TG1WDT_SYS_RESET` boot loop | **Your board's flash chip is defective** — three known-bad batches exist. Buy from a reputable source (Espressif, Adafruit, SparkFun, Digi-Key) |
| `# ERR parse error` on valid commands | Check for stray characters — the protocol expects bare LF-terminated ASCII |
