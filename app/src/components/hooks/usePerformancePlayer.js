// ============================================================
// HOOK: usePerformancePlayer — run a motor program
// ============================================================
// Plays a performance (performances.js) as eased keyframes: each
// step's pose is sent down the serial tract once, the on-screen
// body eases toward it every frame. Used by the VoiceScreen; the
// studio keeps its own editor-tied player.
//
// NOTE: the parameter is `perf`, NOT `performance` — shadowing the
// global clock object is the kind of bug that costs an afternoon.

import { useCallback, useEffect, useRef, useState } from 'react';
import { NEUTRAL_POSE, clampPose, easePose } from '../rig.js';

export function usePerformancePlayer(sendPose) {
  const [playing, setPlaying] = useState(false);
  const [info, setInfo] = useState(null);
  const [displayPose, setDisplayPose] = useState(NEUTRAL_POSE);
  const [completedName, setCompletedName] = useState(null);

  const rafRef = useRef(0);
  const playingRef = useRef(false);
  const sendPoseRef = useRef(sendPose);

  // Hooks v7: refs sync via effects, never during render.
  useEffect(() => {
    sendPoseRef.current = sendPose;
  }, [sendPose]);

  const stop = useCallback(() => {
    playingRef.current = false;
    if (rafRef.current) cancelAnimationFrame(rafRef.current);
    rafRef.current = 0;
    setPlaying(false);
  }, []);

  const play = useCallback(
    (perf) => {
      stop();
      const steps = perf?.steps ?? [];
      if (steps.length === 0) return;

      playingRef.current = true;
      setPlaying(true);
      setCompletedName(null);
      const report = (index) => ({
        name: perf.name ?? 'performance',
        subtitle: perf.subtitle ?? '',
        stepIndex: index,
        totalSteps: steps.length,
        label: steps[index].label ?? '',
      });
      setInfo(report(0));
      sendPoseRef.current?.(steps[0].pose);

      // Slow-form easing: continuous, never snapping.
      const TAU = 380;
      let idx = 0;
      let stepStart = performance.now();
      let last = stepStart;
      let current = { ...NEUTRAL_POSE };
      let lastDraw = 0;

      const tick = (now) => {
        if (!playingRef.current) return;
        const step = steps[idx];
        const dt = Math.max(1, now - last);
        last = now;
        current = easePose(current, step.pose, 1 - Math.exp(-dt / TAU));

        if (now - stepStart >= step.dur) {
          idx += 1;
          if (idx >= steps.length) {
            playingRef.current = false;
            setPlaying(false);
            setCompletedName(perf.name ?? 'performance');
            return;
          }
          stepStart = now;
          sendPoseRef.current?.(steps[idx].pose);
          setInfo(report(idx));
        }

        if (now - lastDraw > 33) {
          lastDraw = now;
          setDisplayPose({ ...clampPose(current) });
        }
        rafRef.current = requestAnimationFrame(tick);
      };
      rafRef.current = requestAnimationFrame(tick);
    },
    [stop],
  );

  // Release the loop when the owning screen unmounts.
  useEffect(() => () => stop(), [stop]);

  return { playing, info, displayPose, completedName, play, stop };
}
