// ============================================================
// HOOK: useWebSerial — the physical link to the brainstem
// ============================================================
// Owns the navigator.serial lifecycle: request, open, read, write,
// close. Inbound device lines are handed to every registered
// subscriber (SerialContext fans them out to the UI). Pose data is
// NOT interpreted here — that's rig.js's job; this hook only moves
// bytes. Requires a Chromium-family browser on a secure context
// (localhost counts).

import { useCallback, useEffect, useRef, useState } from 'react';

const MAX_LOG_LINES = 60;

export function useWebSerial(baudRate = 115200) {
  const [status, setStatus] = useState('disconnected');
  const [error, setError] = useState(null);
  const [log, setLog] = useState([]);

  const portRef = useRef(null);
  const writerRef = useRef(null);
  const keepReadingRef = useRef(false);
  const subscribersRef = useRef(new Set());

  const isSupported =
    typeof navigator !== 'undefined' && !!navigator.serial;

  const pushLog = useCallback((line) => {
    setLog((prev) => [...prev.slice(-(MAX_LOG_LINES - 1)), line]);
  }, []);

  // Subscribe to inbound device lines. Returns an unsubscribe fn.
  const subscribe = useCallback((cb) => {
    subscribersRef.current.add(cb);
    return () => subscribersRef.current.delete(cb);
  }, []);

  const dispatchLine = useCallback(
    (line) => {
      pushLog(line);
      for (const cb of subscribersRef.current) cb(line);
    },
    [pushLog],
  );

  const readLoop = useCallback(
    async (readable) => {
      const textDecoder = new TextDecoderStream();
      const streamClosed = readable.pipeTo(textDecoder.writable).catch(() => {});
      const reader = textDecoder.readable.getReader();
      let buffer = '';
      keepReadingRef.current = true;
      try {
        while (keepReadingRef.current) {
          const { value, done } = await reader.read();
          if (done) break;
          buffer += value;
          let nl;
          while ((nl = buffer.indexOf('\n')) >= 0) {
            const line = buffer.slice(0, nl).trim();
            buffer = buffer.slice(nl + 1);
            if (line) dispatchLine(line);
          }
        }
      } catch {
        // port vanished mid-read; disconnect() handles cleanup
      } finally {
        try {
          reader.releaseLock();
        } catch {
          // already released
        }
        try {
          await streamClosed;
        } catch {
          // pipe aborted
        }
      }
    },
    [dispatchLine],
  );

  const disconnect = useCallback(async () => {
    keepReadingRef.current = false;
    try {
      if (writerRef.current) {
        await writerRef.current.close().catch(() => {});
        writerRef.current = null;
      }
      if (portRef.current) {
        const port = portRef.current;
        portRef.current = null;
        await port.close().catch(() => {});
      }
    } finally {
      setStatus('disconnected');
    }
  }, []);

  const connect = useCallback(async () => {
    if (!isSupported || portRef.current) return;
    try {
      setStatus('connecting');
      setError(null);
      const port = await navigator.serial.requestPort();
      await port.open({ baudRate });
      portRef.current = port;

      const textEncoder = new TextEncoderStream();
      textEncoder.readable.pipeTo(port.writable).catch(() => {});
      writerRef.current = textEncoder.writable.getWriter();

      port.addEventListener('disconnect', () => {
        pushLog('# device unplugged');
        disconnect();
      });

      readLoop(port.readable);
      setStatus('connected');
    } catch (err) {
      const message = err?.message || 'Failed to open serial port.';
      setError(message);
      setStatus('error');
    }
  }, [baudRate, disconnect, isSupported, pushLog, readLoop]);

  const sendLine = useCallback(async (line) => {
    if (!writerRef.current) return false;
    try {
      await writerRef.current.write(line);
      return true;
    } catch {
      return false;
    }
  }, []);

  // Release the port if the provider unmounts mid-session.
  useEffect(
    () => () => {
      keepReadingRef.current = false;
      if (portRef.current) {
        portRef.current.close().catch(() => {});
        portRef.current = null;
      }
    },
    [],
  );

  return {
    isSupported,
    baudRate,
    status,
    error,
    log,
    connect,
    disconnect,
    sendLine,
    subscribe,
  };
}
