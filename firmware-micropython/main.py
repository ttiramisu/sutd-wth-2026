# ============================================================
# HOMUNCULUS — MicroPython firmware ("brainstem")
# ============================================================
# Protocol v1: identical to the Arduino/PlatformIO build.
#   bare CSV  "90,88,45,120,10,170"   full-pose target (eased, no ack)
#   S<j> <deg>    set joint            "# OK S<j> <deg>"
#   T<j> <trim>   trim (NVS-persisted) "# OK T<j> <trim>"
#   M<0|1>        mirror (persisted)   "# OK M<0|1>"
#   R             relax (limp)         "# OK R"
#   N             neutral (ease to 90) "# OK N"
#   ?             status query         "# HOMUNCULUS fw=..."
#   #...          comment (ignored)
#
# Ctrl-C (0x03) exits to the REPL so mpremote can update files.

import gc
import math
import sys
import time
import uos

import esp32
from machine import Pin, I2C, UART

import config
from pca9685 import PCA9685

gc.collect()

# ---- Take exclusive control of UART0 ---------------------------------
# The REPL console and our protocol both want UART0. dupterm(None)
# detaches the REPL so raw bytes belong to us alone. Ctrl-C still
# works via our poll_serial handler (0x03 byte detection).
uos.dupterm(None)

# ---- Device status --------------------------------------------------

HELP_TEXT = "Homunculus MicroPython firmware v" + config.FW_VERSION

led = Pin(config.LED_PIN, Pin.OUT) if config.LED_PIN >= 0 else None
if led:
    led.value(0)


def blink(count=3, delay_ms=100):
    if not led:
        return
    for _ in range(count):
        led.value(1)
        time.sleep_ms(delay_ms)
        led.value(0)
        time.sleep_ms(delay_ms)


blink(2)  # alive pulse


# ---- Flash-backed "proprioception" (NVS) ----------------------------

nvs = esp32.NVS("hmc")


def nvs_load_i32(key, default):
    try:
        return nvs.get_i32(key)
    except OSError:
        return default


def nvs_save_i32(key, value):
    nvs.set_i32(key, int(value))
    nvs.commit()


trims = [nvs_load_i32("trim{}".format(i), 0) for i in range(config.JOINT_COUNT)]
mirror = nvs_load_i32("mirror", 0) == 1


def save_trims():
    for i in range(config.JOINT_COUNT):
        nvs_save_i32("trim{}".format(i), trims[i])


def save_mirror():
    nvs_save_i32("mirror", 1 if mirror else 0)


# ---- PCA9685 spinal cord ---------------------------------------------

i2c = I2C(
    config.I2C_ID,
    sda=Pin(config.I2C_SDA),
    scl=Pin(config.I2C_SCL),
    freq=config.I2C_FREQ,
)
pca = PCA9685(i2c, config.PCA9685_ADDR, config.PCA9685_OSC_HZ)
pca_ok = pca.begin(config.PWM_FREQ_HZ)

if not pca_ok:
    # Peripheral probe failed — check wiring
    pass

pca_last_retry_ms = time.ticks_ms()

# ---- Joints: the cerebellum ------------------------------------------

ALPHA = 1.0 - math.exp(-float(config.TICK_MS) / config.SMOOTH_TAU_MS)


class Joint:
    __slots__ = (
        "index", "name", "channel", "invert",
        "mn", "mx", "current", "target", "last_pulse_us",
    )

    def __init__(self, index, spec):
        self.index = index
        (self.name, self.channel, self.invert, self.mn, self.mx) = spec
        self.current = 90.0
        self.target = 90.0
        self.last_pulse_us = -1

    def angle_to_pulse(self, deg):
        deg += trims[self.index]
        if self.invert:
            deg = 180.0 - deg
        deg = max(0.0, min(180.0, deg))
        frac = deg / 180.0
        return int(
            config.PULSE_MIN_US
            + frac * (config.PULSE_MAX_US - config.PULSE_MIN_US)
        )

    def drive(self):
        if not pca_ok:
            return
        p = self.angle_to_pulse(self.current)
        if p != self.last_pulse_us:
            pca.set_pulse_us(self.channel, p)
            self.last_pulse_us = p


joints = [Joint(i, spec) for i, spec in enumerate(config.JOINTS)]
NUM_JOINTS = len(joints)

relaxed = False


def mirror_index(i):
    return (i ^ 1) if mirror else i


def set_target(i, deg):
    global relaxed
    j = joints[mirror_index(i)]
    deg = max(j.mn, min(j.mx, int(deg)))
    j.target = float(deg)
    if relaxed:
        relaxed = False


def set_all(values):
    for i, v in enumerate(values):
        set_target(i, v)


def relax_all():
    global relaxed
    relaxed = True
    for j in joints:
        j.target = j.current
    if pca_ok:
        for j in joints:
            pca.release(j.channel)
            j.last_pulse_us = -1


def neutral_all():
    global relaxed
    relaxed = False
    for j in joints:
        j.target = 90.0


def tick():
    if relaxed or not pca_ok:
        return
    for j in joints:
        j.current += ALPHA * (j.target - j.current)
        j.drive()


# ---- Serial -----------------------------------------------------------

uart = UART(0, config.BAUDRATE)
buf = b""


def emit(line):
    try:
        uart.write(line + "\n")
    except OSError:
        pass


def status_line():
    t = ",".join(str(x) for x in trims)
    return (
        "# HOMUNCULUS fw={fw} joints={n} mirror={m} trims={t} "
        "pca9685={p}".format(
            fw=config.FW_VERSION,
            n=NUM_JOINTS,
            m=1 if mirror else 0,
            t=t,
            p="ok" if pca_ok else "missing",
        )
    )


def handle_line(line):
    global mirror
    s = line.strip()
    if not s or s.startswith("#"):
        return

    try:
        parts = s.split(",")
        if len(parts) == NUM_JOINTS:
            vals = [int(p.strip()) for p in parts]
            if all(0 <= v <= 180 for v in vals):
                set_all(vals)
                return
            emit("# ERR angle out of range")
            return

        verb = s[0].upper()
        rest = s[1:].strip()

        if verb == "S":
            i, d = (int(x) for x in rest.split())
            if 0 <= i < NUM_JOINTS and 0 <= d <= 180:
                set_target(i, d)
                emit("# OK S{} {}".format(i, d))
            else:
                emit("# ERR out of range")
        elif verb == "T":
            i, v = (int(x) for x in rest.split())
            if 0 <= i < NUM_JOINTS and -45 <= v <= 45:
                trims[i] = v
                save_trims()
                emit("# OK T{} {}".format(i, v))
            else:
                emit("# ERR trim out of range")
        elif verb == "M" and rest in ("0", "1"):
            mirror = rest == "1"
            save_mirror()
            emit("# OK M{}".format(rest))
        elif verb == "R":
            relax_all()
            emit("# OK R")
        elif verb == "N":
            neutral_all()
            emit("# OK N")
        elif verb == "?":
            emit(status_line())
        else:
            emit("# ERR unknown command")
    except (ValueError, IndexError):
        emit("# ERR parse error")


MAX_LINE = 64


def poll_serial():
    global buf
    if not uart.any():
        return
    chunk = uart.read()
    if not chunk:
        return
    if b"\x03" in chunk:  # Ctrl-C → REPL for re-flashing
        uart.write("REPL break\n")
        time.sleep_ms(100)
        sys.exit(0)
    global buf
    buf += chunk
    while b"\n" in buf:
        line, buf = buf.split(b"\n", 1)
        if len(line) > MAX_LINE:
            emit("# ERR line too long")
        else:
            handle_line(line.decode(errors="replace"))


# ---- BOOT ---------------------------------------------------------------

# Boot at neutral — no jump.
if pca_ok:
    for j in joints:
        j.drive()

emit(status_line())
blink(3)

# ---- Main loop -----------------------------------------------------------

last_tick_ms = time.ticks_ms()
pca_last_retry_ms = time.ticks_ms()
led_state = False
led_last_ms = time.ticks_ms()

while True:
    now_ms = time.ticks_ms()

    poll_serial()

    if time.ticks_diff(now_ms, last_tick_ms) >= config.TICK_MS:
        last_tick_ms = now_ms
        tick()

    if not pca_ok and time.ticks_diff(now_ms, pca_last_retry_ms) >= 2000:
        pca_last_retry_ms = now_ms
        pca_ok = pca.begin(config.PWM_FREQ_HZ)
        if pca_ok:
            for j in joints:
                j.last_pulse_us = -1
                j.drive()

    # LED heartbeat: 1 Hz running, off when fainted
    if led:
        if relaxed:
            led.value(0)
        elif time.ticks_diff(now_ms, led_last_ms) >= 500:
            led_last_ms = now_ms
            led_state = not led_state
            led.value(1 if led_state else 0)
