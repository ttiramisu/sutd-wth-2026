# Serial Protocol v1

*The contract between the app and the brainstem — ASCII, LF-terminated, 115200 8N1.*

---

## 1. Conventions

| Property | Value |
|---|---|
| Baud | 115200, 8N1, no flow control |
| Encoding | ASCII, one command per line, terminated by LF (`\n`) |
| Streams | Native USB CDC (`Serial`) **and** UART0 bridge (`Serial0`) — both accept every command; every reply goes to both |
| Case | Verbs are case-insensitive; values are decimal integers |
| Whitespace | Tolerated around tokens; a bare LF is an empty line (ignored) |
| Line length | Maximum 64 characters; exceeding it emits `# ERR line too long` and resets |

Direction names below are from the app's perspective. Everything the device sends is prefixed `# ` (hash + space).

---

## 2. Command reference

### 2.1 Pose lines — the workhorse

```
a0,a1,a2,a3,a4,a5\n
```

- Six comma-separated integers, `0..180`, **no verb letter**.
- Joint order is fixed: `[0] leftShoulder, [1] rightShoulder, [2] leftElbow, [3] rightElbow, [4] leftHip, [5] rightHip`.
- These are **target** angles; the firmware eases toward them (`SMOOTH_TAU_MS`). Streaming at up to ~30 Hz is expected and supported. **No ack** — pose lines are silent.

```
90,88,45,120,10,170\n
```

### 2.2 `S` — set single joint

```
S<j> <deg>\n
```

- `<j>`: joint index `0..5` (same order as pose fields).
- `<deg>`: target angle `0..180`.
- Reply: `# OK S<j> <deg>`.

```
S3 90\n          →  # OK S3 90
```

### 2.3 `T` — trim a joint (persisted)

```
T<j> <trim>\n
```

- `<trim>`: degrees of offset, `−45..+45`, persisted to NVS flash. Survives reboots; the joint's zero moves by this amount.
- Trims are **per physical joint**, not mirrored.
- Reply: `# OK T<j> <trim>`.

```
T0 -5\n          →  # OK T0 -5
```

### 2.4 `M` — mirror flag (persisted)

```
M<0|1>\n
```

- Swaps the interpretation of incoming **pose lines** (and `S` commands): joint `0↔1`, `2↔3`, `4↔5`. The app uses this when the puppet should-facing matches instead of mirrors (or vice versa, depending on how the servos were mounted).
- Persisted in NVS.
- Reply: `# OK M<0|1>`.

```
M1\n             →  # OK M1
```

### 2.5 `R` — relax (faint)

```
R\n
```

- Releases all six servos (PWM full-off). The puppet goes limp.
- Reply: `# OK R`.

### 2.6 `N` — neutral

```
N\n
```

- All joint targets ease to 90°. **This does not relax** — the puppet holds the neutral pose under power.
- Reply: `# OK N`.

### 2.7 `?` — request status

```
?\n
```

- Reply: the status line (§3.1).

### 2.8 `#` — comment

Lines starting with `#` are ignored silently. The app may use these as keep-alives.

---

## 3. Device replies

### 3.1 Boot & status line

Emitted once at boot and in reply to `?`:

```
# HOMUNCULUS fw=<version> joints=<count> mirror=<0|1> trims=<t0>,<t1>,<t2>,<t3>,<t4>,<t5> pca9685=<ok|missing>\n
```

Example:

```
# HOMUNCULUS fw=1.0.0 joints=6 mirror=0 trims=0,-3,0,2,0,0 pca9685=ok\n
```

Also emitted when a missing PCA9685 recovers (without polling).

### 3.2 Acks

```
# OK S3 90
# OK T0 -5
# OK M1
# OK R
# OK N
```

No ack exists for pose lines (§2.1).

### 3.3 Errors

```
# ERR <message>\n
```

Known messages: `line too long`, `pose needs exactly 6 comma-separated values`, `angle out of range`, `joint index out of range`, `expected angle`, `expected trim`, `trim out of range`, `mirror must be 0 or 1`, `unexpected characters after command`, `unknown command`, `PCA9685 not found at 0x40 (check wiring/power)`.

---

## 4. Worked session

```
→ # HOMUNCULUS fw=1.0.0 joints=6 mirror=0 trims=0,0,0,0,0,0 pca9685=ok     (boot)
→ ?                                                                        (app asks)
← # HOMUNCULUS fw=1.0.0 joints=6 mirror=0 trims=0,0,0,0,0,0 pca9685=ok    (reply)
→ N                                                                       (neutral)
← # OK N
→ 90,88,45,120,10,170                                                     (pose, silent)
→ 90,90,20,20,170,170                                                     (pose, silent)
→ T0 -5                                                                   (persist trim)
← # OK T0 -5
→ R                                                                       (faint)
← # OK R
```

## 5. Latency budget

| Segment | Typical |
|---|---|
| Camera frame → landmarks (GPU delegate) | ~20–40 ms |
| App easing (`SMOOTH_TAU_MS`, default 140) | ~140 ms to converge |
| Web Serial write + device parse | ~5–10 ms |
| Firmware easing (`SMOOTH_TAU_MS`, default 180) | ~180 ms to converge |
| **End-to-end**, pose change to full pose | **~300–400 ms** |

Both easing layers are first-order; their time constants add as `τ₁ + τ₂` to first approximation. To make the puppet snappier, lower `SMOOTH_TAU_MS` in `config.h` first — it dominates.

## 6. Testing from a terminal

```bash
# macOS/Linux: find the device, then:
stty -f /dev/tty.usbmodemXXXX 115200      # macOS (or `stty -F /dev/ttyACM0` on Linux)
echo "N" > /dev/tty.usbmodemXXXX
cat /dev/tty.usbmodemXXXX
```

Any line-based terminal at 115200 works. The BOOT button doubles as a hardware `R`.

---

## 7. Versioning

The protocol is versioned with the firmware (`fw=` field in the status line). v1 is frozen as described here. Additions (new verbs, new fields in the status line) will be additive; apps should ignore unknown fields. The app's parser (`app/src/components/protocol.js`) is deliberately tolerant: unknown lines are `{ kind: 'unknown' }` and dropped.
