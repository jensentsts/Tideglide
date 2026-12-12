'use strict';

const fs = require('node:fs');
const path = require('node:path');
const E = require('./engine.js');
const { PREVIEW_TRACKS } = require('./tracks.js');
const { COASTAL_TRACKS } = require('./tracks-coastal.js');
const { PEAKS_TRACKS } = require('./tracks-peaks.js');
const ALL_TRACKS = [...PREVIEW_TRACKS, ...COASTAL_TRACKS, ...PEAKS_TRACKS]
  .sort((a, b) => a.courseIndex - b.courseIndex);

const SAMPLE_RATE = 44100;
const TWO_PI = Math.PI * 2;

function polyBlep(t, dt) {
  if (t < dt) {
    const x = t / dt;
    return x + x - x * x - 1;
  }
  if (t > 1 - dt) {
    const x = (t - 1) / dt;
    return x * x + x + x + 1;
  }
  return 0;
}

function oscSample(type, phase, dt) {
  if (type === 'sine') return Math.sin(TWO_PI * phase);
  if (type === 'triangle') return phase < 0.5 ? 4 * phase - 1 : 3 - 4 * phase;
  if (type === 'sawtooth') return 2 * phase - 1 - polyBlep(phase, dt);
  let duty = 0.5;
  if (type === 'pulse25') duty = 0.25;
  else if (type === 'pulse30') duty = 0.30;
  else if (type === 'pulse35') duty = 0.35;
  else if (type === 'pulse42') duty = 0.42;
  let d2 = phase - duty;
  if (d2 < 0) d2 += 1;
  return (phase < duty ? 1 : -1) + polyBlep(phase, dt) - polyBlep(d2, dt);
}

class Biquad {
  constructor() {
    this.b0 = 1; this.b1 = 0; this.b2 = 0;
    this.a1 = 0; this.a2 = 0;
    this.z1 = 0; this.z2 = 0;
  }
  setLowpass(freq, q, sr) {
    const f = E.clamp(freq, 25, sr * 0.44);
    const Q = E.clamp(q || 0.707, 0.5, 10);
    const w0 = TWO_PI * f / sr;
    const cos = Math.cos(w0);
    const alpha = Math.sin(w0) / (2 * Q);
    const a0 = 1 + alpha;
    this.b0 = (1 - cos) * 0.5 / a0;
    this.b1 = (1 - cos) / a0;
    this.b2 = this.b0;
    this.a1 = (-2 * cos) / a0;
    this.a2 = (1 - alpha) / a0;
  }
  setHighpass(freq, q, sr) {
    const f = E.clamp(freq, 25, sr * 0.44);
    const Q = E.clamp(q || 0.707, 0.5, 10);
    const w0 = TWO_PI * f / sr;
    const cos = Math.cos(w0);
    const alpha = Math.sin(w0) / (2 * Q);
    const a0 = 1 + alpha;
    this.b0 = (1 + cos) * 0.5 / a0;
    this.b1 = -(1 + cos) / a0;
    this.b2 = this.b0;
    this.a1 = (-2 * cos) / a0;
    this.a2 = (1 - alpha) / a0;
  }
  setBandpass(freq, q, sr) {
    const f = E.clamp(freq, 25, sr * 0.44);
    const Q = E.clamp(q || 1.0, 0.5, 12);
    const w0 = TWO_PI * f / sr;
    const cos = Math.cos(w0);
    const alpha = Math.sin(w0) / (2 * Q);
    const a0 = 1 + alpha;
    this.b0 = alpha / a0;
    this.b1 = 0;
    this.b2 = -alpha / a0;
    this.a1 = (-2 * cos) / a0;
    this.a2 = (1 - alpha) / a0;
  }
  process(x) {
    const y = this.b0 * x + this.z1;
    this.z1 = this.b1 * x - this.a1 * y + this.z2;
    this.z2 = this.b2 * x - this.a2 * y;
    return y;
  }
}

function makeMelodicVoice(ev, sr, bpm, noiseRand) {
  const patch = E.PATCHES[ev.patch];
  if (!patch) throw new Error('Unknown patch: ' + ev.patch);
  const secPerBeat = 60 / bpm;
  const durSec = Math.max(0.03, ev.durBeats * secPerBeat);
  const env = patch.env;
  const totalSec = Math.max(durSec + env.r, env.a + 0.05);
  const pan = E.clamp(ev.pan || 0, -0.9, 0.9);
  const panAngle = (pan + 1) * Math.PI * 0.25;

  const voice = {
    patch,
    kind: patch.kind,
    hz: ev.hz,
    slideHz: ev.slideHz || 0,
    slideSec: ev.slideSec || 0.06,
    cutoffScale: ev.cutoffScale || 1,
    vel: ev.vel,
    durSec,
    totalSec,
    age: 0,
    phaseA: noiseRand(),
    phaseB: noiseRand(),
    phaseC: noiseRand(),
    phaseD: noiseRand(),
    vibPhase: 0,
    lfoPhase: noiseRand(),
    gainL: Math.cos(panAngle),
    gainR: Math.sin(panAngle),
    fltL: new Biquad(),
    fltR: new Biquad(),
    breathFlt: (patch.kind === 'flute' || patch.kind === 'bowed') ? new Biquad() : null,
    formantFltL: patch.kind === 'choir' ? new Biquad() : null,
    formantFltR: patch.kind === 'choir' ? new Biquad() : null,
    ctrlStep: 0
  };

  if (voice.breathFlt) {
    if (patch.kind === 'bowed') voice.breathFlt.setBandpass(2450, 1.8, sr);
    else voice.breathFlt.setBandpass(ev.hz * (patch.chiff ? 3.1 : 2.1), 2.2, sr);
  }
  if (voice.formantFltL) {
    voice.formantFltL.setBandpass(780, 2.4, sr);
    voice.formantFltR.setBandpass(1180, 2.6, sr);
  }
  if (patch.filter) {
    const fInit = patch.filter.f0 * (ev.cutoffScale || 1);
    voice.fltL.setLowpass(fInit, patch.filter.q, sr);
    voice.fltR.setLowpass(fInit, patch.filter.q, sr);
  }
  return voice;
}

function envGain(env, age, durSec) {
  if (age < 0) return 0;
  if (age >= durSec) {
    const relAge = age - durSec;
    if (relAge >= env.r) return 0;
    const susLevel = env.s > 0 ? env.s : Math.exp(-Math.max(0, durSec - env.a) / Math.max(0.02, env.d * 0.45));
    return susLevel * (1 - relAge / env.r);
  }
  if (age < env.a) return age / Math.max(0.0005, env.a);
  const dAge = age - env.a;
  if (env.s <= 0) {
    return Math.exp(-dAge / Math.max(0.02, env.d * 0.42));
  }
  if (dAge < env.d) {
    return E.lerp(1, env.s, dAge / Math.max(0.001, env.d));
  }
  return env.s;
}

const METAL_RATIOS = [205.3, 304.4, 369.6, 522.7, 540.4, 800.0];
const RIDE_RATIOS = [282.0, 415.0, 512.0, 710.0, 745.0, 1105.0];

function makeDrumVoice(ev, sr, noiseRand) {
  const kind = ev.drum;
  const panAngle = (E.clamp(ev.pan || 0, -0.9, 0.9) + 1) * Math.PI * 0.25;
  const v = {
    kind,
    vel: ev.vel,
    age: 0,
    totalSec: 0.3,
    phase: 0,
    phases: new Float64Array(6),
    gainL: Math.cos(panAngle),
    gainR: Math.sin(panAngle),
    flt1: new Biquad(),
    flt2: new Biquad(),
    reverbSend: 0.14,
    delaySend: 0.0
  };
  if (kind === 'kick') {
    v.totalSec = 0.34;
    v.reverbSend = 0.03;
  } else if (kind === 'snare') {
    v.totalSec = 0.24;
    v.flt1.setBandpass(1950, 1.1, sr);
    v.flt2.setHighpass(3100, 0.8, sr);
    v.reverbSend = 0.22;
  } else if (kind === 'brush') {
    v.totalSec = 0.17;
    v.flt1.setBandpass(2650, 1.35, sr);
    v.reverbSend = 0.20;
  } else if (kind === 'clap') {
    v.totalSec = 0.25;
    v.flt1.setBandpass(1550, 1.15, sr);
    v.flt2.setHighpass(900, 0.7, sr);
    v.reverbSend = 0.28;
  } else if (kind === 'ch') {
    v.totalSec = 0.085;
    v.flt1.setHighpass(7200, 0.9, sr);
    v.reverbSend = 0.10;
  } else if (kind === 'oh') {
    v.totalSec = 0.28;
    v.flt1.setHighpass(6600, 0.85, sr);
    v.reverbSend = 0.18;
  } else if (kind === 'ride') {
    v.totalSec = 0.52;
    v.flt1.setHighpass(4400, 0.85, sr);
    v.reverbSend = 0.24;
  } else if (kind === 'cymbal') {
    v.totalSec = 1.45;
    v.flt1.setHighpass(4600, 0.75, sr);
    v.reverbSend = 0.38;
  } else if (kind === 'shaker') {
    v.totalSec = 0.095;
    v.flt1.setHighpass(6200, 0.9, sr);
    v.reverbSend = 0.12;
  } else if (kind === 'tamb') {
    v.totalSec = 0.16;
    v.flt1.setHighpass(7500, 1.0, sr);
    v.reverbSend = 0.20;
  } else if (kind === 'rim') {
    v.totalSec = 0.065;
    v.flt1.setBandpass(2350, 1.8, sr);
    v.reverbSend = 0.18;
  } else if (kind === 'wood') {
    v.totalSec = 0.085;
    v.reverbSend = 0.20;
  } else if (kind === 'tomH' || kind === 'tomM' || kind === 'tomL') {
    v.totalSec = 0.30;
    v.reverbSend = 0.20;
  } else if (kind === 'taiko') {
    v.totalSec = 0.48;
    v.flt1.setBandpass(1150, 1.3, sr);
    v.reverbSend = 0.32;
  } else if (kind === 'timpani') {
    v.totalSec = 0.65;
    v.reverbSend = 0.40;
  } else if (kind === 'marchSnare') {
    v.totalSec = 0.16;
    v.flt1.setBandpass(2350, 1.4, sr);
    v.flt2.setHighpass(3400, 0.9, sr);
    v.reverbSend = 0.20;
  } else if (kind === 'cannon') {
    v.totalSec = 1.35;
    v.flt1.setLowpass(540, 0.85, sr);
    v.reverbSend = 0.52;
  } else if (kind === 'shipBell') {
    v.totalSec = 1.55;
    v.reverbSend = 0.44;
  } else if (kind === 'sleigh') {
    v.totalSec = 0.24;
    v.flt1.setHighpass(5600, 0.9, sr);
    v.reverbSend = 0.30;
  } else if (kind === 'castanet') {
    v.totalSec = 0.08;
    v.flt1.setBandpass(1850, 2.2, sr);
    v.reverbSend = 0.18;
  }
  return v;
}

function stepDrum(v, sr, noise) {
  const t = v.age;
  const k = v.kind;
  let out = 0;

  if (k === 'kick') {
    const f = 48 + 122 * Math.exp(-t / 0.019);
    v.phase = (v.phase + f / sr) % 1;
    const body = Math.sin(TWO_PI * v.phase) * Math.exp(-t / 0.092);
    const click = Math.sin(TWO_PI * (t * 1450)) * Math.exp(-t / 0.004) * 0.36;
    const env = t < 0.0018 ? t / 0.0018 : 1;
    out = Math.tanh((body + click) * 1.42) * env * 0.74;
  } else if (k === 'snare') {
    const f = 132 + 82 * Math.exp(-t / 0.016);
    v.phase = (v.phase + f / sr) % 1;
    const body = Math.sin(TWO_PI * v.phase) * Math.exp(-t / 0.048) * 0.48;
    const nEnv = Math.exp(-t / 0.056);
    const wire = (v.flt1.process(noise) * 0.85 + v.flt2.process(noise) * 0.65) * nEnv;
    out = (body + wire * 0.85) * 0.66;
  } else if (k === 'brush') {
    const env = Math.min(1, t / 0.011) * Math.exp(-t / 0.055);
    out = v.flt1.process(noise) * env * 0.60;
  } else if (k === 'clap') {
    const b1 = t < 0.018 ? Math.exp(-t / 0.005) : 0;
    const b2 = t >= 0.011 && t < 0.032 ? Math.exp(-(t - 0.011) / 0.005) : 0;
    const b3 = t >= 0.022 ? Math.exp(-(t - 0.022) / 0.065) : 0;
    const env = b1 * 0.65 + b2 * 0.72 + b3;
    out = v.flt2.process(v.flt1.process(noise)) * env * 0.80;
  } else if (k === 'ch' || k === 'oh' || k === 'ride' || k === 'cymbal') {
    const ratios = k === 'ride' ? RIDE_RATIOS : METAL_RATIOS;
    let metal = 0;
    for (let i = 0; i < 6; i++) {
      v.phases[i] = (v.phases[i] + ratios[i] / sr) % 1;
      metal += v.phases[i] < 0.5 ? 1 : -1;
    }
    metal *= 0.16;
    const mixNoise = noise * 0.55 + metal;
    const decay = k === 'ch' ? 0.019 : k === 'oh' ? 0.075 : k === 'ride' ? 0.145 : 0.40;
    const attack = k === 'cymbal' ? Math.min(1, t / 0.009) : 1;
    const gain = k === 'ch' ? 0.34 : k === 'oh' ? 0.30 : k === 'ride' ? 0.28 : 0.32;
    let sig = v.flt1.process(mixNoise) * Math.exp(-t / decay) * attack * gain;
    if (k === 'ride') {
      v.phase = (v.phase + 492 / sr) % 1;
      sig += Math.sin(TWO_PI * v.phase) * Math.exp(-t / 0.19) * 0.08;
    }
    out = sig;
  } else if (k === 'shaker') {
    const env = Math.min(1, t / 0.012) * Math.exp(-t / 0.028);
    out = v.flt1.process(noise) * env * 0.34;
  } else if (k === 'tamb') {
    let jingle = 0;
    for (let i = 0; i < 3; i++) {
      const freq = [4320, 5680, 7120][i];
      v.phases[i] = (v.phases[i] + freq / sr) % 1;
      jingle += Math.sin(TWO_PI * v.phases[i]);
    }
    const env = Math.exp(-t / 0.042) + (t > 0.018 ? 0.55 * Math.exp(-(t - 0.018) / 0.036) : 0);
    out = (v.flt1.process(noise) * 0.5 + jingle * 0.14) * env * 0.28;
  } else if (k === 'rim') {
    const f = 540 + 340 * Math.exp(-t / 0.008);
    v.phase = (v.phase + f / sr) % 1;
    const tone = Math.sin(TWO_PI * v.phase) * Math.exp(-t / 0.015);
    const snap = v.flt1.process(noise) * Math.exp(-t / 0.007) * 0.5;
    out = (tone + snap) * 0.45;
  } else if (k === 'wood') {
    const f = 685;
    v.phase = (v.phase + f / sr) % 1;
    const s = Math.sin(TWO_PI * v.phase) + 0.22 * Math.sin(TWO_PI * 2.58 * v.phase);
    out = s * Math.exp(-t / 0.022) * 0.36;
  } else if (k === 'tomH' || k === 'tomM' || k === 'tomL') {
    const hi = k === 'tomH' ? 245 : k === 'tomM' ? 182 : 136;
    const lo = k === 'tomH' ? 128 : k === 'tomM' ? 92 : 68;
    const f = lo + (hi - lo) * Math.exp(-t / 0.038);
    v.phase = (v.phase + f / sr) % 1;
    out = Math.sin(TWO_PI * v.phase) * Math.exp(-t / 0.10) * 0.50;
  } else if (k === 'taiko') {
    const f = 54 + 62 * Math.exp(-t / 0.032);
    v.phase = (v.phase + f / sr) % 1;
    const body = Math.sin(TWO_PI * v.phase) * Math.exp(-t / 0.16);
    const slap = v.flt1.process(noise) * Math.exp(-t / 0.016) * 0.55;
    out = Math.tanh((body * 1.25 + slap) * 1.2) * 0.68;
  } else if (k === 'timpani') {
    const f = 65 + 34 * Math.exp(-t / 0.055);
    v.phase = (v.phase + f / sr) % 1;
    const fund = Math.sin(TWO_PI * v.phase) * Math.exp(-t / 0.24);
    const over = Math.sin(TWO_PI * v.phase * 1.50) * Math.exp(-t / 0.11) * 0.34;
    const felt = noise * Math.exp(-t / 0.012) * 0.18;
    out = Math.tanh((fund + over + felt) * 1.15) * 0.66;
  } else if (k === 'marchSnare') {
    const f = 175 + 95 * Math.exp(-t / 0.012);
    v.phase = (v.phase + f / sr) % 1;
    const body = Math.sin(TWO_PI * v.phase) * Math.exp(-t / 0.032) * 0.38;
    const wire = (v.flt1.process(noise) * 0.9 + v.flt2.process(noise) * 0.7) * Math.exp(-t / 0.038);
    out = (body + wire * 0.88) * 0.62;
  } else if (k === 'cannon') {
    const f = 36 + 74 * Math.exp(-t / 0.065);
    v.phase = (v.phase + f / sr) % 1;
    const sub = Math.sin(TWO_PI * v.phase) * Math.exp(-t / 0.34);
    const blast = v.flt1.process(noise) * Math.exp(-t / 0.28) * 1.25;
    const env = t < 0.004 ? t / 0.004 : 1;
    out = Math.tanh((sub * 0.85 + blast) * 1.3) * env * 0.78;
  } else if (k === 'shipBell') {
    const ratios = [1.0, 2.0, 2.42, 3.01, 4.18];
    const amps = [1.0, 0.54, 0.28, 0.22, 0.12];
    const taus = [0.62, 0.36, 0.26, 0.18, 0.11];
    let bell = 0;
    for (let i = 0; i < 5; i++) {
      const f = 740 * ratios[i];
      v.phases[i] = (v.phases[i] + f / sr) % 1;
      bell += Math.sin(TWO_PI * v.phases[i]) * amps[i] * Math.exp(-t / taus[i]);
    }
    const clink = noise * Math.exp(-t / 0.004) * 0.24;
    out = (bell * 0.32 + clink) * 0.74;
  } else if (k === 'sleigh') {
    const freqs = [4820, 6140, 7790, 9320];
    let j = 0;
    for (let i = 0; i < 4; i++) {
      v.phases[i] = (v.phases[i] + freqs[i] / sr) % 1;
      j += Math.sin(TWO_PI * v.phases[i]);
    }
    const env = Math.exp(-t / 0.062) + (t > 0.022 ? 0.45 * Math.exp(-(t - 0.022) / 0.048) : 0);
    out = (v.flt1.process(noise) * 0.35 + j * 0.13) * env * 0.34;
  } else if (k === 'castanet') {
    const f1 = 1420, f2 = 2280;
    v.phase = (v.phase + f1 / sr) % 1;
    const tone = (Math.sin(TWO_PI * v.phase) + 0.55 * Math.sin(TWO_PI * (t * f2))) * Math.exp(-t / 0.011);
    const snap = v.flt1.process(noise) * Math.exp(-t / 0.008) * 0.55;
    out = (tone * 0.42 + snap) * 0.62;
  }

  v.age += 1 / sr;
  return out * v.vel;
}

function stepMelodic(v, sr, noise, duckAmt) {
  const p = v.patch;
  const t = v.age;
  const g = envGain(p.env, t, v.durSec) * v.vel * p.gain * (1 - (p.duck || 0) * duckAmt);
  if (g <= 0.00001 && t >= v.durSec) {
    v.age += 1 / sr;
    return [0, 0];
  }

  let hz = v.hz;
  if (v.slideHz && t < v.slideSec) {
    const u = t / v.slideSec;
    hz = E.lerp(v.slideHz, v.hz, u * (2 - u));
  }
  if (p.vibrato && t > p.vibrato.delay) {
    const ramp = Math.min(1, (t - p.vibrato.delay) / 0.14);
    v.vibPhase = (v.vibPhase + p.vibrato.rate / sr) % 1;
    hz *= 1 + Math.sin(TWO_PI * v.vibPhase) * p.vibrato.depth * ramp;
  }

  let sigL = 0;
  let sigR = 0;

  if (p.kind === 'dualOsc') {
    const det = Math.pow(2, (p.detune || 0) / 1200);
    const dtA = hz / det / sr;
    const dtB = hz * det / sr;
    v.phaseA = (v.phaseA + dtA) % 1;
    v.phaseB = (v.phaseB + dtB) % 1;
    const a = oscSample(p.oscA, v.phaseA, dtA) * p.mixA;
    const b = oscSample(p.oscB, v.phaseB, dtB) * p.mixB;
    let sub = 0;
    if (p.subTri) {
      const dtS = (hz * 0.5) / sr;
      v.phaseC = (v.phaseC + dtS) % 1;
      sub = oscSample('triangle', v.phaseC, dtS) * p.subTri;
    }
    const spread = p.panSpread || 0;
    const click = p.click ? noise * p.click * Math.exp(-t / 0.004) : 0;
    sigL = (a * (1 + spread) + b * (1 - spread) + sub) * 0.65 + click;
    sigR = (a * (1 - spread) + b * (1 + spread) + sub) * 0.65 + click;
  } else if (p.kind === 'musette') {
    // 3-reed musette accordion chorus (center + detuned +/- cents)
    const det = Math.pow(2, (p.detune || 11) / 1200);
    const dt0 = hz / sr, dt1 = hz / det / sr, dt2 = hz * det / sr;
    v.phaseA = (v.phaseA + dt0) % 1;
    v.phaseB = (v.phaseB + dt1) % 1;
    v.phaseC = (v.phaseC + dt2) % 1;
    const o0 = oscSample('pulse35', v.phaseA, dt0) * 0.44;
    const o1 = oscSample('sawtooth', v.phaseB, dt1) * 0.34;
    const o2 = oscSample('sawtooth', v.phaseC, dt2) * 0.34;
    sigL = (o0 + o1 * 1.15 + o2 * 0.85) * 0.62;
    sigR = (o0 + o1 * 0.85 + o2 * 1.15) * 0.62;
  } else if (p.kind === 'bowed') {
    // Expressive folk fiddle with subtle bow-rosin grip on attack
    const det = Math.pow(2, (p.detune || 3) / 1200);
    const dtA = hz / det / sr, dtB = hz * det / sr;
    v.phaseA = (v.phaseA + dtA) % 1;
    v.phaseB = (v.phaseB + dtB) % 1;
    const body = oscSample('sawtooth', v.phaseA, dtA) * 0.54 + oscSample('triangle', v.phaseB, dtB) * 0.46;
    const rosinEnv = Math.exp(-t / 0.042) * 0.85 + 0.14;
    const rosin = v.breathFlt ? v.breathFlt.process(noise) * (p.rosin || 0.08) * rosinEnv : 0;
    sigL = (body + rosin) * 0.72;
    sigR = (body * 0.96 + rosin * 0.92) * 0.72;
  } else if (p.kind === 'choir') {
    // Ethereal Nordic choir vowel pad using dual-formant resonant filtering
    const det = Math.pow(2, (p.detune || 11) / 1200);
    const dt1 = hz / det / sr, dt2 = hz * det / sr, dt3 = (hz * 2) / sr;
    v.phaseA = (v.phaseA + dt1) % 1;
    v.phaseB = (v.phaseB + dt2) % 1;
    v.phaseC = (v.phaseC + dt3) % 1;
    const rawL = oscSample('sawtooth', v.phaseA, dt1) * 0.6 + oscSample('triangle', v.phaseC, dt3) * 0.25;
    const rawR = oscSample('sawtooth', v.phaseB, dt2) * 0.6 + oscSample('triangle', v.phaseC, dt3) * 0.25;
    const f1 = v.formantFltL ? v.formantFltL.process(rawL) : rawL;
    const f2 = v.formantFltR ? v.formantFltR.process(rawR) : rawR;
    sigL = (rawL * 0.34 + f1 * 0.95 + f2 * 0.45) * 0.58;
    sigR = (rawR * 0.34 + f1 * 0.45 + f2 * 0.95) * 0.58;
  } else if (p.kind === 'flute') {
    const dt = hz / sr;
    v.phaseA = (v.phaseA + dt) % 1;
    const pure = Math.sin(TWO_PI * v.phaseA) * 0.74 + oscSample('triangle', v.phaseA, dt) * 0.26;
    const breathEnv = Math.exp(-t / 0.045) * (p.chiff ? 1.25 : 0.8) + 0.14;
    const breath = v.breathFlt.process(noise) * (p.breath || 0.05) * breathEnv;
    sigL = sigR = pure + breath;
  } else if (p.kind === 'mallet') {
    let sumL = 0;
    let sumR = 0;
    const det = p.shimmerDetune ? Math.pow(2, p.shimmerDetune / 1200) : 1;
    for (let i = 0; i < p.partials.length; i++) {
      const [ratio, amp, tau] = p.partials[i];
      const f = hz * ratio;
      if (f >= sr * 0.44) continue;
      if (i === 0) {
        v.phaseA = (v.phaseA + f / sr) % 1;
        v.phaseB = (v.phaseB + (f * det) / sr) % 1;
        const m1 = Math.sin(TWO_PI * v.phaseA) * amp * Math.exp(-t / tau);
        const m2 = p.shimmerDetune ? Math.sin(TWO_PI * v.phaseB) * amp * 0.35 * Math.exp(-t / tau) : 0;
        sumL += m1 + m2;
        sumR += m1 - m2 * 0.5 + m2 * 0.5;
      } else {
        const ph = (t * f) % 1;
        const m = Math.sin(TWO_PI * ph) * amp * Math.exp(-t / tau);
        sumL += m;
        sumR += m;
      }
    }
    const click = p.click ? noise * p.click * Math.exp(-t / 0.0045) : 0;
    sigL = sumL + click;
    sigR = sumR + click;
  } else if (p.kind === 'bass') {
    const dt = hz / sr;
    v.phaseA = (v.phaseA + dt) % 1;
    const a = oscSample(p.oscA, v.phaseA, dt) * p.mixA;
    const b = Math.sin(TWO_PI * v.phaseA) * p.mixB;
    let snap = 0;
    if (p.snapOct) {
      v.phaseB = (v.phaseB + (dt * 2)) % 1;
      snap = oscSample('triangle', v.phaseB, dt * 2) * p.snapOct * Math.exp(-t / 0.038);
    }
    sigL = sigR = (a + b + snap) * 0.65;
  } else if (p.kind === 'pad') {
    const det = Math.pow(2, (p.detune || 8) / 1200);
    const dt1 = hz / det / sr;
    const dt2 = hz * det / sr;
    const dt3 = (hz * 2) / sr;
    v.phaseA = (v.phaseA + dt1) % 1;
    v.phaseB = (v.phaseB + dt2) % 1;
    v.phaseC = (v.phaseC + dt3) % 1;
    const o1 = oscSample('sawtooth', v.phaseA, dt1);
    const o2 = oscSample('sawtooth', v.phaseB, dt2);
    const o3 = oscSample('triangle', v.phaseC, dt3) * (p.octMix || 0.25);
    sigL = (o1 * 0.62 + o2 * 0.38 + o3) * 0.55;
    sigR = (o1 * 0.38 + o2 * 0.62 + o3) * 0.55;
  }

  if (p.filter) {
    if ((v.ctrlStep++ & 7) === 0) {
      const f = p.filter;
      let cutoff;
      if (t < f.fAttack) {
        cutoff = E.lerp(f.f0, f.fPeak, t / Math.max(0.001, f.fAttack));
      } else {
        const dtF = t - f.fAttack;
        cutoff = f.fSustain + (f.fPeak - f.fSustain) * Math.exp(-dtF / Math.max(0.015, f.fDecay * 0.55));
      }
      cutoff *= (0.65 + 0.45 * v.vel) * v.cutoffScale;
      if (p.lfoRate) {
        v.lfoPhase = (v.lfoPhase + (p.lfoRate * 8) / sr) % 1;
        cutoff += Math.sin(TWO_PI * v.lfoPhase) * (p.lfoDepth || 180);
      }
      v.fltL.setLowpass(cutoff, f.q, sr);
      v.fltR.setLowpass(cutoff, f.q, sr);
    }
    sigL = v.fltL.process(sigL);
    sigR = v.fltR.process(sigR);
  }

  v.age += 1 / sr;
  return [sigL * g * v.gainL, sigR * g * v.gainR];
}

function renderTrack(track) {
  const sr = SAMPLE_RATE;
  const secPerBeat = 60 / track.bpm;
  const loopSec = track.bars * track.beatsPerBar * secPerBeat;
  const loopSamples = Math.round(loopSec * sr);
  const tailSec = 4.0;
  const tailSamples = Math.ceil(tailSec * sr);
  const totalSamples = loopSamples + tailSamples;
  const rawL = new Float32Array(totalSamples);
  const rawR = new Float32Array(totalSamples);

  const rand = E.rng(104729 + track.courseIndex * 997);
  const reverb = E.createReverbEngine(sr, track.fx.reverbDamp);

  const delaySamples = Math.max(64, Math.round(track.fx.delayTimeBeats * secPerBeat * sr));
  const delBufL = new Float32Array(delaySamples);
  const delBufR = new Float32Array(delaySamples);
  let delIdx = 0;
  let delLpL = 0;
  let delLpR = 0;
  const delDamp = 0.45;
  const delFb = track.fx.delayFeedback;
  const delWet = track.fx.delayWet;
  const revWet = track.fx.reverbWet;

  const events = track.events;
  let evCursor = 0;
  const melodic = [];
  const drums = [];
  let duckEnv = 0;
  const duckRelease = Math.exp(-1 / (0.145 * sr));

  for (let i = 0; i < totalSamples; i++) {
    const tSec = i / sr;
    const tBeat = tSec / secPerBeat;

    while (evCursor < events.length && events[evCursor].timeBeats <= tBeat) {
      const ev = events[evCursor++];
      if (ev.lane === 'drums') {
        drums.push(makeDrumVoice(ev, sr, rand));
        if (ev.drum === 'kick') duckEnv = Math.max(duckEnv, ev.vel);
      } else {
        melodic.push(makeMelodicVoice(ev, sr, track.bpm, rand));
      }
    }

    const noise = rand() * 2 - 1;
    let dryL = 0;
    let dryR = 0;
    let delSendL = 0;
    let delSendR = 0;
    let revSendL = 0;
    let revSendR = 0;

    const duckAmt = duckEnv * track.fx.duckDepth;
    duckEnv *= duckRelease;

    for (let j = melodic.length - 1; j >= 0; j--) {
      const v = melodic[j];
      const [sL, sR] = stepMelodic(v, sr, noise, duckAmt);
      dryL += sL;
      dryR += sR;
      const ds = v.patch.delaySend || 0;
      const rs = v.patch.reverbSend || 0;
      delSendL += sL * ds;
      delSendR += sR * ds;
      revSendL += sL * rs;
      revSendR += sR * rs;
      if (v.age >= v.totalSec) melodic.splice(j, 1);
    }

    for (let j = drums.length - 1; j >= 0; j--) {
      const v = drums[j];
      const d = stepDrum(v, sr, noise);
      const dL = d * v.gainL;
      const dR = d * v.gainR;
      dryL += dL;
      dryR += dR;
      revSendL += dL * v.reverbSend;
      revSendR += dR * v.reverbSend;
      if (v.age >= v.totalSec) drums.splice(j, 1);
    }

    // Ping-pong stereo delay with warm high-cut damping
    const tapL = delBufL[delIdx];
    const tapR = delBufR[delIdx];
    delLpL = delLpL * delDamp + tapL * (1 - delDamp);
    delLpR = delLpR * delDamp + tapR * (1 - delDamp);
    delBufL[delIdx] = delSendL + delLpR * delFb;
    delBufR[delIdx] = delSendR + delLpL * delFb;
    if (++delIdx >= delaySamples) delIdx = 0;

    const [rL, rR] = reverb.process(revSendL + tapL * 0.14, revSendR + tapR * 0.14);
    rawL[i] = dryL + tapL * delWet + rL * revWet;
    rawR[i] = dryR + tapR * delWet + rR * revWet;
  }

  // Wrap post-loop tail (reverb, delay, note release) seamlessly onto the start of the loop.
  for (let i = 0; i < tailSamples; i++) {
    const dst = i % loopSamples;
    rawL[dst] += rawL[loopSamples + i];
    rawR[dst] += rawR[loopSamples + i];
  }

  const outL = new Float32Array(loopSamples);
  const outR = new Float32Array(loopSamples);

  // Pre-warm compressor envelope across the final 1.0s so loop seam gain is continuous.
  let env = 0;
  const att = Math.exp(-1 / (0.008 * sr));
  const rel = Math.exp(-1 / (0.120 * sr));
  const warmSamples = Math.min(loopSamples, sr);
  for (let i = loopSamples - warmSamples; i < loopSamples; i++) {
    const level = Math.max(Math.abs(rawL[i]), Math.abs(rawR[i]));
    env = level > env ? att * env + (1 - att) * level : rel * env + (1 - rel) * level;
  }

  let peak = 0;
  for (let i = 0; i < loopSamples; i++) {
    const level = Math.max(Math.abs(rawL[i]), Math.abs(rawR[i]));
    env = level > env ? att * env + (1 - att) * level : rel * env + (1 - rel) * level;
    const thr = 0.58;
    let comp = 1.0;
    if (env > thr) {
      const over = env / thr;
      comp = Math.pow(over, -0.45);
    }
    const l = Math.tanh(rawL[i] * comp * 1.15);
    const r = Math.tanh(rawR[i] * comp * 1.15);
    outL[i] = l;
    outR[i] = r;
    const p = Math.max(Math.abs(l), Math.abs(r));
    if (p > peak) peak = p;
  }

  const norm = peak > 0 ? 0.891 / peak : 1; // -1.0 dBFS target
  let sumSq = 0;
  for (let i = 0; i < loopSamples; i++) {
    outL[i] *= norm;
    outR[i] *= norm;
    sumSq += outL[i] * outL[i] + outR[i] * outR[i];
  }
  const rms = Math.sqrt(sumSq / (2 * loopSamples));
  const seamJump = Math.max(
    Math.abs(outL[0] - outL[loopSamples - 1]),
    Math.abs(outR[0] - outR[loopSamples - 1])
  );
  return {
    sampleRate: sr,
    loopSec: loopSamples / sr,
    totalSec: loopSamples / sr,
    peakDb: 20 * Math.log10(peak * norm),
    rmsDb: 20 * Math.log10(rms),
    seamJump,
    outL,
    outR
  };
}

function writeWav(filePath, outL, outR, sampleRate) {
  const numSamples = outL.length;
  const dataSize = numSamples * 4; // 2 channels * 2 bytes
  const buf = Buffer.allocUnsafe(44 + dataSize);
  buf.write('RIFF', 0);
  buf.writeUInt32LE(36 + dataSize, 4);
  buf.write('WAVE', 8);
  buf.write('fmt ', 12);
  buf.writeUInt32LE(16, 16); // PCM chunk size
  buf.writeUInt16LE(1, 20);  // PCM
  buf.writeUInt16LE(2, 22);  // Stereo
  buf.writeUInt32LE(sampleRate, 24);
  buf.writeUInt32LE(sampleRate * 4, 28);
  buf.writeUInt16LE(4, 32);
  buf.writeUInt16LE(16, 34);
  buf.write('data', 36);
  buf.writeUInt32LE(dataSize, 40);

  let offset = 44;
  for (let i = 0; i < numSamples; i++) {
    const l = Math.max(-1, Math.min(1, outL[i]));
    const r = Math.max(-1, Math.min(1, outR[i]));
    buf.writeInt16LE(Math.round(l * 32767), offset);
    buf.writeInt16LE(Math.round(r * 32767), offset + 2);
    offset += 4;
  }
  fs.writeFileSync(filePath, buf);
}

const outDir = __dirname;
const fileNames = Object.fromEntries(
  ALL_TRACKS.map(t => [t.id, String(t.courseIndex + 1).padStart(2, '0') + '-' + t.id + '.wav'])
);

if (require.main === module) {
  const filterIds = process.argv.slice(2);
  const targets = filterIds.length
    ? ALL_TRACKS.filter(t => filterIds.includes(t.id) || filterIds.includes(String(t.courseIndex)))
    : ALL_TRACKS;

  for (const track of targets) {
    const start = performance.now();
    const res = renderTrack(track);
    const target = path.join(outDir, fileNames[track.id]);
    writeWav(target, res.outL, res.outR, res.sampleRate);
    const ms = (performance.now() - start).toFixed(0);
    console.log(
      `${fileNames[track.id]} | ${track.name} (${track.en}) | ${track.bpm} BPM | ` +
      `loop ${res.loopSec.toFixed(2)}s | peak ${res.peakDb.toFixed(2)} dBFS | ` +
      `RMS ${res.rmsDb.toFixed(2)} dBFS | seamDelta ${res.seamJump.toFixed(5)} | rendered in ${ms} ms`
    );
  }
}

module.exports = {
  SAMPLE_RATE,
  ALL_TRACKS,
  fileNames,
  renderTrack,
  writeWav
};
