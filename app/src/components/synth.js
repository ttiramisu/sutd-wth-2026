// ============================================================
// HOMUNCULUS — SYNTH ENGINE (Flow mode's soundtrack)
// ============================================================
// A tiny software band: kick, hat, snare, clap, bass and a plucked
// lead, all synthesized with oscillators and filtered noise. It plays
// the step patterns attached to each routine in routines.js with a
// look-ahead scheduler (the classic "tale of two clocks"), so beats
// land on time no matter what React is re-rendering.
//
// It also fronts the UI's sound effects: ticks, confirmations, misses
// and the countdown beeps. Nothing is sampled; everything here is
// original and license-free.

import { stepSeconds } from './routines.js';

export class SynthEngine {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.noiseBuffer = null;
    this.volume = 0.8;
    this.routine = null;
    this.startedAt = 0;
    this.paused = false;
    this._timer = null;
    this._nextStep = 0;
    this._onEnd = null;
    this._ended = false;
  }

  // Must be called from a user gesture (browser autoplay policy).
  async ensureContext() {
    if (!this.ctx) {
      const Ctor =
        window.AudioContext ?? window.webkitAudioContext;
      if (!Ctor) throw new Error('WebAudio unavailable');
      this.ctx = new Ctor();
      this.master = this.ctx.createGain();
      this.master.gain.value = this.volume;
      this.master.connect(this.ctx.destination);

      // one second of white noise, reused by every percussive voice
      const len = this.ctx.sampleRate;
      this.noiseBuffer = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const data = this.noiseBuffer.getChannelData(0);
      for (let i = 0; i < len; i += 1) data[i] = Math.random() * 2 - 1;
    }
    if (this.ctx.state === 'suspended') await this.ctx.resume();
    return this.ctx;
  }

  setVolume(v) {
    this.volume = Math.min(1, Math.max(0, v));
    if (this.master) this.master.gain.value = this.volume;
  }

  // ------------------------------------------------------------------
  // individual voices (each schedules at absolute time `t`)
  // ------------------------------------------------------------------

  _kick(t, vel) {
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(150, t);
    osc.frequency.exponentialRampToValueAtTime(42, t + 0.12);
    gain.gain.setValueAtTime(0.9 * vel, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.26);
    osc.connect(gain).connect(this.master);
    osc.start(t);
    osc.stop(t + 0.3);
  }

  _noiseHit(t, vel, { type = 'highpass', freq = 7500, decay = 0.05, level = 0.16 }) {
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    src.loop = true;
    const filter = this.ctx.createBiquadFilter();
    filter.type = type;
    filter.frequency.value = freq;
    const gain = this.ctx.createGain();
    const v = level * vel;
    gain.gain.setValueAtTime(v, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + decay);
    src.connect(filter).connect(gain).connect(this.master);
    src.start(t);
    src.stop(t + decay + 0.02);
  }

  _hat(t, vel) {
    this._noiseHit(t, vel, { type: 'highpass', freq: 8000, decay: 0.045, level: 0.12 });
  }

  _snare(t, vel) {
    this._noiseHit(t, vel, { type: 'bandpass', freq: 1900, decay: 0.16, level: 0.3 });
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(185, t);
    gain.gain.setValueAtTime(0.25 * vel, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.12);
    osc.connect(gain).connect(this.master);
    osc.start(t);
    osc.stop(t + 0.14);
  }

  _clap(t, vel) {
    for (let i = 0; i < 3; i += 1) {
      this._noiseHit(t + i * 0.012, vel * (1 - i * 0.2), {
        type: 'bandpass',
        freq: 1300,
        decay: 0.1,
        level: 0.22,
      });
    }
  }

  _bass(t, vel, semitones, rootHz) {
    const osc = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.value = rootHz * 2 ** (semitones / 12);
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(900, t);
    filter.frequency.exponentialRampToValueAtTime(180, t + 0.2);
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(0.16 * vel, t + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.3);
    osc.connect(filter).connect(gain).connect(this.master);
    osc.start(t);
    osc.stop(t + 0.34);
  }

  _pluck(t, vel, semitones, rootHz) {
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.value = rootHz * 4 * 2 ** (semitones / 12);
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(0.09 * vel, t + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.35);
    osc.connect(gain).connect(this.master);
    osc.start(t);
    osc.stop(t + 0.4);
  }

  // ------------------------------------------------------------------
  // sequencer
  // ------------------------------------------------------------------

  // Start playing a routine. onEnd fires once when the track runs out.
  async start(routine, onEnd = null) {
    await this.ensureContext();
    this.stop();
    this.routine = routine;
    this._onEnd = onEnd;
    this._ended = false;
    this.startedAt = this.ctx.currentTime + 0.15;
    this._nextStep = 0;

    const LOOKAHEAD_MS = 25;
    this._timer = setInterval(() => this._schedule(), LOOKAHEAD_MS);
    this._schedule();
  }

  _schedule() {
    if (!this.routine || !this.ctx) return;
    const stepDur = stepSeconds(this.routine.bpm);
    const horizon = this.ctx.currentTime + 0.12;

    while (this.startedAt + this._nextStep * stepDur < horizon) {
      const t = this.startedAt + this._nextStep * stepDur;
      this._fireStep(this._nextStep, t);
      this._nextStep += 1;
    }

    if (!this._ended && this.elapsed() >= this.routine.seconds) {
      this._ended = true;
      if (this._onEnd) {
        const cb = this._onEnd;
        // let the final sounds ring out before reporting the end
        setTimeout(cb, 400);
      }
    }
  }

  _fireStep(step, t) {
    const r = this.routine;
    const i = step % 16;
    if (r.kick?.[i]) this._kick(t, r.kick[i]);
    if (r.hat?.[i]) this._hat(t, r.hat[i]);
    if (r.snare?.[i]) this._snare(t, r.snare[i]);
    if (r.clap?.[i]) this._clap(t, r.clap[i]);
    if (r.bass?.[i]) this._bass(t, 1, r.bass[i], r.rootHz);
    if (r.pluck?.[i]) this._pluck(t, 1, r.pluck[i], r.rootHz);
  }

  // Seconds since the track started (can exceed track length while
  // the tail rings out).
  elapsed() {
    if (!this.ctx || !this.routine) return 0;
    return Math.max(0, this.ctx.currentTime - this.startedAt);
  }

  stop() {
    if (this._timer) {
      clearInterval(this._timer);
      this._timer = null;
    }
    this.routine = null;
    this._onEnd = null;
  }

  // ------------------------------------------------------------------
  // UI sound effects
  // ------------------------------------------------------------------

  _blip(freq, dur, type = 'sine', level = 0.18, t0 = 0) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime + t0;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(level, t + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
    osc.connect(gain).connect(this.master);
    osc.start(t);
    osc.stop(t + dur + 0.05);
  }

  async tick() {
    await this.ensureContext();
    this._blip(880, 0.05, 'sine', 0.07);
  }

  async confirm() {
    await this.ensureContext();
    this._blip(660, 0.08);
    this._blip(990, 0.12, 'sine', 0.18, 0.09);
  }

  async miss() {
    await this.ensureContext();
    this._blip(140, 0.18, 'sawtooth', 0.14);
  }

  async countBeep(final = false) {
    await this.ensureContext();
    this._blip(final ? 880 : 440, final ? 0.35 : 0.12, 'sine', 0.22);
  }
}

// One shared engine per tab: the soundtrack, the UI blips, everything.
export const synth = new SynthEngine();
