// ============================================================
// HOMUNCULUS — VOICE MODE
// ============================================================
// The dorsal stream: heard words become motor programs. Say "do
// some wushu" and the puppet runs its Taiji Quan form — on screen
// and, if the body is plugged in, in the muscles. The mic lives
// only on this screen: mount = eligible, unmount = silent.

import { useCallback, useEffect, useRef } from 'react';
import TopBar from '../shared/TopBar.jsx';
import PuppetSVG from '../puppet/PuppetSVG.jsx';
import { useSerial } from '../hooks/SerialContext.jsx';
import { useVoiceCommands } from '../hooks/useVoiceCommands.js';
import { usePerformancePlayer } from '../hooks/usePerformancePlayer.js';
import { useSettings } from '../settings.js';
import { synth } from '../synth.js';
import { COMMANDS } from '../voice.js';
import {
  PERFORMANCES,
  getPerformance,
  performanceDuration,
} from '../performances.js';
import { EXPRESSIONS } from '../expressions.js';
import { NEUTRAL_POSE } from '../rig.js';

const NEUTRAL_PROGRAM = {
  name: 'center',
  subtitle: 'homing',
  steps: [{ label: 'center', dur: 900, pose: NEUTRAL_POSE }],
};

function expressionProgram(expression) {
  return {
    name: expression.label,
    subtitle: expression.essence,
    steps: [
      { label: expression.label.toLowerCase(), dur: 1200, pose: expression.target },
    ],
  };
}

export default function VoiceScreen({ onExit }) {
  const serial = useSerial();
  const { settings, update } = useSettings();

  const sendPose = useCallback(
    (pose) => {
      serial.sendPose(pose);
    },
    [serial],
  );

  const player = usePerformancePlayer(sendPose);

  const handleCommand = useCallback(
    (command) => {
      switch (command.action.type) {
        case 'performance': {
          const perf = getPerformance(command.action.id);
          if (perf) {
            player.play(perf);
            synth.confirm();
          }
          break;
        }
        case 'expression': {
          const expression = EXPRESSIONS.find(
            (e) => e.id === command.action.id,
          );
          if (expression) {
            player.play(expressionProgram(expression));
            synth.confirm();
          }
          break;
        }
        case 'relax':
          player.stop();
          serial.relax();
          synth.miss();
          break;
        case 'neutral':
          player.play(NEUTRAL_PROGRAM);
          serial.neutral();
          synth.confirm();
          break;
        case 'stop':
          player.stop();
          synth.miss();
          break;
        default:
          break;
      }
    },
    [player, serial],
  );

  const voice = useVoiceCommands({
    lang: settings.voiceLang,
    onCommand: handleCommand,
  });

  // A soft chime when a performance completes on its own.
  const lastCompleted = useRef(null);
  useEffect(() => {
    if (
      player.completedName &&
      player.completedName !== lastCompleted.current
    ) {
      lastCompleted.current = player.completedName;
      synth.confirm();
    }
  }, [player.completedName]);

  const listening = voice.status === 'listening';

  return (
    <main className="screen">
      <TopBar
        title="VOICE"
        tagline="dorsal stream · heard words become motor programs"
        onBack={onExit}
      >
        <span
          className={`pill ${listening ? 'ok' : voice.status === 'error' ? 'bad' : ''}`}
        >
          {listening ? 'listening' : voice.status === 'error' ? 'mic error' : 'mic idle'}
        </span>
      </TopBar>

      <div className="voice-grid">
        <section className="panel voice-mic-panel">
          {!voice.supported ? (
            <p className="opt-dim">
              This browser has no speech recognition. Use Chrome or Edge.
            </p>
          ) : (
            <>
              <div className="btn-row">
                {listening ? (
                  <button
                    type="button"
                    className="danger-btn"
                    onClick={voice.stop}
                  >
                    stop listening
                  </button>
                ) : (
                  <button
                    type="button"
                    className="primary-btn"
                    onClick={voice.start}
                  >
                    start listening
                  </button>
                )}
                <select
                  className="lang-select"
                  value={settings.voiceLang}
                  onChange={(e) => update({ voiceLang: e.target.value })}
                  title="Recognition language"
                >
                  <option value="en-US">en-US</option>
                  <option value="en-GB">en-GB</option>
                  <option value="zh-CN">zh-CN</option>
                  <option value="ms-MY">ms-MY</option>
                  <option value="ta-IN">ta-IN</option>
                </select>
              </div>
              {voice.status === 'error' && (
                <p className="err">{voice.error}</p>
              )}
              <div className="transcript-display">
                {voice.transcript ? (
                  <p className="final">&ldquo;{voice.transcript}&rdquo;</p>
                ) : (
                  <p className="opt-dim">
                    {listening
                      ? 'say a command — e.g. “do some wushu”'
                      : 'the ears are closed'}
                  </p>
                )}
                {voice.interim && (
                  <p className="transcript-interim">{voice.interim}…</p>
                )}
              </div>
              <div className="heard-list">
                {voice.heard.length === 0 && (
                  <p className="opt-dim">nothing heard yet</p>
                )}
                {voice.heard
                  .slice()
                  .reverse()
                  .map((h, i) => (
                    <div className="heard-row" key={`${h.ts}-${i}`}>
                      <span className="heard-text">{h.text}</span>
                      <span className={h.command ? 'heard-cmd' : 'heard-none'}>
                        {h.label ?? '—'}
                      </span>
                    </div>
                  ))}
              </div>
            </>
          )}
        </section>

        <section className="panel voice-stage-panel">
          {player.info ? (
            <div className="perf-card">
              <div className="perf-head">
                <h3>{player.info.name}</h3>
                <span>
                  {player.info.stepIndex + 1}/{player.info.totalSteps}
                </span>
              </div>
              <p className="perf-label">{player.info.label}</p>
              <div className="progress-track">
                <div
                  className="progress-fill"
                  style={{
                    width: `${Math.round(
                      ((player.info.stepIndex + 1) /
                        player.info.totalSteps) *
                        100,
                    )}%`,
                  }}
                />
              </div>
            </div>
          ) : (
            <div className="perf-card">
              <p className="opt-dim">
                nothing on stage — say a command to begin
              </p>
            </div>
          )}
          <div className="puppet-window">
            <PuppetSVG
              pose={player.displayPose}
              label="Voice-commanded puppet"
            />
          </div>
          <div className="btn-row">
            <button type="button" className="ghost-btn" onClick={() => player.play(PERFORMANCES['taiji-quan'])}>
              wushu
            </button>
            <button type="button" className="ghost-btn" onClick={() => player.play(PERFORMANCES.greeting)}>
              greeting
            </button>
            <button type="button" className="danger-btn" onClick={player.stop}>
              stop
            </button>
          </div>
          <p className="footnote">
            {serial.status === 'connected'
              ? 'spinal link live — commands reach the muscles'
              : 'screen-only: connect the puppet (Options) and commands drive the servos too'}
          </p>
        </section>

        <section className="panel voice-command-panel">
          <h3>say one of these</h3>
          {COMMANDS.map((command) => (
            <div className="command-card" key={command.id}>
              <span className="command-phrase">{command.label}</span>
              <span className="command-desc">
                {command.action.type === 'performance'
                  ? `runs ${command.action.id}`
                  : command.action.type === 'expression'
                    ? `strikes the ${command.action.id} pose`
                    : command.action.type}
              </span>
            </div>
          ))}
          <h4>programs on file</h4>
          {Object.values(PERFORMANCES).map((perf) => (
            <div className="command-card" key={perf.id}>
              <span className="command-phrase">{perf.name}</span>
              <span className="command-desc">
                {perf.steps.length} moves ·{' '}
                {(performanceDuration(perf) / 1000).toFixed(0)} s
              </span>
            </div>
          ))}
          <p className="footnote">
            Chromium&rsquo;s speech recognition is cloud-assisted — the
            transcript leaves this machine. Nothing else does.
          </p>
        </section>
      </div>
    </main>
  );
}
