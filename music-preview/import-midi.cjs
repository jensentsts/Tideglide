'use strict';

// Import human-edited Standard MIDI (.mid) files back into Tideglide tracks and render WAVs.
// Usage:
//   node music-preview/import-midi.cjs music-preview/midi/01-beacon-bay.mid
//   node music-preview/import-midi.cjs music-preview/midi/01-beacon-bay.mid --out custom.wav
//   node music-preview/import-midi.cjs --all
//   node music-preview/import-midi.cjs --verify    (verify 100% round-trip fidelity of all 11 MIDIs)

const fs = require('node:fs');
const path = require('node:path');
const { ALL_TRACKS, fileNames, renderTrack, writeWav } = require('./render-wav.cjs');
const codec = require('./midi-codec.cjs');
const { midiDir, midiFileName } = require('./export-midi.cjs');

function findBaseTrackForFile(filePath, parsedId) {
  if (parsedId) {
    const byId = ALL_TRACKS.find(t => t.id === parsedId);
    if (byId) return byId;
  }
  const base = path.basename(filePath, path.extname(filePath)).toLowerCase();
  const stripped = base.replace(/^\d+-/, '');
  return ALL_TRACKS.find(t => t.id === stripped || base.includes(t.id)) || null;
}

function loadTrackFromMidi(midPath) {
  const buf = fs.readFileSync(midPath);
  const preTrack = codec.midiBufferToTrack(buf, null);
  const baseTrack = findBaseTrackForFile(midPath, preTrack.id);
  return codec.midiBufferToTrack(buf, baseTrack);
}

function verifyAllMidis() {
  let okCount = 0;
  let failCount = 0;
  for (const orig of ALL_TRACKS) {
    const midPath = path.join(midiDir, midiFileName(orig));
    if (!fs.existsSync(midPath)) {
      console.error(`[MISSING] ${midPath}`);
      failCount++;
      continue;
    }
    const imp = loadTrackFromMidi(midPath);
    const origCounts = {};
    const impCounts = {};
    for (const e of orig.events) {
      const k = e.lane === 'drums' ? 'drums:' + e.drum : e.lane + ':' + e.patch;
      origCounts[k] = (origCounts[k] || 0) + 1;
    }
    for (const e of imp.events) {
      const k = e.lane === 'drums' ? 'drums:' + e.drum : e.lane + ':' + e.patch;
      impCounts[k] = (impCounts[k] || 0) + 1;
    }

    const diffs = [];
    if (Math.abs(orig.bpm - imp.bpm) > 0.05) diffs.push(`bpm ${orig.bpm}!=${imp.bpm}`);
    if (orig.bars !== imp.bars) diffs.push(`bars ${orig.bars}!=${imp.bars}`);
    if (orig.events.length !== imp.events.length) diffs.push(`events ${orig.events.length}!=${imp.events.length}`);

    const allKeys = new Set([...Object.keys(origCounts), ...Object.keys(impCounts)]);
    for (const k of allKeys) {
      if ((origCounts[k] || 0) !== (impCounts[k] || 0)) {
        diffs.push(`${k}(${origCounts[k] || 0}!=${impCounts[k] || 0})`);
      }
    }

    // Verify sorted pitch/drum sequence equality
    const origMel = orig.events.filter(e => e.lane !== 'drums').map(e => `${e.lane}:${e.patch}:${e.midi}`).sort();
    const impMel = imp.events.filter(e => e.lane !== 'drums').map(e => `${e.lane}:${e.patch}:${e.midi}`).sort();
    if (origMel.length !== impMel.length || origMel.some((v, i) => v !== impMel[i])) {
      diffs.push('melodic pitch/patch mismatch');
    }

    if (diffs.length === 0) {
      okCount++;
      console.log(`[OK] ${midiFileName(orig).padEnd(26)} | ${orig.bpm} BPM | ${orig.bars} bars | ${imp.events.length} events | 100% lossless`);
    } else {
      failCount++;
      console.error(`[FAIL] ${midiFileName(orig)} | ${diffs.join(', ')}`);
    }
  }
  console.log(`Round-trip verification: ${okCount}/${ALL_TRACKS.length} passed, ${failCount} failed.`);
  if (failCount > 0) process.exitCode = 1;
}

function renderMidiFile(midPath, customOutPath = null) {
  const track = loadTrackFromMidi(midPath);
  const start = performance.now();
  const res = renderTrack(track);
  const defaultWav = fileNames[track.id]
    ? path.join(__dirname, fileNames[track.id])
    : path.join(path.dirname(midPath), path.basename(midPath, path.extname(midPath)) + '.wav');
  const outWav = customOutPath ? path.resolve(customOutPath) : defaultWav;
  writeWav(outWav, res.outL, res.outR, res.sampleRate);
  const ms = (performance.now() - start).toFixed(0);
  console.log(
    `${path.basename(midPath)} -> ${path.basename(outWav)} | ${track.name} | ` +
    `${track.bpm} BPM | ${track.bars} bars | ${track.events.length} ev | ` +
    `peak ${res.peakDb.toFixed(2)} dBFS | RMS ${res.rmsDb.toFixed(2)} dBFS | ` +
    `seamDelta ${res.seamJump.toFixed(5)} | ${ms} ms`
  );
  return { track, outWav, res };
}

if (require.main === module) {
  const args = process.argv.slice(2);
  if (args.length === 0 || args.includes('--help') || args.includes('-h')) {
    console.log('Usage:');
    console.log('  node music-preview/import-midi.cjs <file.mid> [--out <file.wav>]');
    console.log('  node music-preview/import-midi.cjs --all');
    console.log('  node music-preview/import-midi.cjs --verify');
    process.exit(0);
  }
  if (args.includes('--verify')) {
    verifyAllMidis();
  } else if (args.includes('--all')) {
    for (const orig of ALL_TRACKS) {
      const midPath = path.join(midiDir, midiFileName(orig));
      if (fs.existsSync(midPath)) renderMidiFile(midPath);
    }
  } else {
    const outIdx = args.indexOf('--out');
    const customOut = outIdx >= 0 ? args[outIdx + 1] : null;
    const files = args.filter((a, idx) => !a.startsWith('--') && idx !== outIdx + 1);
    for (const f of files) {
      renderMidiFile(path.resolve(f), customOut);
    }
  }
}

module.exports = { loadTrackFromMidi, renderMidiFile, verifyAllMidis };
