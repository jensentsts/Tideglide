'use strict';

// Zero-dependency Standard MIDI File (SMF Format 1) codec for Tideglide music tracks.
// Shared by export-midi.cjs and import-midi.cjs for lossless human-editable round-trips.

const E = require('./engine.js');

const PPQ = 480; // Universal DAW resolution (divides 1/2, 1/3, 1/4, 1/6, 1/8, 1/12, 1/16, 1/32 cleanly)

// Bijective 1:1 General MIDI Channel 10 (index 9) percussion map covering all 22 Tideglide drums.
const DRUM_TO_MIDI = {
  cannon: 35,     // Acoustic Bass Drum (heavy sub boom)
  kick: 36,       // Bass Drum 1
  rim: 37,        // Side Stick / Rimshot
  snare: 38,      // Acoustic Snare
  clap: 39,       // Hand Clap
  marchSnare: 40, // Electric / Tight Marching Snare
  taiko: 41,      // Low Floor Tom / Taiko
  ch: 42,         // Closed Hi-Hat
  timpani: 43,    // High Floor Tom / Timpani
  brush: 44,      // Pedal Hi-Hat / Brush
  tomL: 45,       // Low Tom
  oh: 46,         // Open Hi-Hat
  tomM: 47,       // Low-Mid Tom
  cymbal: 49,     // Crash Cymbal 1
  tomH: 50,       // High Tom
  ride: 51,       // Ride Cymbal 1
  shipBell: 53,   // Ride Bell / Ship Bell
  tamb: 54,       // Tambourine
  shaker: 70,     // Maracas / Shaker
  castanet: 75,   // Claves / Castanet
  wood: 76,       // Hi Wood Block
  sleigh: 83      // Jingle Bell / Sleigh Bells
};

const MIDI_TO_DRUM = Object.fromEntries(
  Object.entries(DRUM_TO_MIDI).map(([k, v]) => [v, k])
);

// Fallback for extra GM percussion notes a human might add in a DAW.
const EXTRA_GM_DRUM_FALLBACK = {
  48: 'tomH',
  52: 'cymbal',
  55: 'cymbal',
  56: 'shipBell',
  57: 'cymbal',
  58: 'shaker',
  59: 'ride',
  60: 'tomH',
  61: 'tomM',
  62: 'tomH',
  63: 'tomM',
  64: 'tomL',
  65: 'tomH',
  66: 'tomL',
  67: 'shipBell',
  68: 'shipBell',
  69: 'shaker',
  77: 'wood',
  80: 'rim',
  81: 'shipBell',
  82: 'shaker',
  84: 'sleigh'
};

// Default stereo panning for drums when re-importing from MIDI.
const DRUM_DEFAULT_PAN = {
  kick: 0, snare: 0, brush: 0.05, clap: 0,
  ch: -0.24, oh: -0.28, ride: 0.28, shaker: 0.30,
  tamb: 0.26, rim: -0.18, wood: 0.20,
  tomH: -0.22, tomM: 0.0, tomL: 0.24, cymbal: 0.22,
  taiko: 0.0, timpani: -0.10, marchSnare: 0.04,
  cannon: 0.0, shipBell: 0.26, sleigh: -0.26, castanet: 0.24
};

// Accurate 0-indexed General MIDI Program Numbers for every Tideglide synth patch.
const PATCH_TO_GM = {
  rhodesEP: 4,         // Electric Piano 1
  clavDrive: 7,        // Clavinet
  crystalBell: 9,      // Glockenspiel
  glassPluck: 11,      // Vibraphone
  marimba: 12,         // Marimba
  clockChime: 14,      // Tubular Bells
  accordion: 21,       // Accordion
  concertina: 23,      // Tango Accordion
  nylonPluck: 24,      // Acoustic Guitar (nylon)
  mandolin: 25,        // Acoustic Guitar (steel)
  surfGuitar: 26,      // Electric Guitar (jazz)
  cleanGuitar: 27,     // Electric Guitar (clean)
  powerChords: 29,     // Overdriven Guitar
  distLead: 30,        // Distortion Guitar
  uprightBass: 32,     // Acoustic Bass
  slapBass: 36,        // Slap Bass 1
  acidBass: 37,        // Slap Bass 2 / Acid
  subSynthBass: 38,    // Synth Bass 1
  reeseBass: 39,       // Synth Bass 2
  pizzicato: 45,       // Pizzicato Strings
  stringEnsemble: 48,  // String Ensemble 1
  nordicChoir: 52,     // Choir Aahs
  alpineHorn: 60,      // French Horn
  warmBrass: 61,       // Brass Section
  synthBrassLead: 62,  // SynthBrass 1
  fluteLead: 73,       // Flute
  pennyWhistle: 78,    // Whistle
  analogArp: 80,       // Lead 1 (square)
  analogLead: 81,      // Lead 2 (sawtooth)
  auroraPad: 88,       // Pad 1 (new age)
  warmPad: 89,         // Pad 2 (warm)
  metalStab: 98,       // FX 3 (crystal)
  oudPluck: 105,       // Banjo / Oud
  shamisen: 106,       // Shamisen
  fiddle: 110,         // Fiddle
  steelPan: 114        // Steel Drums
};

const GM_TO_PATCH = Object.fromEntries(
  Object.entries(PATCH_TO_GM).map(([k, v]) => [v, k])
);

function fallbackPatchForGm(program, lane) {
  if (GM_TO_PATCH[program]) return GM_TO_PATCH[program];
  if (lane === 'bass') return program >= 36 ? 'slapBass' : 'uprightBass';
  if (lane === 'pad') return 'warmPad';
  if (lane === 'arp') return 'analogArp';
  if (program <= 7) return 'rhodesEP';
  if (program <= 15) return 'marimba';
  if (program <= 23) return 'accordion';
  if (program <= 27) return 'cleanGuitar';
  if (program <= 31) return 'distLead';
  if (program <= 39) return 'slapBass';
  if (program <= 47) return 'fiddle';
  if (program <= 55) return 'stringEnsemble';
  if (program <= 63) return 'warmBrass';
  if (program <= 79) return 'fluteLead';
  if (program <= 87) return 'analogLead';
  if (program <= 95) return 'warmPad';
  if (program <= 111) return 'oudPluck';
  return 'steelPan';
}

function parseKeySignature(keyStr) {
  // Returns { sf: signed int (-7..+7), mi: 0 major | 1 minor }
  const s = String(keyStr || 'C Major');
  const m = /\b([A-G][#b]?)\s*(Major|Minor|maj|min|m)?\b/i.exec(s);
  if (!m) return { sf: 0, mi: 0 };
  const tonic = m[1][0].toUpperCase() + (m[1][1] || '');
  const isMinor = m[2] && /^m(in)?$/i.test(m[2]) || (m[2] && /minor/i.test(m[2]));
  const majorMap = {
    Cb: -7, Gb: -6, Db: -5, Ab: -4, Eb: -3, Bb: -2, F: -1,
    C: 0, G: 1, D: 2, A: 3, E: 4, B: 5, 'F#': 6, 'C#': 7
  };
  const minorMap = {
    Ab: -7, Eb: -6, Bb: -5, F: -4, C: -3, G: -2, D: -1,
    A: 0, E: 1, B: 2, 'F#': 3, 'C#': 4, 'G#': 5, 'D#': 6, 'A#': 7
  };
  if (isMinor) return { sf: minorMap[tonic] ?? 0, mi: 1 };
  return { sf: majorMap[tonic] ?? 0, mi: 0 };
}

function encodeVarLen(value) {
  let v = Math.max(0, Math.round(value)) >>> 0;
  const bytes = [v & 0x7f];
  v >>>= 7;
  while (v > 0) {
    bytes.push((v & 0x7f) | 0x80);
    v >>>= 7;
  }
  bytes.reverse();
  return bytes;
}

function makeMetaEvent(tick, type, dataBytes, order = 0) {
  const data = Buffer.isBuffer(dataBytes) ? [...dataBytes] : dataBytes;
  return {
    tick: Math.max(0, Math.round(tick)),
    order,
    bytes: [0xff, type, ...encodeVarLen(data.length), ...data]
  };
}

function makeTextMeta(tick, type, text, order = 0) {
  return makeMetaEvent(tick, type, Buffer.from(String(text), 'utf8'), order);
}

function buildTrackChunk(events) {
  events.sort((a, b) => (a.tick - b.tick) || (a.order - b.order));
  const body = [];
  let lastTick = 0;
  for (const ev of events) {
    const delta = Math.max(0, ev.tick - lastTick);
    lastTick = ev.tick;
    const vlq = encodeVarLen(delta);
    for (let i = 0; i < vlq.length; i++) body.push(vlq[i]);
    for (let i = 0; i < ev.bytes.length; i++) body.push(ev.bytes[i]);
  }
  // End of Track meta event
  body.push(0x00, 0xff, 0x2f, 0x00);
  const header = Buffer.alloc(8);
  header.write('MTrk', 0, 'ascii');
  header.writeUInt32BE(body.length, 4);
  return Buffer.concat([header, Buffer.from(body)]);
}

function buildSmf(trackChunks, ppq = PPQ) {
  const header = Buffer.alloc(14);
  header.write('MThd', 0, 'ascii');
  header.writeUInt32BE(6, 4);
  header.writeUInt16BE(1, 8); // Format 1 (multi-track synchronous)
  header.writeUInt16BE(trackChunks.length, 10);
  header.writeUInt16BE(ppq, 12);
  return Buffer.concat([header, ...trackChunks]);
}

function parseSmf(buffer) {
  const buf = Buffer.isBuffer(buffer) ? buffer : Buffer.from(buffer);
  if (buf.length < 14 || buf.toString('ascii', 0, 4) !== 'MThd') {
    throw new Error('Invalid MIDI file: missing MThd header');
  }
  const headerLen = buf.readUInt32BE(4);
  const format = buf.readUInt16BE(8);
  const numTracks = buf.readUInt16BE(10);
  const division = buf.readUInt16BE(12);
  if (division & 0x8000) {
    throw new Error('SMPTE timecode MIDI files are not supported (expected PPQ ticks/quarter)');
  }
  const ppq = division;
  let pos = 8 + headerLen;
  const tracks = [];

  function readVarLen(end) {
    let val = 0;
    let b = 0;
    for (let i = 0; i < 4 && pos < end; i++) {
      b = buf[pos++];
      val = (val << 7) | (b & 0x7f);
      if ((b & 0x80) === 0) break;
    }
    return val;
  }

  for (let t = 0; t < numTracks && pos + 8 <= buf.length; t++) {
    const tag = buf.toString('ascii', pos, pos + 4);
    const len = buf.readUInt32BE(pos + 4);
    pos += 8;
    const end = Math.min(buf.length, pos + len);
    if (tag !== 'MTrk') {
      pos = end;
      continue;
    }

    let tick = 0;
    let runningStatus = 0;
    const events = [];

    while (pos < end) {
      const delta = readVarLen(end);
      tick += delta;
      if (pos >= end) break;
      let status = buf[pos];
      if (status < 0x80) {
        if (!runningStatus) throw new Error('MIDI running status without prior status byte');
        status = runningStatus;
      } else {
        pos++;
        if (status < 0xf0) runningStatus = status;
      }

      if (status === 0xff) {
        const metaType = buf[pos++];
        const mLen = readVarLen(end);
        const data = buf.subarray(pos, Math.min(end, pos + mLen));
        pos += mLen;
        events.push({ kind: 'meta', tick, metaType, data });
        if (metaType === 0x2f) break;
      } else if (status === 0xf0 || status === 0xf7) {
        const sLen = readVarLen(end);
        pos += sLen;
      } else {
        const type = status & 0xf0;
        const ch = status & 0x0f;
        if (type === 0xc0 || type === 0xd0) {
          const d1 = buf[pos++];
          events.push({ kind: 'chan', tick, type, ch, d1, d2: 0 });
        } else {
          const d1 = buf[pos++];
          const d2 = buf[pos++];
          events.push({ kind: 'chan', tick, type, ch, d1, d2 });
        }
      }
    }
    tracks.push(events);
    pos = end;
  }

  return { format, ppq, tracks };
}

function trackToMidiBuffer(track) {
  const bpm = track.bpm || 140;
  const beatsPerBar = track.beatsPerBar || 4;
  const totalBars = track.bars || 48;
  const totalBeats = totalBars * beatsPerBar;
  const usPerBeat = Math.round(60000000 / bpm);

  // Track 0: Tempo, Time Signature, Key Signature, Section Markers, Tideglide Metadata
  const t0 = [];
  t0.push(makeTextMeta(0, 0x03, `Tideglide ${String(track.courseIndex + 1).padStart(2, '0')} - ${track.en} (${track.name})`, 0));
  t0.push(makeTextMeta(0, 0x01, 'tideglide:meta=' + JSON.stringify({
    courseIndex: track.courseIndex,
    id: track.id,
    name: track.name,
    en: track.en,
    key: track.key,
    bpm,
    bars: totalBars,
    beatsPerBar,
    swing: track.swing || 0,
    fx: track.fx
  }), 1));
  // Tempo meta (0x51)
  t0.push(makeMetaEvent(0, 0x51, [
    (usPerBeat >>> 16) & 0xff,
    (usPerBeat >>> 8) & 0xff,
    usPerBeat & 0xff
  ], 2));
  // Time signature meta (0x58): beatsPerBar/4
  t0.push(makeMetaEvent(0, 0x58, [beatsPerBar, 2, 24, 8], 3));
  // Key signature meta (0x59)
  const ks = parseKeySignature(track.key);
  t0.push(makeMetaEvent(0, 0x59, [ks.sf & 0xff, ks.mi], 4));

  // Section markers along DAW timeline
  for (const sec of (track.sections || [])) {
    const secTick = Math.round(sec.startBar * beatsPerBar * PPQ);
    t0.push(makeTextMeta(secTick, 0x06, `Bar ${sec.startBar + 1}: ${sec.name}`, 5));
  }
  // End-of-loop marker at totalBeats so DAWs show exact 48-bar loop boundary
  t0.push(makeTextMeta(Math.round(totalBeats * PPQ), 0x06, 'LOOP END', 6));

  // Group events into clean per-(lane, patch) DAW tracks + single GM Ch 10 drums track
  const melodicGroups = new Map();
  const drumEvents = [];
  const laneOrder = new Map(E.LANES.map((l, idx) => [l, idx]));

  for (const ev of (track.events || [])) {
    if (ev.timeBeats < 0 || ev.timeBeats >= totalBeats) continue;
    if (ev.lane === 'drums' || ev.drum) {
      drumEvents.push(ev);
    } else {
      const lane = ev.lane || 'lead';
      const patch = ev.patch || 'warmBrass';
      const key = `${lane}::${patch}`;
      if (!melodicGroups.has(key)) {
        melodicGroups.set(key, {
          lane,
          patch,
          firstTime: ev.timeBeats,
          notes: []
        });
      }
      const g = melodicGroups.get(key);
      if (ev.timeBeats < g.firstTime) g.firstTime = ev.timeBeats;
      g.notes.push(ev);
    }
  }

  const orderedGroups = [...melodicGroups.values()].sort((a, b) => {
    const la = laneOrder.get(a.lane) ?? 99;
    const lb = laneOrder.get(b.lane) ?? 99;
    if (la !== lb) return la - lb;
    return a.firstTime - b.firstTime;
  });

  // Allocate dedicated MIDI channels (skip ch 9 which is GM Percussion)
  const melodicChannels = [0, 1, 2, 3, 4, 5, 6, 7, 8, 10, 11, 12, 13, 14, 15];
  const chunks = [buildTrackChunk(t0)];

  orderedGroups.forEach((g, idx) => {
    const ch = melodicChannels[idx % melodicChannels.length];
    const gmProg = PATCH_TO_GM[g.patch] ?? 81;
    const avgPan = g.notes.reduce((s, n) => s + (n.pan || 0), 0) / Math.max(1, g.notes.length);
    const panMidi = E.clamp(Math.round((avgPan + 1) * 63.5), 0, 127);
    const hasSlides = g.notes.some(n => n.slideHz && n.slideHz > 0);
    const avgCutoff = g.notes.reduce((s, n) => s + (n.cutoffScale ?? 1), 0) / Math.max(1, g.notes.length);

    const evs = [];
    // Track name embeds exact lane & Tideglide patch so DAWs preserve it on save/export!
    evs.push(makeTextMeta(0, 0x03, `${g.lane} [${g.patch}]`, 0));
    evs.push(makeTextMeta(0, 0x01, `tideglide:track=${JSON.stringify({
      lane: g.lane,
      patch: g.patch,
      pan: +avgPan.toFixed(3),
      cutoffScale: +avgCutoff.toFixed(3)
    })}`, 1));
    // GM Program Change
    evs.push({ tick: 0, order: 2, bytes: [0xc0 | ch, gmProg & 0x7f] });
    // CC7 Channel Volume (110), CC10 Pan
    evs.push({ tick: 0, order: 3, bytes: [0xb0 | ch, 7, 110] });
    evs.push({ tick: 0, order: 4, bytes: [0xb0 | ch, 10, panMidi] });

    if (hasSlides) {
      // Set RPN 0,0 Pitch Bend Sensitivity = ±2 semitones (standard GM)
      evs.push({ tick: 0, order: 5, bytes: [0xb0 | ch, 101, 0] });
      evs.push({ tick: 0, order: 6, bytes: [0xb0 | ch, 100, 0] });
      evs.push({ tick: 0, order: 7, bytes: [0xb0 | ch, 6, 2] });
      evs.push({ tick: 0, order: 8, bytes: [0xb0 | ch, 38, 0] });
      // Center pitch bend
      evs.push({ tick: 0, order: 9, bytes: [0xe0 | ch, 0x00, 0x40] });
    }

    // Prepare notes & prevent overlapping identical-pitch stuck notes in DAWs
    const prepared = g.notes.map(n => {
      const startTick = Math.max(0, Math.round(n.timeBeats * PPQ));
      const durTicks = Math.max(12, Math.round((n.durBeats || 0.5) * PPQ));
      const endTick = Math.min(Math.round(totalBeats * PPQ), startTick + durTicks);
      return {
        midi: E.clamp(Math.round(n.midi), 0, 127),
        startTick,
        endTick: Math.max(startTick + 1, endTick),
        velMidi: E.clamp(Math.round((n.vel ?? 0.8) * 100), 1, 127),
        slideHz: n.slideHz || 0,
        hz: n.hz || E.midiToHz(n.midi),
        slideSec: n.slideSec || 0.06
      };
    });

    const byPitch = new Map();
    for (const n of prepared) {
      if (!byPitch.has(n.midi)) byPitch.set(n.midi, []);
      byPitch.get(n.midi).push(n);
    }
    for (const list of byPitch.values()) {
      list.sort((a, b) => a.startTick - b.startTick);
      for (let i = 0; i < list.length - 1; i++) {
        if (list[i].endTick >= list[i + 1].startTick) {
          list[i].endTick = Math.max(list[i].startTick + 1, list[i + 1].startTick - 1);
        }
      }
    }

    for (const n of prepared) {
      if (n.slideHz > 0 && n.hz > 0) {
        const semiDiff = 12 * Math.log2(n.slideHz / n.hz);
        const norm = E.clamp(semiDiff / 2, -1, 1);
        const pbStart = Math.round(8192 + norm * 8191);
        const slideTicks = Math.max(12, Math.round(n.slideSec * (bpm / 60) * PPQ));
        const steps = 4;
        for (let s = 0; s <= steps; s++) {
          const t = n.startTick + Math.round((slideTicks * s) / steps);
          const pb = s === steps ? 8192 : Math.round(E.lerp(pbStart, 8192, s / steps));
          const lsb = pb & 0x7f;
          const msb = (pb >>> 7) & 0x7f;
          evs.push({ tick: t, order: s === 0 ? 18 : 22, bytes: [0xe0 | ch, lsb, msb] });
        }
      }
      // NoteOff (order 10) always precedes NoteOn (order 20) at identical ticks
      evs.push({ tick: n.startTick, order: 20, bytes: [0x90 | ch, n.midi, n.velMidi] });
      evs.push({ tick: n.endTick, order: 10, bytes: [0x80 | ch, n.midi, 0] });
    }

    chunks.push(buildTrackChunk(evs));
  });

  // Final Track: Drums on GM Channel 10 (index 9)
  if (drumEvents.length > 0) {
    const ch = 9;
    const evs = [];
    evs.push(makeTextMeta(0, 0x03, 'drums [GM Kit]', 0));
    evs.push(makeTextMeta(0, 0x01, 'tideglide:track={"lane":"drums","patch":"drums"}', 1));
    evs.push({ tick: 0, order: 2, bytes: [0xc0 | ch, 0] }); // Standard GM Drum Kit
    evs.push({ tick: 0, order: 3, bytes: [0xb0 | ch, 7, 112] });

    const preparedDrums = drumEvents.map(d => {
      const note = DRUM_TO_MIDI[d.drum] ?? 38;
      const startTick = Math.max(0, Math.round(d.timeBeats * PPQ));
      const endTick = Math.min(Math.round(totalBeats * PPQ), startTick + 120);
      return {
        midi: note,
        startTick,
        endTick: Math.max(startTick + 1, endTick),
        velMidi: E.clamp(Math.round((d.vel ?? 0.8) * 100), 1, 127)
      };
    });

    const byNote = new Map();
    for (const d of preparedDrums) {
      if (!byNote.has(d.midi)) byNote.set(d.midi, []);
      byNote.get(d.midi).push(d);
    }
    for (const list of byNote.values()) {
      list.sort((a, b) => a.startTick - b.startTick);
      for (let i = 0; i < list.length - 1; i++) {
        if (list[i].endTick >= list[i + 1].startTick) {
          list[i].endTick = Math.max(list[i].startTick + 1, list[i + 1].startTick - 1);
        }
      }
    }

    for (const d of preparedDrums) {
      evs.push({ tick: d.startTick, order: 20, bytes: [0x90 | ch, d.midi, d.velMidi] });
      evs.push({ tick: d.endTick, order: 10, bytes: [0x80 | ch, d.midi, 0] });
    }
    chunks.push(buildTrackChunk(evs));
  }

  return buildSmf(chunks, PPQ);
}

function parseTrackNameLanePatch(trackName, isDrumChannel, gmProgram) {
  if (isDrumChannel) return { lane: 'drums', patch: 'drums' };
  const s = String(trackName || '').trim();
  // Match canonical format: "lead [warmBrass]" or "counter [fiddle]"
  const m = /^(lead|counter|harmony|arp|pad|bass|drums)\s*\[([^\]]+)\]/i.exec(s);
  if (m) {
    const lane = m[1].toLowerCase();
    const patch = m[2].trim();
    if (lane === 'drums') return { lane: 'drums', patch: 'drums' };
    if (E.PATCHES[patch]) return { lane, patch };
    return { lane, patch: fallbackPatchForGm(gmProgram, lane) };
  }
  // Friendly DAW track-name heuristics if user renamed track
  const low = s.toLowerCase();
  let lane = 'lead';
  if (/drum|perc|kit/.test(low)) return { lane: 'drums', patch: 'drums' };
  if (/bass/.test(low)) lane = 'bass';
  else if (/pad|string|choir/.test(low)) lane = 'pad';
  else if (/arp|pluck/.test(low)) lane = 'arp';
  else if (/harm|chord|piano|rhodes|guitar/.test(low)) lane = 'harmony';
  else if (/counter|duet|bell|chime/.test(low)) lane = 'counter';
  else if (/lead|melody|brass|flute|whistle|fiddle|accordion/.test(low)) lane = 'lead';

  // Check if any exact Tideglide patch name appears in the track name
  for (const pName of Object.keys(E.PATCHES)) {
    if (low.includes(pName.toLowerCase())) return { lane, patch: pName };
  }
  return { lane, patch: fallbackPatchForGm(gmProgram, lane) };
}

function midiBufferToTrack(buffer, baseTrack = null) {
  const smf = parseSmf(buffer);
  const ppq = smf.ppq || PPQ;

  let meta = {};
  let bpm = baseTrack ? baseTrack.bpm : 140;
  let beatsPerBar = baseTrack ? (baseTrack.beatsPerBar || 4) : 4;
  let titleFromMidi = '';
  const markers = [];

  // Scan Track 0 (and any track) for tempo, time sig, tideglide:meta, and section markers
  for (const tr of smf.tracks) {
    for (const ev of tr) {
      if (ev.kind !== 'meta') continue;
      if (ev.metaType === 0x51 && ev.data.length === 3 && ev.tick === 0) {
        const us = (ev.data[0] << 16) | (ev.data[1] << 8) | ev.data[2];
        if (us > 0) bpm = Math.round((60000000 / us) * 100) / 100;
        // Snap near-integer BPMs cleanly (e.g. 142.0001 -> 142)
        if (Math.abs(bpm - Math.round(bpm)) < 0.05) bpm = Math.round(bpm);
      } else if (ev.metaType === 0x58 && ev.data.length >= 2 && ev.tick === 0) {
        beatsPerBar = ev.data[0] || 4;
      } else if (ev.metaType === 0x01) {
        const text = ev.data.toString('utf8');
        if (text.startsWith('tideglide:meta=')) {
          try { meta = JSON.parse(text.slice('tideglide:meta='.length)); } catch (_) {}
        }
      } else if (ev.metaType === 0x06) {
        const text = ev.data.toString('utf8').trim();
        if (text && text !== 'LOOP END') {
          markers.push({ tick: ev.tick, text });
        }
      } else if (ev.metaType === 0x03 && !titleFromMidi) {
        titleFromMidi = ev.data.toString('utf8').trim();
      }
    }
  }

  const resolvedEvents = [];
  let maxEndBeat = 0;

  for (const tr of smf.tracks) {
    let trackName = '';
    let trackMeta = null;
    let gmProgram = 81;
    let trackPan = 0;
    let sawPan = false;
    let hasDrumChannel = false;
    let hasAnyNote = false;

    const activeNotes = new Map(); // key `${ch}:${pitch}` -> array of { startTick, vel }
    const trackNotes = [];
    const pitchBends = [];

    for (const ev of tr) {
      if (ev.kind === 'meta') {
        if (ev.metaType === 0x03 && !trackName) {
          trackName = ev.data.toString('utf8').trim();
        } else if (ev.metaType === 0x01) {
          const text = ev.data.toString('utf8');
          if (text.startsWith('tideglide:track=')) {
            try { trackMeta = JSON.parse(text.slice('tideglide:track='.length)); } catch (_) {}
          }
        }
      } else if (ev.kind === 'chan') {
        if (ev.type === 0xc0) {
          gmProgram = ev.d1;
        } else if (ev.type === 0xb0 && ev.d1 === 10 && !sawPan) {
          trackPan = E.clamp((ev.d2 / 63.5) - 1, -0.9, 0.9);
          sawPan = true;
        } else if (ev.type === 0xe0) {
          const val = ((ev.d2 & 0x7f) << 7) | (ev.d1 & 0x7f);
          pitchBends.push({ tick: ev.tick, val });
        } else if (ev.type === 0x90 && ev.d2 > 0) {
          hasAnyNote = true;
          if (ev.ch === 9) hasDrumChannel = true;
          const k = `${ev.ch}:${ev.d1}`;
          if (!activeNotes.has(k)) activeNotes.set(k, []);
          activeNotes.get(k).push({ startTick: ev.tick, vel: ev.d2, ch: ev.ch, pitch: ev.d1 });
        } else if (ev.type === 0x80 || (ev.type === 0x90 && ev.d2 === 0)) {
          const k = `${ev.ch}:${ev.d1}`;
          const stack = activeNotes.get(k);
          if (stack && stack.length > 0) {
            const on = stack.shift();
            trackNotes.push({
              ch: on.ch,
              pitch: on.pitch,
              startTick: on.startTick,
              endTick: Math.max(on.startTick + 1, ev.tick),
              velMidi: on.vel
            });
          }
        }
      }
    }

    // Close any dangling notes cleanly
    for (const stack of activeNotes.values()) {
      for (const on of stack) {
        trackNotes.push({
          ch: on.ch,
          pitch: on.pitch,
          startTick: on.startTick,
          endTick: on.startTick + Math.round(ppq * 0.5),
          velMidi: on.vel
        });
      }
    }

    if (!hasAnyNote || trackNotes.length === 0) continue;

    // Determine lane & Tideglide patch (prefer Track Name if human edited it, then trackMeta, then GM)
    const parsedFromName = parseTrackNameLanePatch(trackName, hasDrumChannel, gmProgram);
    let lane = parsedFromName.lane;
    let patch = parsedFromName.patch;
    // If Track Name had no explicit [patch] and trackMeta matches, use trackMeta
    const hasExplicitBracket = /\[[^\]]+\]/.test(trackName);
    if (!hasExplicitBracket && trackMeta && !hasDrumChannel) {
      if (trackMeta.lane) lane = trackMeta.lane;
      if (trackMeta.patch && E.PATCHES[trackMeta.patch]) patch = trackMeta.patch;
    }

    const cutoffScale = (trackMeta && typeof trackMeta.cutoffScale === 'number') ? trackMeta.cutoffScale : 1.0;

    if (lane === 'drums' || hasDrumChannel) {
      for (const n of trackNotes) {
        const timeBeats = n.startTick / ppq;
        const drum = MIDI_TO_DRUM[n.pitch] || EXTRA_GM_DRUM_FALLBACK[n.pitch] || 'snare';
        maxEndBeat = Math.max(maxEndBeat, timeBeats + 0.25);
        resolvedEvents.push({
          timeBeats,
          lane: 'drums',
          drum,
          vel: E.clamp(n.velMidi / 100, 0.05, 1.25),
          pan: DRUM_DEFAULT_PAN[drum] ?? 0
        });
      }
    } else {
      // Index pitch bends near note onsets to recover portamento slides
      for (let i = 0; i < trackNotes.length; i++) {
        const n = trackNotes[i];
        const timeBeats = n.startTick / ppq;
        const durBeats = Math.max(0.05, (n.endTick - n.startTick) / ppq);
        maxEndBeat = Math.max(maxEndBeat, timeBeats + durBeats);

        let slideHz = 0;
        let slideSec = 0.06;
        if (pitchBends.length > 0) {
          const pbAtStart = pitchBends.find(p => Math.abs(p.tick - n.startTick) <= 4 && Math.abs(p.val - 8192) > 400);
          if (pbAtStart) {
            const semis = ((pbAtStart.val - 8192) / 8191) * 2;
            slideHz = E.midiToHz(n.pitch + semis);
            const pbEnd = pitchBends.find(p => p.tick > pbAtStart.tick && Math.abs(p.val - 8192) <= 200);
            if (pbEnd) {
              const dtBeats = (pbEnd.tick - pbAtStart.tick) / ppq;
              slideSec = E.clamp(dtBeats * (60 / bpm), 0.02, 0.25);
            }
          }
        }

        // Preserve gentle stereo spread on arp tracks when pan is centered
        let pan = sawPan ? trackPan : (trackMeta?.pan ?? 0);
        if (lane === 'arp' && Math.abs(pan) < 0.08) {
          pan = (i % 2 === 0) ? -0.24 : 0.24;
        }

        resolvedEvents.push({
          timeBeats,
          durBeats,
          lane,
          patch,
          midi: n.pitch,
          hz: E.midiToHz(n.pitch),
          slideHz,
          slideSec,
          vel: E.clamp(n.velMidi / 100, 0.05, 1.25),
          pan,
          cutoffScale
        });
      }
    }
  }

  resolvedEvents.sort((a, b) => a.timeBeats - b.timeBeats);

  // Preserve original bar count unless human extended the song beyond it
  const minBars = Math.max(4, Math.ceil(maxEndBeat / beatsPerBar));
  const bars = meta.bars
    ? Math.max(meta.bars, minBars)
    : (baseTrack ? Math.max(baseTrack.bars, minBars) : Math.ceil(minBars / 4) * 4);

  // Build sections from MIDI markers if available, else fall back to baseTrack
  let sections = baseTrack ? baseTrack.sections : [];
  if (markers.length >= 2) {
    const sortedM = markers
      .map(m => ({
        startBar: Math.round(m.tick / (ppq * beatsPerBar)),
        name: m.text.replace(/^Bar\s+\d+\s*:\s*/i, '').trim()
      }))
      .sort((a, b) => a.startBar - b.startBar);
    sections = sortedM.map((m, idx) => ({
      startBar: m.startBar,
      endBar: idx < sortedM.length - 1 ? sortedM[idx + 1].startBar : bars,
      name: m.name
    }));
  }

  return {
    id: meta.id || baseTrack?.id || 'custom-midi',
    courseIndex: meta.courseIndex ?? baseTrack?.courseIndex ?? 0,
    name: meta.name || baseTrack?.name || titleFromMidi || 'Custom MIDI',
    en: meta.en || baseTrack?.en || 'CUSTOM MIDI',
    key: meta.key || baseTrack?.key || 'C Major',
    bpm,
    beatsPerBar,
    bars,
    loopBar: 0,
    swing: meta.swing ?? baseTrack?.swing ?? 0,
    style: baseTrack?.style || 'MIDI Edited Track',
    desc: baseTrack?.desc || 'Imported from human-edited Standard MIDI file.',
    palette: baseTrack?.palette || ['#508da7', '#ffd2a1', '#ffe8b0', '#748a91', '#a37d63'],
    fx: meta.fx || baseTrack?.fx || {
      delayTimeBeats: 0.375,
      delayFeedback: 0.25,
      delayWet: 0.20,
      reverbWet: 0.28,
      reverbDamp: 4800,
      duckDepth: 0.20
    },
    sections,
    events: resolvedEvents
  };
}

module.exports = {
  PPQ,
  DRUM_TO_MIDI,
  MIDI_TO_DRUM,
  PATCH_TO_GM,
  GM_TO_PATCH,
  trackToMidiBuffer,
  midiBufferToTrack,
  parseSmf
};
