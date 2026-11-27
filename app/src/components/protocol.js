// ============================================================
// HOMUNCULUS — SERIAL PROTOCOL v1
// ============================================================
// The "corticospinal tract": lines of ASCII from the control room to
// the brainstem (ESP32-S3) at 115200 baud. Full specification lives
// in docs/PROTOCOL.md. Joint order everywhere is
//   [0] leftShoulder [1] rightShoulder
//   [2] leftElbow    [3] rightElbow
//   [4] leftHip      [5] rightHip
//
// App -> device
//   90,88,45,120,10,170      full pose target (no ack; streamed ~25 Hz)
//   S3 90                    set single joint
//   T0 -5                    set trim (-45..45), persisted in flash
//   M1                       mirror flag on/off, persisted
//   R                        relax (servos go limp)
//   N                        neutral (ease everything to 90)
//   ?                        request status line
//
// Device -> app (always prefixed with "# ")
//   # HOMUNCULUS fw=1.0.0 joints=6 mirror=0 trims=0,0,0,0,0,0 pca9685=ok
//   # OK S3 90               ack for S/T/M/R/N
//   # ERR <message>

import { ANGLE_KEYS } from './rig.js';

export function buildPoseLine(pose) {
  const values = ANGLE_KEYS.map((key) => String(Math.round(pose[key])));
  return `${values.join(',')}\n`;
}

export function buildSingleCommand(id, deg) {
  return `S${id} ${Math.round(deg)}\n`;
}

export function buildTrimCommand(id, trim) {
  return `T${id} ${Math.round(trim)}\n`;
}

export function buildMirrorCommand(on) {
  return `M${on ? 1 : 0}\n`;
}

export function buildRelaxCommand() {
  return 'R\n';
}

export function buildNeutralCommand() {
  return 'N\n';
}

export function buildStatusQuery() {
  return '?\n';
}

// ------------------------------------------------------------------
// device -> app
// ------------------------------------------------------------------

// Parse one line emitted by the device into a structured object:
//   { kind: 'status', fw, joints, mirror, trims, pca9685 }
//   { kind: 'ok',  echo }
//   { kind: 'err', message }
//   { kind: 'unknown', raw }
export function parseDeviceLine(line) {
  const text = String(line).trim();
  if (!text) return { kind: 'unknown', raw: line };
  if (!text.startsWith('#')) return { kind: 'unknown', raw: line };

  const body = text.replace(/^#\s*/, '');

  if (/^ERR\b/i.test(body)) {
    return { kind: 'err', message: body.replace(/^ERR\s*/i, '') };
  }
  if (/^OK\b/i.test(body)) {
    return { kind: 'ok', echo: body.replace(/^OK\s*/i, '') };
  }
  if (/^HOMUNCULUS\b/.test(body)) {
    const fields = {};
    for (const token of body.split(/\s+/).slice(1)) {
      const eq = token.indexOf('=');
      if (eq > 0) fields[token.slice(0, eq)] = token.slice(eq + 1);
    }
    const trims = String(fields.trims ?? '0,0,0,0,0,0')
      .split(',')
      .map((v) => Number.parseInt(v, 10))
      .map((v) => (Number.isNaN(v) ? 0 : v));
    return {
      kind: 'status',
      fw: fields.fw ?? '?',
      joints: Number.parseInt(fields.joints ?? '6', 10),
      mirror: fields.mirror === '1',
      trims,
      pca9685: fields.pca9685 ?? '?',
    };
  }
  return { kind: 'unknown', raw: line };
}
