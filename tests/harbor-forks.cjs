const assert = require('node:assert/strict');
const {catalog, manifest, read} = require('../server/assets.cjs');
const {courses, recordedCourse, makeMeet, FORMATS, repairBay} = new Function(
  'TideData', manifest.engine.map(read).join('\n') +
  '\nreturn {courses,recordedCourse,makeMeet,FORMATS,repairBay}'
)(catalog());

// Race pace, entry and merge are covered by room-and-routes. Also check
// the physical layout, including the outermost visible tidal shelves.
let passages = 0, reefs = 0;
for (const id of [0, 1, 2, 3, 4, 5]) {
  const r = courses[id], old = recordedCourse(id, 9);
  assert.equal(r.length, old.length, r.name + ' centre line moved');
  makeMeet(r, 1, FORMATS[2]);
  const forks = r.topology.branches.filter(b => b.islets);
  assert.ok(forks.length && r.topology.branches.length >= 2, r.name + ' missing tidal passage');
  const previous = old.topology.branches.map(b => b.id);
  assert.deepEqual(r.topology.branches.slice(0,previous.length).map(b => b.id), previous);
  const bay = repairBay(r);
  const {islands, rocks, floats, features} = r.world;
  const coast = [...islands,...rocks,...(r.world.headlands || [])];
  for (const b of forks) {
    assert.ok(!old.topology.lines.has(b.id), b.id + ' leaked into an earlier film');
    assert.ok(b.end < bay.start || b.start > bay.end, b.id + ' crosses service bay');
    assert.ok(r.tour.devices.every(d => b.end < d.s || b.start > d.end), b.id + ' bypasses device');
    assert.ok(b.islets.length);
    for (const [x,z] of b.islets) {
      const reef = coast.find(o => o.x === x && o.z === z);
      assert.ok(reef, b.id + ' missing divider at ' + [x,z]);
      for (const ring of reef.rings) {
        const [px,,pz] = ring[0], q = r.nearestCorridor(px,pz);
        assert.ok(q.dist >= q.w + 2, b.id + ' reef in channel');
      }
      reefs++;
    }
    // Check that clearance rules do not remove all the markers on one bank.
    const banks = new Set();
    for (const o of floats) {
      const q = b.nearest(o.x,o.z), t = b.metresAt(q.s) / b.length;
      if (t > .22 && t < .78 && Math.abs(q.dist - q.w) < .5) banks.add(Math.sign(q.side));
    }
    assert.deepEqual(banks, new Set([-1,1]), b.id + ' missing buoys');
    for (let d = 0; d < b.length; d += 2) {
      const q = b.at(b.stationAtMetres(d));
      assert.equal(q.kind, 'water');
      for (const o of coast) {
        assert.ok(Math.hypot(o.x-q.x,o.z-q.z) > q.w + o.radius, b.id + ' coastline in passage');
      }
    }
    if (b.option === 'flow') {
      const jets = features.filter(f => f.line === b.id && f.kind === 'current');
      assert.equal(jets.length, 2, b.id + ' missing current');
      assert.ok(jets[0].s < (b.start+b.end)/2 && jets[1].s > (b.start+b.end)/2);
    }
    passages++;
  }
}
console.log(passages + ' tidal passages and ' + reefs + ' divider reefs cleared both channels.');
