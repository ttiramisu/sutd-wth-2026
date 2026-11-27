// ============================================================
// HOMUNCULUS — LEARN MODE
// ============================================================
// Deliberate practice for the expression vocabulary. Hold the target
// posture; per-criterion feedback tells you which joint is wrong and
// which way; a one-second streak unlocks the next expression. The
// physical puppet demonstrates each posture on request — imitation
// runs in both directions.

import { useCallback, useEffect, useRef, useState } from 'react';
import TopBar from '../shared/TopBar.jsx';
import WebcamFeed from '../shared/WebcamFeed.jsx';
import PuppetSVG from '../puppet/PuppetSVG.jsx';
import { drawSkeleton } from '../shared/overlay.js';
import { usePoseStream } from '../hooks/usePoseStream.js';
import { useSerial } from '../hooks/SerialContext.jsx';
import { useSettings } from '../settings.js';
import { synth } from '../synth.js';
import { EXPRESSIONS, hintForCriterion } from '../expressions.js';
import { scorePose, isGoodForm } from '../scoring.js';
import { CONFIG } from '../config.js';

export default function LearnScreen({ onExit }) {
  const serial = useSerial();
  const { settings } = useSettings();
  const pose = usePoseStream();

  const videoRef = useRef(null);
  const canvasRef = useRef(null);

  const [index, setIndex] = useState(0);
  const expression = EXPRESSIONS[index];

  const [score, setScore] = useState({ overall: 0, criteria: {} });
  const [streak, setStreak] = useState(0);
  const streakRef = useRef(0);
  const [autoDemo, setAutoDemo] = useState(true);
  const autoDemoRef = useRef(autoDemo);
  const exprRef = useRef(expression);

  // Keep render-synced refs in step (hooks v7: no ref writes in render).
  useEffect(() => {
    autoDemoRef.current = autoDemo;
  }, [autoDemo]);
  useEffect(() => {
    exprRef.current = expression;
  }, [expression]);

  const onFrame = useCallback(
    ({ points, angles }) => {
      const current = exprRef.current;
      // score every frame; commit UI state ~10 Hz
      const result = scorePose(angles, current, points);
      const good = isGoodForm(result);
      streakRef.current = good ? streakRef.current + 1 : 0;
      setStreak(streakRef.current);

      const canvas = canvasRef.current;
      if (canvas) {
        const w = canvas.clientWidth;
        const h = canvas.clientHeight;
        if (w > 0 && h > 0) {
          if (canvas.width !== w) canvas.width = w;
          if (canvas.height !== h) canvas.height = h;
          if (settings.showSkeleton) {
            drawSkeleton(canvas.getContext('2d'), points, {
              width: w,
              height: h,
              dim: good,
            });
          } else {
            canvas.getContext('2d').clearRect(0, 0, w, h);
          }
        }
      }

      // hand the camera frame to React at a human pace
      if (Math.random() < 0.33) setScore(result);
    },
    [settings.showSkeleton],
  );

  const startCamera = useCallback(() => {
    if (videoRef.current) {
      pose.start(videoRef.current, {
        onFrame,
        mirrored: settings.mirroredCam,
      });
    }
  }, [onFrame, pose, settings.mirroredCam]);

  // Stop the camera when leaving the screen. Depend on the stable
  // `stop` callback — depending on `pose` would stop the camera on
  // every status change (loading → running kills it instantly).
  const stopPose = pose.stop;
  useEffect(() => () => stopPose(), [stopPose]);

  // Puppet demonstrates the current expression when it changes.
  const sendDemonstration = useCallback(
    (expr) => {
      serial.sendPose(expr.target);
    },
    [serial],
  );
  useEffect(() => {
    if (autoDemoRef.current && serial.status === 'connected') {
      sendDemonstration(expression);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [index, serial.status]);

  const goNext = useCallback(() => {
    setIndex((i) => (i + 1) % EXPRESSIONS.length);
    streakRef.current = 0;
    setStreak(0);
    synth.confirm();
  }, []);

  const unlocked = streak >= CONFIG.LEARN_STREAK_TO_ADVANCE;

  const hintEntries = Object.entries(score.criteria ?? {})
    .filter(([, c]) => c.score < 1)
    .sort((a, b) => a[1].score - b[1].score)
    .slice(0, 3);

  return (
    <main className="screen">
      <TopBar
        title="LEARN"
        tagline="deliberate practice · hold the pose, read the feedback"
        onBack={onExit}
      >
        <span className="pill">
          {index + 1}/{EXPRESSIONS.length} expressions
        </span>
      </TopBar>

      <div className="learn-grid">
        <aside className="panel expr-list">
          {EXPRESSIONS.map((expr, i) => (
            <button
              key={expr.id}
              type="button"
              className={`expr-item ${i === index ? 'active' : ''}`}
              onClick={() => {
                setIndex(i);
                streakRef.current = 0;
                setStreak(0);
              }}
            >
              <span className="expr-label">{expr.label}</span>
              <span className="expr-essence">{expr.essence}</span>
            </button>
          ))}
        </aside>

        <section className="panel camera-panel">
          <WebcamFeed videoRef={videoRef} canvasRef={canvasRef} mirrored={settings.mirroredCam}>
            <div className="ghost-overlay" aria-hidden="true">
              <PuppetSVG pose={expression.target} ghost label={`Target: ${expression.label}`} />
            </div>
            {pose.status !== 'running' && (
              <div className="cam-overlay-msg">
                {pose.status === 'loading' && <p>loading vision cortex…</p>}
                {pose.status === 'idle' && (
                  <>
                    <p>copy the ghost: hold {expression.label.toLowerCase()} for one second</p>
                    <button type="button" className="primary-btn" onClick={startCamera}>
                      start camera
                    </button>
                  </>
                )}
                {pose.status === 'error' && <p className="err">{pose.error}</p>}
              </div>
            )}
            {pose.status === 'running' && (
              <div className="streak-badge">
                <div
                  className="streak-fill"
                  style={{
                    width: `${Math.min(100, (streak / CONFIG.LEARN_STREAK_TO_ADVANCE) * 100)}%`,
                  }}
                />
                <span>
                  {unlocked ? 'locked in' : `hold ${Math.max(0, CONFIG.LEARN_STREAK_TO_ADVANCE - streak)}`}
                </span>
              </div>
            )}
          </WebcamFeed>
          <div className="hint-row">
            {pose.status === 'running' && hintEntries.length === 0 && (
              <span className="hint-chip good">form locked — hold it</span>
            )}
            {hintEntries.map(([key, c]) => {
              const hint = hintForCriterion(key, c.direction);
              return hint ? (
                <span key={key} className={`hint-chip ${c.score > 0.4 ? 'mid' : 'bad'}`}>
                  {hint}
                </span>
              ) : null;
            })}
          </div>
        </section>

        <aside className="panel expr-card">
          <h2>{expression.label}</h2>
          <p className="essence">{expression.essence}</p>
          <p className="lore">{expression.lore}</p>
          <p className="coach">{expression.genericHint}</p>
          <div className="score-gauge">
            <div
              className="score-fill"
              style={{ width: `${Math.round(score.overall * 100)}%` }}
            />
            <span>{Math.round(score.overall * 100)}% match</span>
          </div>
          <label className="toggle">
            <input
              type="checkbox"
              checked={autoDemo}
              onChange={(e) => setAutoDemo(e.target.checked)}
            />
            puppet demonstrates on change
          </label>
          <div className="btn-row">
            <button type="button" className="ghost-btn" onClick={() => sendDemonstration(expression)}>
              demonstrate on puppet
            </button>
            <button
              type="button"
              className="primary-btn"
              onClick={goNext}
              disabled={!unlocked}
              title={unlocked ? '' : 'hold the pose for ~1 second to unlock'}
            >
              next {unlocked ? '→' : '(locked)'}
            </button>
          </div>
        </aside>
      </div>
    </main>
  );
}
