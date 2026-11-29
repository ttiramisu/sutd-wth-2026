// ============================================================
// HOMUNCULUS — FLOW MODE
// ============================================================
// The reward loop. An original synthesized track plays; its timeline
// demands postures in time. Every window is judged PERFECT / GOOD /
// MISS; a combo multiplier compounds; the dopamine is implied.
// The puppet performs each window's pose as it activates — it leads,
// you follow, and the leaderboard remembers.

import { useCallback, useEffect, useRef, useState } from 'react';
import TopBar from '../shared/TopBar.jsx';
import WebcamFeed from '../shared/WebcamFeed.jsx';
import PuppetSVG from '../puppet/PuppetSVG.jsx';
import { drawSkeleton } from '../shared/overlay.js';
import { usePoseStream } from '../hooks/usePoseStream.js';
import { useSerial } from '../hooks/SerialContext.jsx';
import { useSettings } from '../settings.js';
import { synth } from '../synth.js';
import { getExpression } from '../expressions.js';
import { scorePose, isGoodForm } from '../scoring.js';
import { addScore } from '../storage.js';
import { CONFIG } from '../config.js';

const BLANK_WINDOW = () => ({ matched: 0, total: 0, judgement: null });

export default function FlowScreen({ routine, onExit, onDone }) {
  const serial = useSerial();
  const { settings } = useSettings();
  const pose = usePoseStream();

  const videoRef = useRef(null);
  const canvasRef = useRef(null);

  const [phase, setPhase] = useState('ready'); // ready|countdown|playing|done
  const [count, setCount] = useState(CONFIG.COUNTDOWN_SECONDS);
  const [hud, setHud] = useState({
    t: 0,
    score: 0,
    combo: 0,
    multiplier: 1,
    windowIdx: -1,
    accuracy: 0,
  });
  const [judgement, setJudgement] = useState(null);
  const [windows, setWindows] = useState(routine.timeline.map(BLANK_WINDOW));
  const [puppetPose, setPuppetPose] = useState(null);
  const [saved, setSaved] = useState(false);
  const [name, setName] = useState('');

  // high-frequency refs
  const measuredRef = useRef(null);
  const pointsRef = useRef(null);
  const windowsRef = useRef(windows);
  const activeIdxRef = useRef(-1);
  const comboRef = useRef(0);
  const scoreRef = useRef({ score: 0, combo: 0, maxCombo: 0 });
  const phaseRef = useRef(phase);
  const puppetPerformsRef = useRef(true);

  // Hooks v7: refs sync via effects, never during render.
  useEffect(() => {
    windowsRef.current = windows;
  }, [windows]);
  useEffect(() => {
    phaseRef.current = phase;
  }, [phase]);

  const finalRef = useRef(null);
  const [final, setFinal] = useState(null);

  const onFrame = useCallback(({ points, angles }) => {
    pointsRef.current = points;
    measuredRef.current = angles;
  }, []);

  const startCamera = useCallback(() => {
    if (videoRef.current) {
      pose.start(videoRef.current, { onFrame });
    }
  }, [onFrame, pose]);

  const finalizeWindow = useCallback((idx) => {
    if (idx < 0 || idx >= routine.timeline.length) return;
    const state = windowsRef.current[idx];
    const j = state.total === 0 ? 'miss' : state.matched / state.total;
    const judgementKind =
      j >= CONFIG.PERFECT_ACCURACY ? 'perfect' : j >= CONFIG.GOOD_ACCURACY ? 'good' : 'miss';

    let earned = 0;
    if (judgementKind !== 'miss') {
      comboRef.current += 1;
      const mult = Math.min(
        CONFIG.COMBO_MAX_MULTIPLIER,
        1 + comboRef.current * CONFIG.COMBO_STEP,
      );
      const base =
        judgementKind === 'perfect'
          ? CONFIG.POINTS_PERFECT
          : CONFIG.POINTS_GOOD;
      earned = Math.round(base * mult);
      scoreRef.current.score += earned;
      scoreRef.current.combo = comboRef.current;
      scoreRef.current.maxCombo = Math.max(
        scoreRef.current.maxCombo,
        comboRef.current,
      );
    } else {
      comboRef.current = 0;
      scoreRef.current.combo = 0;
      synth.miss();
    }

    setWindows((prev) => {
      const next = [...prev];
      next[idx] = { ...next[idx], judgement: judgementKind };
      return next;
    });
    setJudgement({ kind: judgementKind, points: earned, key: idx });
    setTimeout(() => setJudgement(null), CONFIG.JUDGEMENT_DISPLAY_MS);
  }, [routine.timeline.length]);

  const finish = useCallback(() => {
    if (phaseRef.current !== 'playing') return;
    finalizeWindow(activeIdxRef.current);
    activeIdxRef.current = -1;
    synth.stop();
    const totals = windowsRef.current.reduce(
      (acc, w) => {
        acc.matched += w.matched;
        acc.total += w.total;
        if (w.judgement === 'perfect') acc.perfects += 1;
        if (w.judgement === 'good') acc.goods += 1;
        if (w.judgement === 'miss') acc.misses += 1;
        return acc;
      },
      { matched: 0, total: 0, perfects: 0, goods: 0, misses: 0 },
    );
    const result = {
      score: scoreRef.current.score,
      maxCombo: scoreRef.current.maxCombo,
      accuracy: totals.total > 0 ? totals.matched / totals.total : 0,
      perfects: totals.perfects,
      goods: totals.goods,
      misses: totals.misses,
    };
    finalRef.current = result;
    setFinal(result);
    synth.countBeep(true);
    setPhase('done');
  }, [finalizeWindow]);

  // Game loop (playing phase only).
  useEffect(() => {
    if (phase !== 'playing') return undefined;
    let raf;
    let lastHudPush = 0;
    let lastWindowCommit = 0;
    const tick = (now) => {
      const t = Math.min(synth.elapsed(), routine.seconds);
      const timeline = routine.timeline;
      const idx = timeline.findIndex(
        (w) => t >= w.t && t < w.t + w.dur,
      );

      if (idx !== activeIdxRef.current) {
        finalizeWindow(activeIdxRef.current);
        activeIdxRef.current = idx;
        if (idx >= 0) {
          const expression = getExpression(timeline[idx].expression);
          if (expression) {
            setPuppetPose(expression.target);
            if (puppetPerformsRef.current) {
              serial.sendPose(expression.target);
            }
          }
        }
      }

      if (idx >= 0) {
        const measured = measuredRef.current;
        const points = pointsRef.current;
        if (measured) {
          const expression = getExpression(timeline[idx].expression);
          const result = scorePose(measured, expression, points);
          const good = isGoodForm(result);
          const next = [...windowsRef.current];
          const w = { ...next[idx] };
          w.total += 1;
          if (good) w.matched += 1;
          next[idx] = w;
          windowsRef.current = next;
          // Commit to React at UI cadence, not rAF cadence — the strip
          // only shows judgements, so a 60 Hz setWindows was pure churn.
          if (now - lastWindowCommit > 100) {
            lastWindowCommit = now;
            setWindows(next);
          }
        }
      }

      const canvas = canvasRef.current;
      if (canvas && canvas.clientWidth > 0) {
        const w = canvas.clientWidth;
        const h = canvas.clientHeight;
        if (canvas.width !== w) canvas.width = w;
        if (canvas.height !== h) canvas.height = h;
        if (settings.showSkeleton) {
          drawSkeleton(canvas.getContext('2d'), pointsRef.current, {
            width: w,
            height: h,
          });
        } else {
          canvas.getContext('2d').clearRect(0, 0, w, h);
        }
      }

      if (now - lastHudPush > 100) {
        lastHudPush = now;
        const totals = windowsRef.current.reduce(
          (acc, w) => {
            acc.m += w.matched;
            acc.t += w.total;
            return acc;
          },
          { m: 0, t: 0 },
        );
        setHud({
          t,
          score: scoreRef.current.score,
          combo: comboRef.current,
          multiplier: Math.min(
            CONFIG.COMBO_MAX_MULTIPLIER,
            1 + comboRef.current * CONFIG.COMBO_STEP,
          ),
          windowIdx: activeIdxRef.current,
          accuracy: totals.t > 0 ? totals.m / totals.t : 0,
        });
      }

      if (t >= routine.seconds) {
        finish();
        return;
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [
    phase,
    routine,
    finalizeWindow,
    finish,
    serial,
    settings.showSkeleton,
  ]);

  const beginCountdown = useCallback(async () => {
    await synth.ensureContext();
    synth.setVolume(settings.volume);
    setPhase('countdown');
    setCount(CONFIG.COUNTDOWN_SECONDS);
    synth.countBeep(false);
    for (let c = CONFIG.COUNTDOWN_SECONDS - 1; c > 0; c -= 1) {
      setCount(c);
      synth.countBeep(false);
      await new Promise((r) => setTimeout(r, 1000));
    }
    synth.countBeep(true);
    await new Promise((r) => setTimeout(r, 500));
    setCount(0);
    windowsRef.current = routine.timeline.map(BLANK_WINDOW);
    setWindows(windowsRef.current);
    comboRef.current = 0;
    scoreRef.current = { score: 0, combo: 0, maxCombo: 0 };
    activeIdxRef.current = -1;
    setPhase('playing');
    synth.start(routine, finish);
  }, [routine, finish, settings.volume]);

  // Stop the camera when leaving the screen. Depend on the stable
  // `stop` callback — depending on `pose` would stop the camera on
  // every status change (loading → running kills it instantly).
  const stopPose = pose.stop;
  useEffect(() => () => stopPose(), [stopPose]);

  const saveScore = () => {
    if (!final || saved) return;
    addScore(routine.id, { ...final, name });
    setSaved(true);
  };

  const restart = () => {
    setFinal(null);
    finalRef.current = null;
    setSaved(false);
    setName('');
    setJudgement(null);
    setPuppetPose(null);
    setWindows(routine.timeline.map(BLANK_WINDOW));
    setPhase('ready');
  };

  const activeWindow =
    hud.windowIdx >= 0 ? routine.timeline[hud.windowIdx] : null;
  const nextWindow =
    routine.timeline.find((w) => w.t > hud.t) ?? null;

  return (
    <main className="screen" style={{ minHeight: '100vh', padding: '10px', background: '#0a0e17' }}>
      <div style={{ color: '#00ff88', fontSize: '14px', padding: '8px 0', fontFamily: 'monospace' }}>
        [DEBUG] FlowScreen rendering · phase={phase} · routine={routine?.title ?? 'null'} · camera={pose.status}
      </div>
      <TopBar title={`FLOW · ${routine.title}`} tagline={routine.subtitle} onBack={onExit}>
        <span className="pill">
          {routine.bpm} bpm · {routine.difficulty}
        </span>
      </TopBar>

      <div className="flow-grid">
        <section className="panel camera-panel">
          <WebcamFeed videoRef={videoRef} canvasRef={canvasRef} mirrored={settings.mirroredCam}>
            {activeWindow && phase === 'playing' && (
              <div className="flow-ghost" aria-hidden="true">
                <PuppetSVG
                  pose={getExpression(activeWindow.expression)?.target ?? undefined}
                  ghost
                  label="Target posture"
                />
              </div>
            )}
            {phase === 'playing' && activeWindow && (
              <div className="flow-caption">
                {getExpression(activeWindow.expression)?.label}
              </div>
            )}
            {judgement && (
              <div className={`judgement ${judgement.kind}`} key={judgement.key}>
                {judgement.kind === 'perfect'
                  ? 'PERFECT'
                  : judgement.kind === 'good'
                    ? 'GOOD'
                    : 'MISS'}
                {judgement.points > 0 && <span>+{judgement.points}</span>}
              </div>
            )}
            {phase === 'ready' && (
              <div className="cam-overlay-msg" style={{ pointerEvents: 'auto', zIndex: 10 }}>
                <p>ready to flow · {routine.title}</p>
                {pose.status === 'running' ? (
                  <>
                    <p>hold each posture while its window is lit</p>
                    <button type="button" className="primary-btn" onClick={beginCountdown} style={{ pointerEvents: 'auto' }}>
                      begin routine
                    </button>
                  </>
                ) : (
                  <>
                    <p>the eyes must be open before the body performs</p>
                    <button
                      type="button"
                      className="primary-btn"
                      onClick={startCamera}
                      disabled={pose.status === 'loading'}
                      style={{ pointerEvents: 'auto', opacity: 1 }}
                    >
                      {pose.status === 'loading' ? 'loading cortex…' : 'start camera'}
                    </button>
                    {pose.status === 'error' && <p className="err">{pose.error}</p>}
                  </>
                )}
              </div>
            )}
            {phase === 'countdown' && (
              <div className="countdown">{count > 0 ? count : 'GO'}</div>
            )}
          </WebcamFeed>
          <div className="timeline-strip">
            {routine.timeline.map((w, i) => (
              <span
                key={i}
                className={`tl-seg ${
                  windows[i]?.judgement ?? (i === hud.windowIdx ? 'active' : 'pending')
                }`}
                style={{ flexGrow: w.dur }}
                title={`${getExpression(w.expression)?.label} @ ${w.t.toFixed(1)}s`}
              />
            ))}
          </div>
        </section>

        <section className="panel side-panel">
          <div className="hud">
            <div className="score-big">{hud.score}</div>
            <div className="hud-row">
              <span>
                combo ×{hud.multiplier.toFixed(1)} <em>({hud.combo})</em>
              </span>
              <span>acc {Math.round(hud.accuracy * 100)}%</span>
            </div>
            <div className="progress-track">
              <div
                className="progress-fill"
                style={{
                  width: `${Math.min(100, (hud.t / routine.seconds) * 100)}%`,
                }}
              />
            </div>
            <p className="hud-time">
              {hud.t.toFixed(1)}s / {routine.seconds}s
            </p>
            {nextWindow && phase === 'playing' && (
              <p className="next-move">
                next: {getExpression(nextWindow.expression)?.label}
              </p>
            )}
          </div>

          {puppetPose && (
            <div className="puppet-window small">
              <PuppetSVG pose={puppetPose} label="Puppet performing" />
            </div>
          )}

          <label className="toggle">
            <input
              type="checkbox"
              defaultChecked
              onChange={(e) => {
                puppetPerformsRef.current = e.target.checked;
              }}
            />
            puppet performs with you
          </label>
        </section>
      </div>

      {phase === 'done' && final && (
        <div className="modal-backdrop">
          <div className="modal end-modal">
            <h2>routine complete</h2>
            <p className="end-score">{final.score}</p>
            <dl className="end-stats">
              <div>
                <dt>accuracy</dt>
                <dd>{Math.round(final.accuracy * 100)}%</dd>
              </div>
              <div>
                <dt>max combo</dt>
                <dd>{final.maxCombo}</dd>
              </div>
              <div>
                <dt>perfect / good / miss</dt>
                <dd>
                  {final.perfects} / {final.goods} / {final.misses}
                </dd>
              </div>
            </dl>
            {!saved ? (
              <div className="end-save">
                <input
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="your name"
                  maxLength={12}
                />
                <button type="button" className="primary-btn" onClick={saveScore}>
                  keep this memory
                </button>
              </div>
            ) : (
              <p className="saved-note">inscribed in local memory</p>
            )}
            <div className="btn-row">
              <button type="button" className="ghost-btn" onClick={restart}>
                again
              </button>
              <button type="button" className="ghost-btn" onClick={onExit}>
                leave
              </button>
              <button type="button" className="primary-btn" onClick={onDone}>
                leaderboard
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
