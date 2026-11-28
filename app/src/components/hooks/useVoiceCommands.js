// ============================================================
// HOOK: useVoiceCommands — the ears (and the auditory cortex)
// ============================================================
// Wraps the Web Speech API in a continuous, auto-restarting
// recognizer. Chrome/Edge only — same browser family as Web Serial,
// so the Chromium requirement carries. Chromium's recognition is
// cloud-assisted (see the privacy note on the VoiceScreen); the mic
// is only active while the screen that owns this hook is mounted
// and the user has pressed "start listening".
//
// Language changes while listening rebuild the recognizer from
// scratch: Chrome reads `rec.lang` only at start(), so a live
// switch needs a fresh instance. A generation counter guards
// against rapid flips (only the newest recognizer survives).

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
  const genRef = useRef(0);
  const onCommandRef = useRef(onCommand);

  // Hooks v7: refs sync via effects, never during render.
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

  // Detach every handler and stop. A recognizer without handlers
  // cannot resurrect itself, fire onend, or leak into the next one.
  const teardown = useCallback((rec) => {
    if (!rec) return;
    rec.onresult = null;
    rec.onerror = null;
    rec.onend = null;
    try {
      rec.stop();
    } catch {
      // already stopped
    }
  }, []);

  // Chromium stops the recognizer after each utterance (or a few
  // seconds of silence); restart it while the user wants the ears
  // open. An immediate start() can throw InvalidStateError while
  // the service is still winding down — and a failed start means
  // no further onend events, so without retries the ears die
  // silently while the status still says "listening".
  const buildRecognizer = useCallback(() => {
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    const rec = new SR();
    rec.continuous = true;
    rec.interimResults = true;
    rec.lang = langRef.current;

    rec.onresult = (event) => {
      if (recRef.current !== rec) return; // stale recognizer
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
      if (recRef.current !== rec) return; // stale recognizer
      const code = event?.error ?? 'unknown';
      if (code === 'no-speech' || code === 'aborted') {
        return; // normal in continuous mode; onend restarts
      }
      setError(code);
      setStatus('error');
      if (code === 'not-allowed' || code === 'service-not-allowed') {
        enabledRef.current = false;
      }
    };

    rec.onend = () => {
      if (recRef.current !== rec) return; // stale recognizer
      if (!enabledRef.current) {
        setStatus('idle');
        return;
      }
      const tryRestart = (attempt) => {
        if (!enabledRef.current || recRef.current !== rec) return;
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

    return rec;
  }, [handleFinal]);

  const stop = useCallback(() => {
    enabledRef.current = false;
    genRef.current += 1; // invalidate any pending spin-ups
    teardown(recRef.current);
    recRef.current = null;
    setInterim('');
    setStatus('idle');
  }, [teardown]);

  const start = useCallback(() => {
    if (!supported || enabledRef.current) return;
    enabledRef.current = true;
    setError(null);
    setInterim('');
    const rec = buildRecognizer();
    try {
      rec.start();
      recRef.current = rec;
      setStatus('listening');
    } catch (err) {
      enabledRef.current = false;
      teardown(rec);
      setError(err?.message ?? 'Could not start speech recognition.');
      setStatus('error');
    }
  }, [buildRecognizer, supported, teardown]);

  // Live language change: Chrome only reads rec.lang at start(), so
  // switching languages while listening needs a fresh recognizer.
  // Tear the old one down (handlers detached — it cannot resurrect),
  // let the audio device settle, then spin up in the new language.
  useEffect(() => {
    langRef.current = lang;
    if (!enabledRef.current) return;

    genRef.current += 1;
    const gen = genRef.current;
    teardown(recRef.current);
    recRef.current = null;
    setInterim('');

    const spinUp = (attempt) => {
      if (!enabledRef.current || genRef.current !== gen) return;
      const rec = buildRecognizer();
      try {
        rec.start();
        recRef.current = rec;
        setStatus('listening');
      } catch {
        teardown(rec);
        if (attempt < 8) {
          setTimeout(() => spinUp(attempt + 1), 300);
        } else {
          setError('Could not switch recognition language.');
          setStatus('error');
          enabledRef.current = false;
        }
      }
    };
    setTimeout(() => spinUp(0), 250);
  }, [buildRecognizer, lang, teardown]);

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
