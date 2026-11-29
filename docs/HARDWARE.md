# Hardware

*The body: six joints, sixteen nerves, one spinal cord.*

---

## 1. Bill of materials

| Qty | Part | Notes |
|---|---|---|
| 1 | **ESP32-WROOM-32** dev board | The rig's brainstem. Any classic ESP32 breakout works (DevKit v1, NodeMCU-32S, Wemos D1 R32...). An **ESP32-S3** also works — see §5 for the USB differences. |
| 1 | **PCA9685** 16-channel PWM driver | The I²C one, 3.3 V logic-safe. Adafruit's breakout is the reference. Address `0x40` with jumpers open. |
| 6 | **Hobby servos** | SG90-class 9 g (cheap, weak), MG90S (metal gear, ok), MG996R (big, needs 6 V, over here). Any analog servo in the 500–2500 µs range. Stereo-style plugs. |
| 1 | **5 V ≥3 A supply** for servos | **Never power servos from the ESP32 3.3 V pin.** A bench supply or a 5 V 3 A USB-PD breakout works. |
| 1 | 470–1000 µF electrolytic | Bulk capacitance across the servo rail, as close to the PCA9685's V+ terminal as the solder allows. |
| 1 | 100 nF ceramic | Decoupling on the PCA9685 VCC pin. |
| — | Beam, string, brackets | The puppet hangs like a marionette from a beam. Wood, 3D printed, or a coat rack; anything that holds the six joints above the floor with the legs dangling. |
| — | Jumper wires, headers, heat-shrink | Colors are free; use them (see §3 wiring codes). |

---

## 2. The wiring map

All pins are configurable in firmware: [`firmware/include/config.h`](../firmware/include/config.h) (v1) or [`firmware/homunculus_v2/homunculus_v2.ino`](../firmware/homunculus_v2/homunculus_v2.ino) (v2). This is the current map.

### 2.1 ESP32 ↔ PCA9685 (the I²C "cord")

| ESP32 pin | Connects to | Function | Why this pin |
|---|---|---|---|
| **GPIO21** | PCA9685 **SDA** | I²C data | **Standard I²C SDA** on ESP32 — safe on all variants |
| **GPIO22** | PCA9685 **SCL** | I²C clock | **Standard I²C SCL** on ESP32 — safe on all variants |
| **3V3** | PCA9685 **VCC** | Logic power | 3.3 V logic even on 5 V-tolerant boards; keeps thresholds matched |
| **GND** | PCA9685 **GND** | Common ground | µC ground, not the servo supply ground alone — see §4.2 |
| *(none)* | PCA9685 **V+** | Servo power | Goes to the **external 5 V supply**, not the ESP32 |

> **⚠️ CRITICAL: DO NOT use GPIO8 or GPIO9 for I²C on ESP32-WROOM-32!**
> Those pins are internally connected to the SPI flash chip inside the
> WROOM-32 module. Using them for I²C shorts the flash data lines and
> causes an unrecoverable TG1WDT watchdog bootloop. Only GPIO21/22
> (or any other non-flash GPIO) should be used for I²C.

### 2.2 Servo ↔ PCA9685 channels (the joints, in protocol order)

| Firmware joint id | Joint name | PCA9685 channel | Wire color code (suggestion) |
|---|---|---|---|
| 0 | `leftShoulder` | **CH2** | orange |
| 1 | `rightShoulder` | **CH3** | yellow |
| 2 | `leftElbow` | **CH6** | green |
| 3 | `rightElbow` | **CH7** | blue |
| 4 | `leftHip` | **CH1** | violet |
| 5 | `rightHip` | **CH0** | grey |

Channels 6–15 are free; the protocol's `S`/`T` commands currently address 0–5 only. Extending to more joints means editing `JOINT_COUNT` and the `JOINTS[]` table in config.h.

Each channel's three-pin header follows the servo color convention on the Adafruit board:

| Servo wire | PCA9685 header | Meaning |
|---|---|---|
| orange / yellow | **S** (signal) | 50 Hz PWM, 500–2500 µs |
| red | **+** (center) | V+ rail (external supply) |
| brown / black | **−** (outer) | ground |

### 2.3 Optional: status LED, faint-reflex button

| ESP32-S3 pin | Function | Default |
|---|---|---|
| **GPIO2** | heartbeat LED (1 Hz run / fast 5 Hz fault / off = relaxed) | `LED_PIN 2` |
| **GPIO0** | BOOT button = **faint reflex**: press → all servos released | `BUTTON_PIN 0` |

Both default to the ESP32 dev board's onboard parts, so nothing extra to wire. Set to `-1` in config.h to disable.

### 2.4 ASCII overview

```
                                   USB (Web Serial)  ┌─────────────┐
                                                     │   ESP32-S3  │
        GND ────────────────┐                        │ GPIO21 SDA ├───────────────┐
        (all grounds        │                        │ GPIO22 SCL ├────────────┐  │
         common!)           │                        │            │            │  │
                             │                        │  GPIO2 LED │            │  │
┌──────────┐  V+ (5 V ≥3 A) │                        │  GPIO0 BTN │            │  │
│ 5 V SUPPLY├───────┐        │                        └─────┬──────┘            │  │
└────┬─────┘       │        │                              │ GND               │  │
     │  ┌──────────▼────────┴──────────────┐               │                   │  │
     └──┤  PCA9685                    VCC ◄┼───────────────┼── 3V3             │  │
        │  ┌── V+     GND ●───SCL ●───SDA  │               └──────────┐        │  │
        │  │                            ▲                ▲────────────┼────────┼──┘
        │  │                            └─── GND (board) ┘            │        │
        └──┤ BULK CAP 470–1000 µF across V+ and GND      │            │
           │                                             │            │
        CH0├── L shoulder       CH3├── R elbow           │            │
        CH1├── R shoulder       CH4├── L hip             │            │
        CH2├── L elbow          CH5├── R hip             │            │
           │  …CH6–15 free…                          SCL ◄┘            │
           └─────────────────────────────────────── SDA ◄──────────────┘
```

*(Read it as: everything that matters shares a ground; the servo rail is a separate supply; the two chips talk over two wires.)*

---

## 3. Power

### 3.1 The budget

| Part | Idle | Working | Stall (worst case) |
|---|---|---|---|
| ESP32-S3 (Wi-Fi off) | ~40 mA | 80 mA | 300 mA (brownout territory) |
| PCA9685 | 10 mA | 25 mA | — |
| 6× SG90 | 6× 10 mA | 6× 100–250 mA | **6× ~700 mA** |

Six servos in normal puppet motion draw a bursty 0.5–1.5 A. Six stalled (grabbed, jammed, or driven against a hard stop) reach **4 A+**. Budget the supply for 3 A continuous, expect transients, and let the bulk capacitor swallow them.

### 3.2 The three rules

1. **Separate supply for servos.** The ESP32-S3's 3.3 V regulator cannot source servo current; USB ports cannot either. Never jumper V+ to 3V3 or 5V-from-USB.
2. **All grounds common.** ESP32 GND ↔ PCA9685 GND ↔ supply GND, star-grounded at the PCA9685 terminal if convenient. Without a shared ground reference, I²C reads garbage and PWM loses its meaning — the "spinal cord" needs its reference electrode like the body needs its salt.
3. **Bulk capacitor on V+.** 470–1000 µF across the servo rail. Without it, every servo surge yanks the rail, the PCA9685's internal oscillator drifts, and the eyes of the S3 (its brownout detector) see a faint. With it, the twitch stays local.

### 3.3 Voltage choice

SG90-class servos are 4.8–6 V. 5 V from a decent supply works. 6 V (a 4×AA NiMH pack or a bench supply) buys torque at the cost of heat — check the datasheet of your specific servo before running it at 6 V continuously. The **logic** side of the PCA9685 stays at 3.3 V regardless.

---

## 4. Mechanical assembly

1. **Mount the beam** first: the puppet hangs from it by its head string, hands free. The reference design has the torso rigid and the four limbs swinging.
2. **Servo horns on the joints**: shoulder servos rotate the upper arm outward (frontal plane), elbow servos fold the forearm, hip servos swing the legs. Each horn screws to its limb linkage.
3. **Center everything BEFORE attaching horns.** Flash the firmware, put the board in Options → "center all (N)", or press the BOOT button twice (relax → resume at neutral). With the servos at 90°, press each horn on so its limb points straight down. This is the single highest-leverage step in the whole build; see [`CALIBRATION.md`](CALIBRATION.md).
4. **Zip-tie the servo bodies** — a twisting servo is a servo whose wire is about to break. Strain-relieve at the beam, not at the connector.
5. **Wire routing**: keep the servo bundle away from the I²C pair when you can; the PCA9685's SCL/SDA lines are short and direct.

---

## 5. USB: the one gotcha that matters

Which USB story you get depends on the board:

- **ESP32-WROOM-32** (the rig's board): no native USB. The devkit's USB-UART bridge chip (CP2102/CH340/FTDI) enumerates as a serial port and the firmware speaks through it — Web Serial works from the bridge with zero configuration.
- **ESP32-S3, DevKitC-style, two USB ports** ("UART" and "USB"): Web Serial works from either. The S3 build has `ARDUINO_USB_CDC_ON_BOOT=1` so `Serial` is the native USB; the bridge port sees the same protocol on `Serial0`.
- **ESP32-S3 single-port WROOM-1 modules** (GPIO19/20 wired to the connector): native-USB-only — exactly what Web Serial needs. No special handling.

Web Serial requires a Chromium-family browser (Chrome, Edge, Brave, Opera) on a desktop OS, on a secure context (`http://localhost` counts). Safari and Firefox do not implement `navigator.serial`.

---

## 6. Troubleshooting the wiring

| Symptom | Diagnosis |
|---|---|
| Boot line shows `pca9685=missing` | I²C wiring/power: check SDA→8, SCL→9, VCC→3V3, GND common, address jumpers all open (`0x40`) |
| Servos twitch randomly, USB drops | Missing bulk capacitor, or servos powered from the 3V3 pin — move them to the V+ terminal with a proper supply |
| One joint moves the wrong direction | That servo's horn is mirrored around 90°. Either flip `invert` for that joint's entry in `config.h`, or re-seat the horn |
| Puppet copies you *left-right swapped* | The "mirror facing" toggle tries to make the puppet mirror you. If it matches instead, toggle it in MIRROR mode |
| Nothing detected in the browser | Native USB port (not UART port) on two-port boards; try the other port, then re-check the cable is a data cable |

*Next:* [`FIRMWARE.md`](FIRMWARE.md) — what the brainstem does with all this.
