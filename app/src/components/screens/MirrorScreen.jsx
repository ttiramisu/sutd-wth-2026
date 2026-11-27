// ============================================================
// HOMUNCULUS — MIRROR MODE
// ============================================================
// The purest expression of the theme: the puppet imitates the human
// in real time. Your joint angles (measured by the camera) stream to
// the servos ~25 times a second, eased twice — once by the screen
// puppet's "cerebellum", once by the firmware's. Imitation is how
// humans learn movement before they can speak; here it is the whole
// interface.

import { useCallback, useEffect, useRef, useState } from 'react';
import TopBar from '../shared/TopBar.jsx';
import WebcamFeed from '../shared/WebcamFeed.jsx';
import PuppetSVG from '../puppet/PuppetSVG.jsx';
import { drawSkeleton } from '../shared/overlay.js';
import { usePoseStream } from '../hooks/usePoseStream.js';
import { useSerial } from '../hooks/SerialContext.jsx';
import { useSettings } from '../settings.js';
import { CONFIG } from '../config.js';
import {
  ANGLE_KEYS,
  JOINTS,
  NEUTRAL_POSE,
  clampPose,
  easePose,
  swapLRPose,
} from '../rig.js';

export default function MirrorScreen({ onExit }) {
  const serial = useSerial();
  const { settings } = useSettings();
  const pose = usePoseStream();

  const videoRef = useRef(null);
  const canvasRef = useRef(null);

  // High-frequency vision data lives in refs (no re-render per frame).
  const measuredRef = useRef(null);
  const pointsRef = useRef(null);
  const frameTimesRef = useRef([]);

  // Interactive flags mirrored into refs for the rAF loop.
  const [swapLR, setSwapLR] = useState(settings.swapLR);
  const [sendToPuppet, setSendToPuppet] = useState(true);
  const [showSkeleton, setShowSkeleton] = useState(settings.showSkeleton);
  const swapRef = useRef(swapLR);
  const sendRef = useRef(sendToPuppet);
  const skeletonRef = useRef(showSkeleton);

  // Hooks v7: refs sync via effects, never during render.
  useEffect(() => {
    swapRef.current = swapLR;
  }, [swapLR]);
  useEffect(() => {
    sendRef.current = sendToPuppet;
  }, [sendToPuppet]);
  useEffect(() => {
    skeletonRef.current = showSkeleton;
  }, [showSkeleton]);

  // Throttled display state for React-rendered bits.
  const [displayPose, setDisplayPose] = useState(NEUTRAL_POSE);
  const [fps, setFps] = useState(0);

  const onFrame = useCallback(({ points, angles }) => {
    pointsRef.current = points;
    if (angles) measuredRef.current = angles;
    const now = performance.now();
    const times = frameTimesRef.current;
    times.push(now);
    while (times.length > 0 && now - times[0] > 1000) times.shift();
  }, []);

  const startCamera = useCallback(() => {
    if (videoRef.current) {
      pose.start(videoRef.current, {
        onFrame,
        mirrored: settings.mirroredCam,
      });
    }
  }, [onFrame, pose, settings.mirroredCam]);

  // Vision -> display -> serial pipeline.
  const serialSendRef = useRef(null);
  useEffect(() => {
    serialSendRef.current = serial.sendPose;
  }, [serial.sendPose]);
  useEffect(() => {
    let raf;
    let last = performance.now();
    let lastDraw = 0;
    let lastSend = 0;
    const smoothRef = { pose: { ...NEUTRAL_POSE } };

    const tick = (now) => {
      const measured = measuredRef.current;
      if (measured) {
        const target = clampPose(measured);
        const tau = Math.max(20, settings.smoothTauMs);
        const alpha = 1 - Math.exp(-(now - last) / tau);
        smoothRef.pose = easePose(smoothRef.pose, target, alpha);
        last = now;

        // draw skeleton at ~30 fps
        const canvas = canvasRef.current;
        if (canvas && now - lastDraw > 33) {
          lastDraw = now;
          const w = canvas.clientWidth;
          const h = canvas.clientHeight;
          if (w > 0 && h > 0) {
            if (canvas.width !== w) canvas.width = w;
            if (canvas.height !== h) canvas.height = h;
            if (skeletonRef.current) {
              drawSkeleton(canvas.getContext('2d'), pointsRef.current, {
                width: w,
                height: h,
              });
            } else {
              canvas.getContext('2d').clearRect(0, 0, w, h);
            }
          }
          setDisplayPose({ ...smoothRef.pose });
          setFps(frameTimesRef.current.length);
        }

        // fire down the corticospinal tract at most every SEND_INTERVAL
        if (sendRef.current && now - lastSend >= CONFIG.SEND_INTERVAL_MS) {
          lastSend = now;
          const toSend = swapRef.current
            ? swapLRPose(smoothRef.pose)
            : smoothRef.pose;
          serialSendRef.current?.(toSend);
        }
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [settings.smoothTauMs]);

  // Stop the camera when leaving the screen.
  useEffect(() => () => pose.stop(), [pose]);

  const anglesRow = ANGLE_KEYS.map((key, i) => (
    <span key={key} className="angle-chip">
      <em>{JOINTS[i].label}</em>
      {String(Math.round(displayPose[key])).padStart(3, '0')}°
    </span>
  ));

  return (
    <main className="screen">
      <TopBar title="MIRROR" tagline="mirror-system training · it copies you" onBack={onExit}>
        <span className={`pill ${pose.status === 'running' ? 'ok' : pose.status === 'error' ? 'bad' : ''}`}>
          eyes {pose.status}
        </span>
      </TopBar>

      <div className="mirror-grid">
        <section className="panel camera-panel">
          <WebcamFeed videoRef={videoRef} canvasRef={canvasRef} mirrored={settings.mirroredCam}>
            {pose.status !== 'running' && (
              <div className="cam-overlay-msg">
                {pose.status === 'loading' && <p>loading vision cortex…</p>}
                {pose.status === 'idle' && (
                  <>
                    <p>stand back so your whole body is in frame</p>
                    <button type="button" className="primary-btn" onClick={startCamera}>
                      start camera
                    </button>
                  </>
                )}
                {pose.status === 'error' && <p className="err">{pose.error}</p>}
              </div>
            )}
            {pose.status === 'running' && (
              <div className="fps-badge">{fps} fps</div>
            )}
          </WebcamFeed>
        </section>

        <section className="panel side-panel">
          <div className="puppet-window">
            <PuppetSVG pose={displayPose} label="Mirroring you" />
          </div>
          <div className="angle-row">{anglesRow}</div>
          <div className="toggle-stack">
            <label className="toggle">
              <input
                type="checkbox"
                checked={swapLR}
                onChange={(e) => setSwapLR(e.target.checked)}
              />
              mirror facing (your right = its left)
            </label>
            <label className="toggle">
              <input
                type="checkbox"
                checked={sendToPuppet}
                onChange={(e) => setSendToPuppet(e.target.checked)}
              />
              transmit to puppet
            </label>
            <label className="toggle">
              <input
                type="checkbox"
                checked={showSkeleton}
                onChange={(e) => setShowSkeleton(e.target.checked)}
              />
              skeleton overlay
            </label>
          </div>
          <div className="btn-row">
            <button type="button" className="ghost-btn" onClick={serial.relax}>
              relax (faint)
            </button>
            <button type="button" className="ghost-btn" onClick={serial.neutral}>
              neutral
            </button>
            {pose.status === 'running' ? (
              <button type="button" className="danger-btn" onClick={() => pose.stop()}>
                stop camera
              </button>
            ) : (
              <button type="button" className="primary-btn" onClick={startCamera} disabled={pose.status === 'loading'}>
                start camera
              </button>
            )}
          </div>
          <p className="footnote">
            Your joints are measured as interior angles (rig.js), eased at{' '}
            {settings.smoothTauMs} ms, then eased again on the ESP32 before the
            PCA9685 fires 50 Hz pulses. Two cerebella, one body.
          </p>
        </section>
      </div>
    </main>
  );
}
