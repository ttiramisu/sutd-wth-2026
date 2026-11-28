// ============================================================
// HOMUNCULUS — SERIAL CONTEXT (the corticospinal tract, React side)
// ============================================================
// Wraps useWebSerial with the Homunculus protocol: pose streaming
// (throttled), single-joint nudges, trims, mirror flag, relax /
// neutral, and status parsing. Everything any screen needs to talk
// to the body comes from here: const serial = useSerial();

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { useWebSerial } from './useWebSerial.js';
import {
  buildPoseLine,
  buildSingleCommand,
  buildTrimCommand,
  buildMirrorCommand,
  buildRelaxCommand,
  buildNeutralCommand,
  buildStatusQuery,
  parseDeviceLine,
} from '../protocol.js';
import { CONFIG } from '../config.js';

const SerialContext = createContext(null);

export function SerialProvider({ children, baudRate = CONFIG.SERIAL_BAUD }) {
  const link = useWebSerial(baudRate);
  const [deviceInfo, setDeviceInfo] = useState(null);
  const lastPoseSentRef = useRef(0);

  // The underlying write primitive, extracted so the callbacks below
  // keep stable identities across provider re-renders.
  const { sendLine } = link;

  // Parse every inbound device line; keep the freshest status beam
  // available to the Options screen and device HUD. `subscribe` is a
  // stable callback, so this effect runs exactly once.
  const { subscribe } = link;
  useEffect(() => {
    const unsubscribe = subscribe((line) => {
      const parsed = parseDeviceLine(line);
      if (parsed.kind === 'status') setDeviceInfo(parsed);
    });
    return unsubscribe;
  }, [subscribe]);

  // Normalize the device on connect: fetch the status line so deviceInfo
  // actually populates (the device only emits it unprompted at boot), and
  // clear the firmware mirror flag — the app does its own L/R swapping in
  // software, so a leftover M1 from serial-terminal fiddling would cancel
  // it and the puppet would match instead of mirror.
  const { status: linkStatus } = link;
  useEffect(() => {
    if (linkStatus !== 'connected') return undefined;
    const t = setTimeout(() => {
      sendLine(buildStatusQuery());
      sendLine(buildMirrorCommand(false));
    }, 300);
    return () => clearTimeout(t);
  }, [linkStatus, sendLine]);

  // Throttled pose streaming: the vision loop runs at rAF speed, but
  // the tract only fires ~25 Hz max. Dropped frames are harmless —
  // the firmware eases toward whatever target arrives last.
  const sendPose = useCallback(
    (pose) => {
      const now = performance.now();
      if (now - lastPoseSentRef.current < CONFIG.SEND_INTERVAL_MS) return false;
      lastPoseSentRef.current = now;
      return sendLine(buildPoseLine(pose));
    },
    [sendLine],
  );

  const sendCommand = useCallback(
    (line) => sendLine(line),
    [sendLine],
  );

  const sendSingle = useCallback(
    (id, deg) => sendLine(buildSingleCommand(id, deg)),
    [sendLine],
  );

  const sendTrim = useCallback(
    (id, trim) => sendLine(buildTrimCommand(id, trim)),
    [sendLine],
  );

  const sendMirror = useCallback(
    (on) => sendLine(buildMirrorCommand(on)),
    [sendLine],
  );

  const relax = useCallback(() => sendLine(buildRelaxCommand()), [sendLine]);
  const neutral = useCallback(() => sendLine(buildNeutralCommand()), [sendLine]);
  const queryStatus = useCallback(
    () => sendLine(buildStatusQuery()),
    [sendLine],
  );

  const value = useMemo(
    () => ({
      ...link,
      deviceInfo,
      sendPose,
      sendCommand,
      sendSingle,
      sendTrim,
      sendMirror,
      relax,
      neutral,
      queryStatus,
    }),
    [
      link,
      deviceInfo,
      sendPose,
      sendCommand,
      sendSingle,
      sendTrim,
      sendMirror,
      relax,
      neutral,
      queryStatus,
    ],
  );

  return <SerialContext.Provider value={value}>{children}</SerialContext.Provider>;
}

export function useSerial() {
  const ctx = useContext(SerialContext);
  if (!ctx) throw new Error('useSerial must be used inside <SerialProvider>');
  return ctx;
}
