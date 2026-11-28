# The App

*The control room: a React 19 + Vite 8 web application in a Chromium browser.*

---

## 1. Stack

| Layer | Choice | Why |
|---|---|---|
| UI | React 19, Vite 8 | The reference app's stack (a React + Vite single-page app) — same shape, fresh code |
| Vision | MediaPipe Tasks Vision (`@mediapipe/tasks-vision`), `PoseLandmarker`, VIDEO mode | 33-landmark body pose in the browser; model + wasm vendored locally for offline use |
| Serial | Web Serial API (`navigator.serial`) | The only browser API that talks to a USB CDC device. Chrome/Edge/Brave/Opera on desktop |
| Audio | Web Audio API, graph-built from oscillators + filtered noise | Zero samples, zero licenses, sounds like a synth because it is one |
| Tests | Vitest 5 | 54 unit tests over the pure modules (`rig.js`, `protocol.js`, `scoring.js`, `expressions.js`, `routines.js`) |
| Lint | ESLint 10 (flat config) + eslint-plugin-react-hooks 7 | The hooks rules are strict on this codebase (see §7) |

No router, no state library, no CSS framework — screens are a `useState` switch in `App.jsx`, state is React's own, styling is one hand-rolled stylesheet (`src/assets/base.css`, ~800 lines).

---

## 2. Source map

```
app/src/
├── main.jsx                        entry, StrictMode, ErrorBoundary
├── App.jsx                         screen router + SerialProvider shell
├── assets/base.css                 the whole design system
└── components/
    ├── config.js                   tolerances, landmarks, storage keys
    ├── rig.js                      the anatomical model (protocol order, FK math)
    ├── protocol.js                 line builders + device-line parser
    ├── expressions.js              the 8-expression vocabulary (ranges, targets, hints)
    ├── routines.js                 3 routines: timelines + 16-step synth patterns
    ├── scoring.js                  tolerance-band scoring, window judging
    ├── settings.js                 localStorage prefs + useSettings hook
    ├── storage.js                  leaderboard + sequence persistence
    ├── synth.js                    SynthEngine + `synth` singleton
    ├── hooks/
    │   ├── useWebSerial.js         port lifecycle, read loop, line subscribers
    │   ├── SerialContext.jsx       protocol layer: sendPose/sendTrim/relax/...
    │   └── usePoseStream.js        MediaPipe + camera, rAF loop
    ├── puppet/PuppetSVG.jsx        the on-screen marionette (pure geometry, exported)
    ├── shared/                     TopBar, StatusRail, WebcamFeed, ErrorBoundary, overlay.js
    └── screens/                    Main, Mirror, Learn, Select, Flow, Studio,
                                    Leaderboard, Options
```

Tests are colocated (`*.test.js` next to the module under test).

---

## 3. Data flow (MIRROR mode, the busiest path)

```
camera frame (30–60 fps)
  → MediaPipe PoseLandmarker.detectForVideo()          [in usePoseStream.js]
  → 33 landmarks → 10 named points (mirror if selfie)  [rig.js]
  → 6 interior joint angles                            [rig.js]
  → refs, NOT state (no re-render per frame)
  → rAF loop [MirrorScreen]:
       ease displayPose toward measured (τ = smoothTauMs)
       draw skeleton on canvas (≤30 fps)
       throttle to SEND_INTERVAL_MS (40 ms):
           swapLR? → swapLRPose(displayPose)
           → buildPoseLine → serial.sendLine           [protocol.js]
  → ESP32 parses, eases again, PCA9685 fires
```

Two things keep this at 60 fps: (1) the vision loop communicates through **refs**, so React never re-renders on a frame; (2) React-rendered UI (the puppet SVG, the angle chips) updates at most every ~33 ms from the same rAF loop.

## 4. Data flow (FLOW mode)

```
synth.start(routine)         WebAudio scheduler, 25 ms lookahead
rAF tick:
  t = synth.elapsed()
  window = timeline.find(t in [w.t, w.t + w.dur))
  on window change:
      finalize previous (judge matched/total frames → perfect/good/miss)
      set ghost puppet to window's expression target
      send the expression pose to the real puppet (it leads)
  per frame:
      scorePose(measured, expression) → good? → window.matched++
  HUD throttled to 10 Hz
on t ≥ routine.seconds:
  stop, show end modal, keep score in localStorage
```

## 5. The modules that matter

### `voice.js` + `useVoiceCommands.js` — the dorsal stream

The browser's Web Speech recognizer transcribes the mic continuously (Chrome/Edge — the same Chromium requirement as Web Serial). `matchCommand()` maps word-boundary patterns to one of `COMMANDS`. The vocabulary is **quadrilingual** — English, 中文, Bahasa Melayu, தமிழ் — because a Singapore-flavoured study of human intelligence should listen like one. The VoiceScreen turns a matched command into a performance, an expression, or a device reflex:

```
"do some wushu"      →  performance 'taiji-quan'   (performances.js, 18 moves)
"buat silat"         →  performance 'taiji-quan'   (same form, Bahasa Melayu)
"வுஷு காட்டு"          →  performance 'taiji-quan'   (தமிழ்)
"hello" / "apa khabar" / "வணக்கம்"  →  performance 'greeting'
"thinker" / "berfikir" / "யோசி"     →  expression 'thinker'
"eureka" / "terjumpa" / "கிடைத்து"  →  expression 'eureka'
"relax" / "berehat" / "ஓய்வு"       →  serial.relax()  (the faint)
"stop" / "berhenti" / "நிறுத்து"    →  player.stop()
```

**Privacy note (displayed on the VoiceScreen):** Chromium's speech recognition is cloud-assisted — the transcript audio leaves the machine to Google's servers. Nothing else in the app does. The mic is only active while the VOICE screen is mounted and listening is on.

### `performances.js` — the motor programs

A performance is `{ name, subtitle, steps: [{ label, dur, pose }] }` — keyframes in rig-convention angles. The Taiji Quan form is an original 18-move choreography written for the marionette's four arm DOF + two hip swings (part the wild horse's mane, cloud hands, brush knee and twist step, single whip, repulse the monkey, grasp the bird's tail, closing salute). Total runtime ~29 s, paced slow like silk reeling.

### `rig.js` — the anatomical model

The joint table (`JOINTS`) fixes the protocol order: `[leftShoulder, rightShoulder, leftElbow, rightElbow, leftHip, rightHip]`. `anglesFromPoints()` turns MediaPipe's 33 landmarks into six **interior joint angles** (angle at the middle landmark of a triplet, e.g. shoulder-elbow-wrist). Interior angles are invariant to body size and distance from the camera — the property the whole scoring system is built on.

`swapLRPose()` mirrors a pose (your right shoulder → puppet's left), because a puppet facing you is a mirror image. `makePose(90)` is the neutral.

### `protocol.js` — the contract

Builders: `buildPoseLine` (the CSV workhorse), `buildSingleCommand` (`S<j> <deg>`), `buildTrimCommand`, `buildMirrorCommand`, `buildRelaxCommand`, `buildNeutralCommand`, `buildStatusQuery`. Parser: `parseDeviceLine` for `# HOMUNCULUS …` status lines, `# OK`, `# ERR`. Unknown lines are `{ kind: 'unknown' }` — never throw on future firmware.

### `scoring.js` — tolerance bands

`scoreRange(value, [lo, hi], tolerance)` returns 1 inside the band, falling linearly to 0 across `tolerance` outside. `scorePose(measured, expression, points)` weights joint criteria 1 and `handsGap` 0.5. `judgeWindow(matched, total)` returns `perfect` / `good` / `miss` at 0.6 / 0.3 accuracy. `pointsForJudgement` applies the combo multiplier.

### `expressions.js` — the vocabulary

Eight expressions, each with: `ranges` (per-joint angle bands + optional `handsGap`), `target` (the six angles the ghost overlay and the puppet demonstrate), `genericHint` (coaching), `lore` (one line of theme). `hintForCriterion(key, direction)` generates the per-joint hint text ("decrease your left elbow bend").

### `routines.js` — the tracks

Each routine: `bpm`, `seconds`, `rootHz`, six 16-step voice patterns (percussive = velocities in 0..1; bass/pluck = semitone offsets, 0 = rest), and a `timeline` of windows `{ t, dur, expression }`. Everything here is original — the soundtrack is synthesized at runtime from these arrays ([`synth.js`](../app/src/components/synth.js)).

### `PuppetSVG.jsx` — the screen twin

Pure, exported geometry: `puppetGeometry(pose)` returns every 2-D point of the marionette for a six-angle pose (arms sweep in the frontal plane like a string puppet; the leg lift foreshortens to imply depth). The same component renders the hero's idle sway, the MIRROR preview, LEARN's ghost target, and FLOW's ghost.

---

## 6. Development

```bash
cd app
npm install          # also vendors MediaPipe wasm into public/vendor/
npm run dev          # dev server at http://localhost:5173
npm run lint         # ESLint (flat config)
npm run test         # Vitest, 54 tests
npm run build        # production build → dist/
npm run preview      # serve dist/ locally
npm run setup:models # re-download the pose model if missing
```

The MediaPipe wasm runtime and the `pose_landmarker_lite.task` model are vendored under `public/` — **the app never touches a CDN**, and works fully offline (bar the first browser load of the page itself).

## 7. Conventions worth knowing before contributing

1. **Refs for frame-rate data, state for UI cadence.** Anything produced per camera frame goes into a ref inside the `onFrame` callback; React state updates happen at 10–30 Hz, throttled in the rAF loops.
2. **React hooks v7 rules are enforced.** No ref writes during render — sync refs via `useEffect`. The `ScoreContext`'s `windowsRef` in FlowScreen is the worked example.
3. **The protocol order is sacred.** If you change `ANGLE_KEYS` in `rig.js`, you change what the firmware receives; the two must move together ([PROTOCOL.md](PROTOCOL.md)).
4. **Every screen starts and stops its own camera** (`usePoseStream` in the screen component). Mount = start, unmount = stop. Currently no screen keeps camera state across navigation.
5. **No new dependencies without a fight.** The whole app is React + MediaPipe + Web Serial + Web Audio.

## 8. Extending

- **Add an expression**: append to `EXPRESSIONS` in `expressions.js` — `ranges`, `target`, `genericHint`, `lore`. It appears in LEARN and in STUDIO's preset chips automatically. `routines.test.js` will validate any routine that references it.
- **Add a routine**: append to `ROUTINES` in `routines.js` — patterns (16 steps), `timeline` (ascending, gapless, expressions referenced by id). It appears in FLOW's select screen and in RECALL's tabs automatically.
- **Add a mode**: new screen component, new entry in `App.jsx`'s switch, new card in `MainScreen`'s `MODES`.

*Next:* [`CALIBRATION.md`](CALIBRATION.md) — making the numbers match the body.
