// ============================================================
// HOMUNCULUS — OPTIONS (proprioception)
// ============================================================
// Where the body meets its self-model: link state, live serial
// console, per-joint trims (persisted on the device in NVS), and
// app-side preferences. The firmware-level M command is deliberately
// NOT exposed here — the app does its own L/R mirroring in software,
// and a device-side M would cancel it. (The app normalizes M off on
// connect; M remains a serial-terminal command for headless use.)

import { useEffect, useRef, useState } from 'react';
import TopBar from '../shared/TopBar.jsx';
import { useSerial } from '../hooks/SerialContext.jsx';
import { useSettings } from '../settings.js';
import { JOINTS } from '../rig.js';
import { synth } from '../synth.js';

// A drag across the trim slider fires dozens of change events; each
// un-debounced T command persists to flash on the device. Debounce.
const TRIM_DEBOUNCE_MS = 250;

export default function OptionsScreen({ onExit }) {
  const serial = useSerial();
  const { settings, update } = useSettings();
  const [trimDraft, setTrimDraft] = useState(() => {
    const t = {};
    for (const j of JOINTS) t[j.key] = 0;
    return t;
  });
  const trimTimersRef = useRef({});

  // Sync the local draft with the device's persisted trims whenever a
  // fresh status line arrives (the app auto-queries on connect). Adjust
  // state during render — the React pattern for props-derived state,
  // re-rendered before commit so there is no cascade.
  const [syncedInfo, setSyncedInfo] = useState(null);
  const info = serial.deviceInfo;
  if (info && info !== syncedInfo) {
    setSyncedInfo(info);
    if (Array.isArray(info.trims)) {
      setTrimDraft((prev) => {
        const next = { ...prev };
        JOINTS.forEach((j, i) => {
          const t = info.trims[i];
          if (Number.isFinite(t)) next[j.key] = t;
        });
        return next;
      });
    }
  }

  const sendTrimIfChanged = (joint, value) => {
    const parsed = Number(value);
    if (Number.isNaN(parsed)) return;
    setTrimDraft((prev) => ({ ...prev, [joint.key]: parsed }));
    // Debounce the flash write: send T once the slider settles.
    clearTimeout(trimTimersRef.current[joint.key]);
    trimTimersRef.current[joint.key] = setTimeout(() => {
      serial.sendTrim(joint.id, parsed);
    }, TRIM_DEBOUNCE_MS);
  };

  useEffect(
    () => () => {
      for (const t of Object.values(trimTimersRef.current)) clearTimeout(t);
    },
    [],
  );

  return (
    <main className="screen">
      <TopBar title="OPTIONS" tagline="proprioception · the body&apos;s self-model" onBack={onExit} />

      <div className="options-grid">
        <section className="panel">
          <h3>spinal link</h3>
          <p className="opt-note">
            Web Serial, {serial.baudRate} baud, line protocol. Connect the
            ESP32-S3 by USB, then open the port.
          </p>
          <div className="btn-row">
            {serial.status === 'connected' ? (
              <button type="button" className="danger-btn" onClick={serial.disconnect}>
                disconnect
              </button>
            ) : (
              <button
                type="button"
                className="primary-btn"
                onClick={serial.connect}
                disabled={serial.status === 'connecting' || !serial.isSupported}
              >
                {serial.isSupported ? 'connect puppet' : 'web serial unsupported'}
              </button>
            )}
            <button
              type="button"
              className="ghost-btn"
              onClick={serial.queryStatus}
              disabled={serial.status !== 'connected'}
            >
              query status
            </button>
          </div>
          {serial.deviceInfo ? (
            <dl className="device-info">
              <div>
                <dt>firmware</dt>
                <dd>{serial.deviceInfo.fw}</dd>
              </div>
              <div>
                <dt>joints</dt>
                <dd>{serial.deviceInfo.joints}</dd>
              </div>
              <div>
                <dt>pca9685</dt>
                <dd className={serial.deviceInfo.pca9685 === 'ok' ? 'ok-text' : 'bad-text'}>
                  {serial.deviceInfo.pca9685}
                </dd>
              </div>
              <div>
                <dt>mirror</dt>
                <dd>{String(serial.deviceInfo.mirror)}</dd>
              </div>
            </dl>
          ) : (
            <p className="opt-dim">no device status yet — connect and query.</p>
          )}
          <h4>live console</h4>
          <pre className="serial-console">
            {serial.log.length > 0 ? serial.log.join('\n') : '— silent —'}
          </pre>
        </section>

        <section className="panel">
          <h3>device calibration</h3>
          <p className="opt-note">
            Trims offset each joint&apos;s zero in degrees (−45..45), persisted
            in the ESP32&apos;s flash. Center = 90°.
          </p>
          <div className="trim-stack">
            {JOINTS.map((joint) => (
              <label key={joint.key} className="trim-row">
                <span className="joint-name">{joint.label}</span>
                <input
                  type="range"
                  min="-45"
                  max="45"
                  step="1"
                  value={trimDraft[joint.key]}
                  onChange={(e) => sendTrimIfChanged(joint, e.target.value)}
                />
                <span className="joint-value">{trimDraft[joint.key]}°</span>
                <span className="joint-id">T{joint.id}</span>
              </label>
            ))}
          </div>
          <div className="btn-row wrap">
            <button type="button" className="ghost-btn" onClick={serial.neutral}>
              center all (N)
            </button>
            <button type="button" className="ghost-btn" onClick={serial.relax}>
              relax all (R)
            </button>
          </div>
        </section>

        <section className="panel">
          <h3>control room</h3>
          <div className="toggle-stack">
            <label className="toggle">
              <input
                type="checkbox"
                checked={settings.swapLR}
                onChange={(e) => update({ swapLR: e.target.checked })}
              />
              mirror facing (your right drives its left)
            </label>
            <label className="toggle">
              <input
                type="checkbox"
                checked={settings.showSkeleton}
                onChange={(e) => update({ showSkeleton: e.target.checked })}
              />
              skeleton overlay
            </label>
            <label className="toggle">
              <input
                type="checkbox"
                checked={settings.mirroredCam}
                onChange={(e) => update({ mirroredCam: e.target.checked })}
              />
              mirror the camera feed
            </label>
          </div>
          <label className="slider-row">
            <span>volume</span>
            <input
              type="range"
              min="0"
              max="1"
              step="0.05"
              value={settings.volume}
              onChange={(e) => {
                const v = Number(e.target.value);
                update({ volume: v });
                synth.setVolume(v);
              }}
            />
            <span>{Math.round(settings.volume * 100)}%</span>
          </label>
          <label className="slider-row">
            <span>smoothing</span>
            <input
              type="range"
              min="40"
              max="400"
              step="10"
              value={settings.smoothTauMs}
              onChange={(e) => update({ smoothTauMs: Number(e.target.value) })}
            />
            <span>{settings.smoothTauMs} ms</span>
          </label>
          <button type="button" className="ghost-btn" onClick={() => synth.confirm()}>
            test sound
          </button>
        </section>
      </div>
    </main>
  );
}
