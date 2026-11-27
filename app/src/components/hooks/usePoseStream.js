// ============================================================
// HOOK: usePoseStream — the eyes (and the visual cortex)
// ============================================================
// Runs MediaPipe's Pose Landmarker on a webcam feed and converts
// each frame into (a) ten named landmark points for drawing and
// (b) six rig angles for the puppet. The MediaPipe runtime and the
// .task model are vendored locally — no CDN, works offline.
//
// The heavy library is dynamically imported on first start so the
// main bundle boots fast; wasm + model load once per session.

import { useCallback, useMemo, useRef, useState } from 'react';
import {
  namedPointsFromLandmarks,
  anglesFromPoints,
  mirrorPoints,
} from '../rig.js';

const WASM_PATH = `${import.meta.env.BASE_URL}vendor/mediapipe/wasm`;
const MODEL_PATH = `${import.meta.env.BASE_URL}models/pose_landmarker_lite.task`;

export function usePoseStream() {
  const [status, setStatus] = useState('idle'); // idle|loading|running|error
  const [error, setError] = useState(null);

  const landmarkerRef = useRef(null);
  const streamRef = useRef(null);
  const videoRef = useRef(null);
  const rafRef = useRef(0);
  const runningRef = useRef(false);
  const lastVideoTimeRef = useRef(-1);
  const onFrameRef = useRef(null);
  const mirroredRef = useRef(true);
  const detectionErrorRef = useRef(false);

  const stop = useCallback(() => {
    runningRef.current = false;
    if (rafRef.current) cancelAnimationFrame(rafRef.current);
    rafRef.current = 0;
    if (streamRef.current) {
      for (const track of streamRef.current.getTracks()) track.stop();
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
      videoRef.current = null;
    }
    setStatus('idle');
  }, []);

  // video: a <video> element owned by the calling screen.
  // opts: { onFrame({ points, angles }), mirrored: bool }
  const start = useCallback(
    async (video, { onFrame, mirrored = true } = {}) => {
      if (runningRef.current) return;
      try {
        runningRef.current = true;
        onFrameRef.current = onFrame ?? null;
        mirroredRef.current = mirrored;
        lastVideoTimeRef.current = -1;
        setStatus('loading');
        setError(null);

        // 1) vision runtime (lazy so the app boots instantly)
        const { FilesetResolver, PoseLandmarker } = await import(
          '@mediapipe/tasks-vision'
        );
        const fileset = await FilesetResolver.forVisionTasks(WASM_PATH);

        const make = (delegate) =>
          PoseLandmarker.createFromOptions(fileset, {
            baseOptions: { modelAssetPath: MODEL_PATH, delegate },
            runningMode: 'VIDEO',
            numPoses: 1,
          });

        try {
          landmarkerRef.current = await make('GPU');
        } catch {
          // no WebGL / GPU blocked — the CPU delegate still runs in
          // real time for the lite model
          landmarkerRef.current = await make('CPU');
        }

        // 2) camera
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { width: 640, height: 480, facingMode: 'user' },
          audio: false,
        });
        streamRef.current = stream;
        videoRef.current = video;
        video.srcObject = stream;
        await video.play();

        // 3) per-frame loop, self-scheduling. The runningRef guard lets
        // stop() end the chain on the very next frame (no zombie loops).
        const step = () => {
          if (!runningRef.current) return;
          const currentVideo = videoRef.current;
          const landmarker = landmarkerRef.current;
          if (currentVideo && landmarker && currentVideo.readyState >= 2) {
            if (currentVideo.currentTime !== lastVideoTimeRef.current) {
              lastVideoTimeRef.current = currentVideo.currentTime;
              try {
                const result = landmarker.detectForVideo(
                  currentVideo,
                  performance.now(),
                );
                const landmarks = result?.landmarks?.[0] ?? null;
                let points = namedPointsFromLandmarks(landmarks);
                if (points && mirroredRef.current) {
                  points = mirrorPoints(points);
                }
                const angles = anglesFromPoints(points);
                if (onFrameRef.current) {
                  onFrameRef.current({ points, angles });
                }
                if (import.meta.env.DEV) {
                  window.__hmcFrames = (window.__hmcFrames || 0) + 1;
                }
              } catch (err) {
                // A persistent detectForVideo failure is a setup problem
                // (GPU delegate incompatibility, WebGL loss, …), not a
                // single-frame hiccup — surface it once so it is visible.
                if (!detectionErrorRef.current) {
                  detectionErrorRef.current = true;
                  console.error('[pose] detectForVideo failed:', err);
                }
              }
            }
          }
          rafRef.current = requestAnimationFrame(step);
        };

        setStatus('running');
        rafRef.current = requestAnimationFrame(step);
      } catch (err) {
        runningRef.current = false;
        const message =
          err?.name === 'NotAllowedError'
            ? 'Camera permission was denied. Allow camera access and try again.'
            : err?.message || 'Could not start pose tracking.';
        setError(message);
        setStatus('error');
        stop();
      }
    },
    [stop],
  );

  const setMirrored = useCallback((mirrored) => {
    mirroredRef.current = mirrored;
  }, []);

  // Stable identity unless status/error actually change — a new object
  // every render would re-trigger any effect keyed on `pose` and, in the
  // camera screens, call stop() right after start().
  return useMemo(
    () => ({ status, error, start, stop, setMirrored }),
    [status, error, start, stop, setMirrored],
  );
}
