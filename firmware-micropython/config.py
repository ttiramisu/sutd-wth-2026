# ============================================================
# HOMUNCULUS — MicroPython firmware configuration
# ============================================================
# Every user-configurable constant in one place. This replaces the
# Arduino config.h for the MicroPython build — same joint table,
# same PCA9685, same protocol; Python instead of C++.

# ---- Joint table (protocol order is FIXED) -----------------
# (name, pca9685 channel, invert, min_deg, max_deg)
#   0 leftShoulder  1 rightShoulder  2 leftElbow
#   3 rightElbow    4 leftHip        5 rightHip
JOINTS = [
    ("leftShoulder",  2, False,   0, 180),
    ("rightShoulder", 3, True,    0, 180),
    ("leftElbow",     6, False,   0, 180),
    ("rightElbow",    7, True,    0, 180),
    ("leftHip",       1, False,   0, 180),
    ("rightHip",      0, True,    0, 180),
]

JOINT_COUNT = len(JOINTS)  # 6

# ---- PCA9685 "spinal cord" -----------------------------------
I2C_ID = 0           # hardware I²C bus 0 on classic ESP32
I2C_SDA = 8
I2C_SCL = 9
I2C_FREQ = 400000
PCA9685_ADDR = 0x40
PCA9685_OSC_HZ = 27000000  # calibrated internal oscillator

# ---- Servo pulses -------------------------------------------
PWM_FREQ_HZ = 50           # standard analog servo frames
PULSE_MIN_US = 500
PULSE_MAX_US = 2500

# ---- Motion (cerebellum) ------------------------------------
TICK_MS = 20               # easing step — how fast joints approach targets
SMOOTH_TAU_MS = 180.0      # exponential smoothing time constant

# ---- LED + faint reflex button ------------------------------
LED_PIN = 2                # -1 disables
BUTTON_PIN = 0             # BOOT button

# ---- Firmware version ---------------------------------------
FW_VERSION = "1.0.0"

# ---- Serial --------------------------------------------------
BAUDRATE = 115200
