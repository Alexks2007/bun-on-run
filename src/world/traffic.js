import { createContactShadow, clamp, damp, rnd, pick } from './materials.js';
import { EDGES, NODES, adj, pointAt } from './network.js';
import { buildVehiclePrototypes } from './vehicles.js';

export { buildVehiclePrototypes };

export const pickNext = (node, from, allowedRegions = null) => {
  let pool = adj[node] || [];
  if (allowedRegions) {
    const regPool = pool.filter(x => allowedRegions.includes(x.e.region));
    if (regPool.length) pool = regPool;
  }
  const o = pool.filter(x => x.e !== from);
  const c = o.length ? o : pool;
  return pick(c);
};

export const pickFar = (node, from, px, pz, allowedRegions = null) => {
  let pool = adj[node] || [];
  if (allowedRegions) {
    const regPool = pool.filter(x => allowedRegions.includes(x.e.region));
    if (regPool.length) pool = regPool;
  }
  const o = pool.filter(x => x.e !== from);
  const c = o.length ? o : pool;
  let best = c[0];
  let bd = -1;
  for (const x of c) {
    const n = NODES[x.dir > 0 ? x.e.b : x.e.a];
    const d = Math.hypot(n[0] - px, n[1] - pz);
    if (d > bd) {
      bd = d;
      best = x;
    }
  }
  return best;
};

export function stepAgent(a, dt, choose) {
  a.s += a.v * dt;
  if (a.s >= a.e.len) {
    const node = a.dir > 0 ? a.e.b : a.e.a;
    const nx = choose(node, a.e);
    a.s -= a.e.len;
    a.e = nx.e;
    a.dir = nx.dir;
    if (!a.weave) a.off = a.e.hw * 0.48;
  }
  const u = a.dir > 0 ? a.s : a.e.len - a.s;
  const p = pointAt(a.e, clamp(u, 0, a.e.len));
  a.fx = p.tx * a.dir;
  a.fz = p.tz * a.dir;
  a.tx = p.x + a.fz * a.off;
  a.tz = p.z - a.fx * a.off;
  a.ty = p.y || 0;
  a.slope = (p.ty || 0) * a.dir;
}

export function spawnTraffic(scene, proto, startPose, options = {}) {
  const specs = [
    { key: 'rick', type: 'rick', baseV: [8.5, 11.5], halfLen: 1.4, hitW: 1.25, hitH: 1.7, wheelR: 0.28 },
    { key: 'rick', type: 'rick', baseV: [8.5, 11.5], halfLen: 1.4, hitW: 1.25, hitH: 1.7, wheelR: 0.28 },
    { key: 'swift', type: 'car', baseV: [10.5, 14], halfLen: 1.85, hitW: 1.35, hitH: 1.5, wheelR: 0.31 },
    { key: 'wagonr', type: 'car', baseV: [10, 13.5], halfLen: 1.72, hitW: 1.3, hitH: 1.7, wheelR: 0.3 },
    { key: 'dzire', type: 'car', baseV: [10.5, 14], halfLen: 2.05, hitW: 1.35, hitH: 1.5, wheelR: 0.31 },
    { key: 'nios', type: 'car', baseV: [10.5, 13.5], halfLen: 1.8, hitW: 1.35, hitH: 1.5, wheelR: 0.3 },
    { key: 'i20', type: 'car', baseV: [11, 14.5], halfLen: 1.98, hitW: 1.4, hitH: 1.5, wheelR: 0.32 },
    { key: 'creta', type: 'car', baseV: [10.5, 14], halfLen: 2.08, hitW: 1.45, hitH: 1.8, wheelR: 0.37 },
    { key: 'nexon', type: 'car', baseV: [10.5, 14], halfLen: 1.98, hitW: 1.4, hitH: 1.7, wheelR: 0.36 },
    { key: 'punch', type: 'car', baseV: [10, 13.5], halfLen: 1.82, hitW: 1.38, hitH: 1.7, wheelR: 0.35 },
    { key: 'thar', type: 'car', baseV: [10, 13.5], halfLen: 1.95, hitW: 1.48, hitH: 1.9, wheelR: 0.42 },
    { key: 'innova', type: 'car', baseV: [10.5, 14], halfLen: 2.32, hitW: 1.45, hitH: 1.8, wheelR: 0.35 },
    { key: 'busClassic', type: 'bus', baseV: [7.5, 10], halfLen: 4.0, hitW: 1.8, hitH: 3.1, wheelR: 0.48 },
    { key: 'busSwift', type: 'bus', baseV: [8.0, 10.5], halfLen: 4.0, hitW: 1.8, hitH: 3.1, wheelR: 0.48 },
    { key: 'busLocal', type: 'bus', baseV: [7.5, 9.8], halfLen: 4.0, hitW: 1.8, hitH: 3.1, wheelR: 0.48 },
    { key: 'scooterActiva', type: 'bike', baseV: [9.5, 12.5], halfLen: 0.95, hitW: 0.9, hitH: 1.6, wheelR: 0.26 },
    { key: 'scooterJupiter', type: 'bike', baseV: [9.5, 12.5], halfLen: 0.95, hitW: 0.9, hitH: 1.6, wheelR: 0.27 },
    { key: 'motoSplendor', type: 'bike', baseV: [10.5, 13.5], halfLen: 1.0, hitW: 0.9, hitH: 1.6, wheelR: 0.32 },
    { key: 'motoPulsar', type: 'bike', baseV: [11, 14.5], halfLen: 1.0, hitW: 0.9, hitH: 1.6, wheelR: 0.32 },
    { key: 'van', type: 'van', baseV: [8.5, 11.5], halfLen: 2.05, hitW: 1.4, hitH: 1.9, wheelR: 0.34 },
    { key: 'pickup', type: 'van', baseV: [8.5, 11.5], halfLen: 2.08, hitW: 1.4, hitH: 1.9, wheelR: 0.32 },
  ];

  const region = options.region || 'kochi';
  const allowedRegions = options.allowedRegions || (region === 'munnar' ? ['munnar'] : ['kochi']);
  const regionEdges = EDGES.filter(e => allowedRegions.includes(e.region));
  const activeSpecs = options.hill
    ? specs.filter(s => ['thar', 'innova', 'creta', 'busClassic', 'motoPulsar', 'pickup', 'swift', 'scooterActiva', 'rick'].includes(s.key))
    : specs;
  const count = options.count ?? 24;
  const minStartDist = options.minStartDist ?? 68;

  const traffic = [];
  for (let i = 0; i < count; i++) {
    const spec = activeSpecs[i % activeSpecs.length];
    const widePool = regionEdges.filter(e => e.hw >= 6.5);
    const pool = spec.type === 'bus' && widePool.length ? widePool : regionEdges;
    const e = pick(pool);
    const dir = Math.random() < 0.5 ? 1 : -1;
    const s = rnd(10, Math.max(14, e.len - 10));
    const v0 = rnd(spec.baseV[0], spec.baseV[1]) * (options.speedMult || 1);
    const a = {
      e,
      dir,
      s,
      v: v0,
      v0,
      allowedRegions,
      modelKey: spec.key,
      type: spec.type,
      halfLen: spec.halfLen,
      hitW: spec.hitW,
      hitH: spec.hitH,
      wheelR: spec.wheelR,
      off: e.hw * (spec.type === 'bike' ? 0.62 : 0.46),
      h: 0,
      y: 0,
      ty: 0,
      slope: 0,
      pitch: 0,
      lean: 0,
      m: proto[spec.key].clone(),
    };
    stepAgent(a, 0, (n, f) => pickNext(n, f, allowedRegions));
    if (Math.hypot(a.tx - startPose.x, a.tz - startPose.z) < minStartDist) {
      i--;
      continue;
    }
    if (traffic.some(q => q.e === a.e && q.dir === a.dir && Math.abs(q.s - a.s) < 16)) {
      i--;
      continue;
    }
    a.x = a.tx;
    a.y = a.ty || 0;
    a.z = a.tz;
    a.h = Math.atan2(-a.fx, -a.fz);
    a.pitch = clamp(a.slope || 0, -0.35, 0.35);
    const wheels = [];
    const steerPivots = [];
    a.m.traverse(o => {
      if (o.name === 'wheel') wheels.push(o);
      else if (o.name === 'steerPivot') steerPivots.push(o);
    });
    a.wheels = wheels;
    a.steerPivots = steerPivots;
    a.m.userData.wheels = wheels;
    a.m.add(createContactShadow(a.type === 'bus' ? 1.8 : a.type === 'bike' ? 0.6 : 1.15, a.halfLen * 1.1));
    a.m.rotation.order = 'YXZ';
    a.m.position.set(a.x, a.y, a.z);
    a.m.rotation.set(a.pitch, a.h, 0);
    scene.add(a.m);
    traffic.push(a);
  }
  return traffic;
}

export function updateTrafficSpacing(traffic, dt) {
  for (const a of traffic) {
    let targetV = a.v0;
    for (const b of traffic) {
      if (a === b || a.e !== b.e || a.dir !== b.dir) continue;
      const gap = b.s - a.s;
      const minGap = a.halfLen + b.halfLen + 7.5;
      if (gap > 0 && gap < minGap) {
        targetV = Math.min(targetV, Math.max(1.5, b.v * (gap / minGap)));
      }
    }
    a.v = damp(a.v, targetV, 5, dt);
    stepAgent(a, dt, a.allowedRegions ? (n, f) => pickNext(n, f, a.allowedRegions) : pickNext);
    a.x = damp(a.x, a.tx, 6, dt);
    a.y = damp(a.y ?? (a.ty || 0), a.ty || 0, 10, dt);
    a.z = damp(a.z, a.tz, 6, dt);
    let dh = Math.atan2(-a.fx, -a.fz) - a.h;
    dh = Math.atan2(Math.sin(dh), Math.cos(dh));
    a.h += dh * (1 - Math.exp(-6 * dt));
    a.pitch = damp(a.pitch || 0, Math.asin(clamp(a.slope || 0, -0.35, 0.35)), 8, dt);

    a.m.rotation.order = 'YXZ';
    if (a.type === 'bike') {
      a.lean = damp(a.lean, clamp(dh * 1.2, -0.3, 0.3), 7, dt);
      a.m.rotation.set(a.pitch, a.h, a.lean);
    } else {
      a.m.rotation.set(a.pitch, a.h, 0);
    }

    if (a.steerPivots) {
      const steerAngle = clamp(dh * 1.5, -0.42, 0.42);
      for (const sp of a.steerPivots) sp.rotation.y = damp(sp.rotation.y, steerAngle, 10, dt);
    }

    if (a.wheels) {
      const rot = (a.v * dt) / (a.wheelR || 0.32);
      for (const w of a.wheels) w.rotation.x -= rot;
    }

    a.m.position.set(a.x, a.y, a.z);
  }
}
