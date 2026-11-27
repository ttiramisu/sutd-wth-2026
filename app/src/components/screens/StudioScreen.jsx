// ============================================================
// HOMUNCULUS — STUDIO MODE
// ============================================================
// Procedural memory in the raw: pose the puppet joint by joint,
// capture a sequence of key poses, replay it forever. The same
// circuit that lets you ride a bike without thinking about it —
// except here you can also export it as JSON.

import { useCallback, useEffect, useRef, useState } from 'react';
import TopBar from '../shared/TopBar.jsx';
import PuppetSVG from '../puppet/PuppetSVG.jsx';
import { useSerial } from '../hooks/SerialContext.jsx';
import { NEUTRAL_POSE, JOINTS, clampPose, easePose } from '../rig.js';
import { EXPRESSIONS } from '../expressions.js';
import {
  loadSequences,
  putSequence,
  deleteSequence,
} from '../storage.js';

const DEFAULT_STEP_MS = 600;

export default function StudioScreen({ onExit }) {
  const serial = useSerial();

  const [pose, setPose] = useState(NEUTRAL_POSE);
  const [sendLive, setSendLive] = useState(true);
  const [seqName, setSeqName] = useState('untitled');
  const [steps, setSteps] = useState([]);
  const [sequences, setSequences] = useState(() => loadSequences());
  const [playing, setPlaying] = useState(false);
  const [loop, setLoop] = useState(false);

  const poseRef = useRef(pose);
  const sendLiveRef = useRef(sendLive);
  const loopRef = useRef(loop);

  // Hooks v7: refs sync via effects, never during render.
  useEffect(() => {
    poseRef.current = pose;
  }, [pose]);
  useEffect(() => {
    sendLiveRef.current = sendLive;
  }, [sendLive]);
  useEffect(() => {
    loopRef.current = loop;
  }, [loop]);

  const applyPose = useCallback(
    (next) => {
      const clamped = clampPose(next);
      setPose(clamped);
      if (sendLiveRef.current) serial.sendPose(clamped);
    },
    [serial],
  );

  // Sequence playback engine: rAF easing between steps.
  useEffect(() => {
    if (!playing || steps.length === 0) return undefined;
    let raf;
    let stepIdx = 0;
    let stepStart = performance.now();
    let current = { ...poseRef.current };

    const sendStep = (idx) => {
      const step = steps[idx];
      if (step && sendLiveRef.current) serial.sendPose(step.pose);
    };

    sendStep(0);

    const tick = (now) => {
      const step = steps[stepIdx];
      if (!step) {
        if (loopRef.current) {
          stepIdx = 0;
          stepStart = now;
          sendStep(0);
        } else {
          setPlaying(false);
          return;
        }
      } else {
        const dur = step.dur ?? DEFAULT_STEP_MS;
        const t = Math.min(1, (now - stepStart) / dur);
        current = easePose(current, step.pose, 1 - Math.exp(-60 / 90));
        setPose({ ...clampPose(current) });
        if (t >= 1) {
          stepIdx += 1;
          stepStart = now;
          sendStep(stepIdx);
          if (stepIdx >= steps.length && !loopRef.current) {
            setPlaying(false);
            return;
          }
        }
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [playing, steps, serial]);

  const capture = useCallback(() => {
    setSteps((prev) => [...prev, { pose: { ...poseRef.current }, dur: DEFAULT_STEP_MS }]);
  }, []);

  const removeStep = (i) =>
    setSteps((prev) => prev.filter((_, idx) => idx !== i));

  const stepDur = (i, dur) =>
    setSteps((prev) =>
      prev.map((s, idx) => (idx === i ? { ...s, dur } : s)),
    );

  const save = () => {
    putSequence(seqName, steps);
    setSequences(loadSequences());
  };

  const load = (name) => {
    const seq = loadSequences()[name];
    if (seq) {
      setSeqName(name);
      setSteps(seq);
      setPlaying(false);
    }
  };

  const remove = (name) => {
    deleteSequence(name);
    setSequences(loadSequences());
  };

  const exportJson = () => {
    const blob = new Blob([JSON.stringify({ name: seqName, steps }, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${seqName.replace(/\W+/g, '_')}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const importJson = (event) => {
    const file = event.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const data = JSON.parse(String(reader.result));
        if (Array.isArray(data.steps)) {
          setSeqName(String(data.name ?? 'imported'));
          setSteps(data.steps.map((s) => ({ pose: clampPose(s.pose), dur: s.dur ?? DEFAULT_STEP_MS })));
        }
      } catch {
        // not a sequence file; ignore
      }
    };
    reader.readAsText(file);
  };

  return (
    <main className="screen">
      <TopBar title="STUDIO" tagline="procedural memory · pose it, record it, loop it" onBack={onExit} />

      <div className="studio-grid">
        <section className="panel studio-puppet-panel">
          <div className="puppet-window">
            <PuppetSVG pose={pose} label="Studio puppet" />
          </div>
          <div className="btn-row">
            <button type="button" className="ghost-btn" onClick={serial.neutral}>
              center
            </button>
            <button type="button" className="ghost-btn" onClick={serial.relax}>
              relax
            </button>
          </div>
          <div className="preset-stack">
            <h3>presets</h3>
            <div className="btn-row wrap">
              <button type="button" className="chip-btn" onClick={() => applyPose(NEUTRAL_POSE)}>
                neutral
              </button>
              {EXPRESSIONS.map((expr) => (
                <button
                  key={expr.id}
                  type="button"
                  className="chip-btn"
                  onClick={() => applyPose(expr.target)}
                >
                  {expr.label}
                </button>
              ))}
            </div>
          </div>
        </section>

        <section className="panel joint-panel">
          <h3>joints</h3>
          <div className="joint-slider-stack">
            {JOINTS.map((joint) => (
              <label key={joint.key} className="joint-slider">
                <span className="joint-name">{joint.label}</span>
                <input
                  type="range"
                  min="0"
                  max="180"
                  step="1"
                  value={pose[joint.key]}
                  onChange={(e) =>
                    applyPose({ ...poseRef.current, [joint.key]: Number(e.target.value) })
                  }
                />
                <span className="joint-value">{pose[joint.key]}°</span>
                <span className="joint-id">ch{joint.channel}</span>
              </label>
            ))}
          </div>
          <label className="toggle">
            <input
              type="checkbox"
              checked={sendLive}
              onChange={(e) => setSendLive(e.target.checked)}
            />
            transmit live to puppet
          </label>
        </section>

        <section className="panel sequence-panel">
          <h3>sequence</h3>
          <div className="seq-meta">
            <input
              value={seqName}
              onChange={(e) => setSeqName(e.target.value)}
              placeholder="sequence name"
              maxLength={24}
            />
            <button type="button" className="primary-btn" onClick={capture}>
              + capture pose
            </button>
          </div>
          <ol className="step-list">
            {steps.map((step, i) => (
              <li key={i} className="step-row">
                <span>#{i + 1}</span>
                <span className="step-pose">
                  {JOINTS.map((j) => `${j.label.split(' ')[0][0]}${step.pose[j.key]}°`).join(' ')}
                </span>
                <label>
                  <input
                    type="number"
                    min="100"
                    max="5000"
                    step="50"
                    value={step.dur}
                    onChange={(e) => stepDur(i, Number(e.target.value) || DEFAULT_STEP_MS)}
                  />
                  ms
                </label>
                <button type="button" className="ghost-btn" onClick={() => removeStep(i)}>
                  ×
                </button>
              </li>
            ))}
            {steps.length === 0 && (
              <li className="step-empty">no steps yet — pose the puppet, then capture</li>
            )}
          </ol>
          <div className="btn-row wrap">
            {playing ? (
              <button type="button" className="danger-btn" onClick={() => setPlaying(false)}>
                stop
              </button>
            ) : (
              <button
                type="button"
                className="primary-btn"
                disabled={steps.length === 0}
                onClick={() => setPlaying(true)}
              >
                play
              </button>
            )}
            <label className="toggle">
              <input
                type="checkbox"
                checked={loop}
                onChange={(e) => setLoop(e.target.checked)}
              />
              loop
            </label>
            <button type="button" className="ghost-btn" onClick={save} disabled={steps.length === 0}>
              save
            </button>
            <button type="button" className="ghost-btn" onClick={exportJson} disabled={steps.length === 0}>
              export
            </button>
            <label className="chip-btn file-btn">
              import
              <input type="file" accept="application/json" onChange={importJson} hidden />
            </label>
            {steps.length > 0 && (
              <button type="button" className="ghost-btn" onClick={() => setSteps([])}>
                clear
              </button>
            )}
          </div>
          {Object.keys(sequences).length > 0 && (
            <div className="saved-seqs">
              <h3>kept in local memory</h3>
              {Object.entries(sequences).map(([name, seq]) => (
                <div key={name} className="saved-seq-row">
                  <button type="button" className="chip-btn" onClick={() => load(name)}>
                    {name} ({seq.length})
                  </button>
                  <button type="button" className="ghost-btn" onClick={() => remove(name)}>
                    forget
                  </button>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </main>
  );
}
