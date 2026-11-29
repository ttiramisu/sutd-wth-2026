# Homunculus firmware (Arduino IDE)

**One file, all fixes included.**

Open **`homunculus/homunculus.ino`** in Arduino IDE 2.x, set **Tools → Board →
ESP32 Dev Module**, install the *Adafruit PWM Servo Driver Library*, then Upload.

## What's in this file

The complete v2 firmware: servo control, serial protocol, camera-mirroring
support, BOOT button faint reflex, LED heartbeat — everything in ~430 lines
of Arduino C++.

## Wiring

| PCA9685 pin | Connects to | Notes |
|---|---|---|
| **SDA** | ESP32 **GPIO21** | Standard I²C data |
| **SCL** | ESP32 **GPIO22** | Standard I²C clock |
| **VCC** | ESP32 **3.3V** | Logic power (NOT 5V) |
| **GND** | ESP32 **GND** | Must be common with servo supply ground |
| **V+** | External **5V ≥3A** | Servo power — never from the ESP32 |

> ⚠️ **DO NOT use GPIO8 or GPIO9 for I²C on ESP32-WROOM-32!**
> Those pins are internally connected to the flash chip. Using them
> causes an unrecoverable bootloop.

## Servo connections

| PCA9685 Channel | Joint | Notes |
|---|---|---|
| CH0 | Right Hip | |
| CH1 | Left Hip | |
| CH2 | Left Shoulder | |
| CH3 | Right Shoulder | |
| CH6 | Left Elbow | |
| CH7 | Right Elbow | |

## Protocol

115200 baud, LF-terminated ASCII:

```
?          → "# HOMUNCULUS fw=2.0.0 joints=6 mirror=0 trims=0,0,0,0,0,0 pca9685=ok"
N          → "# OK N"    (ease all joints to 90°)
R          → "# OK R"    (relax — all servos go limp)
S0 45      → "# OK S0 45" (set joint 0 to 45°)
T0 5       → "# OK T0 5"  (trim joint 0 by +5°)
M1         → "# OK M1"    (enable mirror)
90,88,45,120,10,170      (full-pose target, eased, no ack)
```

## Board variants

| Board | Setting | Notes |
|---|---|---|
| ESP32-WROOM-32 (any devkit) | "ESP32 Dev Module" | I²C on GPIO21/22 |
| ESP32-S3 | "ESP32S3 Dev Module" + USB CDC On Boot: Enabled | Same I²C pins |
