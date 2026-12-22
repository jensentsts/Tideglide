const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const {bundledSource, offlinePage, root} = require('../server/assets.cjs');

function createMockAudioContext() {
  const ctx = {
    state: 'running',
    sampleRate: 44100,
    currentTime: 10,
    destination: {kind: 'destination'},
    gains: [],
    oscillators: [],
    bufferSources: [],
    convolvers: [],
    resume() {
      this.state = 'running';
      return Promise.resolve();
    },
    _param(initial = 0) {
      return {
        value: initial,
        targets: [],
        ramps: [],
        setValueAtTime(v, t) { this.value = v; this.ramps.push({op: 'set', v, t}); },
        linearRampToValueAtTime(v, t) { this.value = v; this.ramps.push({op: 'lin', v, t}); },
        exponentialRampToValueAtTime(v, t) { this.value = v; this.ramps.push({op: 'exp', v, t}); },
        setTargetAtTime(v, t, tau) { this.value = v; this.targets.push({v, t, tau}); },
        cancelScheduledValues(t) { this.ramps.push({op: 'cancel', t}); },
        cancelAndHoldAtTime(t) { this.ramps.push({op: 'hold', t}); }
      };
    },
    createGain() {
      const node = {
        kind: 'gain',
        gain: this._param(1),
        connected: [],
        disconnected: false,
        connect(dst) { this.connected.push(dst); return dst; },
        disconnect() { this.disconnected = true; }
      };
      this.gains.push(node);
      return node;
    },
    createBiquadFilter() {
      return {
        kind: 'filter',
        type: 'lowpass',
        frequency: this._param(1000),
        Q: this._param(1),
        connect(dst) { return dst; },
        disconnect() {}
      };
    },
    createDynamicsCompressor() {
      return {
        kind: 'compressor',
        threshold: this._param(-10),
        knee: this._param(12),
        ratio: this._param(3),
        attack: this._param(0.008),
        release: this._param(0.14),
        connect(dst) { return dst; },
        disconnect() {}
      };
    },
    createDelay() {
      return {
        kind: 'delay',
        delayTime: this._param(0.25),
        connect(dst) { return dst; },
        disconnect() {}
      };
    },
    createChannelSplitter() { return {kind: 'splitter', connect(dst) { return dst; }, disconnect() {}}; },
    createChannelMerger() { return {kind: 'merger', connect(dst) { return dst; }, disconnect() {}}; },
    createConvolver() {
      const node = {kind: 'convolver', normalize: true, buffer: null, connect(dst) { return dst; }, disconnect() {}};
      this.convolvers.push(node);
      return node;
    },
    createStereoPanner() {
      return {kind: 'panner', pan: this._param(0), connect(dst) { return dst; }, disconnect() {}};
    },
    createPeriodicWave(real, imag, opts) { return {real, imag, opts}; },
    createBuffer(channels, length, sampleRate) {
      const data = Array.from({length: channels}, () => new Float32Array(length));
      return {numberOfChannels: channels, length, sampleRate, getChannelData: i => data[i]};
    },
    createOscillator() {
      const osc = {
        kind: 'osc',
        type: 'sine',
        frequency: this._param(440),
        startedAt: null,
        stoppedAt: null,
        onended: null,
        setPeriodicWave(w) { this.wave = w; },
        connect(dst) { return dst; },
        disconnect() {},
        start(t = 0) { this.startedAt = t; },
        stop(t = 0) { this.stoppedAt = t; }
      };
      this.oscillators.push(osc);
      return osc;
    },
    createBufferSource() {
      const src = {
        kind: 'bufsrc',
        buffer: null,
        loop: false,
        startedAt: null,
        stoppedAt: null,
        onended: null,
        connect(dst) { return dst; },
        disconnect() {},
        start(t = 0) { this.startedAt = t; },
        stop(t = 0) { this.stoppedAt = t; }
      };
      this.bufferSources.push(src);
      return src;
    }
  };
  return ctx;
}

const timers = new Map();
let nextTimerId = 1;
let latestCtx = null;

const storage = new Map();
const context = {
  window: {
    localStorage: {
      get length() { return storage.size; },
      key: i => [...storage.keys()][i],
      getItem: k => storage.get(k),
      setItem: (k, v) => storage.set(k, v),
      removeItem: k => storage.delete(k)
    },
    AudioContext: function MockAC() {
      latestCtx = createMockAudioContext();
      return latestCtx;
    }
  },
  setInterval(fn, ms) {
    const id = nextTimerId++;
    timers.set(id, {fn, ms, kind: 'interval'});
    return id;
  },
  clearInterval(id) { timers.delete(id); },
  setTimeout(fn, ms) {
    const id = nextTimerId++;
    timers.set(id, {fn, ms, kind: 'timeout'});
    return id;
  },
  clearTimeout(id) { timers.delete(id); }
};

const source = bundledSource();
const cut = source.indexOf('const root=document.getElementById');
assert.ok(cut > 0, 'expected client/interface.js boundary in bundled source');
vm.runInNewContext(
  source.slice(0, cut) +
  'globalThis.musicApi={courseMusicPlace,COURSE_MUSIC_PLACES,TideMusicEngine,TIDE_MUSIC_TRACKS,MUSIC_MIX_PRESETS,isBottomQuarterRank,computeRaceMusicState,Sound,courses,FORMATS,makeMeet,updateBoundary,recover,boundarySeconds,respawnProtection,STEP,readSettings};})();',
  context
);

const {
  TideMusicEngine, TIDE_MUSIC_TRACKS, MUSIC_MIX_PRESETS, isBottomQuarterRank, computeRaceMusicState,
  Sound, courses, FORMATS, makeMeet, updateBoundary, recover, boundarySeconds, respawnProtection, STEP, readSettings
} = context.musicApi;
const expectedLanes = ['lead', 'counter', 'harmony', 'arp', 'pad', 'bass', 'drums'];

// 1. Validate all course tracks, 48-bar loop structure, patches, and event integrity.
assert.equal(courses.length, 12);
assert.deepEqual([...TIDE_MUSIC_TRACKS.courseIds], Array.from(courses, r => r.id));
for (let id = 0; id < courses.length; id++) {
  assert.equal(TIDE_MUSIC_TRACKS.hasTrack(id), true, `course ${id} must have a track`);
  const tr = TIDE_MUSIC_TRACKS.getTrack(id);
  assert.equal(tr.courseIndex, id);
  assert.equal(tr.bars, 48, `track ${tr.id} must be 48 bars`);
  assert.equal(tr.beatsPerBar, 4);
  assert.ok(tr.bpm >= 136 && tr.bpm <= 156, `track ${tr.id} should be racing tempo`);
  const totalBeats = tr.bars * tr.beatsPerBar;
  assert.ok(tr.events.length > 2000, `track ${tr.id} should have rich dopamine racing density`);
  const lanesSeen = new Set();
  let prevBeat = -1;
  for (const ev of tr.events) {
    assert.ok(ev.timeBeats >= 0 && ev.timeBeats < totalBeats, `event out of loop range: ${ev.timeBeats}`);
    assert.ok(ev.timeBeats >= prevBeat - 1e-9, 'events must be sorted by timeBeats');
    prevBeat = ev.timeBeats;
    assert.ok(expectedLanes.includes(ev.lane), `invalid lane ${ev.lane}`);
    lanesSeen.add(ev.lane);
    assert.ok(Number.isFinite(ev.vel) && ev.vel > 0 && ev.vel <= 1.25);
    if (ev.lane !== 'drums') {
      assert.ok(TideMusicEngine.PATCHES[ev.patch], `unknown patch ${ev.patch}`);
      assert.ok(Number.isFinite(ev.hz) && ev.hz > 20 && ev.hz < 12000);
      assert.ok(Number.isFinite(ev.durBeats) && ev.durBeats > 0);
    }
  }
  assert.deepEqual([...lanesSeen].sort(), [...expectedLanes].sort(), `track ${tr.id} must populate all 7 stems`);
}
assert.equal(TIDE_MUSIC_TRACKS.hasTrack(99), false);
assert.equal(TIDE_MUSIC_TRACKS.getTrack(99), null);
const summit = TIDE_MUSIC_TRACKS.getTrack(11);
assert.equal(summit.name, courses[11].name);
assert.equal(summit.style, '云上回信');
const opening = tr => tr.events.filter(ev => ev.lane === 'lead' && ev.timeBeats < 32).map(ev => ev.hz);
assert.notDeepEqual(opening(summit), opening(TIDE_MUSIC_TRACKS.getTrack(8)));
assert.deepEqual([...new Set(summit.events.filter(ev => ev.lane === 'lead').map(ev => ev.patch))].sort(),
  ['fiddle', 'fluteLead', 'mandolin']);
assert.equal(JSON.stringify(require('../music-preview/render-wav.cjs').ALL_TRACKS[11].events), JSON.stringify(summit.events));

// 2. Persist the song and volume without exposing per-stem switches.
assert.equal(readSettings().music, true);
storage.set('tideglide.v1.settings', JSON.stringify({music: false}));
assert.equal(readSettings().music, false);
assert.equal(readSettings().song, null);
assert.equal(readSettings().musicVolume, 80);
storage.set('tideglide.v1.settings', JSON.stringify({song:0,musicVolume:0}));
assert.equal(readSettings().song, 0);
assert.equal(readSettings().musicVolume, 0);
storage.set('tideglide.v1.settings', JSON.stringify({song:11,musicVolume:80}));
assert.equal(readSettings().song, 11);
storage.set('tideglide.v1.settings', JSON.stringify({song:12,musicVolume:200}));
assert.equal(readSettings().song, null);
assert.equal(readSettings().musicVolume, 80);
storage.clear();

const menusSrc = fs.readFileSync(path.join(root, 'client/menus.js'), 'utf8');
assert.ok(menusSrc.includes("['music','背景音乐','music']"), 'settings should expose general BGM toggle');
assert.ok(!/data-lane|setMusicLane|setMusicMix/.test(menusSrc), 'player UI must not expose per-stem toggles');

// 3. Validate countdown music start & 3+1 distinct synthesized starting-light SFX
const s = new Sound();
s.arm();
assert.ok(latestCtx, 'AudioContext should be initialized');

// Music starts during countdown lights (not waiting for GO!)
s.syncMusic({courseId: 8, active: true, preset: 'countdown', restart: true});
assert.equal(s.musicPlaying, true, 'music must play during countdown lights');
assert.equal(s.musicCourse, 8);
assert.equal(s.getMusicState().preset, 'countdown');
for (const lane of expectedLanes) assert.equal(s.getMusicState().effectiveLanes[lane], 1);

// Preserve the music volume through a change of mix.
assert.ok(s.master.gain.value > .55);
assert.ok(s.musicGain.gain.value > .50);
s.setMusicVolume(0);
assert.equal(s.musicGain.gain.value, 0);
s.setMusicVolume(25);
assert.equal(s.musicGain.gain.value, MUSIC_MIX_PRESETS.countdown.level * .5);
s.setMusicPreset('race');
assert.equal(s.musicGain.gain.value, MUSIC_MIX_PRESETS.race.level * .5);
s.setMusicVolume(80);
s.setMusicPreset('countdown');
assert.ok(MUSIC_MIX_PRESETS.paddock.lanes.lead > 0);

// Independent crafted cues for count1, count2, count3, go
const cueProfiles = {};
for (const cueName of ['count1', 'count2', 'count3', 'go']) {
  const before = latestCtx.oscillators.length;
  s.cue(cueName);
  const created = latestCtx.oscillators.slice(before);
  assert.ok(created.length >= 3, `${cueName} must synthesize a rich multi-partial start light tone`);
  cueProfiles[cueName] = created.map(o => `${o.type}:${Math.round(o.frequency.value)}`).sort().join(',');
}
assert.notEqual(cueProfiles.count1, cueProfiles.count2, 'count1 and count2 must be distinct sounds');
assert.notEqual(cueProfiles.count2, cueProfiles.count3, 'count2 and count3 must be distinct sounds');
assert.notEqual(cueProfiles.count3, cueProfiles.go, 'count3 and go must be distinct sounds');

// 4. Validate real physics-coupled off-track lead fade-out, interruption, recovery fade-in, and ESC 3-stem pause!
const meet = makeMeet(courses[8], 1, FORMATS[0]);
const racer = meet.racers[0];
const inside = {s: 20, dist: 2, w: 12, line: 'main'};
const outside = {s: 20, dist: 40, w: 12, line: 'main'};

const applyRaceDirector = (fromPause = false) => {
  const st = computeRaceMusicState(racer, meet, false, fromPause);
  s.syncMusic({courseId: 8, active: true, ...st});
  return s.getMusicState();
};

// On-track racing: all 6 stems at 1.0
let st = applyRaceDirector();
assert.equal(st.effectiveLanes.lead, 1);
for (const lane of expectedLanes) assert.equal(st.effectiveLanes[lane], 1);

// Drive off-track for half the off-track window: ONLY lead fades down rapidly; other 6 stems stay at 1.0
for (let i = 0; i < Math.round(boundarySeconds * .5 / STEP); i++) updateBoundary(racer, outside, STEP);
st = applyRaceDirector();
assert.ok(st.effectiveLanes.lead < 0.25 && st.effectiveLanes.lead > 0.05, `mid-countdown lead should fade rapidly, got ${st.effectiveLanes.lead}`);
for (const lane of ['counter', 'harmony', 'arp', 'pad', 'bass', 'drums']) {
  assert.equal(st.effectiveLanes[lane], 1, `off-track must ONLY duck lead, not ${lane}`);
}

// Interrupt fade-out by driving back INSIDE track!
const leadMidOut = st.effectiveLanes.lead;
for (let i = 0; i < Math.round(0.18 / STEP); i++) updateBoundary(racer, inside, STEP);
st = applyRaceDirector();
assert.ok(st.effectiveLanes.lead > leadMidOut + 0.25, 'returning to track mid-countdown must immediately interrupt fade-out and raise lead');
for (let i = 0; i < Math.round(0.30 / STEP); i++) updateBoundary(racer, inside, STEP);
st = applyRaceDirector();
assert.equal(st.effectiveLanes.lead, 1, 'fully returning to track must restore lead to 1.0');

// Drive off-track for three quarters of the window -> trigger ESC PAUSE -> trigger ESC RESUME (must NOT restore lead to 1.0!)
for (let i = 0; i < Math.round(boundarySeconds * .75 / STEP); i++) updateBoundary(racer, outside, STEP);
const prePauseState = applyRaceDirector();
const prePauseLead = prePauseState.effectiveLanes.lead;
assert.ok(prePauseLead < 0.12, `late in the off-track window lead should be nearly silent, got ${prePauseLead}`);

// Enter ESC Pause: keep ONLY drums, bass, pad; HARD CUT lead, counter, harmony, arp!
const cutBefore = {
  lead: s.laneBuses.lead.dry.gain.ramps.length,
  counter: s.laneBuses.counter.dry.gain.ramps.length,
  harmony: s.laneBuses.harmony.dry.gain.ramps.length,
  arp: s.laneBuses.arp.dry.gain.ramps.length
};
s.syncMusic({courseId: 8, active: true, preset: 'pause'});
st = s.getMusicState();
assert.equal(s.musicPlaying, true, 'ESC pause must keep music playing');
assert.equal(st.preset, 'pause');
assert.equal(st.effectiveLanes.drums, 1);
assert.equal(st.effectiveLanes.bass, 1);
assert.equal(st.effectiveLanes.pad, 1);
assert.equal(st.effectiveLanes.lead, 0);
assert.equal(st.effectiveLanes.counter, 0);
assert.equal(st.effectiveLanes.harmony, 0);
assert.equal(st.effectiveLanes.arp, 0);
for (const cutLane of ['lead', 'counter', 'harmony', 'arp']) {
  const ramps = s.laneBuses[cutLane].dry.gain.ramps.slice(cutBefore[cutLane]);
  assert.ok(ramps.some(r => r.op === 'lin' && r.v === 0), `ESC pause must hard-cut ${cutLane} immediately`);
}

// Resume from ESC Pause while STILL OFF-TRACK: harmony & arp fade in (0.50s), lead MUST stay at prePauseLead!
const harmTargetsBefore = s.laneBuses.harmony.dry.gain.targets.length;
const arpTargetsBefore = s.laneBuses.arp.dry.gain.targets.length;
st = applyRaceDirector(true);
assert.equal(st.effectiveLanes.harmony, 1);
assert.equal(st.effectiveLanes.arp, 1);
assert.ok(Math.abs(st.effectiveLanes.lead - prePauseLead) < 1e-6, 'ESC resume while off-track must NOT restore lead to 1.0');
const harmTarget = s.laneBuses.harmony.dry.gain.targets.at(-1);
const arpTarget = s.laneBuses.arp.dry.gain.targets.at(-1);
assert.ok(s.laneBuses.harmony.dry.gain.targets.length > harmTargetsBefore && harmTarget.tau > 0.14, 'harmony should fade in smoothly after ESC resume');
assert.ok(s.laneBuses.arp.dry.gain.targets.length > arpTargetsBefore && arpTarget.tau > 0.14, 'arp should fade in smoothly after ESC resume');

// Next tick off-track updates ONLY lead, leaving harmony/arp's 0.50s fade-in untouched,
// AND keeps lead inside the smooth resume fade window (no sudden 60ms volume pop)!
const harmCountAfterResume = s.laneBuses.harmony.dry.gain.targets.length;
latestCtx.currentTime += 0.04;
updateBoundary(racer, outside, STEP * 4);
applyRaceDirector(false);
assert.equal(s.laneBuses.harmony.dry.gain.targets.length, harmCountAfterResume, 'off-track lead tick must not overwrite harmony resume fade-in');
assert.ok(s.laneBuses.lead.dry.gain.targets.at(-1).tau >= 0.14, 'lead during ESC resume window must stay smooth instead of popping');
// Once the 0.52s resume fade window completes, off-track lead returns to rapid tracking (tau ~0.02s)
latestCtx.currentTime += 0.60;
updateBoundary(racer, outside, STEP * 4);
applyRaceDirector(false);
assert.ok(s.laneBuses.lead.dry.gain.targets.at(-1).tau <= 0.03, 'lead after ESC resume window must resume rapid off-track tracking');

// Finish 5s off-track countdown -> recover() teleport -> lead swells back coupled to respawnProtection (1.65s)!
let rescued = false;
for (let i = 0; i < 200 && !rescued; i++) rescued = updateBoundary(racer, outside, STEP);
assert.equal(rescued, true, 'car should hit boundary rescue');
assert.equal(recover(racer, true), true);
st = applyRaceDirector();
assert.ok(st.effectiveLanes.lead <= 0.04, `right on teleport lead should start near silent, got ${st.effectiveLanes.lead}`);

// Halfway through recovery (0.825s of 1.65s): lead has swelled partially
for (let i = 0; i < Math.round((respawnProtection * 0.5) / STEP); i++) {
  racer.seaTime += STEP;
  updateBoundary(racer, inside, STEP);
}
st = applyRaceDirector();
const midRecoverLead = st.effectiveLanes.lead;
assert.ok(midRecoverLead > 0.15 && midRecoverLead < 0.45, `halfway through recovery lead should be swelling smoothly, got ${midRecoverLead}`);

// Interrupt recovery fade-in by going off-track AGAIN -> lead reverses back downward immediately!
for (let i = 0; i < Math.round(0.45 / STEP); i++) {
  racer.seaTime += STEP;
  updateBoundary(racer, outside, STEP);
}
st = applyRaceDirector();
assert.ok(st.effectiveLanes.lead < midRecoverLead - 0.05, 'going off-track mid-recovery must interrupt fade-in and reverse lead downward');

// Now drive back inside until full recovery completes -> lead returns smoothly to 1.0
for (let i = 0; i < Math.round((respawnProtection + 0.5) / STEP); i++) {
  racer.seaTime += STEP;
  updateBoundary(racer, inside, STEP);
}
st = applyRaceDirector();
assert.equal(st.effectiveLanes.lead, 1, 'after full recovery on track, lead must reach 1.0');

// 4b. Validate bottom-25% rank heavier drums & bass boost (multi-racer only, works across knockout & off-track/ESC)
// 6-car grid: ranks 1..4 stay normal (1.0), ranks 5 & 6 (rank > 4.5) get heavier bass (1.42) & drums (1.38)
for (let i = 0; i < meet.racers.length; i++) meet.racers[i].lapDistance = (6 - i) * 50; // player slot 0 is 1st
assert.equal(isBottomQuarterRank(racer, meet), false);
st = applyRaceDirector();
assert.equal(st.effectiveLanes.bass, 1);
assert.equal(st.effectiveLanes.drums, 1);

// Move player to 4th of 6 (top 75% cutoff): still normal
racer.lapDistance = 120;
meet.racers[1].lapDistance = 300;
meet.racers[2].lapDistance = 250;
meet.racers[3].lapDistance = 200;
meet.racers[4].lapDistance = 80;
meet.racers[5].lapDistance = 40;
assert.equal(isBottomQuarterRank(racer, meet), false, '4th of 6 is above bottom 25%');

// Drop player to 5th of 6 (bottom 25%): bass & drums become heavier, other 4 stems untouched!
racer.lapDistance = 60;
assert.equal(isBottomQuarterRank(racer, meet), true, '5th of 6 must trigger bottom-25% boost');
st = applyRaceDirector();
assert.equal(st.effectiveLanes.bass, 1.42, 'bottom-25% must boost bass');
assert.equal(st.effectiveLanes.drums, 1.38, 'bottom-25% must boost drums');
for (const lane of ['lead', 'counter', 'harmony', 'arp', 'pad']) {
  assert.equal(st.effectiveLanes[lane], 1, `bottom-25% must not alter ${lane}`);
}

// Solo time-trial (grid === 1) must NEVER trigger bottom-25% boost
const soloMeet = makeMeet(courses[8], 1, FORMATS.find(f => f.id === 'ghost'));
assert.equal(isBottomQuarterRank(soloMeet.racers[0], soloMeet), false, 'solo mode must never trigger bottom-25%');

// Knockout mode counts only active (non-eliminated) racers
const koMeet = makeMeet(courses[8], 1, FORMATS.find(f => f.id === 'knockout'));
koMeet.racers[5].outAt = 20;
koMeet.racers[4].outAt = 40; // 4 active racers left -> only 4th of 4 is bottom 25%
koMeet.racers[0].lapDistance = 150; // 3rd of 4 active
koMeet.racers[1].lapDistance = 300;
koMeet.racers[2].lapDistance = 250;
koMeet.racers[3].lapDistance = 100;
assert.equal(isBottomQuarterRank(koMeet.racers[0], koMeet), false, '3rd of 4 active in knockout is not bottom 25%');
koMeet.racers[0].lapDistance = 50; // now 4th of 4 active
assert.equal(isBottomQuarterRank(koMeet.racers[0], koMeet), true, '4th of 4 active in knockout is bottom 25%');

// Combined with off-track + ESC pause/resume: bass/drums stay heavy when racing, calm in pause, restored on resume!
for (let i = 0; i < Math.round(boundarySeconds * .5 / STEP); i++) updateBoundary(racer, outside, STEP);
st = applyRaceDirector();
assert.ok(st.effectiveLanes.lead < 0.25, 'off-track still ducks lead while in bottom 25%');
assert.equal(st.effectiveLanes.bass, 1.42);
assert.equal(st.effectiveLanes.drums, 1.38);
const offLeadInBack = st.effectiveLanes.lead;
s.syncMusic({courseId: 8, active: true, preset: 'pause'});
assert.equal(s.getMusicState().effectiveLanes.bass, 1);
assert.equal(s.getMusicState().effectiveLanes.drums, 1);
st = applyRaceDirector(true);
assert.equal(st.effectiveLanes.bass, 1.42, 'ESC resume restores bottom-25% heavy bass');
assert.equal(st.effectiveLanes.drums, 1.38, 'ESC resume restores bottom-25% heavy drums');
assert.ok(Math.abs(st.effectiveLanes.lead - offLeadInBack) < 1e-6, 'ESC resume keeps exact off-track lead');
// Restore player back to 1st & on-track for section 5
for (let i = 0; i < 60; i++) updateBoundary(racer, inside, STEP);
racer.lapDistance = 500;
applyRaceDirector();

// 5. Validate programmatic internal stem overrides survive director presets & track switching
assert.equal(s.setMusicLane('drums', false, 0.15), true);
assert.equal(s.setMusicLane('nonexistent', false), false);
s.syncMusic({courseId: 8, active: true, preset: 'boost'});
assert.equal(s.getMusicState().effectiveLanes.drums, 0, 'locked drums stem must stay muted across director preset changes');
s.setMusicMix({lead: 0.35, pad: false});
s.syncMusic({courseId: 2, active: true, preset: 'race', restart: true});
assert.equal(s.musicCourse, 2);
assert.equal(s.laneBuses.drums.dry.gain.value, 0);
assert.equal(s.laneBuses.lead.dry.gain.value, 0.35);
assert.equal(s.laneBuses.pad.dry.gain.value, 0);

// Scheduler loop wrap + kick sidechain bypass while drums muted
const interval = [...timers.values()].find(t => t.kind === 'interval');
assert.ok(interval, 'scheduler timer must be active');
const secPerBeat = 60 / s.musicTrack.bpm;
const kicks = s.musicTrack.events.filter(e => e.lane === 'drums' && e.drum === 'kick');
const oscBefore = latestCtx.oscillators.length;
const duckRampsBefore = s.duckBus.gain.ramps.length;
latestCtx.currentTime = s.playAnchorCtx + kicks[0].timeBeats * secPerBeat - 0.02;
interval.fn();
assert.ok(latestCtx.oscillators.length > oscBefore);
assert.equal(s.duckBus.gain.ramps.length, duckRampsBefore, 'kick sidechain ducking bypassed when drums muted');

s.releaseMusicLane('drums');
latestCtx.currentTime = s.playAnchorCtx + kicks[1].timeBeats * secPerBeat - 0.02;
interval.fn();
assert.ok(s.duckBus.gain.ramps.length > duckRampsBefore, 'kick sidechain ducking resumes once drums released');

const dur = s._trackDuration(s.musicTrack);
latestCtx.currentTime = s.playAnchorCtx + dur + 0.05;
const cycleBefore = s.scheduledCycle;
interval.fn();
assert.ok(s.scheduledCycle > cycleBefore, 'scheduler must wrap seamlessly into next 48-bar cycle');

s.releaseMusicMix();
for (const lane of expectedLanes) assert.equal(s.getMusicState().laneControl[lane], null);

// 5b. Verify all 6 cultural melodic voices and all 7 cultural drums schedule cleanly in Web Audio
for (const patch of ['accordion', 'fiddle', 'pennyWhistle', 'alpineHorn', 'shamisen', 'nordicChoir']) {
  const before = latestCtx.oscillators.length;
  s._scheduleMelodic({lane: 'lead', patch, hz: 440, durBeats: 1, vel: 0.85, pan: 0, slideHz: 392, slideSec: 0.05}, latestCtx.currentTime + 0.05, 144);
  assert.ok(latestCtx.oscillators.length > before, `cultural patch ${patch} must synthesize Web Audio oscillators`);
}
for (const drum of ['taiko', 'timpani', 'marchSnare', 'cannon', 'shipBell', 'sleigh', 'castanet']) {
  const oscBeforeD = latestCtx.oscillators.length;
  const bufBeforeD = latestCtx.bufferSources.length;
  s._scheduleDrum({lane: 'drums', drum, vel: 0.85, pan: 0}, latestCtx.currentTime + 0.05);
  assert.ok(
    latestCtx.oscillators.length > oscBeforeD || latestCtx.bufferSources.length > bufBeforeD,
    `cultural drum ${drum} must synthesize Web Audio nodes`
  );
}

// Scene accents follow real route stations. No note scheduler or playhead restart.
const {courseMusicPlace,COURSE_MUSIC_PLACES}=context.musicApi;
const seenPlaces=new Set();
for(const r of courses){
  const points=r.topology.sections.filter(section=>{
    const place=courseMusicPlace({r,line:'main',progress:section.start});
    if(COURSE_MUSIC_PLACES[section.name])seenPlaces.add(section.name);
    return place;
  });
  assert.ok(points.length>=2,r.name+' needs at least two distinct music landmarks');
}
assert.equal(seenPlaces.size,Object.keys(COURSE_MUSIC_PLACES).length);
const cavern=courses[9],spot=(progress,line='main')=>courseMusicPlace({r:cavern,progress,line});
const aural=new Sound();
aural.arm();
const atPlace=place=>aural.syncMusic({courseId:9,active:true,preset:'race',place});
atPlace(spot(0));
const firstSession=aural.musicSession,firstAnchor=aural.playAnchorCtx;
const dryDelay=aural.wetGains.delay.value;
for(const [begin,end] of cavern.caves){
  atPlace(spot(begin+10));
  assert.ok(aural.wetGains.delay.value>dryDelay*1.5);
  assert.ok(aural.getMusicState().effectiveLanes.arp>1);
  assert.equal(aural.getMusicState().effectiveLanes.lead,1);
  assert.equal(aural.musicSession,firstSession);
  assert.equal(aural.playAnchorCtx,firstAnchor);
  const count=aural.wetGains.delay.targets.length;
  atPlace(spot(begin+15));
  assert.equal(aural.wetGains.delay.targets.length,count);
  atPlace(spot(end+2));
  assert.equal(aural.wetGains.delay.value,dryDelay);
}
assert.notEqual(spot(350,'frostRidge'),spot(350));
atPlace(spot(350));
atPlace(null);
assert.equal(aural.wetGains.delay.value,dryDelay);
assert.equal(aural.getMusicState().effectiveLanes.arp,1);
assert.ok(courseMusicPlace({r:courses[10],progress:0,line:'millstream'}).pad>1);
aural.stopMusic();

// 6. Verify single-file offline export bundles all tracks & new director features
const offlineHtml = offlinePage();
assert.ok(offlineHtml.includes(summit.style));
for (const token of ['TideMusicEngine', 'TIDE_MUSIC_COASTAL', 'TIDE_MUSIC_PEAKS', 'TIDE_MUSIC_TRACKS', 'isBottomQuarterRank', 'computeRaceMusicState', '_playStartLight']) {
  assert.ok(offlineHtml.includes(token), `offline export must include ${token}`);
}

console.log(`All ${courses.length} tracks, countdown music + 4 start-light cues, off-track/recovery lead coupling, bottom-25% bass/drums boost, ESC 3-stem pause/resume, and internal stem overrides passed.`);
