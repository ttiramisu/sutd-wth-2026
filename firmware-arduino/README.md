# Homunculus firmware (Arduino IDE)

The same brainstem as [`../firmware`](../firmware) (PlatformIO), packaged as an
Arduino IDE sketch. Pick whichever IDE you prefer — the two folders mirror
each other; **the PlatformIO tree is canonical** (change it there first, then
copy here if you keep both).

## Quick start (Arduino IDE 2.x)

1. Open **`firmware-arduino/homunculus`** as a sketch (File → Open → pick
   `homunculus.ino`; the folder is the sketch).
2. **Tools → Board → esp32 → ESP32 Dev Module.** ← for the ESP32-WROOM-32
   on the rig. The web app's Web Serial link goes through the devkit's
   USB-UART bridge into UART0 — no extra settings needed. (On an ESP32-S3
   instead use *ESP32S3 Dev Module* and set **USB CDC On Boot → Enabled**;
   `HMC_HAS_USB_CDC` in `config.h` switches the plumbing.)
3. Install the library (one time): **Tools → Manage Libraries** → search
   *“Adafruit PWM Servo Driver”* → Install (accept the *Adafruit BusIO*
   dependency).
4. Plug the ESP32 by its USB port → **Tools → Port** → select it.
5. **Sketch → Upload.**
6. Open the Serial Monitor at **115200 baud**:

   ```
   # HOMUNCULUS fw=1.0.0 joints=6 mirror=0 trims=0,0,0,0,0,0 pca9685=ok
   ```

## Sketch layout

| File | Role |
|---|---|
| `homunculus.ino` | setup()/loop() — scheduler, LED heartbeat, BOOT faint reflex |
| `config.h` | **every user-configurable pin and constant** (I²C, PCA9685, LED, button, joint table) |
| `protocol.{h,cpp}` | serial line parser + dispatcher + status line |
| `joints.{h,cpp}` | the cerebellum — easing, angle→pulse math |
| `servo_driver.{h,cpp}` | PCA9685 wrapper, redundant-write suppression |
| `calib.{h,cpp}` | trims + mirror persisted in NVS flash |

Plain `.h`/`.cpp` files (no Arduino preprocessing, no prototype injection) —
the `.ino` is deliberately minimal so the Arduino IDE’s code mangling has
nothing to mangle.

## Flash size, PSRAM, partition

Defaults work: 4 MB flash, default partition scheme, PSRAM disabled. If your
module is 8 MB (N8R2/N16R8), set **Tools → Flash Size → 8MB** — the sketch
itself uses ~340 KB of flash either way, so even 4 MB has room for the app,
OTA, and more.

## Wiring

Identical to the PlatformIO build: [`../docs/HARDWARE.md`](../docs/HARDWARE.md).
The defaults in `config.h` are I²C SDA→GPIO8, SCL→GPIO9, servos on PCA9685
channels 0–5, LED on GPIO2, faint reflex on the BOOT button (GPIO0).
