const assert = require('node:assert/strict');

function traceFork(course, fork, reverse) {
  const begin = fork.start - 12;
  const end = fork.end + 12;
  const count = Math.ceil((end - begin) / .8);
  const switches = [];
  let station = reverse ? end : begin;
  let line = 'main';
  for (let step = 0; step <= count; step++) {
    const s = reverse ? end - step / count * (end - begin) : begin + step / count * (end - begin);
    const point = course.at(s, fork.id);
    const hit = course.locate(point.x, point.z, station, line);
    assert.ok(hit.dist < 1.2 && Math.abs(hit.s - s) < 7, fork.name + ' lost the centerline');
    if (hit.line !== line) switches.push(hit.line);
    station = hit.s;
    line = hit.line;
  }
  assert.deepEqual(switches, [fork.id, 'main'], fork.name + ' must enter and merge exactly once');
}

function checkNetwork(e, course) {
  const { nodes, edges, paths, sections, branches, crossings } = course.topology;
  assert.equal(sections[0].start, 0);
  assert.equal(sections.at(-1).end, course.length);
  for (const [i, section] of sections.entries()) {
    assert.ok(section.end > section.start);
    if (i) assert.equal(sections[i - 1].end, section.start);
  }
  for (const [line, path] of paths) {
    for (const [i, edge] of path.entries()) {
      assert.ok(nodes[edge.from].out.includes(edge.id) && nodes[edge.to].into.includes(edge.id));
      assert.ok(edge.length > 0);
      assert.equal(course.edgeAt((edge.start + edge.end) / 2, line).id, edge.id);
      if (i) assert.equal(path[i - 1].to, edge.from);
    }
    if (line === 'main') assert.equal(path.at(-1).to, path[0].from);
  }
  const reached = new Set();
  function visit(id) {
    if (reached.has(id)) return;
    reached.add(id);
    for (const next of nodes[id].out) visit(edges[next].to);
  }
  visit(paths.get('main')[0].from);
  assert.equal(reached.size, nodes.length);
  for (const { upper, lower } of crossings) {
    assert.ok(Math.hypot(upper.x - lower.x, upper.z - lower.z) < 1.2);
    assert.ok(upper.h-lower.h>(course.district?6:16));
    assert.notEqual(upper.id, lower.id);
    assert.equal(upper.out.length, 1);
    assert.equal(lower.out.length, 1);
  }
  for (const fork of branches) {
    const path = paths.get(fork.id);
    assert.equal(path[0].from, fork.entry.id);
    assert.equal(path.at(-1).to, fork.exit.id);
    assert.equal(fork.entry.out.length, 2);
    assert.equal(fork.exit.into.length, 2);
    assert.ok(Math.abs(path.reduce((m, edge) => m + edge.length, 0) - fork.length) < .001);
    for (const s of [fork.start, fork.end]) {
      const p = course.at(s);
      const q = fork.at(s);
      assert.ok(Math.hypot(q.x - p.x, q.z - p.z, q.h - p.h) < .01);
    }
    traceFork(course, fork, false);
    traceFork(course, fork, true);
    const s = (fork.start + fork.end) / 2;
    const point = fork.at(s);
    assert.equal(course.locate(point.x, point.z, s, 'main').line, 'main', 'mid-sector teleport must not establish a junction');
    const racer = e.freshTrial(course, 0, 1);
    racer.lapDistance = racer.safeDistance = s;
    racer.safe = racer.progress = s;
    racer.safeLine = racer.line = fork.id;
    assert.ok(e.recover(racer));
    assert.equal(racer.line, fork.id);
    assert.ok(fork.nearest(racer.b.x, racer.b.z, s).dist < .01);
  }
}


function checkRoadGeometry(e, course) {
  const turn = (a,b) => Math.abs(Math.atan2(Math.sin(b-a),Math.cos(b-a)));
  const width = p => p.w + (p.kind === 'water' ? 0 : 1.7);
  for (const line of ['main', ...course.topology.branches.map(b=>b.id)]) {
    const fork = course.topology.lines.get(line), total = fork?.length ?? course.length;
    const n = Math.ceil(total / 2);
    const at = m => fork ? fork.at(fork.stationAtMetres(m)) : course.at(m);
    let previous = at(0);
    for (let i=1; i<=n; i++) {
      const q = at(total*i/n), distance = Math.hypot(q.x-previous.x,q.z-previous.z);
      const offsetCurvature = turn(previous.yaw,q.yaw) * Math.max(width(q),width(previous)) / Math.max(.001,distance);
      assert.ok(offsetCurvature < .99, course.name + '/' + line + ' inner verge turns back');
      previous = q;
    }
    if (!fork) continue;
    for (let i=26; i<=74; i++) {
      const s=fork.start+(fork.end-fork.start)*i/100,q=fork.at(s),p=course.nearest(q.x,q.z);
      const clearance=Math.abs(q.h-(p.h+p.bank*p.side));
      assert.ok(p.dist > width(q)+width(p) || (fork.lift || fork.surface==='creek') && clearance>6, fork.name+' paths intersect without vertical clearance');
    }
    if (fork.lift) {
      const s=(fork.start+fork.end)/2,p=course.at(s),q=fork.at(s);
      assert.ok(Math.hypot(q.x-p.x,q.z-p.z)<1 && q.h-p.h>24);
      for(const [sample,line] of [[p,'main'],[q,fork.id]]) {const near=course.locate(sample.x,sample.z,s,line);assert.equal(course.rejoin(sample.x,sample.z,sample.h+.4,near).line,line);}
    }
    if (!fork.offset || fork.lift) continue;
    let joinedLast=true, changes=0;
    for (let i=0; i<=300; i++) {
      const s=fork.start+(fork.end-fork.start)*i/300,row=e.junctionRow(course,fork,s);
      const [left,right]=row.lanes.slice().sort((a,b)=>a.left-b.left);
      assert.ok(left.left<left.right && right.left<right.right);
      assert.ok(left.right<=right.left+.00001, fork.name+' has duplicate pavement');
      const joined=row.gap<=0;
      if(joined) assert.ok(Math.abs(left.right-right.left)<.00001, fork.name+' has a crack at its seam');
      if(joined!==joinedLast) changes++;joinedLast=joined;
    }
    assert.equal(changes,2,fork.name+' needs exactly one split and one merge');
  }
}
function routeControls(e, racer, fork, inTraffic) {
  const car = racer.b, course = racer.r;
  const alley = fork?.surface === 'alley';
  const lead = alley ? 5 + car.speed * (inTraffic ? .30 : .38) : 8 + car.speed * (inTraffic ? .65 : .57);
  const aim = e.lookAhead(course, racer.progress, lead, fork?.id || 'main');
  const wanted = Math.atan2(aim.x - car.x, car.z - aim.z) - car.yaw;
  const angle = Math.atan2(Math.sin(wanted), Math.cos(wanted));
  let brake = 0;
  if (alley) {
    // Leave space at the blind entrance when running the full field through a single-car alley.
    const approach = Math.max(0, fork.start - racer.progress - 5);
    const entry = inTraffic ? 20 : 24;
    const entrySpeed = racer.progress < fork.start + 32 ? Math.sqrt(entry ** 2 + 2 * 19 * approach) : Infinity;
    const cornerSpeed = e.readLine(course, aim).speed * (inTraffic ? .92 : 1.04);
    brake = Math.max(0, Math.min(.9, (car.speed - Math.min(entrySpeed, cornerSpeed)) / 9));
  } else if (course.summit) {
    // Brake for blind mountain hairpins on both the main and the cut.
    // Compare driven splits, not time spent pinned to a rail.
    const target = e.readLine(course, aim).speed;
    brake = Math.max(0, Math.min(1, (car.speed - target) / 9));
  }
  return {
    brake, gas: brake > .2 ? .35 : 1,
    steer: Math.max(-1, Math.min(1, angle * 2.4 - car.omega * .22)),
    drift: !alley && Math.abs(angle) > (inTraffic ? .38 : .43),
    boost: inTraffic && !alley && !brake && Math.abs(angle) < .17 && (racer.nitroOn ? racer.energy > .2 : racer.energy >= .7)
  };
}

function raceForks(e, course) {
  const rule = e.FORMATS[0];
  const meet = e.makeMeet(course, 1, rule);
  const player = meet.racers[0];
  const preview = e.startingGrid(1, rule);
  for (const entry of preview) {
    assert.equal(meet.racers[entry.slot].name, entry.name);
    assert.equal(meet.racers[entry.slot].vehicle, entry.vehicle);
  }
  const bots = new Set();
  const visits = new Set();
  for (let step = 0; !meet.over && step < 120 * course.medals[2]; step++) {
    const fork = course.topology.branches.find(b => player.progress >= b.start - 65 && player.progress < b.end);
    e.tickMeet(meet, routeControls(e, player, fork, true));
    const driven = course.topology.lines.get(player.line);
    if (driven && Math.abs(player.progress - (driven.start + driven.end) / 2) < 3) visits.add(driven.id);
    for (const bot of meet.racers.slice(1)) bots.add(bot.line);
  }
  assert.ok(player.done && player.laps === 1 && player.split.length === 1, course.name);
  assert.equal(player.penalty, 0, course.name + ' fork run needs rescue');
  for (const b of course.topology.branches) {
    assert.ok(bots.has(b.id), 'Bots must race ' + b.name);
    assert.ok(visits.has(b.id), b.name + ' must race the middle of the fork');
  }
}
function checkForkPace(e,course,fork,vehicle=1){
  function drive(line){
    const meet=e.makeMeet(course,vehicle,e.FORMATS[2]),a=meet.racers[0],b=a.b,s=fork.start-35,q=course.at(s);
    const speed=q.kind==='water'?a.model.water:a.model.land;
    Object.assign(b,{x:q.x,y:Math.max(0,q.h)+.4,z:q.z,yaw:q.yaw,travel:q.yaw,speed,vx:q.fx*speed,vz:q.fz*speed,supportHeight:null});
    Object.assign(a,{progress:s,safe:s,lapDistance:s,energy:.18});
    let visited=false;
    while(a.progress<fork.end+8&&meet.time<75){
      e.tickMeet(meet,routeControls(e,a,line===fork.id?fork:null,false));
      visited||=a.line===fork.id;
    }
    assert.equal(a.penalty,0);assert.equal(visited,line===fork.id);assert.ok(a.progress>=fork.end+8);
    return meet.time;
  }
  const main=drive('main'),branch=drive(fork.id);
  // Alternate lines can trade time for room or energy. No free multi-second bypass.
  assert.ok(Math.abs(main-branch)<Math.min(2,main*.15),fork.name+' car '+vehicle+' splits '+main+' / '+branch);
  assert.ok(fork.length>(fork.end-fork.start)*.79,fork.name+' skips too much road');
  const turning=(length,at)=>{
    let yaw=at(0).yaw,sum=0;
    for(let s=4;s<=length;s+=4){
      const next=at(s).yaw;
      sum+=Math.abs(Math.atan2(Math.sin(next-yaw),Math.cos(next-yaw)));yaw=next;
    }
    return sum;
  };
  const original=turning(fork.end-fork.start,d=>course.at(fork.start+d));
  const alternate=turning(fork.length,d=>fork.at(fork.stationAtMetres(d)));
  assert.ok(alternate>original*.85,fork.name+' bypasses too much turning');
  return (main-branch).toFixed(2);
}

function checkShowroom(e) {
  const context = {
    createImageData: (w, h) => ({data: new Uint8ClampedArray(w * h * 4)}),
    setTransform() {}, putImageData() {}, save() {}, translate() {}, transform() {},
    restore() {}, beginPath() {}, ellipse() {}, fill() {}
  };
  for (const [W, H] of [[140, 86], [90, 104]]) {
    const canvas = {getContext: () => context, getBoundingClientRect: () => ({width: W, height: H})};
    for (const [id] of e.VEHICLES.entries()) {
      const model = e.garageModel(id);
      const frame = e.garageFrameFor(model, W, H, true);
      for (let step = 0; step < 24; step++) {
        const yaw = Math.PI * step / 12;
        e.garageDrawing(canvas, id, yaw, true);
        for (let i = 0; i < model.positions.length; i += 81) {
          const [x, y, z] = model.positions.subarray(i, i + 3);
          const actual = model.projected.subarray(i, i + 3);
          const right = x * Math.cos(yaw) + z * Math.sin(yaw);
          const back = x * Math.sin(yaw) - z * Math.cos(yaw);
          assert.ok(Math.abs(actual[0] - (frame.cx + frame.size * right)) < .001);
          assert.ok(Math.abs(actual[1] - (frame.cy + frame.size * (frame.h * back - frame.c * y))) < .001);
          assert.ok(actual[0] >= 0 && actual[0] < W && actual[1] >= 0 && actual[1] < H);
        }
      }
    }
  }
}

module.exports = function checkRoomAndRoutes(e) {
  for (const course of e.courses) {
    checkNetwork(e, course);
    checkRoadGeometry(e, course);
    if (course.topology.branches.length) raceForks(e, course);
    for(const fork of course.topology.branches){
      const times=e.VEHICLES.map((_,i)=>checkForkPace(e,course,fork,i));
      console.log(fork.name,'main minus alternate',times.join(' '),'s');
    }
  }
  checkShowroom(e);
  const forkCount=e.courses.reduce((sum,course)=>sum+course.topology.branches.length,0);
  console.log(forkCount+' forks raced with bots and zero rescue penalties. Fixed showroom scale checked at 24 angles on six vehicles.');
};
