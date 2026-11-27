# Human Intelligence: The Theme

*Why build a puppet that can only copy you? Because copying you is the hard part.*

---

## 1. The claim

Human intelligence is not one thing. It is a stack of smaller, older, cheaper tricks piled on top of each other for a few hundred million years, and almost all of them exist to solve one problem: **move a body through a world that will not sit still.**

Homunculus is that argument, built in hardware. It strips the stack down to six joints and asks what is left. The answer is the shortest list of ingredients we could find that still behaves like learning:

1. **Imitation** — a body that copies another body in real time.
2. **Practice with feedback** — a body that gets told *which joint* is wrong, and *which way*.
3. **Reward** — a loop that makes the right movement feel like something.
4. **Procedural memory** — a movement captured once, replayed forever without attention.

Everything else in this repository — the mirror mode, the per-joint hint chips, the combo meter, the studio's sequence recorder — is one of those four ingredients wearing an interface.

---

## 2. The nervous-system map

The architecture is a literal, physical analogy. Each subsystem in Homunculus plays the role of a structure in the human nervous system. This is not decoration; the data flow is mapped 1:1.

| Human | Homunculus | What it actually is |
|---|---|---|
| **Eyes → visual cortex** | Webcam + MediaPipe Pose Landmarker | 33 body landmarks, ten of which the rig consumes (33-drop to 10: the visual cortex compresses too) |
| **Association cortex** (`rig.js`) | Landmark triplets → six interior joint angles | Raw vision is useless to muscles; it must become *angle* — the body's native currency |
| **Prefrontal cortex (intent)** | The app's screens — you deciding what the body does | Planning, mode selection, sequencing |
| **Mirror neuron system** | MIRROR mode | Camera angles stream to the puppet ~25×/s; it copies you while you watch yourself copy it |
| **Corticospinal tract** | Web Serial, 115200 baud | The longest axon in the body, ASCII encoded: `90,88,45,120,10,170\n` |
| **Brainstem** | ESP32-S3-WROOM-1 | Parses commands, keeps the beat, supervises the cord below it, never sleeps |
| **Cerebellum (smoothing)** | Easing in `synth.js`+browser *and again* in firmware (`joints.cpp`) | Raw motor commands are jerky; the cerebellum damps them into intention. Two cerebella, one body |
| **Spinal cord + motor neurons** | PCA9685 over I²C @ 400 kHz | Sixteen efferent channels; six used. 50 Hz PWM is the firing rate of the motor unit |
| **Muscles** | Six hobby servos (2× arm, 2× elbow, 2× hip) | Agonist-only, single-joint — the puppet body is honest about its limits |
| **Proprioception** | Per-joint trims persisted in flash (NVS) | The body's self-model: joints drift, trims correct, nobody consciously notices |
| **Basal ganglia / habit loops** | STUDIO sequences + FLOW combos | Capture a movement once; replay it without attention; reward what repeats |
| **Hippocampus** | Leaderboards, saved sequences (localStorage) | What got rehearsed got remembered |
| **The faint reflex** | BOOT button → all servos released | The oldest escape in the book: when in doubt, go limp |

The mapping is also *load-bearing* in the code. When you read `firmware/src/joints.cpp` you find a `tick()` whose only job is exponential smoothing — the file calls itself the cerebellum because that is its entire functional role. When the app sends a pose line, it goes through `serialSendRef` — a single variable standing in for the corticospinal tract.

---

## 3. The four ingredients, examined

### 3.1 Imitation — the mirror system

In 1996, Giacomo Rizzolatti's lab in Parma found neurons in macaque premotor cortex that fired both when the monkey grasped a raisin **and when it watched a researcher grasp one** ([Gallese et al., 1996](https://doi.org/10.1016/S0166-2236(96)10027-3)). The claim — still contested in its strong forms, broadly accepted in weak ones — is that understanding another's action runs through your own motor system. You literally feel other people's movements, a little, in your muscles.

MIRROR mode is that experiment run in reverse. Your grasping is measured; the puppet's premotor "neurons" (six PWM channels) fire accordingly. What makes it uncanny is the **latency**: ~40 ms of camera + ~150 ms of smoothing + ~180 ms of easing puts the puppet's copy about a third of a second behind you. The human mirror system is faster, but not by much — cortical processing of visual motion is itself ~100 ms behind the world. The puppet's lag falls inside the perceptual window where a copy still feels *live*.

The mode's toggle — "mirror facing (your right = its left)" — is where imitation meets geometry: a body facing you is a mirror image, so your right shoulder drives its left. Babies figure this out by 14 months. The toggle defaults to `true`.

### 3.2 Deliberate practice — feedback that names the error

Anders Ericsson's work on expert performance (the research Malcolm Gladwell flattened into "10,000 hours") says the active ingredient is not hours but **deliberate practice**: rehearsal at the edge of ability with *immediate, specific feedback* ([Ericsson et al., 1993](https://doi.org/10.1037/0033-295X.100.3.363)).

LEARN mode implements that literally. When you hold "The Thinker" wrong, it does not say "wrong" — it says *which joint* is off and *which direction*: `hint-chip: "decrease your left elbow bend"`. The expression's `ranges` are scored by `scorePose()` per-criterion with a tolerance shoulder, so vision noise never produces cliff-edge feedback, and the three worst criteria surface as coaching. One second of sustained good form unlocks the next expression — the streak is the practice loop's metronome.

The expressions themselves are a vocabulary of human-cognition postures — The Thinker (deliberation), Eureka! (insight), Shrug (uncertainty made visible), Applause (social reinforcement), Salute (attention made ceremonial), Embrace, Skyward Reach, Stride (contralateral momentum). None of them is a dance move from any culture; they are the gestures a body makes *while thinking*, which is the theme.

### 3.3 Reward — why the combo meter exists

FLOW mode is a reward loop wearing a synthesizer. Posture windows ride an original WebAudio track (`synth.js` — kick, hat, snare, clap, bass, pluck; zero samples, zero licenses). Hold the posture through the window: **PERFECT** (+100 × combo). Enough of the window: **GOOD** (+50 × combo). Don't: **MISS**, combo resets, a 140 Hz sawtooth thud.

This is, roughly, the dopaminergic architecture of motor learning: phasic reward for better-than-expected performance, sustained firing for streaks, silence for misses — with the burst progressively *expecting* the reward as the skill consolidates. The combo multiplier (×1 → ×2 in +0.1 steps) is that expectation acquiring gain. Nobody who has played a rhythm game needs the neuroscience explained; the body already knows.

The puppet performs each window's target pose the instant it activates. It leads; you follow; both of you are scored (only you, strictly — it has an unfair advantage: no camera and no cerebellum of its own to argue with).

### 3.4 Procedural memory — the bike-riding circuit

STUDIO mode exists because declarative and procedural memory dissociate. You can lose the ability to describe how to ride a bicycle and keep the ability to ride it; the memory is stored where the movement is, not where the words are. H.M., the most famous patient in neuroscience, learned mirror-drawing faster every day while insisting he had never seen the task before ([Milner, 1962](https://doi.org/10.1126/science.138.3545.962)).

The studio's sequence recorder is that dissociation in miniature: pose the puppet, capture, capture, capture — then hit play and stop attending. The sequence loops without you. Export it as JSON and it survives even the browser: procedural memory, portable. (The sequences live in `localStorage` under the `hmc-sequences` key; the leaderboard under `hmc-leaderboard-<routine>` — check DevTools, it's all there.)

---

## 4. What the puppet cannot do (and why that matters)

Homunculus has no language, no world model, no goals of its own, and exactly zero degrees of freedom it did not borrow from a human first. It cannot *want* to wave. Every gesture in its repertoire was either:

- measured off a live human (MIRROR),
- defined by a human for a human to copy (LEARN, FLOW), or
- hand-posed by a human (STUDIO).

That is its thesis. Most "AI" demos hide the human inside the system — in the training set, in the RLHF feedback, in the prompt. Homunculus refuses to hide the human, and instead uses the human as the load-bearing wall. It is a machine intelligence that is *honestly* 100% human intelligence, piped through a servo.

The name is a double edge. The **cortical homunculus** (Penfield's little man, drawn across the motor cortex) is the grotesque map of how much brain your body owns: giant hands, giant lips, shriveled limbs. This puppet is the inverse — a homunculus with almost no cortex at all, borrowing yours. It is also the oldest sense of the word: the alchemist's tiny artificial human, the Golem, the thing you build to see what a person *is* by finding out what a person isn't.

---

## 5. Reading list

The theme is only as good as the science it leans on. The primary sources, in order of how much of this project they explain:

1. Rizzolatti & Craighero — *The mirror-neuron system* ([2004, Annu. Rev. Neurosci.](https://doi.org/10.1146/annurev.neuro.27.070203.144230)) — imitation as motor simulation.
2. Ericsson, Krampe & Tesch-Römer — *The role of deliberate practice in the acquisition of expert performance* ([1993, Psych. Review](https://doi.org/10.1037/0033-295X.100.3.363)) — why feedback quality beats hours.
3. Milner, Corkin & Teuber — H.M.'s mirror-drawing ([1962, Science](https://doi.org/10.1126/science.138.3545.962)) — procedural memory without recall.
4. Wolpert, Ghahramani & Jordan — *An internal model for sensorimotor integration* ([1995, Science](https://doi.org/10.1126/science.7569932)) — the cerebellum as a smoothing, predictive machine; the reason the firmware eases toward targets instead of stepping.
5. Penfield & Rasmussen — *The Cerebral Cortex of Man* (1950) — the homunculus itself.

---

*Next: how the theme is wired —* [`HARDWARE.md`](HARDWARE.md) · [`FIRMWARE.md`](FIRMWARE.md) · [`PROTOCOL.md`](PROTOCOL.md) · [`APP.md`](APP.md)
