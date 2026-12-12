'use strict';

// Export Tideglide tracks as human-editable Standard MIDI Format 1 (.mid) files.
// Usage:
//   node music-preview/export-midi.cjs               (export all 11 courses)
//   node music-preview/export-midi.cjs 0 1 6         (export specific course indices or ids)

const fs = require('node:fs');
const path = require('node:path');
const E = require('./engine.js');
const { ALL_TRACKS } = require('./render-wav.cjs');
const codec = require('./midi-codec.cjs');

const midiDir = path.join(__dirname, 'midi');
fs.mkdirSync(midiDir, { recursive: true });

function midiFileName(track) {
  return String(track.courseIndex + 1).padStart(2, '0') + '-' + track.id + '.mid';
}

function writeGuide() {
  const patchLines = Object.entries(codec.PATCH_TO_GM)
    .sort((a, b) => a[1] - b[1])
    .map(([patch, gm]) => `  GM ${String(gm).padStart(3)} -> [${patch}]`);
  const drumLines = Object.entries(codec.DRUM_TO_MIDI)
    .sort((a, b) => a[1] - b[1])
    .map(([drum, note]) => `  MIDI ${String(note).padStart(3)} -> ${drum}`);

  const guide = [
    '=== TIDEGLIDE MIDI EDITING GUIDE ===',
    '',
    '1. Open any XX-<course-id>.mid in FL Studio / Ableton / Logic / Cubase / Reaper / MuseScore.',
    '2. Each stem/instrument is separated into its own DAW track named "<lane> [<patch>]", e.g.:',
    '     lead [warmBrass]',
    '     counter [fiddle]',
    '     harmony [nylonPluck]',
    '     arp [steelPan]',
    '     pad [warmPad]',
    '     bass [slapBass]',
    '     drums [GM Kit]   (MIDI Channel 10)',
    '3. Edit notes, timing, velocity, tempo, or even swap a track instrument by changing [patch] in the track name.',
    '4. Save the edited .mid file, then re-render WAV with Tideglide\'s exact synth engine:',
    '     node music-preview/import-midi.cjs music-preview/midi/01-beacon-bay.mid',
    '   Or re-render ALL 11 MIDIs:',
    '     node music-preview/import-midi.cjs --all',
    '   Or also export browser overrides for audition.html:',
    '     node music-preview/import-midi.cjs music-preview/midi/01-beacon-bay.mid --write-override',
    '',
    '--- Available Tideglide Patches (for "<lane> [<patch>]") ---',
    ...patchLines,
    '',
    '--- Channel 10 Drum Pitch Map (1:1 Lossless) ---',
    ...drumLines,
    ''
  ].join('\n');

  fs.writeFileSync(path.join(midiDir, 'MIDI-GUIDE.txt'), guide, 'utf8');
}

function exportTracks(targets) {
  const results = [];
  for (const track of targets) {
    const buf = codec.trackToMidiBuffer(track);
    const fname = midiFileName(track);
    const outPath = path.join(midiDir, fname);
    fs.writeFileSync(outPath, buf);
    const parsed = codec.parseSmf(buf);
    results.push({
      courseIndex: track.courseIndex,
      id: track.id,
      name: track.name,
      file: fname,
      outPath,
      bytes: buf.length,
      midiTracks: parsed.tracks.length,
      events: track.events.length
    });
  }
  writeGuide();
  return results;
}

if (require.main === module) {
  const filterIds = process.argv.slice(2);
  const targets = filterIds.length
    ? ALL_TRACKS.filter(t => filterIds.includes(t.id) || filterIds.includes(String(t.courseIndex)))
    : ALL_TRACKS;

  const exported = exportTracks(targets);
  for (const r of exported) {
    console.log(
      `${r.file.padEnd(26)} | ${r.name} | ${r.midiTracks} MIDI tracks | ` +
      `${r.events} events | ${(r.bytes / 1024).toFixed(1)} KB`
    );
  }
  console.log(`Exported ${exported.length} MIDI file(s) to ${midiDir}`);
}

module.exports = { midiDir, midiFileName, exportTracks };
