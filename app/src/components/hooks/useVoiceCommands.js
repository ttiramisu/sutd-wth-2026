// ============================================================
// HOOK: useVoiceCommands — the ears (and the auditory cortex)
// ============================================================
// Wraps the Web Speech API in a continuous, auto-restarting
// recognizer. Chrome/Edge only — same browser family as Web Serial,
// so the Chromium requirement carries. Chromium's recognition is
// cloud-assisted (see the privacy note on the VoiceScreen); the mic
// is only active while the screen that owns this hook is mounted
// and the user has pressed "start listening".

import { useCallback, useEffect, useRef, useState } from 'react';
import { matchCommand } from '../voice.js';

const MAX_HEARD = 30;

export function useVoiceCommands({ lang = 'en-US', onCommand } = {}) {
  const [status, setStatus] = useState('idle'); // idle|listening|error
  const [error, setError] = useState(null);
  const [transcript, setTranscript] = useState('');
  const [interim, setInterim] = useState('');
  const [heard, setHeard] = useState([]);

  const supported =
    typeof window !== 'undefined' &&
    !!(window.SpeechRecognition || window.webkitSpeechRecognition);

  const recRef = useRef(null);
  const enabledRef = useRef(false);
  const langRef = useRef(lang);
  const onCommandRef = useRef(onCommand);

  // Hooks v7: refs sync via effects, never during render.
  useEffect(() => {
    langRef.current = lang;
  }, [lang]);
  useEffect(() => {
    onCommandRef.current = onCommand;
  }, [onCommand]);

  const handleFinal = useCallback((text) => {
    setTranscript(text);
    setInterim('');
    const command = matchCommand(text);
    setHeard((prev) => [
      ...prev.slice(-(MAX_HEARD - 1)),
      {
        text,
        command: command ? command.id : null,
        label: command ? command.label : null,
        ts: new Date().toLocaleTimeString(),
      },
    ]);
    if (command) onCommandRef.current?.(command, text);
  }, []);

  const stop = useCallback(() => {
    enabledRef.current = false;
    try {
      recRef.current?.stop();
    } catch {
      // already stopped
    }
    setInterim('');
    setStatus('idle');
  }, []);

  const start = useCallback(() => {
    if (!supported || enabledRef.current) return;
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    const rec = new SR();
    rec.continuous = true;
    rec.interimResults = true;
    rec.lang = langRef.current;

    rec.onresult = (event) => {
      let interimText = '';
      for (let i = event.resultIndex; i < event.results.length; i += 1) {
        const result = event.results[i];
        const text = result?.[0]?.transcript ?? '';
        if (result.isFinal) {
          handleFinal(text.trim());
        } else {
          interimText += text;
        }
      }
      setInterim(interimText.trim());
    };

    rec.onerror = (event) => {
      const code = event?.error ?? 'unknown';
      if (code === 'no-speech' || code === 'aborted') {
        return; // normal in continuous mode; onend restarts
      }
      setError(code);
      setStatus('error');
      if (code === 'not-allowed' || code === 'service-not-allowed') {
        enabledRef.current = false;
        setStatus('error');
      }
    };

    rec.onend = () => {
      // Chromium stops the recognizer after each utterance (or a few
      // seconds of silence); restart it while the user wants the ears
      // open. An immediate start() can throw InvalidStateError while
      // the service is still winding down — and a failed start means
      // no further onend events, so without retries the ears die
      // silently while the status still says "listening".
      if (!enabledRef.current) {
        setStatus('idle');
        return;
      }
      const tryRestart = (attempt) => {
        if (!enabledRef.current) return;
        try {
          rec.start();
        } catch {
          if (attempt < 12) {
            setTimeout(() => tryRestart(attempt + 1), 400);
          }
        }
      };
      tryRestart(0);
    };

    recRef.current = rec;
    enabledRef.current = true;
    setError(null);
    try {
      rec.start();
      setStatus('listening');
    } catch (err) {
      enabledRef.current = false;
      setError(err?.message ?? 'Could not start speech recognition.');
      setStatus('error');
    }
  }, [handleFinal, supported]);

  // Release the recognizer when the owning screen unmounts.
  useEffect(() => () => stop(), [stop]);

  return {
    supported,
    status,
    error,
    transcript,
    interim,
    heard,
    start,
    stop,
  };
}
