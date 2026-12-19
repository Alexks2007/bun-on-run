import { clamp } from './materials.js';

export const bez = (p0, p1, p2, p3, n = 14) => {
  const o = [];
  for (let i = 1; i <= n; i++) {
    const t = i / n;
    const u = 1 - t;
    const y0 = p0[2] || 0;
    const y1 = p1[2] ?? y0;
    const y2 = p2[2] ?? y0;
    const y3 = p3[2] ?? y0;
    const x = u * u * u * p0[0] + 3 * u * u * t * p1[0] + 3 * u * t * t * p2[0] + t * t * t * p3[0];
    const z = u * u * u * p0[1] + 3 * u * u * t * p1[1] + 3 * u * t * t * p2[1] + t * t * t * p3[1];
    const y = u * u * u * y0 + 3 * u * u * t * y1 + 3 * u * t * t * y2 + t * t * t * y3;
    o.push([x, z, y]);
  }
  return o;
};

/*
  Unified Open-World Coordinate System (XZ plane + Y elevation):
  -X = West (Arabian Sea / Fort Kochi)
  +X = East (Kochi -> Suspension Gateway Bridge -> Munnar Highlands)
  -Z = North
  +Z = South

  Kochi Nodes A..H and EDGES[0..8] retain exact positions and indices.
  Nodes are [x, z] (y=0) or [x, z, y].
*/
export const NODES = {
  // Region 1: Kochi
  A: [-260, 0],
  B: [-80, 0],
  C: [80, 0],
  D: [260, 0],
  E: [80, -170],
  F: [-80, 150],
  G: [80, 150],
  H: [260, 110],
  K: [-260, 138],
  I: [260, -170],
  R: [170, -170],
  J: [260, -85],
  S: [170, -85],
  M: [-260, -70],
  Q: [-260, -150],
  L: [-150, -150],
  N: [-150, -70],
  U: [284, 56],

  // Kochi -> Munnar Scenic Gateway & Suspension Bridge
  G1: [315, -4, 0.5],
  G_MID: [380, -10, 12.0],
  G2: [445, -18, 11.0],

  // Region 2: Munnar — Above the Clouds
  M_IN: [525, -35, 18.0],
  M_HP1: [605, -135, 26.0],
  M_HP2: [685, -45, 34.0],
  M_PEAK: [790, -130, 42.0],
  M_EST: [810, 35, 30.0],
  M_VILL: [665, 85, 24.0],
  M_FALL: [565, 65, 20.0],

  // Fort Kochi Jankar Pier & Region: Vypin Island (across harbor mouth south of Fort Kochi)
  FK_PIER: [-260, 163],
  VY_PIER: [-260, 286],
  VY_SQ: [-260, 336],
  VY_EAST: [-155, 342],
  VY_BEACH: [-152, 396],
  VY_WEST: [-324, 386],
};

export const EDGES = [
  // 0..8 preserved core Kochi network
  { a: 'A', b: 'B', hw: 8, kind: 'main', zone: 'broadway', region: 'kochi', pts: [NODES.A, NODES.B] },
  { a: 'B', b: 'C', hw: 8, kind: 'main', zone: 'broadway', region: 'kochi', pts: [NODES.B, NODES.C] },
  { a: 'C', b: 'D', hw: 8, kind: 'main', zone: 'lulu', region: 'kochi', pts: [NODES.C, NODES.D] },
  {
    a: 'B', b: 'E', hw: 6.5, kind: 'residential', zone: 'residential', region: 'kochi',
    pts: [NODES.B, [-80, -100], ...bez([-80, -100], [-80, -170], [-30, -170], [20, -170]), NODES.E],
  },
  { a: 'E', b: 'C', hw: 7, kind: 'commercial', zone: 'broadway', region: 'kochi', pts: [NODES.E, NODES.C] },
  { a: 'B', b: 'F', hw: 5, kind: 'commercial', zone: 'broadway', region: 'kochi', pts: [NODES.B, NODES.F] },
  { a: 'C', b: 'G', hw: 6, kind: 'construction', zone: 'broadway', region: 'kochi', pts: [NODES.C, NODES.G] },
  { a: 'F', b: 'G', hw: 7, kind: 'coastal', zone: 'marine_drive', region: 'kochi', pts: [NODES.F, NODES.G] },
  { a: 'G', b: 'H', hw: 7, kind: 'coastal', zone: 'marine_drive', region: 'kochi', pts: [NODES.G, ...bez(NODES.G, [150, 150], [190, 110], NODES.H)] },

  // 9..10 Fort Kochi
  { a: 'A', b: 'K', hw: 5.2, kind: 'coastal', zone: 'fort_kochi', region: 'kochi', pts: [NODES.A, NODES.K] },
  { a: 'K', b: 'F', hw: 6.0, kind: 'coastal', zone: 'fort_kochi', region: 'kochi', pts: [NODES.K, ...bez(NODES.K, [-205, 152], [-140, 152], NODES.F)] },

  // 11..16 Kakkanad / Infopark
  { a: 'E', b: 'R', hw: 7.5, kind: 'campus', zone: 'infopark', region: 'kochi', pts: [NODES.E, NODES.R] },
  { a: 'R', b: 'I', hw: 7.5, kind: 'campus', zone: 'infopark', region: 'kochi', pts: [NODES.R, NODES.I] },
  { a: 'I', b: 'J', hw: 7.5, kind: 'campus', zone: 'infopark', region: 'kochi', pts: [NODES.I, NODES.J] },
  { a: 'J', b: 'D', hw: 7.5, kind: 'campus', zone: 'infopark', region: 'kochi', pts: [NODES.J, NODES.D] },
  { a: 'R', b: 'S', hw: 6.5, kind: 'campus', zone: 'infopark', region: 'kochi', pts: [NODES.R, NODES.S] },
  { a: 'S', b: 'J', hw: 6.5, kind: 'campus', zone: 'infopark', region: 'kochi', pts: [NODES.S, NODES.J] },

  // 17..21 Residential Kochi
  { a: 'A', b: 'M', hw: 5.0, kind: 'residential', zone: 'residential', region: 'kochi', pts: [NODES.A, NODES.M] },
  { a: 'M', b: 'Q', hw: 4.8, kind: 'residential', zone: 'residential', region: 'kochi', pts: [NODES.M, NODES.Q] },
  { a: 'Q', b: 'L', hw: 4.8, kind: 'residential', zone: 'residential', region: 'kochi', pts: [NODES.Q, NODES.L] },
  { a: 'L', b: 'N', hw: 4.8, kind: 'residential', zone: 'residential', region: 'kochi', pts: [NODES.L, NODES.N] },
  { a: 'N', b: 'M', hw: 4.8, kind: 'residential', zone: 'residential', region: 'kochi', pts: [NODES.N, NODES.M] },

  // 22..23 Cherai Coast
  { a: 'H', b: 'U', hw: 5.5, kind: 'coastal', zone: 'cherai', region: 'kochi', pts: [NODES.H, ...bez(NODES.H, [282, 95], [286, 75], NODES.U)] },
  { a: 'U', b: 'D', hw: 5.5, kind: 'coastal', zone: 'cherai', region: 'kochi', pts: [NODES.U, ...bez(NODES.U, [284, 34], [274, 16], NODES.D)] },

  // 24..26 Kochi <-> Munnar Scenic Gateway & Suspension Bridge
  {
    a: 'D', b: 'G1', hw: 6.8, kind: 'main', zone: 'lulu', region: 'connector',
    pts: [NODES.D, ...bez(NODES.D, [280, 0, 0], [298, -3, 0.3], NODES.G1, 8)],
  },
  {
    a: 'G1', b: 'G2', hw: 6.5, kind: 'bridge', zone: 'connector', region: 'connector',
    pts: [
      NODES.G1,
      ...bez(NODES.G1, [338, -6, 6], [358, -9, 12], NODES.G_MID, 10),
      ...bez(NODES.G_MID, [402, -12, 12], [424, -15, 11.4], NODES.G2, 10),
    ],
  },
  {
    a: 'G2', b: 'M_IN', hw: 6.0, kind: 'mountain', zone: 'munnar', region: 'connector',
    pts: [NODES.G2, ...bez(NODES.G2, [472, -20, 12.5], [498, -28, 16.5], NODES.M_IN, 10)],
  },

  // 27..33 Region 2: Munnar — Above the Clouds (hairpins, tea estates, viewpoints & waterfalls)
  {
    a: 'M_IN', b: 'M_HP1', hw: 5.4, kind: 'mountain', zone: 'munnar', region: 'munnar',
    pts: [NODES.M_IN, ...bez(NODES.M_IN, [565, -45, 21], [545, -120, 24], NODES.M_HP1, 14)],
  },
  {
    a: 'M_HP1', b: 'M_HP2', hw: 5.4, kind: 'mountain', zone: 'munnar', region: 'munnar',
    pts: [NODES.M_HP1, ...bez(NODES.M_HP1, [665, -150, 29], [630, -60, 32], NODES.M_HP2, 14)],
  },
  {
    a: 'M_HP2', b: 'M_PEAK', hw: 5.2, kind: 'mountain', zone: 'munnar', region: 'munnar',
    pts: [NODES.M_HP2, ...bez(NODES.M_HP2, [735, -30, 38], [750, -135, 41], NODES.M_PEAK, 14)],
  },
  {
    a: 'M_PEAK', b: 'M_EST', hw: 5.4, kind: 'mountain', zone: 'munnar', region: 'munnar',
    pts: [NODES.M_PEAK, ...bez(NODES.M_PEAK, [845, -110, 39], [850, -25, 34], NODES.M_EST, 14)],
  },
  {
    a: 'M_EST', b: 'M_VILL', hw: 5.5, kind: 'mountain', zone: 'munnar', region: 'munnar',
    pts: [NODES.M_EST, ...bez(NODES.M_EST, [775, 85, 28], [710, 95, 25], NODES.M_VILL, 12)],
  },
  {
    a: 'M_VILL', b: 'M_FALL', hw: 5.2, kind: 'mountain', zone: 'munnar', region: 'munnar',
    pts: [NODES.M_VILL, ...bez(NODES.M_VILL, [625, 88, 22], [595, 76, 21], NODES.M_FALL, 10)],
  },
  {
    a: 'M_FALL', b: 'M_IN', hw: 5.4, kind: 'mountain', zone: 'munnar', region: 'munnar',
    pts: [NODES.M_FALL, ...bez(NODES.M_FALL, [535, 45, 19], [520, 5, 18.5], NODES.M_IN, 10)],
  },

  // 34: Fort Kochi Jankar Jetty Spur
  {
    a: 'K', b: 'FK_PIER', hw: 6.0, kind: 'coastal', zone: 'fort_kochi', region: 'kochi_pier',
    pts: [NODES.K, NODES.FK_PIER],
  },

  // 35..39: Vypin Island Coastal Loop & Jankar Landing Road
  { a: 'VY_PIER', b: 'VY_SQ', hw: 6.0, kind: 'coastal', zone: 'vypin', region: 'vypin', pts: [NODES.VY_PIER, NODES.VY_SQ] },
  { a: 'VY_SQ', b: 'VY_EAST', hw: 5.5, kind: 'coastal', zone: 'vypin', region: 'vypin', pts: [NODES.VY_SQ, NODES.VY_EAST] },
  {
    a: 'VY_EAST', b: 'VY_BEACH', hw: 5.2, kind: 'coastal', zone: 'vypin', region: 'vypin',
    pts: [NODES.VY_EAST, ...bez(NODES.VY_EAST, [-135, 360], [-135, 382], NODES.VY_BEACH, 8)],
  },
  {
    a: 'VY_BEACH', b: 'VY_WEST', hw: 5.2, kind: 'coastal', zone: 'vypin', region: 'vypin',
    pts: [NODES.VY_BEACH, ...bez(NODES.VY_BEACH, [-210, 405], [-275, 405], NODES.VY_WEST, 10)],
  },
  {
    a: 'VY_WEST', b: 'VY_SQ', hw: 5.4, kind: 'coastal', zone: 'vypin', region: 'vypin',
    pts: [NODES.VY_WEST, ...bez(NODES.VY_WEST, [-322, 355], [-298, 340], NODES.VY_SQ, 8)],
  },
];

export const adj = {};
export const segs = [];

EDGES.forEach((e, ei) => {
  e.i = ei;
  e.cum = [0];
  e.s0 = segs.length;
  for (let k = 0; k < e.pts.length - 1; k++) {
    const ax = e.pts[k][0], az = e.pts[k][1], ay = e.pts[k][2] || 0;
    const bx = e.pts[k + 1][0], bz = e.pts[k + 1][1], by = e.pts[k + 1][2] || 0;
    const dx = bx - ax;
    const dz = bz - az;
    const dy = by - ay;
    const len = Math.hypot(dx, dz);
    segs.push({ ax, ay, az, bx, by, bz, dx, dy, dz, len, l2: len * len, hw: e.hw, e, k });
    e.cum.push(e.cum[k] + len);
  }
  e.len = e.cum[e.cum.length - 1];
  (adj[e.a] = adj[e.a] || []).push({ e, dir: 1 });
  (adj[e.b] = adj[e.b] || []).push({ e, dir: -1 });
});

export const WALL = 1.5;
export const near = { x: 0, y: 0, z: 0, tx: 0, tz: 0, seg: null, t: 0, slope: 0 };

// Distance beyond the edge of the nearest road (negative = on asphalt); populates `near` with 3D ground height `near.y`
export function clearance(x, z, ex) {
  let best = 1e9;
  for (const s of segs) {
    if (s.e === ex) continue;
    const t = clamp(((x - s.ax) * s.dx + (z - s.az) * s.dz) / s.l2, 0, 1);
    const px = s.ax + t * s.dx;
    const pz = s.az + t * s.dz;
    const py = s.ay + t * s.dy;
    const d = Math.hypot(x - px, z - pz) - s.hw;
    if (d < best) {
      best = d;
      near.x = px;
      near.y = py;
      near.z = pz;
      near.tx = s.len > 0.001 ? s.dx / s.len : 0;
      near.tz = s.len > 0.001 ? s.dz / s.len : 0;
      near.seg = s;
      near.t = t;
      near.slope = s.len > 0.001 ? s.dy / s.len : 0;
    }
  }
  return best;
}

export function getGroundY(x, z) {
  clearance(x, z);
  return near.seg ? near.y : 0;
}

export function pointAt(e, u) {
  const c = e.cum;
  let k = 0;
  while (k < c.length - 2 && u > c[k + 1]) k++;
  const s = segs[e.s0 + k];
  const t = clamp((u - c[k]) / s.len, 0, 1);
  return {
    x: s.ax + s.dx * t,
    y: s.ay + s.dy * t,
    z: s.az + s.dz * t,
    tx: s.dx / s.len,
    ty: s.dy / s.len,
    tz: s.dz / s.len,
  };
}

export function sampleEdgeSpine(e, step = 4) {
  const pts = [];
  const count = Math.max(2, Math.ceil(e.len / step));
  for (let i = 0; i <= count; i++) {
    const u = (i / count) * e.len;
    const p = pointAt(e, u);
    pts.push({ x: p.x, y: p.y, z: p.z, u, tx: p.tx, ty: p.ty, tz: p.tz });
  }
  for (let i = 0; i < pts.length; i++) {
    const prev = pts[Math.max(0, i - 1)];
    const next = pts[Math.min(pts.length - 1, i + 1)];
    const dx = next.x - prev.x;
    const dz = next.z - prev.z;
    const l = Math.hypot(dx, dz) || 1;
    pts[i].tx = dx / l;
    pts[i].tz = dz / l;
    pts[i].nx = pts[i].tz;
    pts[i].nz = -pts[i].tx;
  }
  return pts;
}

export const SHOPS = [
  { n: 'Kayees Biriyani', x: -170, z: -4, region: 'kochi' },
  { n: 'Dhe Puttu', x: -84, z: -60, region: 'kochi' },
  { n: 'Pai Brothers', x: 84, z: -100, region: 'kochi' },
  { n: 'Brunch Road Dosa', x: -81, z: 90, region: 'kochi' },
  { n: 'Kashi Art Cafe', x: 20, z: 146, region: 'kochi' },
  { n: 'Fort House', x: 125, z: 148, region: 'kochi' },
  { n: 'Chaya Kada Corner', x: -205, z: -150, region: 'kochi' },
  { n: 'Cochin Bakery', x: -257, z: 75, region: 'kochi' },
  { n: 'Cherai Beach Shack', x: 281, z: 62, region: 'kochi' },
];

export const DESTS = [
  { n: 'Marine Drive', x: -20, z: 154, region: 'kochi' },
  { n: 'Lulu Mall', x: 200, z: 4, region: 'kochi' },
  { n: 'Jew Town', x: -78, z: 40, region: 'kochi' },
  { n: 'Broadway', x: -30, z: 4, region: 'kochi' },
  { n: 'Willingdon Island', x: 84, z: -140, region: 'kochi' },
  { n: 'Vypin Jetty', x: 221, z: 114, region: 'kochi' },
  { n: 'Infopark Phase II', x: 215, z: -85, region: 'kochi' },
  { n: 'Fort Kochi Nets', x: -175, z: 148, region: 'kochi' },
  { n: 'Cherai Coast', x: 277, z: 84, region: 'kochi' },
];

export const MUNNAR_SHOPS = [
  { n: 'Kannan Devan Tea Stall', x: 525, y: 18, z: -35, region: 'munnar' },
  { n: 'Munnar Tea Factory', x: 810, y: 30, z: 35, region: 'munnar' },
  { n: 'Highland Spice Bakery', x: 665, y: 24, z: 85, region: 'munnar' },
];

export const MUNNAR_DESTS = [
  { n: 'Top Station Viewpoint', x: 790, y: 42, z: -130, region: 'munnar' },
  { n: 'Attukad Waterfall', x: 565, y: 20, z: 65, region: 'munnar' },
  { n: 'Cloud Ridge Cottage', x: 685, y: 34, z: -45, region: 'munnar' },
];

export const ITEMS = ['Appam & Stew', 'Parotta & Beef Fry', 'Masala Dosa', 'Kerala Meals', 'Puttu & Kadala'];
export const SPECIALS = ['Biriyani', 'Karimeen Pollichathu', 'Royal Onam Sadhya'];
export const MUNNAR_ITEMS = ['Cardamom Chai & Vada', 'Munnar Honey & Puttu', 'Highland Pepper Roast', 'Hot Elaichi Tea Flask'];
