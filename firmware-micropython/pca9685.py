# ============================================================
# HOMUNCULUS — PCA9685 16-channel PWM driver (the "spinal cord")
# ============================================================
# Drives up to 16 hobby servos over I²C at 50 Hz. Standard
# register-level device control based on the PCA9685 datasheet:
# write prescaler, set channel ON/OFF counts, sleep/wake.

import ustruct
import time


class PCA9685:
    MODE1 = 0x00
    PRESCALE = 0xFE
    LED0_ON_L = 0x06

    def __init__(self, i2c, address=0x40, oscillator_hz=27000000):
        self.i2c = i2c
        self.addr = address
        self.osc_hz = oscillator_hz

    def _write(self, reg, value):
        self.i2c.writeto_mem(self.addr, reg, bytearray([value]))

    def _write_word(self, reg, value):
        self.i2c.writeto_mem(self.addr, reg, ustruct.pack("<H", value))

    def _read(self, reg):
        return self.i2c.readfrom_mem(self.addr, reg, 1)[0]

    def begin(self, pwm_freq_hz=50):
        """Configure the chip. Returns False if not responding."""
        try:
            # wake up + reset
            self._write(self.MODE1, 0x00)
            time.sleep_ms(5)
            mode1 = self._read(self.MODE1)

            # put to sleep to change prescaler
            self._write(self.MODE1, (mode1 & 0x7F) | 0x10)
            prescale = int(
                round(float(self.osc_hz) / 4096.0 / pwm_freq_hz) - 1
            )
            self._write(self.PRESCALE, prescale)

            # wake up, wait for oscillator, enable auto-increment
            self._write(self.MODE1, 0x00)
            time.sleep_ms(5)
            self._write(self.MODE1, 0xA1)  # AI (auto-increment) + normal mode
            time.sleep_ms(5)
            self._pwm_freq = pwm_freq_hz
            return True
        except OSError:
            return False

    def set_pwm(self, channel, on, off):
        """Set raw on/off ticks for a channel."""
        reg = self.LED0_ON_L + 4 * channel
        self.i2c.writeto_mem(
            self.addr, reg, ustruct.pack("<HH", on, off)
        )

    def set_pulse_us(self, channel, pulse_us):
        """Set a channel's pulse width in microseconds."""
        period_us = 1000000.0 / self._pwm_freq
        ticks = int(round(float(pulse_us) * 4095.0 / period_us))
        self.set_pwm(channel, 0, ticks)

    def set_servo_degrees(self, channel, deg, angle_min=0, angle_max=180,
                          pulse_min_us=500, pulse_max_us=2500):
        """Command a servo angle in degrees."""
        deg = max(angle_min, min(angle_max, deg))
        frac = (float(deg) - angle_min) / (angle_max - angle_min)
        pulse = pulse_min_us + frac * (pulse_max_us - pulse_min_us)
        self.set_pulse_us(channel, int(pulse))

    def release(self, channel):
        """Full-off bit — servo goes limp."""
        self.set_pwm(channel, 0, 0x1000)  # full off

    def full_off(self, channel):
        self.release(channel)
