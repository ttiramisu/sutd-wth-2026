// ============================================================
// HOMUNCULUS — MAIN SCREEN
// ============================================================
// The lobby of the control room. Six doors into the nervous system.

import { useEffect, useRef, useState } from 'react';
import PuppetSVG from '../puppet/PuppetSVG.jsx';
import { NEUTRAL_POSE, easePose } from '../rig.js';

const MODES = [
  { id: 'mirror', title: 'MIRROR', note: 'the puppet copies your body, live', tag: 'mirror system' },
  { id: 'learn', title: 'LEARN', note: 'practice the expression vocabulary', tag: 'deliberate practice' },
  { id: 'flow', title: 'FLOW', note: 'perform routines to a synth beat', tag: 'reward loop' },
  { id: 'studio', title: 'STUDIO', note: 'pose it, record it, replay it forever', tag: 'procedural memory' },
  { id: 'voice', title: 'VOICE', note: 'heard words become motor programs', tag: 'dorsal stream' },
  { id: 'leaderboard', title: 'RECALL', note: 'local high scores', tag: 'memory consolidation' },
  { id: 'options', title: 'OPTIONS', note: 'link, calibrate, tune the body', tag: 'proprioception' },
];

export default function MainScreen({ onNavigate }) {
  const [idlePose, setIdlePose] = useState(NEUTRAL_POSE);
  const poseRef = useRef(NEUTRAL_POSE);

  // Idle sway: the homunculus breathes while it waits — like
  // cerebellar default-mode output, mostly sine waves.
  useEffect(() => {
    let raf;
    let last = 0;
    const tick = (now) => {
      if (now - last >= 40) {
        last = now;
        const t = now / 1000;
        const target = {
          leftShoulder: 96 + 9 * Math.sin(t * 0.9),
          rightShoulder: 96 + 9 * Math.sin(t * 0.9 + 0.35),
          leftElbow: 118 + 16 * Math.sin(t * 0.65),
          rightElbow: 118 + 16 * Math.sin(t * 0.65 + 0.8),
          leftHip: 168 + 6 * Math.sin(t * 0.5),
          rightHip: 168 + 6 * Math.sin(t * 0.5 + 1.1),
        };
        poseRef.current = easePose(poseRef.current, target, 0.18);
        setIdlePose({ ...poseRef.current });
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, []);

  return (
    <main className="screen main-screen">
      <div className="hero">
        <div className="hero-copy">
          <p className="kicker">a study of human intelligence, in six joints</p>
          <h1 className="display-title">
            HOMUN<br />UNCULUS
          </h1>
          <p className="hero-sub">
            A marionette with a borrowed mind. Your camera is its eyes,
            the ESP32 is its brainstem, six servos are its muscles —
            and every move it makes, it learned from a human.
          </p>
          <nav className="mode-grid">
            {MODES.map((mode) => (
              <button
                key={mode.id}
                type="button"
                className="mode-card"
                onClick={() => onNavigate(mode.id)}
              >
                <span className="mode-title">{mode.title}</span>
                <span className="mode-note">{mode.note}</span>
                <span className="mode-tag">{mode.tag}</span>
              </button>
            ))}
          </nav>
        </div>
        <div className="hero-puppet" aria-hidden="true">
          <PuppetSVG pose={idlePose} label="Idle homunculus" />
          <p className="hero-caption">
            motor homunculus · 6 DOF · PCA9685 spinal cord
          </p>
        </div>
      </div>
    </main>
  );
}
