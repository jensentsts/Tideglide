(function (global) {
  'use strict';

  const NOTE_BASE = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
  const LANES = ['lead', 'counter', 'harmony', 'arp', 'pad', 'bass', 'drums'];

  function midi(note) {
    if (typeof note === 'number') return note;
    const m = /^([A-Ga-g])([#b]?)(-?\d)$/.exec(String(note).trim());
    if (!m) throw new Error('Invalid note: ' + note);
    const base = NOTE_BASE[m[1].toUpperCase()];
    const acc = m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0;
    const oct = Number(m[3]);
    return (oct + 1) * 12 + base + acc;
  }

  function midiToHz(n) {
    return 440 * Math.pow(2, (n - 69) / 12);
  }

  function clamp(x, a, b) {
    return x < a ? a : x > b ? b : x;
  }

  function lerp(a, b, t) {
    return a + (b - a) * t;
  }

  function rng(seed) {
    let s = seed >>> 0;
    return function () {
      s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
      return s / 4294967296;
    };
  }

  // Patch catalog shared identically by both Node PCM renderer and Web Audio scheduler.
  const PATCHES = {
    warmBrass: {
      kind: 'dualOsc',
      oscA: 'sawtooth',
      oscB: 'sawtooth',
      mixA: 0.56,
      mixB: 0.44,
      subTri: 0.28,
      detune: 6.5,
      panSpread: 0.20,
      env: { a: 0.018, d: 0.16, s: 0.74, r: 0.17 },
      filter: { type: 'lowpass', f0: 540, fPeak: 3150, fSustain: 1850, fAttack: 0.038, fDecay: 0.22, q: 1.35 },
      vibrato: { delay: 0.12, rate: 5.2, depth: 0.0052 },
      gain: 0.28,
      delaySend: 0.24,
      reverbSend: 0.26,
      duck: 0.0
    },
    fluteLead: {
      kind: 'flute',
      env: { a: 0.026, d: 0.14, s: 0.82, r: 0.22 },
      filter: { type: 'lowpass', f0: 1200, fPeak: 3400, fSustain: 2400, fAttack: 0.045, fDecay: 0.24, q: 0.85 },
      vibrato: { delay: 0.09, rate: 5.5, depth: 0.0064 },
      breath: 0.048,
      gain: 0.30,
      delaySend: 0.28,
      reverbSend: 0.36,
      duck: 0.0
    },
    marimba: {
      kind: 'mallet',
      partials: [[1, 1.0, 0.30], [4, 0.24, 0.060], [10.2, 0.06, 0.016]],
      click: 0.07,
      env: { a: 0.002, d: 0.30, s: 0.0, r: 0.08 },
      gain: 0.20,
      delaySend: 0.24,
      reverbSend: 0.22,
      duck: 0.06
    },
    steelPan: {
      kind: 'mallet',
      partials: [[1, 1.0, 0.36], [2, 0.40, 0.18], [3.01, 0.14, 0.08], [4.02, 0.07, 0.045]],
      click: 0.035,
      env: { a: 0.003, d: 0.36, s: 0.0, r: 0.10 },
      gain: 0.18,
      delaySend: 0.28,
      reverbSend: 0.26,
      duck: 0.06
    },
    cleanGuitar: {
      kind: 'dualOsc',
      oscA: 'triangle',
      oscB: 'pulse25',
      mixA: 0.58,
      mixB: 0.42,
      subTri: 0.0,
      detune: 3.0,
      panSpread: 0.14,
      env: { a: 0.002, d: 0.23, s: 0.09, r: 0.10 },
      filter: { type: 'lowpass', f0: 4200, fPeak: 4200, fSustain: 980, fAttack: 0.002, fDecay: 0.12, q: 1.35 },
      gain: 0.20,
      delaySend: 0.24,
      reverbSend: 0.20,
      duck: 0.08
    },
    slapBass: {
      kind: 'bass',
      oscA: 'sawtooth',
      oscB: 'sine',
      mixA: 0.58,
      mixB: 0.52,
      snapOct: 0.16,
      env: { a: 0.002, d: 0.22, s: 0.36, r: 0.065 },
      filter: { type: 'lowpass', f0: 2600, fPeak: 2800, fSustain: 460, fAttack: 0.002, fDecay: 0.09, q: 2.0 },
      gain: 0.34,
      delaySend: 0.0,
      reverbSend: 0.04,
      duck: 0.16
    },
    warmPad: {
      kind: 'pad',
      detune: 9.0,
      octMix: 0.22,
      env: { a: 0.18, d: 0.45, s: 0.78, r: 0.50 },
      filter: { type: 'lowpass', f0: 420, fPeak: 1450, fSustain: 1120, fAttack: 0.22, fDecay: 0.65, q: 1.0 },
      lfoRate: 0.20,
      lfoDepth: 220,
      gain: 0.16,
      delaySend: 0.16,
      reverbSend: 0.48,
      duck: 0.24
    },
    auroraPad: {
      kind: 'pad',
      detune: 11.0,
      octMix: 0.34,
      env: { a: 0.24, d: 0.55, s: 0.76, r: 0.65 },
      filter: { type: 'lowpass', f0: 320, fPeak: 1650, fSustain: 1100, fAttack: 0.28, fDecay: 0.80, q: 1.25 },
      lfoRate: 0.16,
      lfoDepth: 320,
      gain: 0.17,
      delaySend: 0.24,
      reverbSend: 0.56,
      duck: 0.34
    },
    crystalBell: {
      kind: 'mallet',
      partials: [[1, 1.0, 0.88], [2, 0.36, 0.46], [3.0, 0.15, 0.22], [4.02, 0.07, 0.12]],
      shimmerDetune: 5.0,
      click: 0.015,
      env: { a: 0.004, d: 0.88, s: 0.14, r: 0.48 },
      gain: 0.165,
      delaySend: 0.34,
      reverbSend: 0.42,
      duck: 0.10
    },
    analogLead: {
      kind: 'dualOsc',
      oscA: 'sawtooth',
      oscB: 'pulse35',
      mixA: 0.54,
      mixB: 0.46,
      subTri: 0.28,
      detune: 5.6,
      panSpread: 0.18,
      env: { a: 0.014, d: 0.18, s: 0.74, r: 0.24 },
      filter: { type: 'lowpass', f0: 460, fPeak: 3300, fSustain: 1950, fAttack: 0.036, fDecay: 0.24, q: 1.55 },
      vibrato: { delay: 0.11, rate: 5.1, depth: 0.0056 },
      gain: 0.28,
      delaySend: 0.30,
      reverbSend: 0.30,
      duck: 0.0
    },
    analogArp: {
      kind: 'dualOsc',
      oscA: 'sawtooth',
      oscB: 'pulse30',
      mixA: 0.52,
      mixB: 0.48,
      subTri: 0.0,
      detune: 3.5,
      panSpread: 0.16,
      env: { a: 0.002, d: 0.13, s: 0.05, r: 0.06 },
      filter: { type: 'lowpass', f0: 2500, fPeak: 2500, fSustain: 480, fAttack: 0.002, fDecay: 0.075, q: 1.95 },
      gain: 0.125,
      delaySend: 0.30,
      reverbSend: 0.22,
      duck: 0.26
    },
    subSynthBass: {
      kind: 'bass',
      oscA: 'sawtooth',
      oscB: 'sine',
      mixA: 0.50,
      mixB: 0.65,
      snapOct: 0.0,
      env: { a: 0.003, d: 0.17, s: 0.52, r: 0.06 },
      filter: { type: 'lowpass', f0: 1550, fPeak: 1650, fSustain: 330, fAttack: 0.003, fDecay: 0.08, q: 1.75 },
      gain: 0.36,
      delaySend: 0.0,
      reverbSend: 0.03,
      duck: 0.26
    },
    concertina: {
      kind: 'dualOsc',
      oscA: 'sawtooth',
      oscB: 'pulse42',
      mixA: 0.52,
      mixB: 0.48,
      subTri: 0.08,
      detune: 4.5,
      panSpread: 0.12,
      env: { a: 0.018, d: 0.12, s: 0.84, r: 0.13 },
      filter: { type: 'lowpass', f0: 1350, fPeak: 2850, fSustain: 2350, fAttack: 0.025, fDecay: 0.16, q: 1.35 },
      vibrato: { delay: 0.08, rate: 5.8, depth: 0.0052 },
      gain: 0.22,
      delaySend: 0.15,
      reverbSend: 0.30,
      duck: 0.0
    },
    mandolin: {
      kind: 'dualOsc',
      oscA: 'triangle',
      oscB: 'sawtooth',
      mixA: 0.62,
      mixB: 0.38,
      subTri: 0.0,
      detune: 3.6,
      panSpread: 0.18,
      env: { a: 0.002, d: 0.25, s: 0.03, r: 0.08 },
      filter: { type: 'lowpass', f0: 4400, fPeak: 4400, fSustain: 1150, fAttack: 0.002, fDecay: 0.095, q: 1.1 },
      gain: 0.21,
      delaySend: 0.22,
      reverbSend: 0.28,
      duck: 0.0
    },
    uprightBass: {
      kind: 'bass',
      oscA: 'triangle',
      oscB: 'sine',
      mixA: 0.68,
      mixB: 0.42,
      snapOct: 0.08,
      env: { a: 0.005, d: 0.28, s: 0.22, r: 0.08 },
      filter: { type: 'lowpass', f0: 980, fPeak: 1050, fSustain: 340, fAttack: 0.004, fDecay: 0.09, q: 1.0 },
      gain: 0.36,
      delaySend: 0.0,
      reverbSend: 0.07,
      duck: 0.06
    },
    clockChime: {
      kind: 'mallet',
      partials: [[1, 1.0, 1.45], [2, 0.52, 0.85], [2.4, 0.24, 0.70], [3.0, 0.20, 0.48], [4.0, 0.12, 0.28]],
      shimmerDetune: 2.0,
      click: 0.025,
      env: { a: 0.003, d: 1.50, s: 0.0, r: 0.45 },
      gain: 0.24,
      delaySend: 0.20,
      reverbSend: 0.58,
      duck: 0.0
    },
    pizzicato: {
      kind: 'dualOsc',
      oscA: 'triangle',
      oscB: 'sawtooth',
      mixA: 0.72,
      mixB: 0.28,
      subTri: 0.0,
      detune: 2.5,
      panSpread: 0.10,
      env: { a: 0.002, d: 0.16, s: 0.0, r: 0.06 },
      filter: { type: 'lowpass', f0: 2100, fPeak: 2100, fSustain: 560, fAttack: 0.002, fDecay: 0.075, q: 0.9 },
      gain: 0.22,
      delaySend: 0.16,
      reverbSend: 0.28,
      duck: 0.0
    },
    surfGuitar: {
      kind: 'dualOsc',
      oscA: 'triangle',
      oscB: 'sawtooth',
      mixA: 0.54,
      mixB: 0.46,
      subTri: 0.18,
      detune: 5.0,
      panSpread: 0.20,
      env: { a: 0.003, d: 0.20, s: 0.62, r: 0.16 },
      filter: { type: 'lowpass', f0: 2400, fPeak: 3900, fSustain: 1850, fAttack: 0.006, fDecay: 0.16, q: 1.55 },
      vibrato: { delay: 0.10, rate: 5.6, depth: 0.0060 },
      gain: 0.28,
      delaySend: 0.24,
      reverbSend: 0.36,
      duck: 0.0
    },
    nylonPluck: {
      kind: 'dualOsc',
      oscA: 'triangle',
      oscB: 'pulse35',
      mixA: 0.64,
      mixB: 0.36,
      subTri: 0.0,
      detune: 2.8,
      panSpread: 0.16,
      env: { a: 0.002, d: 0.24, s: 0.04, r: 0.09 },
      filter: { type: 'lowpass', f0: 3600, fPeak: 3800, fSustain: 880, fAttack: 0.002, fDecay: 0.11, q: 1.25 },
      gain: 0.22,
      delaySend: 0.24,
      reverbSend: 0.28,
      duck: 0.06
    },
    rhodesEP: {
      kind: 'mallet',
      partials: [[1, 1.0, 0.72], [2, 0.26, 0.34], [3, 0.14, 0.16], [7, 0.07, 0.045]],
      shimmerDetune: 3.5,
      click: 0.02,
      env: { a: 0.004, d: 0.68, s: 0.24, r: 0.26 },
      gain: 0.21,
      delaySend: 0.26,
      reverbSend: 0.34,
      duck: 0.16
    },
    synthBrassLead: {
      kind: 'dualOsc',
      oscA: 'sawtooth',
      oscB: 'sawtooth',
      mixA: 0.54,
      mixB: 0.46,
      subTri: 0.28,
      detune: 9.5,
      panSpread: 0.24,
      env: { a: 0.008, d: 0.14, s: 0.78, r: 0.15 },
      filter: { type: 'lowpass', f0: 680, fPeak: 3850, fSustain: 2200, fAttack: 0.022, fDecay: 0.16, q: 1.45 },
      vibrato: { delay: 0.09, rate: 5.6, depth: 0.0054 },
      gain: 0.28,
      delaySend: 0.24,
      reverbSend: 0.24,
      duck: 0.0
    },
    oudPluck: {
      kind: 'dualOsc',
      oscA: 'sawtooth',
      oscB: 'pulse25',
      mixA: 0.58,
      mixB: 0.42,
      subTri: 0.0,
      detune: 4.0,
      panSpread: 0.18,
      env: { a: 0.002, d: 0.28, s: 0.05, r: 0.08 },
      filter: { type: 'lowpass', f0: 4100, fPeak: 4300, fSustain: 1050, fAttack: 0.002, fDecay: 0.12, q: 2.3 },
      gain: 0.21,
      delaySend: 0.34,
      reverbSend: 0.30,
      duck: 0.08
    },
    clavDrive: {
      kind: 'dualOsc',
      oscA: 'pulse25',
      oscB: 'sawtooth',
      mixA: 0.58,
      mixB: 0.42,
      subTri: 0.0,
      detune: 3.0,
      panSpread: 0.16,
      env: { a: 0.002, d: 0.16, s: 0.08, r: 0.06 },
      filter: { type: 'lowpass', f0: 4600, fPeak: 4600, fSustain: 1250, fAttack: 0.002, fDecay: 0.08, q: 2.0 },
      gain: 0.18,
      delaySend: 0.22,
      reverbSend: 0.18,
      duck: 0.14
    },
    acidBass: {
      kind: 'bass',
      oscA: 'sawtooth',
      oscB: 'sine',
      mixA: 0.62,
      mixB: 0.48,
      snapOct: 0.20,
      env: { a: 0.002, d: 0.19, s: 0.42, r: 0.055 },
      filter: { type: 'lowpass', f0: 2900, fPeak: 3400, fSustain: 420, fAttack: 0.003, fDecay: 0.11, q: 4.2 },
      gain: 0.34,
      delaySend: 0.0,
      reverbSend: 0.04,
      duck: 0.22
    },
    metalStab: {
      kind: 'mallet',
      partials: [[1, 1.0, 0.34], [2, 0.42, 0.22], [2.76, 0.22, 0.14], [4.07, 0.12, 0.08]],
      shimmerDetune: 3.0,
      click: 0.055,
      env: { a: 0.002, d: 0.36, s: 0.0, r: 0.12 },
      gain: 0.21,
      delaySend: 0.32,
      reverbSend: 0.34,
      duck: 0.12
    },
    stringEnsemble: {
      kind: 'pad',
      detune: 12.5,
      octMix: 0.42,
      env: { a: 0.095, d: 0.35, s: 0.84, r: 0.42 },
      filter: { type: 'lowpass', f0: 950, fPeak: 3100, fSustain: 2450, fAttack: 0.12, fDecay: 0.50, q: 0.9 },
      lfoRate: 0.32,
      lfoDepth: 160,
      gain: 0.17,
      delaySend: 0.18,
      reverbSend: 0.50,
      duck: 0.22
    },
    distLead: {
      kind: 'dualOsc',
      oscA: 'sawtooth',
      oscB: 'pulse30',
      mixA: 0.56,
      mixB: 0.44,
      subTri: 0.30,
      detune: 8.2,
      panSpread: 0.22,
      env: { a: 0.006, d: 0.16, s: 0.84, r: 0.18 },
      filter: { type: 'lowpass', f0: 1050, fPeak: 3900, fSustain: 2250, fAttack: 0.014, fDecay: 0.18, q: 1.75 },
      vibrato: { delay: 0.08, rate: 5.9, depth: 0.0064 },
      gain: 0.27,
      delaySend: 0.24,
      reverbSend: 0.24,
      duck: 0.0
    },
    powerChords: {
      kind: 'dualOsc',
      oscA: 'sawtooth',
      oscB: 'pulse42',
      mixA: 0.58,
      mixB: 0.42,
      subTri: 0.14,
      detune: 9.0,
      panSpread: 0.26,
      env: { a: 0.004, d: 0.18, s: 0.58, r: 0.09 },
      filter: { type: 'lowpass', f0: 2500, fPeak: 3300, fSustain: 1700, fAttack: 0.005, fDecay: 0.12, q: 1.7 },
      gain: 0.16,
      delaySend: 0.14,
      reverbSend: 0.22,
      duck: 0.20
    },
    glassPluck: {
      kind: 'mallet',
      partials: [[1, 1.0, 0.46], [2, 0.38, 0.24], [3.0, 0.20, 0.14], [5.0, 0.08, 0.07]],
      shimmerDetune: 6.0,
      click: 0.03,
      env: { a: 0.002, d: 0.42, s: 0.04, r: 0.18 },
      gain: 0.165,
      delaySend: 0.34,
      reverbSend: 0.36,
      duck: 0.16
    },
    reeseBass: {
      kind: 'bass',
      oscA: 'sawtooth',
      oscB: 'sine',
      mixA: 0.62,
      mixB: 0.58,
      snapOct: 0.10,
      env: { a: 0.004, d: 0.22, s: 0.66, r: 0.09 },
      filter: { type: 'lowpass', f0: 1800, fPeak: 2200, fSustain: 520, fAttack: 0.005, fDecay: 0.12, q: 2.2 },
      gain: 0.35,
      delaySend: 0.0,
      reverbSend: 0.04,
      duck: 0.28
    },
    // --- Regional Cultural & Human Expressive Instruments ---
    accordion: {
      kind: 'musette',
      detune: 11.5,
      env: { a: 0.014, d: 0.12, s: 0.86, r: 0.14 },
      filter: { type: 'lowpass', f0: 1150, fPeak: 2750, fSustain: 2150, fAttack: 0.024, fDecay: 0.16, q: 1.35 },
      vibrato: { delay: 0.11, rate: 5.6, depth: 0.0045 },
      gain: 0.27,
      delaySend: 0.14,
      reverbSend: 0.28,
      duck: 0.0
    },
    fiddle: {
      kind: 'bowed',
      detune: 3.2,
      rosin: 0.095,
      env: { a: 0.022, d: 0.14, s: 0.84, r: 0.18 },
      filter: { type: 'lowpass', f0: 1100, fPeak: 3350, fSustain: 2350, fAttack: 0.040, fDecay: 0.22, q: 1.45 },
      vibrato: { delay: 0.09, rate: 5.8, depth: 0.0072 },
      gain: 0.28,
      delaySend: 0.18,
      reverbSend: 0.34,
      duck: 0.0
    },
    pennyWhistle: {
      kind: 'flute',
      chiff: 0.11,
      env: { a: 0.014, d: 0.10, s: 0.82, r: 0.18 },
      filter: { type: 'lowpass', f0: 1850, fPeak: 4200, fSustain: 3150, fAttack: 0.022, fDecay: 0.16, q: 0.95 },
      vibrato: { delay: 0.08, rate: 5.9, depth: 0.0068 },
      breath: 0.075,
      gain: 0.28,
      delaySend: 0.26,
      reverbSend: 0.36,
      duck: 0.0
    },
    alpineHorn: {
      kind: 'dualOsc',
      oscA: 'sawtooth',
      oscB: 'triangle',
      mixA: 0.56,
      mixB: 0.44,
      subTri: 0.36,
      detune: 6.0,
      panSpread: 0.24,
      env: { a: 0.042, d: 0.22, s: 0.80, r: 0.32 },
      filter: { type: 'lowpass', f0: 280, fPeak: 1950, fSustain: 1220, fAttack: 0.085, fDecay: 0.34, q: 1.20 },
      vibrato: { delay: 0.18, rate: 4.8, depth: 0.0042 },
      gain: 0.30,
      delaySend: 0.22,
      reverbSend: 0.44,
      duck: 0.04
    },
    shamisen: {
      kind: 'dualOsc',
      oscA: 'pulse25',
      oscB: 'sawtooth',
      mixA: 0.62,
      mixB: 0.38,
      subTri: 0.0,
      detune: 2.4,
      panSpread: 0.14,
      click: 0.18,
      env: { a: 0.002, d: 0.28, s: 0.07, r: 0.075 },
      filter: { type: 'lowpass', f0: 4600, fPeak: 4800, fSustain: 1180, fAttack: 0.002, fDecay: 0.095, q: 2.15 },
      gain: 0.29,
      delaySend: 0.16,
      reverbSend: 0.20,
      duck: 0.0
    },
    nordicChoir: {
      kind: 'choir',
      detune: 11.0,
      env: { a: 0.26, d: 0.45, s: 0.82, r: 0.62 },
      filter: { type: 'lowpass', f0: 460, fPeak: 1480, fSustain: 1080, fAttack: 0.32, fDecay: 0.70, q: 1.65 },
      lfoRate: 0.28,
      lfoDepth: 140,
      gain: 0.19,
      delaySend: 0.20,
      reverbSend: 0.58,
      duck: 0.16
    }
  };

  function resolvePatternEvents(track) {
    const out = [];
    const beatsPerBar = track.beatsPerBar || 4;
    const totalBeats = track.bars * beatsPerBar;
    const swing = track.swing || 0;

    function applySwing(beat) {
      if (!swing) return beat;
      const frac = beat - Math.floor(beat * 2) / 2;
      if (Math.abs(frac) < 0.005) {
        const eighth = Math.round(beat * 2) % 2;
        return eighth === 1 ? beat + swing : beat;
      }
      return beat;
    }

    for (const ev of track.events) {
      if (ev.timeBeats < 0 || ev.timeBeats >= totalBeats) continue;
      const t = applySwing(ev.timeBeats);
      if (ev.drum) {
        out.push({
          timeBeats: t,
          lane: 'drums',
          drum: ev.drum,
          vel: clamp(ev.vel ?? 0.8, 0.05, 1.25),
          pan: clamp(ev.pan ?? 0, -0.9, 0.9)
        });
      } else {
        const m = midi(ev.midi);
        out.push({
          timeBeats: t,
          durBeats: Math.max(0.05, ev.durBeats ?? 0.5),
          lane: ev.lane || 'lead',
          patch: ev.patch,
          midi: m,
          hz: midiToHz(m),
          slideHz: ev.slideFrom ? midiToHz(midi(ev.slideFrom)) : 0,
          slideSec: ev.slideSec || 0.06,
          vel: clamp(ev.vel ?? 0.8, 0.05, 1.25),
          pan: clamp(ev.pan ?? 0, -0.9, 0.9),
          cutoffScale: ev.cutoffScale ?? 1.0
        });
      }
    }
    out.sort((a, b) => a.timeBeats - b.timeBeats);
    return out;
  }

  // Deterministic Schroeder-Moorer stereo reverb used both for IR generation (Web Audio ConvolverNode)
  // and real-time time-domain processing (Node PCM renderer).
  function createReverbEngine(sampleRate, dampHz) {
    const scale = sampleRate / 44100;
    const combLengthsL = [1307, 1433, 1559, 1693].map(n => Math.max(64, Math.round(n * scale)));
    const combLengthsR = [1327, 1453, 1583, 1721].map(n => Math.max(64, Math.round(n * scale)));
    const apLengthsL = [227, 557].map(n => Math.max(32, Math.round(n * scale)));
    const apLengthsR = [241, 577].map(n => Math.max(32, Math.round(n * scale)));
    const damp = clamp(Math.exp(-2 * Math.PI * (dampHz || 4400) / sampleRate), 0.05, 0.92);
    const fb = 0.825;

    function makeChannel(combs, aps) {
      return {
        combs: combs.map((len, i) => ({
          buf: new Float32Array(len),
          idx: 0,
          lp: 0,
          fb: fb - i * 0.014
        })),
        aps: aps.map(len => ({
          buf: new Float32Array(len),
          idx: 0
        }))
      };
    }

    const chL = makeChannel(combLengthsL, apLengthsL);
    const chR = makeChannel(combLengthsR, apLengthsR);
    const preLen = Math.max(16, Math.round(0.015 * sampleRate));
    const preL = new Float32Array(preLen);
    const preR = new Float32Array(preLen);
    let preIdx = 0;

    function processTank(ch, x) {
      let sum = 0;
      for (let i = 0; i < ch.combs.length; i++) {
        const c = ch.combs[i];
        const y = c.buf[c.idx];
        c.lp = y * (1 - damp) + c.lp * damp;
        c.buf[c.idx] = x + c.lp * c.fb;
        if (++c.idx >= c.buf.length) c.idx = 0;
        sum += y;
      }
      let out = sum * 0.25;
      for (let i = 0; i < ch.aps.length; i++) {
        const a = ch.aps[i];
        const bufOut = a.buf[a.idx];
        const v = out + bufOut * 0.5;
        a.buf[a.idx] = v;
        out = bufOut - v * 0.5;
        if (++a.idx >= a.buf.length) a.idx = 0;
      }
      return out;
    }

    return {
      process(inL, inR) {
        const dL = preL[preIdx];
        const dR = preR[preIdx];
        preL[preIdx] = inL * 0.82 + inR * 0.18;
        preR[preIdx] = inR * 0.82 + inL * 0.18;
        if (++preIdx >= preLen) preIdx = 0;
        const outL = processTank(chL, dL);
        const outR = processTank(chR, dR);
        return [outL * 0.65 + outR * 0.18, outR * 0.65 + outL * 0.18];
      }
    };
  }

  function generateReverbIR(sampleRate, seconds, dampHz) {
    const length = Math.max(1024, Math.floor((seconds || 2.1) * sampleRate));
    const left = new Float32Array(length);
    const right = new Float32Array(length);
    const rev = createReverbEngine(sampleRate, dampHz);
    for (let i = 0; i < length; i++) {
      const imp = i === 0 ? 1.0 : 0.0;
      const [l, r] = rev.process(imp, imp);
      const fade = i > length * 0.82 ? 1 - (i - length * 0.82) / (length * 0.18) : 1;
      left[i] = l * fade;
      right[i] = r * fade;
    }
    return { left, right, length, sampleRate };
  }

  // Track builder helpers for clean, expressive multi-section composition.
  function composeSong(info,score){
   const {title,bpm,base,key,voice,bass,chords,bridge,theme,middle,steps,turn,solo,ending,scene}=score;
   const {form,sway,voicing,instruments,rhythm,kit,back,call,open}=scene;
   const [alt,guitar,pluck,pad]=instruments;
   const [delayTimeBeats,delayFeedback,delayWet,reverbWet,reverbDamp,duckDepth]=scene.fx;
   const c=createComposer(bpm,4),id=info.courseIndex;
   const scale=key.endsWith('Minor')?[0,2,3,5,7,8,10]:[0,2,4,5,7,9,11];
   const pitch=n=>base+12*Math.floor((n-1)/7)+scale[(n+6)%7];
   const positions=s=>Array.from(s,x=>parseInt(x,16));
   // Keep the melody on its original grid. Give just the rhythm section a lilt.
   const beat=s=>s/4+sway*[0,.5,1,.5][s%4];
   const [kickA,kickB,strumA,strumB,arpGrid,arpShape]=rhythm.map(positions);
   const parts={A:'主题',V:'变奏',B:'对比段',R:'主题再现',C:'独奏与接力',F:'尾奏与回环'};
   const sections=Array.from(form,(p,i)=>({name:parts[p],startBar:i*8,endBar:i*8+8}));
   const airy=id===2||id===6||id===9;
   const groove=positions(steps);
   const A=theme.split(' '),B=middle.split(' '),C=solo.split(' '),F=ending.split(' ');
   for(let b=0;b<48;b++){
    const part=form[b>>3],j=b%8,odd=b%2;
    const thin=part==='C'&&j<4,peak=part==='R'||part==='F';
    const intro=b<(airy?3:1),breakBar=(part==='C'||part==='B')&&j===7;
    const last=breakBar?10:b===47?14:16;
    const v=part==='V'?(j+4)%8:j;
    const degree=Number(part==='C'?turn[j%4]:part==='B'?bridge[j%4]:chords[v]);
    const rootNote=pitch(degree),third=pitch(degree+2),fifth=pitch(degree+4);
    const octave=rootNote+12;
    const ext=voicing==='sixth'?pitch(degree+5):voicing==='seventh'?pitch(degree+6):pitch(degree+8);
    const fold=(n,ceiling)=>{while(n>ceiling)n-=12;return n;};
    const notes=[rootNote,third,fifth].map(n=>fold(n,64)).sort((a,b)=>a-b);
    const root=fold(rootNote,45),fifthOffset=fifth-rootNote;
    const colors=['sixth','seventh','ninth'].includes(voicing);
    const bed=colors?[...notes,fold(ext,72)]:voicing==='open'?[root+12,root+12+fifthOffset,fold(third,72)]:notes;
    const fret=voicing==='power'?[root+12,root+12+fifthOffset,root+24]:
     voicing==='fifth'?[root+12,root+12+fifthOffset,fold(third,71)]:
     colors?[...notes,fold(ext,72)]:notes;
    const arps=[rootNote,third,fifth,colors?ext:octave].map(n=>n-(rootNote>66?12:0));
    // The first eight bars retain the approved tune, including its rests and held notes.
    let line=part==='C'?C[j%4]:part==='B'?B[j%4]:part==='F'&&j>=4?F[j-4]:A[v];
    const lead=thin?pluck:part==='V'||part==='B'&&j<4?alt:voice;
    for(let k=0;k<8;k++){
     if(!/[1-9a]/.test(line[k])||k*2>=last&&breakBar)continue;
     let end=k+1;
     while(line[end]==='-')end++;
     let n=parseInt(line[k],16);
     if(part==='B'&&j>=4&&j<7&&k===0)n+=2;
     if(part==='V'&&j===7&&k>=6)continue;
     const phrased=b>=8&&sway>.08;
     const onset=phrased?beat(2*k):k/2;
     const duration=(phrased?beat(2*end):end/2)-onset-.055;
     const velocity=(k===0?1.08:k%2?.89:.98)*(thin?1.12:1);
     const slide=(id===4||id===8)&&!intro&&k===0&&duration>.65&&n>1;
     c.note(b,onset,duration,pitch(n),lead,velocity,{lane:'lead',slideFrom:slide?pitch(n-1):undefined,slideSec:.055});
     if(peak&&duration>.8)c.note(b,onset,duration*.9,pitch(n)-12,alt,.32,{lane:'counter',pan:.18});
     // Fragmented reflections trail the ice whistle, while the horn calls across the valley.
     if((id===9||id===6)&&duration>.8&&k<=4){
      c.note(b,k/2+(id===9?.75:1.25),.48,pitch(n)-(id===9?0:12),id===9?'glassPluck':'alpineHorn',.37,{lane:'counter',pan:odd?-.64:.64});
     }
    }
    // A second player answers at phrase ends. Keep the answer below the lead.
    if(j===3||j===7||part==='C'&&odd||part==='R'&&j===1){
     const answer=call[j===3||j===1?1:2];
     for(let k=0;k<8&&k*2<last;k++){
      if(!/[1-9]/.test(answer[k]))continue;
      let end=k+1;while(answer[end]==='-')end++;
      const note=pitch(Number(answer[k]));
      c.note(b,beat(k*2),.43*(end-k),note-(line[k]==='.'?0:12),call[0],call[3]*(line[k]==='.'?1:.69),{lane:'counter',pan:odd?.38:-.38});
     }
    }
    // Location cues are part of the score and share the tonal centre of each phrase.
    if(!j){
     if(open==='shipBell'||open==='taiko'||open==='timpani')c.drum(b,0,open,open==='shipBell'?.40:.62,-.24);
     else c.note(b,0,1.6,id===6?root+12:id===10?rootNote:fifth,open,id===10?.74:.48,{lane:'counter',pan:-.31});
     if(id===0||id===10)c.note(b,id===10?1.5:.75,1.3,id===10?fifth:octave,'clockChime',.47,{lane:'counter',pan:.34});
     if(id===5)c.note(b,.25,2.45,root+12,'alpineHorn',.70,{lane:'counter',pan:-.24,cutoffScale:.63});
    }
    if((id===1&&!odd)||(id===4&&odd)){
     for(const [i,s] of [11,12,14,15].entries())if(s<last)
      c.note(b,beat(s),.18,[fifth,third,rootNote,third][i],guitar,.51,{lane:'counter',pan:odd?-.46:.46});
    }
    if((id===7&&peak)||(id===4&&!peak)){
     c.note(b,0,last/4-.16,base-12,id===7?'reeseBass':'stringEnsemble',id===7?.19:.32,{lane:'pad',pan:-.12,cutoffScale:.65});
    }
    const bedLevel=(airy?.34:voicing==='power'?.18:.215)*(thin?.78:peak?1.12:1);
    c.chord(b,0,last/4-.16,bed,pad,bedLevel,{lane:'pad',spread:.63,cutoffScale:part==='B'?.80:1});
    if(id===2||id===6){
     c.chord(b,1.5,last/4-1.62,[fold(fifth,69),fold(octave,72)],id===2?'nordicChoir':'stringEnsemble',.23,{lane:'pad',spread:.48});
    }
    // Separate bass articulations: sustained sub, root/fifth, octave pops or a walking approach.
    const grid=thin?[0,8]:intro?[0,6,12]:groove;
    for(const [i,s] of grid.entries()){
     if(s>=last)continue;
     let note=root;
     if(id===10){
      const next=Number((part==='C'?turn:part==='B'?bridge:chords)[(v+1)%(part==='B'||part==='C'?4:8)]);
      note=[root,root+fifthOffset,root+third-rootNote,fold(pitch(next),47)-1,root+fifthOffset][i];
     }else if(id===5||id===4)note+=i%2?fifthOffset:0;
     else if(id===7)note+=i===4?12:i===2?fifthOffset:0;
     else if(airy)note+=i===2?fifthOffset:0;
     else note+=i===3?fifthOffset:i%2?12:0;
     const span=beat(Math.min(grid[i+1]??16,last))-beat(s);
     const len=span*(airy||thin?.94:id===3?.55:id===5?.80:.72);
     c.note(b,beat(s),len,note,bass,(i%2?.61:.79)*(id===10?1.17:1),{lane:'bass',cutoffScale:thin?.72:1});
    }
    const strums=thin?[2,10]:odd?strumB:strumA;
    for(const [i,s] of strums.entries())if(s<last){
     const dur=airy?.58:id===7?.32:id===3?.28:.21;
     const spread=id===1||id===8?.017:.009;
     c.chord(b,beat(s),dur,i%2?fret.slice().reverse():fret,guitar,(i%2?.27:.39)*(airy?.71:1),{lane:'harmony',pan:-.23,strum:spread});
    }
    for(const [i,s] of arpGrid.entries()){
     if(s>=last||thin&&(i%2||id===5))continue;
     if(!peak&&(airy||id===5)&&(i+j)%2)continue;
     if(!peak&&id===7&&s%2)continue;
     const idx=arpShape[odd?arpGrid.length-i-1:i];
     const note=arps[idx]+(airy&&i%3===0?12:0);
     const vel=(i%3===0?.36:.245)*(thin?.59:peak?1.13:1)*(id===7?.85:1);
     c.note(b,beat(s),airy?.42:.20,note,pluck,vel,{lane:'arp',pan:(i%2?.48:-.48)*(id===9?1.46:.81)});
    }
    const hit=(s,sound,level,pan=0)=>{if(s<last)c.drum(b,beat(s),sound,level,pan);};
    const kicks=thin?[0]:intro?[0,10]:odd?kickB:kickA;
    for(const s of kicks)hit(s,'kick',(s%4?.64:.84)*(thin||intro?.60:id===10?.68:1));
    for(const s of positions(back[1])){
     if(!intro)hit(s,back[0],thin?.30:airy?.52:.71,.07);
     if(peak)hit(s,id===5?'rim':id===10?'tamb':id===7?'marchSnare':'clap',.38,.22);
    }
    for(const [layer,[sound,pattern,vol]] of kit.entries()){
     if((thin||intro)&&layer>0)continue;
     if(airy&&!peak&&layer===2&&odd)continue;
     for(const [i,s] of positions(pattern).entries()){
      const strength=(s%4===0?1:i%2?.6:.85)*(peak?1.14:thin||intro?.58:1);
      hit(s,sound,vol*strength,layer===0?-.28:layer===1?.31:odd?.42:-.42);
     }
    }
    if(j===7&&!breakBar&&b!==47){
     const fill=id===10?['brush','wood','brush']:id===9?['rim','ch','rim']:['tomH','tomM','tomL'];
     for(const [i,s] of [12,14,15].entries())hit(s,fill[i],.31+i*.085,(i-1)*.36);
    }
    if(peak&&!j)hit(0,'cymbal',.49,.22);
    if(peak&&j<7)for(const s of [2,10])hit(s,airy?'ride':'oh',.21,.36);
   }
   return {...info,bpm,key,style:title,desc:scene.feel+' · '+key+' / '+bpm+' BPM',beatsPerBar:4,bars:48,loopBar:0,swing:0,sections,
    fx:{trim:scene.trim,delayTimeBeats,delayFeedback,delayWet,reverbWet,reverbDamp,duckDepth},
    events:resolvePatternEvents({beatsPerBar:4,bars:48,events:c.events})};
  }

  function createComposer(bpm, beatsPerBar = 4) {
    const events = [];
    function note(bar, beat, dur, pitch, patch, vel = 0.8, opts = {}) {
      events.push({
        timeBeats: bar * beatsPerBar + beat,
        durBeats: dur,
        midi: pitch,
        patch,
        vel,
        lane: opts.lane || 'lead',
        pan: opts.pan ?? 0,
        slideFrom: opts.slideFrom,
        slideSec: opts.slideSec,
        cutoffScale: opts.cutoffScale
      });
    }
    function grace(bar, beat, gracePitch, targetPitch, dur, patch, vel = 0.86, opts = {}) {
      const gDur = opts.graceDur || 0.12;
      note(bar, beat - gDur, gDur * 0.95, gracePitch, patch, vel * 0.72, { ...opts, slideFrom: undefined });
      note(bar, beat, dur, targetPitch, patch, vel, opts);
    }
    function chord(bar, beat, dur, pitches, patch, vel = 0.65, opts = {}) {
      const spread = opts.spread ?? 0.28;
      pitches.forEach((p, idx) => {
        const pan = pitches.length > 1
          ? lerp(-spread, spread, idx / (pitches.length - 1)) + (opts.pan || 0)
          : (opts.pan || 0);
        note(bar, beat + (opts.strum || 0) * idx, dur, p, patch, vel, { ...opts, pan });
      });
    }
    function phrase(startBar, steps, patch, opts = {}) {
      for (const s of steps) {
        if (!s || s.length < 3) continue;
        const [beat, dur, pitch, vel = 0.82, extra = {}] = s;
        note(startBar, beat, dur, pitch, patch, vel, { ...opts, ...extra });
      }
    }
    function arp(startBar, barCount, chordFn, pattern, patch, vel = 0.65, opts = {}) {
      const stepBeats = opts.stepBeats || 0.25;
      for (let b = 0; b < barCount; b++) {
        const bar = startBar + b;
        const tones = chordFn(b);
        const stepsPerBar = Math.round(beatsPerBar / stepBeats);
        for (let i = 0; i < stepsPerBar; i++) {
          const idx = pattern[i % pattern.length];
          if (idx === null || idx === undefined || idx < 0) continue;
          const p = tones[idx % tones.length];
          const accent = i % 4 === 0 ? 1.12 : i % 2 === 0 ? 0.96 : 0.84;
          const pan = opts.pingPong ? (i % 2 === 0 ? -0.26 : 0.26) : (opts.pan ?? 0);
          note(bar, i * stepBeats, opts.durBeats || stepBeats * 0.92, p, patch, vel * accent, {
            ...opts,
            lane: opts.lane || 'arp',
            pan
          });
        }
      }
    }
    function drum(bar, beat, kind, vel = 0.85, pan = 0) {
      events.push({ timeBeats: bar * beatsPerBar + beat, drum: kind, vel, pan });
    }
    function groove(startBar, barCount, map, stepBeats = 0.25) {
      const panMap = {
        kick: 0, snare: 0, brush: 0.05, clap: 0,
        ch: -0.24, oh: -0.28, ride: 0.28, shaker: 0.30,
        tamb: 0.26, rim: -0.18, wood: 0.20,
        tomH: -0.22, tomM: 0.0, tomL: 0.24, cymbal: 0.22,
        taiko: 0.0, timpani: -0.10, marchSnare: 0.04,
        cannon: 0.0, shipBell: 0.26, sleigh: -0.26, castanet: 0.24
      };
      for (let b = 0; b < barCount; b++) {
        for (const [kind, pat] of Object.entries(map)) {
          for (let i = 0; i < pat.length; i++) {
            const ch = pat[i];
            if (ch === '.' || ch === ' ') continue;
            const v = ch === 'X' ? 1.0 : ch === 'x' ? 0.78 : ch === 'o' ? 0.52 : ch === 'g' ? 0.32 : 0.75;
            drum(startBar + b, i * stepBeats, kind, v, panMap[kind] || 0);
          }
        }
      }
    }
    return { events, note, chord, phrase, grace, arp, drum, groove };
  }

  const api = {
    LANES,
    midi,
    midiToHz,
    clamp,
    lerp,
    rng,
    PATCHES,
    composeSong,
    resolvePatternEvents,
    createReverbEngine,
    generateReverbIR,
    createComposer
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else global.TideMusicEngine = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
