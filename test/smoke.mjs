import { createServer } from 'vite';
import { JSDOM } from 'jsdom';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const w = new JSDOM(fs.readFileSync(path.join(root, 'index.html'), 'utf8')).window;
const errors = [], ok = (c, m) => { const msg = (c ? 'ok   ' : 'FAIL ') + m + '\n'; if (!c) errors.push(m); fs.writeSync(1, msg); };
const ctx = new Proxy(function () { }, { get: (t, k) => (k === 'canvas' ? {} : ctx), apply: () => ctx, set: () => true });
w.HTMLCanvasElement.prototype.getContext = () => ctx;
w.requestAnimationFrame = () => 1;
Object.assign(globalThis, { window: w, document: w.document });
Object.defineProperty(globalThis, 'navigator', { value: w.navigator, configurable: true });
w.innerWidth = 1280; w.innerHeight = 720;
process.on('uncaughtException', e => { console.error('UNCAUGHT', e); errors.push(String(e.stack || e)); server?.close().finally(() => process.exit(1)); });
const server = await createServer({
  root, logLevel: 'error', server: { middlewareMode: true }, appType: 'custom',
  resolve: { alias: [{ find: /^three$/, replacement: path.join(root, 'test/three-shim.js') }] }, ssr: { noExternal: ['three'] }
});
try { await server.ssrLoadModule('/src/main.js'); } catch (e) { console.log('LOAD FAILED', e); process.exit(1); }
const B = w.__bun, { S, P, cam, step, NODES, EDGES, adj, clearance } = B;
const down = new Set();
const press = (c, on) => { if (on === down.has(c)) return; on ? down.add(c) : down.delete(c); w.dispatchEvent(new w.KeyboardEvent(on ? 'keydown' : 'keyup', { code: c, cancelable: true })); };
const tap = c => { press(c, true); press(c, false); };
const release = () => [...down].forEach(c => press(c, false));
const norm = a => Math.atan2(Math.sin(a), Math.cos(a));
const run = (n, f) => { for (let i = 0; i < n; i++) { f && f(i); step(1 / 60); } };
const pose = (x, z, h, v = 0) => { Object.assign(P, { x, z, h, speed: v, vx: -Math.sin(h) * v, vz: -Math.cos(h) * v, steer: 0, spin: 0, inv: 0 }); cam.h = h; S.food = 100; };
const steerTo = (x, z) => { const e = norm(Math.atan2(-(x - P.x), -(z - P.z)) - P.h); press('KeyA', e > 0.05); press('KeyD', e < -0.05); return e; };
function follow(wps, max = 60 * 40, vmax = 16) { // drive through waypoints with pure pursuit
  let i = 0, f = 0, minC = 0;
  for (; f < max && i < wps.length; f++) {
    const [x, z] = wps[i]; steerTo(x, z);
    if (Math.hypot(x - P.x, z - P.z) < 11) { i++; continue; }
    press('KeyW', P.speed < vmax); press('KeyS', P.speed > vmax + 4); step(1 / 60); minC = Math.max(minC, clearance(P.x, P.z));
  }
  release(); return { reached: i >= wps.length, frames: f };
}

step(1 / 60); tap('Space');
ok(S.running && S.guideOpen && !w.document.getElementById('guideModal').classList.contains('hidden'), 'game starts and shows first-time guide');
tap('Space');
ok(!S.guideOpen && S.guideCompleted && !S.paused, 'dismissing first-time guide unlocks driving cleanly');
// TEST 1/2: hold A / D while accelerating -> heading rotates, velocity follows, path is a curve
for (const [key, sign, name] of [['KeyA', 1, 'A'], ['KeyD', -1, 'D']]) {
  pose(-200, -4, -Math.PI / 2); press('KeyW', true); run(120); const h0 = P.h, v0 = Math.atan2(-P.vx, -P.vz), x0 = P.x, z0 = P.z;
  press(key, true); const pts = []; run(30, () => pts.push([P.x, P.z])); const v1 = Math.atan2(-P.vx, -P.vz); release();
  ok(sign * norm(P.h - h0) > 0.4, `T${name === 'A' ? 1 : 2}: holding ${name} rotates heading ${(norm(P.h - h0)).toFixed(2)} rad`);
  ok(sign * norm(v1 - v0) > 0.3, `T${name === 'A' ? 1 : 2}: direction of travel follows (${norm(v1 - v0).toFixed(2)} rad)`);
  const mid = pts[Math.floor(pts.length / 2)], chord = Math.hypot(P.x - x0, P.z - z0); ok(chord > 10, 'curved trajectory with real displacement');
}
// TEST 3: left turn at junction B into the north street
pose(-150, -4, -Math.PI / 2, 12); let r = follow([[-100, -4], [-88, -6], [-80, -20], [-80, -70]]);
ok(r.reached && P.z < -50 && Math.abs(P.x + 80) < 7, `T3: left turn at B into the north street (at ${P.x.toFixed(0)},${P.z.toFixed(0)})`);
// TEST 4: right turn at junction C into the south street
pose(30, 4, -Math.PI / 2, 12); r = follow([[70, 4], [78, 12], [80, 40], [80, 100]]);
ok(r.reached && P.z > 80 && Math.abs(P.x - 80) < 7, `T4: right turn at C into the south street (at ${P.x.toFixed(0)},${P.z.toFixed(0)})`);
// TEST 5: follow the curved north street; camera heading follows the scooter
pose(-80, -40, 0, 12); const hs = P.h; const bend = EDGES[3].pts.slice(2).map(p => [p[0], p[1] + 0]); r = follow(bend.concat([[78, -158]]), 60 * 60);
run(90, () => { steerTo(78, -150); press('KeyW', P.speed < 10); }); release();
ok(r.reached, 'T5: drove the curved street to its far end'); ok(Math.abs(norm(P.h - hs)) > 1.2, `T5: heading turned ${norm(P.h - hs).toFixed(2)} rad round the bend`); ok(Math.abs(norm(cam.h - P.h)) < 0.35, `T5: camera heading tracks scooter (${norm(cam.h - P.h).toFixed(2)})`);
// TEST 6: stop, reverse, turn
pose(-200, -4, -Math.PI / 2, 15); press('KeyS', true); run(120); ok(Math.abs(P.speed) < 1 || P.speed < 0, 'T6: braked to a stop'); run(120); const hr = P.h; press('KeyA', true); run(40); release();
ok(P.speed < -1, `T6: reversing (${P.speed.toFixed(1)})`); ok(Math.abs(norm(P.h - hr)) > 0.3, 'T6: still steers while reversing');
// jump
pose(-200, -4, -Math.PI / 2, 0); tap('Space'); let apex = 0; run(60, () => { apex = Math.max(apex, P.y); }); ok(apex > 1 && P.y === 0, 'jump takes off and lands');
// walls: driving into a shopfront is blocked
pose(-200, -4, 0, 25); press('KeyW', true); run(180); release(); ok(clearance(P.x, P.z) <= 1.6, `wall keeps scooter on the street (clearance ${clearance(P.x, P.z).toFixed(2)})`);

// TEST 7: delivery autopilot over the whole district incl. Monty chase
function dijkstra(from, to) {
  const d = {}, prev = {}, q = new Set(Object.keys(NODES)); Object.keys(NODES).forEach(n => d[n] = 1e9); d[from] = 0;
  while (q.size) { let u = null; q.forEach(n => { if (u === null || d[n] < d[u]) u = n; }); q.delete(u); if (u === to) break; for (const { e, dir } of adj[u]) { const v = dir > 0 ? e.b : e.a; if (d[u] + e.len < d[v]) { d[v] = d[u] + e.len; prev[v] = u; } } }
  const p = []; for (let n = to; n; n = prev[n]) p.unshift(n); return { p, len: d[to] };
}
function plan(tx, tz) {
  const edgeOf = (x, z) => { clearance(x, z); return B.near ? null : null; };
  const eo = (x, z) => { let be = null, bd = 1e9; for (const e of EDGES) for (let u = 0; u <= e.len; u += 6) { const p = ptAt(e, u), d = Math.hypot(p[0] - x, p[1] - z); if (d < bd) { bd = d; be = e; } } return be; };
  const ptAt = (e, u) => { let k = 0; while (k < e.cum.length - 2 && u > e.cum[k + 1]) k++; const a = e.pts[k], b = e.pts[k + 1], t = (u - e.cum[k]) / (e.cum[k + 1] - e.cum[k]); return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]; };
  const e1 = eo(P.x, P.z), e2 = eo(tx, tz); if (e1 === e2) return [[tx, tz]];
  let best = null;
  for (const n1 of [e1.a, e1.b]) for (const n2 of [e2.a, e2.b]) { const r = dijkstra(n1, n2), c = Math.hypot(NODES[n1][0] - P.x, NODES[n1][1] - P.z) + r.len + Math.hypot(NODES[n2][0] - tx, NODES[n2][1] - tz); if (!best || c < best.c) best = { c, p: r.p }; }
  return best.p.map(n => NODES[n]).concat([[tx, tz]]);
}
S.running = true; release(); S.free = false; B.S.order = null; pose(-200, -4, -Math.PI / 2); B.S.count = 0; w.document.getElementById('restartBtn').click(); S.paused = false;
let deliveries = 0, grabs = 0, caught = 0, lastSalary = S.salary, lastBag = true, cells = new Set(), minx = 1e9, maxx = -1e9, minz = 1e9, maxz = -1e9, wps = [], wf = 0, lastTarget = null;
const states = [];
function auto(stop, max) {
  for (let f = 0; f < max && !stop(); f++) {
    const t = S.order && (S.phase === 'pickup' ? S.order.shop : S.order.dest), M = S.monty;
    let goal = t; if (M && M.state === 'flee') goal = { x: M.x, z: M.z, n: 'monty' };
    if (goal) {
      if (wf-- <= 0 || lastTarget !== goal.n) { wps = plan(goal.x, goal.z); wf = 25; lastTarget = goal.n; }
      while (wps.length > 1 && Math.hypot(wps[0][0] - P.x, wps[0][1] - P.z) < 12) wps.shift();
      const [x, z] = Math.hypot(goal.x - P.x, goal.z - P.z) < 30 ? [goal.x, goal.z] : wps[0]; steerTo(x, z);
      const dg = Math.hypot(goal.x - P.x, goal.z - P.z), chase = M && M.state === 'flee';
      const vmax = chase ? 40 : (M && M.state === 'grab') ? 2 : dg < 25 ? 3 : 18; press('KeyW', P.speed < vmax); press('KeyS', P.speed > vmax + 3); press('ShiftLeft', !!chase);
    }
    if (f % 6 === 0 && goal && Math.hypot(goal.x - P.x, goal.z - P.z) < 10) tap('KeyE');
    step(1 / 60);
    if (S.salary > lastSalary) deliveries++; lastSalary = S.salary;
    if (S.monty && states[states.length - 1] !== S.monty.state) states.push(S.monty.state);
    if (lastBag && !S.hasBag) grabs++; if (!lastBag && S.hasBag) caught++; lastBag = S.hasBag;
    cells.add(Math.round(P.x / 30) + ',' + Math.round(P.z / 30)); minx = Math.min(minx, P.x); maxx = Math.max(maxx, P.x); minz = Math.min(minz, P.z); maxz = Math.max(maxz, P.z);
    for (const v of [P.x, P.z, P.h, P.speed, S.food, S.timeLeft, cam.h]) if (!Number.isFinite(v)) { errors.push('NaN'); return; }
  }
  release();
}
auto(() => deliveries >= 2, 60 * 600);
console.log(JSON.stringify({ deliveries, cells: cells.size, spanX: Math.round(maxx - minx), spanZ: Math.round(maxz - minz), orders: S.count, salary: S.salary, buildings: B.buildings() }));
ok(deliveries >= 2, 'T7: autopilot completed deliveries across the district'); ok(cells.size >= 15 && maxx - minx > 200, 'T7: explored a wide area, not a corridor');
// special delivery: Monty lurks, grabs, flees along the roads, gets caught
pose(-200, -4, -Math.PI / 2); S.monty && 0; B.startOrder(true); S.food = 100; const g0 = grabs, c0 = caught;
auto(() => caught > c0, 60 * 400);
console.log('monty states:', states.join(' > '));
ok(grabs > g0, 'Monty grabbed the bag'); ok(caught > c0, 'Monty chase: bag recovered');
auto(() => deliveries >= 3, 60 * 300);
tap('KeyP'); const fz = P.z; step(0.05); ok(P.z === fz, 'pause freezes'); tap('KeyP');

// TEST 8: Reduced & well-spaced potholes
const potholes = B.objs.filter(o => o.type === 'pothole');
ok(potholes.length >= 6 && potholes.length <= 15, `potholes reduced (${potholes.length})`);
let minPhDist = 1e9;
for (let i = 0; i < potholes.length; i++) for (let j = i + 1; j < potholes.length; j++) minPhDist = Math.min(minPhDist, Math.hypot(potholes[i].x - potholes[j].x, potholes[i].z - potholes[j].z));
ok(minPhDist >= 25, `potholes naturally spaced (min ${minPhDist.toFixed(1)}m)`);

// TEST 9: Minimap north-up orientation & heading mapping
const mm = B.minimap;
ok(mm.mmx(100) > mm.mmx(-100), 'minimap +X moves East (right)');
ok(mm.mmz(-100) < mm.mmz(100), 'minimap -Z moves North (up) and +Z moves South (down)');
const canvasVec = theta => [Math.sin(theta), -Math.cos(theta)];
const [nx, ny] = canvasVec(mm.headingToMapAngle(0));
const [ex, ey] = canvasVec(mm.headingToMapAngle(-Math.PI / 2));
const [sx, sy] = canvasVec(mm.headingToMapAngle(Math.PI));
const [wx, wy] = canvasVec(mm.headingToMapAngle(Math.PI / 2));
ok(Math.abs(nx) < 1e-6 && ny < -0.99, 'heading North points up on minimap');
ok(ex > 0.99 && Math.abs(ey) < 1e-6, 'heading East points right on minimap');
ok(Math.abs(sx) < 1e-6 && sy > 0.99, 'heading South points down on minimap');
ok(wx < -0.99 && Math.abs(wy) < 1e-6, 'heading West points left on minimap');

// TEST 10: Food damage state machine, 5% fixed damage, and 1s cooldown
const phs = B.objs.filter(o => o.type === 'pothole');
const ph1 = phs[0], ph2 = phs[1];
// 1-3: No active order (free drive) -> pothole collision does NOT damage food
S.free = true; B.clearOrderState(); S.food = 100;
pose(ph1.x, ph1.z, 0, 10); ph1.done = false; step(1 / 60);
ok(S.orderState === 'NONE' && !S.isCarryingFood && S.food === 100, 'T10a: no food damage with no active order');
// 4-6: Order available (before pickup) -> pothole & wall collision do NOT damage food
S.free = false; B.startOrder(false); ph1.done = false;
ok(S.orderState === 'AVAILABLE' && !S.isCarryingFood, 'T10b: order starts in AVAILABLE state');
pose(ph1.x, ph1.z, 0, 10); step(1 / 60);
ok(S.food === 100, 'T10c: no food damage before pickup');
// 7-10: Collect order -> food resets to 100%, hitting one pothole deducts exactly 5%
S.food = 60; // verify pickup explicitly resets food to 100%
pose(S.order.shop.x, S.order.shop.z, 0, 0); tap('KeyE');
ok(S.orderState === 'COLLECTED' && S.isCarryingFood && S.food === 100, 'T10d: pickup sets COLLECTED and food = 100%');
ph1.done = false; pose(ph1.x, ph1.z, 0, 10); P.y = ph1.y || 0; P.vy = 0; P.air = false; step(1 / 60);
ok(S.food === 95, `T10e: single pothole deducts 5% (got ${S.food}%)`);
// 11-12: Remaining in contact with same obstacle does not repeat damage
for (let i = 0; i < 90; i++) { P.x = ph1.x; P.z = ph1.z; P.speed = 0; step(1 / 60); }
ok(S.food === 95, `T10f: remaining on same obstacle does not repeat damage (got ${S.food}%)`);
// 13-15: After >=1s cooldown, hitting a different pothole deducts another 5%
Object.assign(P, { x: ph2.x, z: ph2.z, h: 0, speed: 10, vx: 0, vz: -10, y: 0, vy: 0, inv: 0 }); ph2.done = false; step(1 / 60);
ok(S.food === 90, `T10g: new obstacle after cooldown deducts another 5% (got ${S.food}%)`);
const finishDeliverySeq = () => { for (let i = 0; i < 200 && B.S.deliverySeq; i++) step(1 / 60); };
// 16-18: Deliver order and collect next order -> food resets to 100% and damage doesn't carry over
{ const c10 = B.customerManager.getActive(); pose(c10 ? c10.x : S.order.dest.x, c10 ? c10.z : S.order.dest.z, 0, 0); tap('KeyE'); finishDeliverySeq(); }
ok(S.orderState === 'AVAILABLE' && S.food === 100, 'T10h: delivery resets state for next order');
pose(S.order.shop.x, S.order.shop.z, 0, 0); tap('KeyE');
ok(S.orderState === 'COLLECTED' && S.food === 100, 'T10i: collecting next order starts at 100%');

// TEST 11: Persistent wallet, rewards, duplicate-reward prevention, garage interaction, upgrades & cosmetics
B.clearSave(); B.reloadSave(); S.wallet = 0; S.upgrades.insulation = 0; S.upgrades.turbo = 0;
B.startOrder(false);
pose(S.order.shop.x, S.order.shop.z, 0, 0); tap('KeyE');
const wBeforeDel = S.wallet;
const curOrder = S.order;
{ const c11 = B.customerManager.getActive(); pose(c11 ? c11.x : curOrder.dest.x, c11 ? c11.z : curOrder.dest.z, 0, 0); tap('KeyE'); finishDeliverySeq(); }
ok(S.wallet > wBeforeDel, `T11a: delivery credited wallet (₹${S.wallet})`);
// Verify duplicate reward is rejected for same order
const wAfterDel = S.wallet;
S.order = curOrder; S.phase = 'deliver'; S.orderState = 'COLLECTED';
pose(curOrder.dest.x, curOrder.dest.z, 0, 0); tap('KeyE'); finishDeliverySeq();
ok(S.wallet === wAfterDel, 'T11b: duplicate reward prevented for already-rewarded order');
S.order = null; S.free = true; B.clearOrderState();

// Garage: driving fast past entrance does NOT open garage
pose(B.GARAGE.enterX, B.GARAGE.enterZ, -Math.PI / 2, 18); tap('KeyE');
ok(!S.garageOpen, 'T11c: garage does not open while driving fast past it');

// Stop at garage entrance -> E opens garage UI -> upgrade & cosmetic persist
pose(B.GARAGE.enterX, B.GARAGE.enterZ, -Math.PI / 2, 0); tap('KeyE');
ok(S.garageOpen && !w.document.getElementById('garage').classList.contains('hidden'), 'T11d: E at garage opens UI');

// Attempt unaffordable purchase with low balance -> rejected, wallet non-negative
S.wallet = 50;
const failRes = B.buyUpgrade('turbo');
ok(!failRes.ok && S.wallet === 50, 'T11e: unaffordable upgrade rejected cleanly');

// Grant earned funds, buy Thermal Insulation Lv1 (₹150) & Sunset Tangerine paint (₹80)
B.addMoney(250);
const wPreBuy = S.wallet;
const upRes = B.buyUpgrade('insulation');
ok(upRes.ok && S.upgrades.insulation === 1 && S.wallet === wPreBuy - 150, 'T11f: upgrade deducts wallet and levels up');
const cosRes = B.buyCosmetic('paint', 'sunset_tangerine');
ok(cosRes.ok && S.equippedCosmetics.paint === 'sunset_tangerine' && S.wallet === wPreBuy - 230, 'T11g: cosmetic purchase & equip works');

// Simulate browser refresh via reloadSave() -> balance, upgrade & cosmetic persist
S.wallet = 0; S.upgrades.insulation = 0; S.equippedCosmetics.paint = 'classic_orange';
B.reloadSave();
ok(S.wallet === wPreBuy - 230 && S.upgrades.insulation === 1 && S.equippedCosmetics.paint === 'sunset_tangerine', 'T11h: wallet, upgrade & cosmetic persist across reload');

// Exit garage & verify Thermal Insulation Lv1 gameplay effect (4% damage instead of 5%)
tap('KeyE');
ok(!S.garageOpen, 'T11i: garage exits back to street');
S.free = false; B.startOrder(false);
pose(S.order.shop.x, S.order.shop.z, 0, 0); tap('KeyE');
ph1.done = false; pose(ph1.x, ph1.z, 0, 10); P.y = ph1.y || 0; P.vy = 0; P.air = false; step(1 / 60);
ok(S.food === 96, `T11j: Thermal Insulation Lv1 reduces hazard damage to 4% (got ${S.food}%)`);

// TEST 12: Overhauled vehicles, wheels & boats
const ricks = B.traffic.filter(a => a.type === 'rick');
const carsT = B.traffic.filter(a => a.type === 'car');
const buses = B.traffic.filter(a => a.type === 'bus');
const bikes = B.traffic.filter(a => a.type === 'bike');
ok(ricks.length > 0 && ricks[0].m.userData.wheels.length === 3, 'T12a: auto-rickshaws have 3 wheels');
ok(carsT.length > 0 && carsT[0].m.userData.wheels.length === 4, 'T12b: cars have 4 wheels');
ok(buses.length > 0 && buses[0].m.userData.wheels.length === 4, 'T12c: KSRTC buses have 4 wheels');
ok(bikes.length > 0 && bikes[0].m.userData.wheels.length === 2, 'T12d: scooters/motorcycles have 2 wheels');
const wRot0 = carsT[0].m.userData.wheels[0].rotation.x;
step(0.1);
ok(carsT[0].m.userData.wheels[0].rotation.x !== wRot0, 'T12e: traffic wheels rotate while driving');
ok(B.boats.length >= 10, `T12f: Kochi boats and ferries present (${B.boats.length})`);

// TEST 13: Miniature Kerala vehicle variety + Dynamic Day-Night Cycle
const carModels = new Set(carsT.map(a => a.modelKey));
const busModels = new Set(buses.map(a => a.modelKey));
const bikeModels = new Set(bikes.map(a => a.modelKey));
const vanModels = new Set(B.traffic.filter(a => a.type === 'van').map(a => a.modelKey));
ok(carModels.size >= 8, `T13a: distinct Kerala car models present (${[...carModels].join(', ')})`);
ok(busModels.size === 3, `T13b: KSRTC Classic, SWIFT & Local bus variants (${[...busModels].join(', ')})`);
ok(bikeModels.size === 4, `T13c: Activa/Jupiter scooters & Splendor/Pulsar bikes (${[...bikeModels].join(', ')})`);
ok(vanModels.size === 2, `T13d: commercial van & pickup carrier (${[...vanModels].join(', ')})`);
ok(carsT.every(a => a.steerPivots && a.steerPivots.length === 2), 'T13e: car front wheels have steering pivots');

// Time-of-day transitions: Sunrise, Day, Sunset, Night + lighting & emissives + persistence
B.setTimeOfDay('day', true);
const daySunInt = B.timeCtx.sun.intensity;
const dayLampPool = B.timeCtx.tex.mats.streetLampPool.opacity;
const daySeaCol = B.timeCtx.sea.material.color.getHex();
ok(S.timePeriod === 'day' && daySunInt > 2.2 && dayLampPool === 0, 'T13f: Daytime bright sun, streetlamp pools off');

B.setTimeOfDay('sunrise', true);
ok(S.timePeriod === 'sunrise' && B.timeCtx.sunOffset.x > 0, 'T13g: Sunrise warm sun rises from East (+X)');

B.setTimeOfDay('sunset', true);
ok(S.timePeriod === 'sunset' && B.timeCtx.sunOffset.x < 0 && B.timeCtx.sea.material.emissive.r > 0.02, 'T13h: Sunset sun sets in West (-X) with warm water reflections');

B.setTimeOfDay('night', true);
ok(S.timePeriod === 'night' && B.timeCtx.tex.mats.streetLampPool.opacity > 0.4, 'T13i: Night activates streetlight road pools');
ok(B.timeCtx.bunjiLight.intensity > 1.0 && B.timeCtx.garageLight.intensity > 1.5, 'T13j: Night activates Bunji headlight & garage workshop lighting');
ok(B.timeCtx.sea.material.color.getHex() !== daySeaCol, 'T13k: Night water responds to lighting');

// Verify automatic progression & time persistence across reload
const tod0 = S.timeOfDay;
for (let i = 0; i < 120; i++) step(1 / 60);
ok(S.timeOfDay > tod0, 'T13l: automatic day-night cycle progresses over time');
B.setTimeOfDay('sunset', true);
S.timeOfDay = 0.1; B.reloadSave();
ok(Math.abs(S.timeOfDay - B.TIME_PRESETS.sunset) < 0.01 && S.timePeriod === 'sunset', 'T13m: time-of-day persists across reload');

// TEST 14: District visual identities + Articulated NPC population, sidewalks, reactions & time-of-day
ok(Object.keys(B.DISTRICTS).length === 7, 'T14a: 7 Kochi districts configured');
ok(B.getDistrictAt(-255, 130).id === 'fort_kochi', 'T14b: Fort Kochi district resolved');
ok(B.getDistrictAt(0, 0).id === 'broadway', 'T14c: Broadway district resolved');
ok(B.getDistrictAt(210, -120).id === 'infopark', 'T14d: Kakkanad/Infopark district resolved');
ok(B.getDistrictAt(0, 152).id === 'marine_drive', 'T14e: Marine Drive district resolved');
ok(B.getDistrictAt(200, 10).id === 'lulu', 'T14f: Lulu Mall district resolved');
ok(B.getDistrictAt(280, 56).id === 'cherai', 'T14g: Cherai coastal district resolved');
ok(B.getDistrictAt(-200, -110).id === 'residential', 'T14h: Residential Kochi district resolved');

const npcs = B.npcManager.npcs;
const npcZones = new Set(npcs.map(n => n.zoneId));
ok(npcs.length >= 45 && npcZones.size === 7, `T14i: NPCs spawned across all 7 districts (${npcs.length} total)`);
const broadwayNpcs = npcs.filter(n => n.zoneId === 'broadway');
const resNpcs = npcs.filter(n => n.zoneId === 'residential');
ok(broadwayNpcs.length > resNpcs.length, `T14j: Broadway denser than Residential (${broadwayNpcs.length} vs ${resNpcs.length})`);
ok(npcs.every(n => n.leftArm && n.rightArm && n.leftLeg && n.rightLeg && n.headGroup), 'T14k: NPCs use articulated human limbs & head');

// NPCs walk along sidewalks and react cleanly on close contact
B.setTimeOfDay('day', true);
const walker = npcs.find(n => n.zoneId === 'broadway' && n.behavior === 'walk');
pose(walker.x, walker.z, 0, 5);
const wx0 = walker.x, wz0 = walker.z;
step(1 / 60);
ok(walker.reactT > 0 && walker.active, 'T14l: NPC reacts non-violently on scooter bump');
for (let i = 0; i < 60; i++) step(1 / 60);
ok(walker.reactT === 0 && (walker.x !== wx0 || walker.z !== wz0), 'T14m: NPC recovers and continues walking on sidewalk');

// Night reduces daytime office workers in Infopark
B.setTimeOfDay('day', false);
const infoSample = npcs.find(n => n.zoneId === 'infopark');
pose(infoSample.x, infoSample.z, 0, 0); step(1 / 60);
const infoDayActive = npcs.filter(n => n.zoneId === 'infopark' && n.active).length;
B.setTimeOfDay('night', false);
step(1 / 60);
const infoNightActive = npcs.filter(n => n.zoneId === 'infopark' && n.active).length;
ok(infoNightActive < infoDayActive, `T14n: Infopark has fewer NPCs at night (${infoNightActive} < ${infoDayActive})`);

// TEST 15: Visual Foundation (ACES tone mapping, sRGB, dynamic fog/exposure, GLB loader fallback)
ok(B.renderer.toneMapping !== undefined && B.renderer.outputColorSpace !== undefined, 'T15a: renderer configured with toneMapping & colorSpace');
B.setTimeOfDay('day', true);
const dayNear = B.timeCtx.scene.fog.near, dayEnv = B.timeCtx.scene.environmentIntensity;
B.setTimeOfDay('night', true);
ok(B.timeCtx.scene.fog.near < dayNear && B.timeCtx.scene.environmentIntensity < dayEnv, 'T15b: fog range and environment intensity adapt cleanly across day/night');
const fallbackRes = await B.loadModelOrFallback(B.ASSET_MANIFEST.bunji, () => ({ ok: true }));
ok(fallbackRes && fallbackRes.ok === true, 'T15c: modular GLB asset loader falls back cleanly');

// TEST 16: Multi-region open-world architecture, Periyar Bridge connector, Munnar highland region, and streaming
B.clearSave(); B.reloadSave();
S.free = true; B.clearOrderState();
pose(-200, -4, -Math.PI / 2, 0); step(0.05);
ok(B.REGIONS.kochi.implemented && B.REGIONS.munnar.implemented && !B.REGIONS.alappuzha.implemented && !B.REGIONS.wayanad.implemented && !B.REGIONS.lost_valley.implemented,
  'T16a: world plan defines Kochi + Munnar implemented and 3 future regions planned');
ok(B.detectRegionAt(-200, -4).id === 'kochi' && B.detectRegionAt(380, -10).id === 'connector' && B.detectRegionAt(680, -60).id === 'munnar',
  'T16b: spatial region detector distinguishes Kochi, Periyar Bridge, and Munnar');
ok(B.regionManager.isLoaded('kochi') && !B.regionManager.isLoaded('munnar'),
  'T16c: starts with Kochi loaded and Munnar unloaded');

// Drive onto Periyar Gateway Suspension Bridge -> elevation climbs & Munnar preloads
const bridgeY = B.getGroundY(380, -10);
pose(380, -10, -Math.PI / 2, 12); P.y = bridgeY; step(0.05);
ok(bridgeY >= 11 && B.regionManager.isLoaded('munnar'),
  `T16d: Periyar Suspension Bridge has 3D arch elevation (y=${bridgeY.toFixed(1)}) and preloads Munnar`);

// Drive deep into Munnar highlands -> Kochi unloads, Munnar stays active & discovered
pose(735, 40, -Math.PI / 2, 10); P.y = B.getGroundY(735, 40); step(0.05);
ok(S.discoveredRegions.includes('munnar') && P.y >= 18 && !B.regionManager.isLoaded('kochi'),
  `T16e: Munnar discovered at mountain elevation (y=${P.y.toFixed(1)}) and Kochi unloaded when distant`);
ok(B.munnar() && B.munnarTraffic().length >= 6 && B.munnarTraffic().every(a => a.y > 15),
  `T16f: Munnar has hill traffic at elevated roads (${B.munnarTraffic().length} vehicles)`);

// Collect Munnar scenic collectible & complete a Munnar delivery order
const col0 = B.munnar().collectibles[0];
const wBeforeCol = S.wallet;
pose(col0.x, col0.z, 0, 5); P.y = col0.y; step(1 / 60);
ok(col0.collected && S.wallet === wBeforeCol + col0.reward && S.collectedIds.includes(col0.id),
  `T16g: Munnar collectible awarded +₹${col0.reward} and saved`);

S.free = false;
B.startOrder(false);
const mOrder = S.order;
ok(mOrder.region === 'munnar', `T16h-1: order inside Munnar uses Munnar shops/dests (${mOrder.shop.n} -> ${mOrder.dest.n})`);
pose(mOrder.shop.x, mOrder.shop.z, 0, 0); P.y = B.getGroundY(mOrder.shop.x, mOrder.shop.z); tap('KeyE');
pose(mOrder.dest.x, mOrder.dest.z, 0, 0); P.y = B.getGroundY(mOrder.dest.x, mOrder.dest.z); tap('KeyE'); finishDeliverySeq();
ok(S.wallet > wBeforeCol + col0.reward, `T16h-2: Munnar delivery completes and pays wallet (₹${S.wallet})`);

// Return to Kochi -> Kochi reloads, Munnar unloads cleanly once distant, shared save state persists
S.free = true; B.clearOrderState();
pose(-200, -4, -Math.PI / 2, 0); P.y = 0; step(0.05);
ok(B.regionManager.isLoaded('kochi') && !B.regionManager.isLoaded('munnar'),
  'T16i: returning to Kochi reloads Kochi and unloads distant Munnar');
const savedW = S.wallet;
S.wallet = 0; S.discoveredRegions = ['kochi']; S.collectedIds = []; B.reloadSave();
ok(S.wallet === savedW && S.discoveredRegions.includes('munnar') && S.collectedIds.includes(col0.id),
  'T16j: wallet, discoveredRegions, and Munnar collectibles persist across reloadSave');

// Minimap toggle preserves North-up axis ordering
ok(mm.toggleMode() === 'local', 'T16k-1: minimap toggles to local follow mode');
mm.draw({ player: P, target: null, monty: null, phase: 'pickup', clock: 0, garage: B.GARAGE });
ok(mm.mmx(100) > mm.mmx(-100) && mm.mmz(-100) < mm.mmz(100), 'T16k-2: local minimap preserves North-up orientation');
ok(mm.toggleMode() === 'overview', 'T16k-3: minimap toggles back to world overview');

// TEST 17: Monty food theft & recovery integrity (no instant/auto recovery without genuine pursuit + catch)
{
  const triggerTheftWithStationaryPlayer = () => {
    S.running = true; S.free = false; S.montyLogs.length = 0;
    B.startOrder(true);
    const shop = S.order.shop;
    pose(shop.x, shop.z, 0, 0); tap('KeyE');
    const m0 = S.monty;
    const ang = Math.atan2(P.x - m0.x, P.z - m0.z);
    pose(m0.x + Math.sin(ang) * 20, m0.z + Math.cos(ang) * 20, ang, 0);
    for (let f = 0; f < 180; f++) {
      step(1 / 60);
      if (S.foodOwner === 'monty') break;
    }
  };

  // T17a: Theft followed by NO player movement — Monty escapes & food stays stolen
  triggerTheftWithStationaryPlayer();
  ok(S.foodOwner === 'monty' && !S.hasBag && S.monty && S.monty.state === 'flee' && S.monty.bag.visible,
    'T17a-1: Monty steals food and visibly holds stolen bag');
  for (let f = 0; f < 300; f++) step(1 / 60); // 5 full seconds standing completely still
  const dStill = Math.hypot(S.monty.x - P.x, S.monty.z - P.z);
  ok(S.foodOwner === 'monty' && !S.hasBag && S.monty.state === 'flee' && dStill > 20,
    `T17a-2: no auto-recovery when standing still; Monty escaped to ${dStill.toFixed(1)}m`);
  // Verify drop-off cannot complete while Monty holds the bag
  pose(S.order.dest.x, S.order.dest.z, 0, 0); tap('KeyE');
  ok(S.foodOwner === 'monty' && !S.hasBag, 'T17a-3: cannot hand over food while Monty still has the bag');

  // T17b: Driving AWAY from Monty keeps food stolen even at large distance (>120m)
  pose(-250, 140, Math.PI, 0);
  for (let f = 0; f < 180; f++) step(1 / 60);
  const dAway = Math.hypot(S.monty.x - P.x, S.monty.z - P.z);
  ok(S.foodOwner === 'monty' && !S.hasBag && S.monty && dAway > 80,
    `T17b: driving away keeps Monty fleeing (${dAway.toFixed(1)}m) without returning food`);

  // T17c: Actual pursuit along Kochi roads + valid catch recovers food and awards recovery bonus
  S.timeLeft = 120;
  S.food = 100;
  pose(NODES.A[0], NODES.A[1], -Math.PI / 2, 0);
  const tipsBeforeCatch = S.tips;
  let chaseWps = [], chaseWf = 0;
  for (let f = 0; f < 60 * 110 && S.foodOwner === 'monty'; f++) {
    const M = S.monty;
    if (chaseWf-- <= 0 || !chaseWps.length) { chaseWps = plan(M.x, M.z); chaseWf = 18; }
    while (chaseWps.length > 1 && Math.hypot(chaseWps[0][0] - P.x, chaseWps[0][1] - P.z) < 11) chaseWps.shift();
    const [gx, gz] = Math.hypot(M.x - P.x, M.z - P.z) < 28 ? [M.x, M.z] : chaseWps[0];
    const ae = Math.abs(steerTo(gx, gz));
    press('KeyW', P.speed < (ae < 0.25 ? 38 : 24)); press('ShiftLeft', ae < 0.25);
    step(1 / 60);
  }
  release();
  ok(S.foodOwner === 'bunji' && S.hasBag && S.montyTimestamps.recovery > S.montyTimestamps.theft && S.tips >= tipsBeforeCatch + B.REWARDS.montyRecovery,
    `T17c: real pursuit catches Monty (theft=${S.montyTimestamps.theft}s -> recovery=${S.montyTimestamps.recovery}s)`);

  // T17d: Failed pursuit (timer runs out while Monty holds bag) fails order without awarding recovery bonus
  triggerTheftWithStationaryPlayer();
  const tipsBeforeFail = S.tips;
  const stolenOrderId = S.order.id;
  S.timeLeft = 0.05;
  for (let f = 0; f < 10; f++) step(1 / 60);
  ok(S.order.id !== stolenOrderId && S.tips === tipsBeforeFail,
    'T17d: failed pursuit expires order cleanly with no fake recovery reward');

  // T17e: Repeated theft event works consistently on a second special order
  triggerTheftWithStationaryPlayer();
  for (let f = 0; f < 90; f++) step(1 / 60);
  ok(S.foodOwner === 'monty' && !S.hasBag && S.monty && S.monty.state === 'flee',
    'T17e: repeated special order triggers fresh theft and escape cleanly');
  S.free = true; B.clearOrderState();
}

// TEST 18: Interactive Delivery Customers (spawn, wait, handover transfer, celebration jump, personalities, cleanup)
{
  S.running = true; S.free = false;
  const personalitiesSeen = new Set();
  for (let i = 0; i < 5; i++) {
    B.startOrder(false);
    const cust = B.customerManager.getActive();
    ok(cust && cust.orderId === S.order.id && cust.state === 'waiting', `T18a-${i + 1}: waiting customer spawned for #T-${S.order.id} (${cust.personality})`);
    personalitiesSeen.add(cust.personality);
    if (cust.personality === 'family') {
      ok(cust.actors.length >= 3, `T18f-family: family delivery spawns multiple celebrating companions (${cust.actors.length})`);
    }
  }
  ok(personalitiesSeen.size === 5, `T18f: all 5 customer personalities cycle (${[...personalitiesSeen].join(', ')})`);

  // Test idle waiting, proximity/speed gate, visible handover transfer, jump celebration, and single reward
  B.startOrder(false);
  const o = S.order;
  const cust = B.customerManager.getActive();
  ok(clearance(cust.x, cust.z) >= 0.2, `T18a-safe: customer stands on sidewalk outside asphalt (clearance=${clearance(cust.x, cust.z).toFixed(2)})`);
  pose(o.shop.x, o.shop.z, 0, 0); tap('KeyE');
  // Idle wait frames before approach
  for (let f = 0; f < 30; f++) step(1 / 60);
  ok(cust.state === 'waiting' && !cust.actors[0].heldPkg.visible, 'T18b-1: customer remains waiting before Bunji arrives');

  // Driving fast past customer should NOT trigger prompt or handover
  pose(cust.x, cust.z, 0, 14); step(1 / 60); tap('KeyE');
  ok(cust.state === 'waiting' && w.document.getElementById('prompt').classList.contains('hidden'),
    'T18b-2: passing fast does not trigger accidental delivery');

  // Stopping beside customer displays exact "E — DELIVER ORDER" prompt
  pose(cust.x, cust.z, 0, 0); step(1 / 60);
  const promptTxt = w.document.getElementById('prompt').textContent;
  ok(!w.document.getElementById('prompt').classList.contains('hidden') && promptTxt.includes('E — DELIVER ORDER'),
    `T18b-3: proximity stop reveals delivery prompt ("${promptTxt}")`);

  // Trigger handover -> package visibly transfers -> celebration jump -> single completion & single reward
  const wBefore = S.wallet;
  tap('KeyE');
  ok(cust.state === 'handover' && B.customerManager.getTransferMesh().visible, 'T18c-1: E begins visible food handover transfer');
  // Spamming E during handover must NOT re-trigger or credit early
  tap('KeyE'); tap('KeyE');
  ok(S.wallet === wBefore, 'T18c-2: wallet not credited mid-handover before celebration');

  // Step through handover (~0.65s) into celebration
  for (let f = 0; f < 45 && cust.state === 'handover'; f++) step(1 / 60);
  ok(cust.state === 'celebrating' && !B.customerManager.getTransferMesh().visible && cust.actors[0].heldPkg.visible,
    'T18c-3: package transferred into customer hands at celebration start');

  // Step through celebration (~1.65s) and verify joyful jump & smile
  let sawSmile = false;
  let peakJump = 0;
  for (let f = 0; f < 140 && B.S.deliverySeq; f++) {
    step(1 / 60);
    if (cust.actors[0].smileMesh.visible) sawSmile = true;
    peakJump = Math.max(peakJump, cust.actors[0].maxJumpY || 0);
  }
  ok(sawSmile && peakJump > 0.25, `T18d: customer smiles and performs joyful jump (apex=${peakJump.toFixed(2)}m)`);
  ok(o.rewarded && S.wallet > wBefore && S.order.id !== o.id, `T18e: delivery completes and pays once (wallet=₹${S.wallet})`);

  // Verify cancelled / free-drive order cleans up active customer safely
  const activeBeforeCancel = B.customerManager.getActive();
  ok(activeBeforeCancel !== null, 'T18g-pre: next order spawned its customer');
  S.free = true; B.clearOrderState();
  ok(B.customerManager.getActive() === null, 'T18g: clearing/cancelling order removes customer cleanly');
}

// TEST 19: Kerala Jankar Vehicle Ferry (Fort Kochi <-> Vypin Island) + Vypin exploration
{
  const JM = B.jankarManager;
  const JC = B.JANKAR_CONFIG;
  ok(JM && JM.state.dockState === 'docked_kochi', 'T19a: Jankar starts docked at Fort Kochi jetty');

  // Approach Fort Kochi Jankar terminal -> "E — Board Jankar"
  S.running = true; S.free = true; B.clearOrderState();
  pose(B.FK_TERMINAL.x, 159.5, Math.PI, 0);
  step(1 / 60);
  let promptTxt = w.document.getElementById('prompt').textContent;
  ok(!w.document.getElementById('prompt').classList.contains('hidden') && promptTxt.includes('E — Board Jankar'),
    `T19b: stopping at Fort Kochi jetty shows "${promptTxt}"`);

  // Press E to board onto deck and roll forward smoothly into yellow parking bay
  tap('KeyE');
  for (let f = 0; f < 240 && Math.abs(P.z - JM.state.z) > 1.8; f++) {
    press('KeyW', P.speed < 8);
    step(1 / 60);
  }
  release();
  // Decelerate cleanly to stop inside parking bay
  for (let f = 0; f < 120 && Math.abs(P.speed) > 0.4; f++) {
    press('KeyS', P.speed > 0.4);
    step(1 / 60);
  }
  release();
  step(1 / 60);
  promptTxt = w.document.getElementById('prompt').textContent;
  ok(JM.isPlayerInParkingBay(P.x, P.z) && promptTxt.includes('E — Start Crossing to Vypin'),
    `T19c: parked inside yellow Jankar bay shows "${promptTxt}"`);

  // Press E to start crossing to Vypin -> ramp closes -> sails across water with controls locked
  const foodBeforeCross = S.food;
  tap('KeyE');
  ok(JM.state.dockState === 'closing_to_vypin' && JM.isCrossing(), 'T19d-1: North ramp starts closing for departure');
  for (let f = 0; f < 90 && JM.state.dockState === 'closing_to_vypin'; f++) step(1 / 60);
  ok(JM.state.dockState === 'sailing_to_vypin' && JM.state.northRampOpen === 0,
    'T19d-2: North ramp closed cleanly before entering harbor water');

  // Try driving inputs + Space during crossing — Bunji & scooter must remain strictly attached to deck
  let crossedMidWater = false;
  let detachedDuringSail = false;
  for (let f = 0; f < 900 && JM.isCrossing(); f++) {
    press('KeyW', true); press('KeyA', true); press('Space', f % 10 === 0);
    step(1 / 60);
    if (JM.state.z > 205 && JM.state.z < 245) crossedMidWater = true;
    const expectedY = JM.state.y + JC.deckY;
    if (Math.hypot(P.x - (JM.state.x + JM.state.relX), P.z - (JM.state.z + JM.state.relZ)) > 0.05 || Math.abs(P.y - expectedY) > 0.05) {
      detachedDuringSail = true;
    }
  }
  release();
  ok(crossedMidWater && !detachedDuringSail, 'T19e: ferry sails across water while Bunji & scooter stay locked to deck with driving disabled');
  ok(JM.state.dockState === 'docked_vypin' && Math.abs(JM.state.z - JC.vypinBerthZ) < 0.1 && JM.state.southRampOpen > 0.99,
    `T19f: ferry docked at Vypin Island (z=${JM.state.z.toFixed(1)}) with South ramp lowered`);
  ok(S.discoveredRegions.includes('vypin'), 'T19f-disc: Vypin Island marked discovered upon docking');

  // Drive off South ramp onto Vypin coastal road & explore toward Puthuvype Lighthouse
  for (let f = 0; f < 300 && P.z < 305; f++) {
    press('KeyW', true);
    step(1 / 60);
  }
  release();
  ok(P.z >= 305 && B.detectRegionAt(P.x, P.z).id === 'vypin' && S.food === foodBeforeCross,
    `T19g-1: drove smoothly off Vypin ramp onto coastal road (z=${P.z.toFixed(1)}, region=${B.detectRegionAt(P.x, P.z).id})`);

  // Explore east along VY_SQ -> VY_EAST -> VY_BEACH (Puthuvype Lighthouse) & test reverse road continuity
  for (const wp of [NODES.VY_SQ, NODES.VY_EAST, [-136, 370], NODES.VY_BEACH]) {
    for (let f = 0; f < 600 && Math.hypot(wp[0] - P.x, wp[1] - P.z) > 10; f++) {
      steerTo(wp[0], wp[1]);
      press('KeyW', P.speed < 28);
      step(1 / 60);
    }
  }
  release();
  ok(Math.hypot(NODES.VY_BEACH[0] - P.x, NODES.VY_BEACH[1] - P.z) < 16 && B.detectVypinArea(P.x, P.z) === 'Puthuvype Lighthouse',
    `T19g-2: explored Vypin coastal road loop to ${B.detectVypinArea(P.x, P.z)} (${P.x.toFixed(0)}, ${P.z.toFixed(0)})`);

  // Minimap overview bounds check for Vypin Island
  const vyMmZ = B.minimap.mmz(NODES.VY_BEACH[1]);
  ok(vyMmZ > B.minimap.mmz(0) && vyMmZ <= 176, `T19h: minimap plots Vypin Island south of Kochi within canvas bounds (mmz=${vyMmZ.toFixed(1)})`);

  // Return to Vypin Jetty -> board -> start crossing back to Fort Kochi
  pose(B.VYPIN_TERMINAL.x, 290.5, 0, 0);
  step(1 / 60);
  promptTxt = w.document.getElementById('prompt').textContent;
  ok(promptTxt.includes('E — Board Jankar'), `T19i-1: Vypin terminal shows "${promptTxt}"`);
  tap('KeyE');
  for (let f = 0; f < 240 && Math.abs(P.z - JM.state.z) > 1.8; f++) { press('KeyW', P.speed < 8); step(1 / 60); }
  release();
  for (let f = 0; f < 120 && Math.abs(P.speed) > 0.4; f++) { press('KeyS', P.speed > 0.4); step(1 / 60); }
  release(); step(1 / 60);
  promptTxt = w.document.getElementById('prompt').textContent;
  ok(promptTxt.includes('E — Start Crossing to Fort Kochi'), `T19i-2: reverse crossing prompt "${promptTxt}"`);
  tap('KeyE');
  for (let f = 0; f < 900 && JM.isCrossing(); f++) step(1 / 60);
  ok(JM.state.dockState === 'docked_kochi' && JM.state.northRampOpen > 0.99,
    'T19i-3: reverse Jankar crossing docked cleanly back at Fort Kochi');

  // Drive off back onto Fort Kochi & confirm normal delivery mission still works cleanly
  for (let f = 0; f < 240 && P.z > 152; f++) { press('KeyW', true); step(1 / 60); }
  release();
  ok(P.z <= 152 && B.detectRegionAt(P.x, P.z).id === 'kochi',
    `T19j-1: drove smoothly off North ramp onto Fort Kochi road (z=${P.z.toFixed(1)})`);

  S.free = false;
  B.startOrder(false);
  const ord19 = S.order;
  pose(ord19.shop.x, ord19.shop.z, 0, 0); step(1 / 60); tap('KeyE');
  const cust19 = B.customerManager.getActive();
  pose(cust19.x, cust19.z, 0, 0); step(1 / 60); tap('KeyE');
  for (let f = 0; f < 180 && B.S.deliverySeq; f++) step(1 / 60);
  ok(ord19.rewarded && S.order.id !== ord19.id, 'T19j-2: standard Kochi delivery completes cleanly after round-trip Jankar voyage');
  S.free = true; B.clearOrderState();
}

// TEST 20: Chaya Kada Hangout — Parking, Menu Wallet, NPC Dialogue, Secret Missions & Isolated Monty Mischief
{
  B.clearSave();
  B.reloadSave();
  S.free = true;
  B.clearOrderState();
  B.S.wallet = 200;
  pose(B.CHAYA_KADA.enterX, B.CHAYA_KADA.enterZ, Math.PI, 0);
  step(1 / 60);
  const pTxt = w.document.getElementById('prompt').textContent;
  ok(pTxt.includes('Visit Chaya Kada'), `T20a: prompt shows "${pTxt}" near Chaya Kada`);

  tap('KeyE');
  step(1 / 60);
  ok(S.chayaOpen && !w.document.getElementById('chaya').classList.contains('hidden'),
    'T20b-1: pressing E opens Chaya Kada hangout UI');
  ok(Math.hypot(P.x - B.CHAYA_KADA.parkX, P.z - B.CHAYA_KADA.parkZ) < 0.2 && S.chayaVisits >= 1,
    `T20b-2: scooter parked neatly in designated Chaya Kada bay (${P.x.toFixed(1)}, ${P.z.toFixed(1)})`);

  // Order all 5 menu items once each (12 + 18 + 15 + 20 + 25 = 90), verify exact wallet deduction
  let spent = 0;
  for (const item of B.CHAYA_MENU) {
    const before = S.wallet;
    const res = B.buySnack(item.id);
    spent += item.price;
    ok(res.ok && S.wallet === before - item.price, `T20c-${item.id}: bought ${item.name} (-₹${item.price}, wallet ₹${S.wallet})`);
  }
  ok(S.wallet === 200 - spent, `T20c-sum: exact wallet deduction with no double charge (₹${S.wallet})`);

  // Insufficient wallet check
  B.S.wallet = 10;
  const poorRes = B.buySnack('banana_chips');
  ok(!poorRes.ok && S.wallet === 10, `T20d: insufficient wallet rejected cleanly without negative balance (msg="${poorRes.msg}")`);

  // Multi-line NPC dialogue & choices unlock secret missions without duplicates
  B.S.wallet = 150;
  B.chayaUi.setTab('chat');
  B.chayaUi.selectNpc('owner');
  B.chayaUi.chooseDialogue(1); // surprise_check -> unlocks secret_surprise_chai
  ok(S.discoveredSecretOrders.includes('secret_surprise_chai'), 'T20e-1: Kuttappan dialogue unlocks secret_surprise_chai');
  const dupUnlock = B.unlockSecretOrder('secret_surprise_chai');
  ok(!dupUnlock.ok && dupUnlock.reason === 'already_unlocked' && S.discoveredSecretOrders.filter(x => x === 'secret_surprise_chai').length === 1,
    'T20e-2: duplicate unlock from same conversation prevented');

  B.chayaUi.selectNpc('elder'); B.chayaUi.chooseDialogue(0); // secret_shortcut_express
  B.chayaUi.selectNpc('locals'); B.chayaUi.chooseDialogue(0); // secret_bakery_hotbox
  B.chayaUi.selectNpc('fisherman'); B.chayaUi.chooseDialogue(0); // secret_fisherman_parcel
  B.chayaUi.selectNpc('office'); B.chayaUi.chooseDialogue(0); // normal multi-line tip
  ok(S.discoveredSecretOrders.length === 4, `T20e-3: all 4 secret missions discovered via NPC chats (${S.discoveredSecretOrders.length}/4)`);

  // Persistence check across reload
  S.discoveredSecretOrders = [...S.discoveredSecretOrders];
  B.reloadSave();
  ok(S.discoveredSecretOrders.length === 4 && S.wallet === 150,
    'T20f: wallet and discovered secret missions persist cleanly in save');

  // Accept secret_fisherman_parcel, pick up & deliver to customer for reward
  const acc = B.acceptSecretOrder('secret_fisherman_parcel');
  ok(acc.ok && !S.chayaOpen && S.order && S.order.secretId === 'secret_fisherman_parcel',
    'T20g-1: accepting secret mission exits shop & starts secret order');
  pose(S.order.shop.x, S.order.shop.z, 0, 0); step(1 / 60); tap('KeyE');
  ok(S.isCarryingFood && S.food === 100 && S.foodOwner === 'bunji', 'T20g-2: collected secret parcel at shop');

  // Trigger isolated Monty pazhampori mischief WHILE carrying an active order — must NOT affect delivery!
  B.S.food = 95;
  const walletPreMischief = S.wallet;
  const triggered = B.triggerChayaMontyMischief(true);
  ok(triggered && S.chayaMonty && S.order.secretId === 'secret_fisherman_parcel' && S.food === 95 && S.hasBag && S.foodOwner === 'bunji',
    'T20h-1: Monty Chaya Kada mischief isolated from active delivery state & food condition');
  // Catch Monty pazhampori thief after short chase step (avoid pose() resetting S.food)
  S.chayaMonty.ttl = 12.0;
  Object.assign(P, { x: S.chayaMonty.x, z: S.chayaMonty.z, h: 0, speed: 12, vx: 0, vz: -12, steer: 0, spin: 0, inv: 0 });
  step(1 / 60);
  ok(!S.chayaMonty && S.wallet === walletPreMischief + 25 && S.hasBag && S.food === 95 && S.foodOwner === 'bunji',
    'T20h-2: catching Monty returns pazhampori (+₹25) with zero impact on active delivery');

  // Complete the secret mission delivery
  const wBeforeSec = S.wallet;
  const secCust = B.customerManager.getActive();
  pose(secCust.x, secCust.z, 0, 0); step(1 / 60); tap('KeyE');
  for (let f = 0; f < 180 && B.S.deliverySeq; f++) step(1 / 60);
  ok(S.completedSecretOrders.includes('secret_fisherman_parcel') && S.wallet >= wBeforeSec + 120,
    `T20i: completed secret mission awarded ₹120+ and recorded completion (wallet ₹${S.wallet})`);

  // Return to Chaya Kada & Esc exit -> verify normal driving resumes
  S.free = true; B.clearOrderState();
  B.enterChayaKada('menu');
  step(1 / 60);
  tap('Escape');
  step(1 / 60);
  press('KeyW', true); run(60); release();
  ok(!S.chayaOpen && P.speed > 5, `T20j: Escape returns to scooter and normal driving resumes (speed=${P.speed.toFixed(1)})`);
}

// TEST 21: Lulu Mall Plaza, Fort Kochi Nets & Marine Drive Delivery Prompt & Completion
{
  B.clearSave();
  B.reloadSave();
  const { DESTS } = await server.ssrLoadModule('/src/world/network.js');
  for (const name of ['Lulu Mall', 'Fort Kochi Nets', 'Marine Drive']) {
    const dest = DESTS.find(d => d.n === name);
    S.free = false;
    B.startOrder(false);
    S.order.dest = { ...dest };
    S.customer = B.customerManager.spawnForOrder(S.order);
    B.setTarget?.();
    pose(S.order.shop.x, S.order.shop.z, 0, 0);
    step(1 / 60);
    tap('KeyE'); // collect order

    const cust = B.customerManager.getActive();
    const dCust = Math.hypot(dest.x - cust.x, dest.z - cust.z);
    ok(cust && cust.z * (name === 'Lulu Mall' ? 1 : cust.z > 0 ? 1 : -1) !== 0 && dCust < 8.5,
      `T21-${name}: customer (${cust.x.toFixed(1)}, ${cust.z.toFixed(1)}) is within 8.5m of green marker (${dest.x}, ${dest.z}) [dist=${dCust.toFixed(2)}m]`);
    if (name === 'Lulu Mall') {
      ok(cust.z > 0, `T21-Lulu-side: customer stands on Lulu Mall Plaza south curb (z=${cust.z.toFixed(2)}), not across highway`);
    }

    // Drive/stop right at the green destination marker itself (dest.x, dest.z)
    pose(dest.x, dest.z, 0, 0);
    step(1 / 60);
    const pr = w.document.getElementById('prompt');
    ok(!pr.classList.contains('hidden') && pr.textContent.includes('DELIVER ORDER'),
      `T21-${name}-prompt: "${pr.textContent}" appears at green marker`);

    const wBefore = S.wallet;
    const ordRef = S.order;
    tap('KeyE');
    for (let f = 0; f < 180 && B.S.deliverySeq; f++) step(1 / 60);
    ok(ordRef.rewarded && S.wallet > wBefore, `T21-${name}-done: delivery completed & paid once (wallet ₹${S.wallet})`);
  }
  S.free = true;
  B.clearOrderState();
}

// TEST 22: Map Markers (G/J/C/blinking D), Full Map, Map & Controls Guide, Pause Menu & Mode Switching
{
  B.clearSave();
  B.reloadSave();
  ok(!S.guideCompleted, 'T22a-1: fresh save starts with guideCompleted = false');
  S.running = false;
  B.startGame(false);
  ok(S.guideOpen && !w.document.getElementById('guideModal').classList.contains('hidden'),
    'T22a-2: first-time start displays Map & Controls guide');
  w.document.getElementById('guideCloseBtn').click();
  ok(!S.guideOpen && S.guideCompleted && !S.paused, 'T22a-3: guide dismissal saves completion & resumes game');

  // Verify guide does not force-reopen after reload
  B.reloadSave();
  ok(S.guideCompleted, 'T22a-4: guideCompleted persists across reload');

  // Verify all 4 map marker types (G, J x2, C, D) on Minimap & Full Map
  S.free = false;
  B.startOrder(false);
  step(1 / 60);
  const mmMarkers = B.minimap.getMarkers(false);
  const codes = new Set(mmMarkers.map(m => m.code));
  ok(codes.has('G') && codes.has('J') && codes.has('C') && codes.has('D'),
    `T22b-1: minimap shows G, J, C, and D markers (${[...codes].join(',')})`);
  const jMarkers = mmMarkers.filter(m => m.code === 'J');
  ok(jMarkers.length === 2, `T22b-2: both Fort Kochi & Vypin Jankar terminals marked J (${jMarkers.length})`);

  // Verify D matches active order destination and blinks visibly over time
  const dMarker0 = mmMarkers.find(m => m.code === 'D');
  ok(dMarker0 && dMarker0.x === S.order.dest.x && dMarker0.z === S.order.dest.z,
    'T22c-1: D marker placed accurately at active delivery destination');
  const blinkSamples = new Set();
  for (let i = 0; i < 45; i++) {
    step(0.05);
    const dm = B.minimap.getMarkers(false).find(m => m.code === 'D');
    if (dm) blinkSamples.add(dm.blinkVisible);
  }
  ok(blinkSamples.size === 2, 'T22c-2: D marker visibly blinks on/off smoothly over time');

  // Complete delivery -> D moves to the new active delivery destination
  const firstDest = S.order.dest;
  pose(S.order.shop.x, S.order.shop.z, 0, 0); step(1 / 60); tap('KeyE');
  const cust22 = B.customerManager.getActive();
  pose(cust22.x, cust22.z, 0, 0); step(1 / 60); tap('KeyE');
  for (let f = 0; f < 180 && B.S.deliverySeq; f++) step(1 / 60);
  step(1 / 60);
  const dAfterDeliv = B.minimap.getMarkers(false).find(m => m.code === 'D');
  ok(dAfterDeliv && (dAfterDeliv.x !== firstDest.x || dAfterDeliv.z !== firstDest.z || dAfterDeliv.name === S.order.dest.n),
    `T22c-3: completing delivery moves D to new destination (${dAfterDeliv?.name})`);

  // Test Full Map (Tab open, G/J/C/D parity, Zoom toggle, Esc close)
  tap('Tab');
  step(1 / 60);
  ok(S.fullMapOpen && !w.document.getElementById('fullMap').classList.contains('hidden'), 'T22d-1: Tab opens Full Map');
  const fmMarkers = B.minimap.getMarkers(true);
  ok(['G', 'J', 'C', 'D'].every(code => fmMarkers.some(m => m.code === code)), 'T22d-2: Full Map renders same G/J/C/D markers');
  tap('Escape');
  ok(!S.fullMapOpen && w.document.getElementById('fullMap').classList.contains('hidden'), 'T22d-3: Escape closes Full Map');

  // Test P and Esc independently open/close the same Pause menu & freeze controls
  tap('KeyP');
  ok(S.paused && !w.document.getElementById('pause').classList.contains('hidden'), 'T22e-1: P opens Pause Menu');
  const frozenX = P.x;
  press('KeyW', true); step(0.1); release();
  ok(P.x === frozenX, 'T22e-2: scooter controls blocked while paused');
  tap('Escape');
  ok(!S.paused && w.document.getElementById('pause').classList.contains('hidden'), 'T22e-3: Escape closes same Pause Menu');

  // Reopen Map & Controls from Pause Menu -> return back to Pause Menu
  tap('Escape');
  ok(S.paused, 'T22e-4: Escape opens Pause Menu independently');
  w.document.getElementById('guideBtn').click();
  ok(S.guideOpen && w.document.getElementById('pause').classList.contains('hidden'), 'T22f-1: Pause -> Map & Controls opens guide');
  w.document.getElementById('guideCloseBtn').click();
  ok(!S.guideOpen && S.paused && !w.document.getElementById('pause').classList.contains('hidden'),
    'T22f-2: closing reopened guide returns cleanly to Pause Menu');

  // Delivery -> Free Roam with active order -> requires explicit suspend/abandon, never silently discarded
  pose(S.order.shop.x, S.order.shop.z, 0, 0); step(1 / 60); tap('KeyE'); // collect -> carrying food 100%
  B.damageFood(); // food becomes 95%
  const activeId = S.order.id;
  const activeFood = S.food;
  const wSaved = S.wallet;
  tap('KeyP');
  w.document.getElementById('switchModeBtn').click();
  w.document.getElementById('mAskFreeBtn').click();
  ok(Boolean(w.document.getElementById('mSuspendFreeBtn')) && Boolean(w.document.getElementById('mAbandonFreeBtn')),
    'T22g-1: switching to Free Roam during active order prompts suspend or abandon explicitly');
  w.document.getElementById('mSuspendFreeBtn').click();
  step(1 / 60);
  ok(S.free && !S.paused && S.wallet === wSaved && Boolean(S.suspendedOrder),
    'T22g-2: Suspend preserves order cleanly, enters Free Roam & preserves wallet');
  ok(!B.minimap.getMarkers(false).some(m => m.code === 'D'),
    'T22g-3: Free Roam hides D marker (no stale delivery marker)');
  ok(w.document.getElementById('phone').classList.contains('hidden') && !w.document.getElementById('freeBanner').classList.contains('hidden'),
    'T22g-4: Free Roam hides delivery phone HUD and shows Free Roam banner');

  // Timer stays paused while driving in Free Roam, then Free Roam -> Delivery resumes exact suspended order
  const pausedTimeLeft = S.suspendedOrder.timeLeft;
  run(120);
  ok(S.suspendedOrder.timeLeft === pausedTimeLeft && S.suspendedOrder.food === activeFood,
    'T22h-1: suspended order timer & food% remain frozen during Free Roam');
  tap('KeyP');
  w.document.getElementById('switchModeBtn').click();
  ok(Boolean(w.document.getElementById('mResumeSuspBtn')), 'T22h-2: Switch Mode offers resuming suspended order');
  w.document.getElementById('mResumeSuspBtn').click();
  step(1 / 60);
  ok(!S.free && S.order && S.order.id === activeId && S.food === activeFood && Math.abs(S.timeLeft - pausedTimeLeft) < 0.1,
    'T22h-3: returning to Delivery Mode restores exact order, food%, and remaining timer');
  ok(B.minimap.getMarkers(false).some(m => m.code === 'D') && !w.document.getElementById('phone').classList.contains('hidden'),
    'T22h-4: Delivery Mode restores blinking D marker and Twinky phone HUD');

  // Abandon active order -> clean Free Roam -> accept fresh offered order back to Delivery Mode
  B.switchToFreeRoam({ mode: 'abandon' });
  ok(S.free && !S.order && !S.suspendedOrder && !B.minimap.getMarkers(false).some(m => m.code === 'D'),
    'T22i-1: abandoning active order clears order cleanly with no stale D');
  tap('Escape');
  w.document.getElementById('switchModeBtn').click();
  ok(Boolean(w.document.getElementById('mAcceptOfferBtn')),
    'T22i-2: clean Free Roam -> Delivery Mode shows available order acceptance button');
  w.document.getElementById('mAcceptOfferBtn').click();
  step(1 / 60);
  ok(!S.free && S.order && S.orderState === 'AVAILABLE' && S.timeLeft > 0 && B.minimap.getMarkers(false).some(m => m.code === 'D'),
    'T22i-3: accepting order activates Delivery Mode, timer, HUD & blinking D marker');

  S.free = true;
  B.clearOrderState();
}

await server.close();
if (errors.length) { console.log('ERRORS', errors.slice(0, 6)); process.exit(1); }
console.log('SMOKE OK'); process.exit(0);
