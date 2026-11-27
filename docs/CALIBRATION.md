# Calibration

*Making the numbers match the body: centering, trimming, and range.*

Calibration exists because two "identical" servos are never identical, and two "identical" horns are never pressed on at the same angle. The firmware gives you three tools — **center**, **trim**, and **limits** — and this is the order to use them in.

---

## 1. Before you start

- The puppet is **hanging** from its beam, limbs free to move, nothing under the hands that matters.
- The firmware is flashed ([FIRMWARE.md §3](FIRMWARE.md#3-building--flashing)) and the app is running ([APP.md §6](APP.md#6-development)).
- Servo power supply is on; the boot line shows `pca9685=ok`.

## 2. Center (the mechanical zero)

The goal: at firmware angle `90°`, every limb points where you want "neutral" to be. This is a **mechanical** step — no software can fix a horn pressed on 40° off.

1. Put the device at neutral: **Options → "center all (N)"**, or `N\n` from a terminal.
2. For each servo, pop the horn off (the little screw), rotate the limb to the neutral pose by hand, and press the horn back on at the closest tooth:
   - shoulders: upper arms hanging straight down
   - elbows: forearms in line with upper arms
   - hips: legs hanging straight down
3. Screw the horns down. Done — center is right until a horn slips.

> **Tip:** if a limb consistently rests 5–10° off and re-seating the horn can't fix it (the tooth spacing doesn't line up), don't force it — use the trim below, that is what it is for.

## 3. Trim (the software zero)

Trims offset a joint's zero in **degrees**, persisted in the ESP32's flash (NVS). They are per physical joint, not mirrored, and survive reboots.

From the app (**Options → device calibration**): each joint has a `−45..+45` slider that sends `T<j> <trim>` live. Watch the limb while you slide; it moves immediately (the firmware eases to the trimmed interpretation).

From a terminal:

```
T0 -5        (left shoulder: trim −5°)
T3 7         (right elbow: trim +7°)
?            → # HOMUNCULUS fw=1.0.0 joints=6 mirror=0 trims=-5,0,0,7,0,0 pca9685=ok
```

Rule of thumb: **center mechanically, trim the remainder.** A trim larger than ~15° suggests the horn is on the wrong tooth — re-seat it, reset the trim to 0.

## 4. Direction (does the joint move the right way?)

Send a single-joint command and watch:

```
S0 30        (left shoulder toward 30°)
S0 150       (left shoulder toward 150°)
```

If the limb moves the opposite way from the app's ghost puppet, that servo is mounted mirrored — flip `invert` in its `JOINTS[]` entry (`firmware/include/config.h`), rebuild, re-flash. You cannot fix direction with trim; trim moves the zero, not the sign.

To check the **whole-puppet** orientation: **MIRROR mode → "mirror facing" toggle**. Your right arm should drive the puppet's left (a body facing you is a mirror image). If it matches instead, toggle it, or send `M\n` to flip the firmware-side interpretation.

## 5. Range (the mechanical limit)

Axes: commanded angle. `minDeg`/`maxDeg` in `config.h` define a joint's soft limit — the servo stops trying outside it. If a limb binds against the frame or the servo buzzes at an extreme:

1. Note the commanded angle where it binds (the app's angle chips show live values; or use `S<j> <deg>` from a terminal and bisect).
2. Edit that joint's `minDeg` or `maxDeg` in `config.h`.
3. Rebuild, re-flash. The joint now eases up to the limit and stops.

Buzzing at the extremes that is NOT a mechanical bind means the pulse range is too wide for that servo — narrow `PULSE_MIN_US`/`PULSE_MAX_US`, or cap that joint's range.

## 6. The camera side (app calibration)

The camera is calibrated by **measurement**, not by sliders — but two settings matter:

- **Stand far enough back** that your shoulders and hips are all visible (the rig needs the core visible; wrists/elbows/knees have visibility thresholds too). 2–3 m is right for a webcam.
- **SMOOTH_TAU_MS** (Options → smoothing, default 140 ms) trades responsiveness for stability. Lower = snappier but twitchier on noisy landmarks; higher = dreamier. The firmware has its own easing (default 180 ms) — [PROTOCOL.md §5](PROTOCOL.md#5-latency-budget) explains the stack.

If MIRROR copies you **upside down or left-right flipped**, check: (a) camera on a shelf at chest height or above, pointed at you; (b) not standing behind it; (c) the "mirror facing" toggle.

## 7. The verification ritual

After any calibration change, run this 30-second check:

```
1. N                     → puppet eases to a clean neutral (§2)
2. MIRROR mode, stand back, wave each limb big → puppet mirrors, ~⅓ s behind
3. Hold "The Thinker"    → LEARN mode scores it, hint chips name the right joints
4. FLOW: "First Light"   → a PERFECT or two on the first windows
5. BOOT button           → everything goes limp instantly (the faint works)
```

If all five pass, the calibration is done — the numbers match the body.
