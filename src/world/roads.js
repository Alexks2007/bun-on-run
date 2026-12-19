import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { box, toon, canvasTex, V } from './materials.js';
import { NODES, EDGES, adj, clearance, pointAt, sampleEdgeSpine } from './network.js';

// Build a flat or extruded ribbon geometry along a spine of {x, z, nx, nz}
function buildRibbonGeo(spine, offLeft, offRight, y = 0.01, uScale = 0.1, vSpan = 1) {
  if (spine.length < 2) return null;
  const pos = [];
  const norm = [];
  const uv = [];
  const idx = [];
  for (let i = 0; i < spine.length; i++) {
    const p = spine[i];
    const lx = p.x + p.nx * offLeft;
    const lz = p.z + p.nz * offLeft;
    const rx = p.x + p.nx * offRight;
    const rz = p.z + p.nz * offRight;
    pos.push(lx, y, lz, rx, y, rz);
    norm.push(0, 1, 0, 0, 1, 0);
    const uu = p.u * uScale;
    uv.push(0, uu, vSpan, uu);
    if (i > 0) {
      const a = (i - 1) * 2;
      const b = a + 1;
      const c = a + 2;
      const d = a + 3;
      idx.push(a, c, b, b, c, d);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(norm, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  return g;
}

// Build a raised 3D kerb/sidewalk strip (top + inner side face + outer side face)
function buildRaisedStripGeo(spine, offInner, offOuter, yBottom, yTop, uScale = 0.25) {
  if (spine.length < 2) return null;
  const pos = [];
  const uv = [];
  const idx = [];
  const addQuad = (ax, ay, az, bx, by, bz, cx, cy, cz, dx, dy, dz, ua, ub) => {
    const base = pos.length / 3;
    pos.push(ax, ay, az, bx, by, bz, cx, cy, cz, dx, dy, dz);
    uv.push(0, ua, 1, ua, 0, ub, 1, ub);
    idx.push(base, base + 2, base + 1, base + 1, base + 2, base + 3);
  };
  for (let i = 1; i < spine.length; i++) {
    const p0 = spine[i - 1];
    const p1 = spine[i];
    const u0 = p0.u * uScale;
    const u1 = p1.u * uScale;
    const i0x = p0.x + p0.nx * offInner, i0z = p0.z + p0.nz * offInner;
    const o0x = p0.x + p0.nx * offOuter, o0z = p0.z + p0.nz * offOuter;
    const i1x = p1.x + p1.nx * offInner, i1z = p1.z + p1.nz * offInner;
    const o1x = p1.x + p1.nx * offOuter, o1z = p1.z + p1.nz * offOuter;
    // Top face
    addQuad(i0x, yTop, i0z, o0x, yTop, o0z, i1x, yTop, i1z, o1x, yTop, o1z, u0, u1);
    // Inner curb face (facing road)
    addQuad(i0x, yBottom, i0z, i0x, yTop, i0z, i1x, yBottom, i1z, i1x, yTop, i1z, u0, u1);
    // Outer curb face
    addQuad(o0x, yTop, o0z, o0x, yBottom, o0z, o1x, yTop, o1z, o1x, yBottom, o1z, u0, u1);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

// Split a spine into sub-runs where a clearance/junction filter passes
function filterSpineRuns(spine, keepFn) {
  const runs = [];
  let cur = [];
  for (const pt of spine) {
    if (keepFn(pt)) cur.push(pt);
    else {
      if (cur.length >= 2) runs.push(cur);
      cur = [];
    }
  }
  if (cur.length >= 2) runs.push(cur);
  return runs;
}

function addOrientedQuad(list, cx, y, cz, tx, tz, halfLen, halfWid) {
  const nx = tz;
  const nz = -tx;
  const g = new THREE.PlaneGeometry(halfWid * 2, halfLen * 2);
  g.rotateX(-Math.PI / 2);
  g.rotateY(Math.atan2(tx, tz));
  g.translate(cx, y, cz);
  list.push(g);
}

export function buildRoadsAndLand(scene, tex) {
  const root = new THREE.Group();
  scene.add(root);

  // 1. Kerala Landmass + Textured Grass, Red Laterite Soil, Cherai East Beach & Coastal Seawalls
  const land = new THREE.Mesh(new THREE.BoxGeometry(616, 0.8, 396), tex.mats.terrainGrass);
  land.position.set(8, -0.45, -34);
  land.receiveShadow = true;
  root.add(land);

  // Sandy Cherai East Beach + wooden beach-access boardwalks + east surf line
  const sandEast = box(20, 0.25, 165, 0xe0cb96, 304, -0.22, 82, root);
  sandEast.receiveShadow = true;
  box(1.4, 0.05, 168, 0xd9f5fc, 315.5, -2.14, 82, root);
  for (const bz of [42, 72, 102]) {
    box(13, 0.12, 2.4, 0x8b5a2b, 294, 0.02, bz, root); // wooden beach access path
  }

  // Infopark landscaped stone-curbed median planters
  for (const [px, pz] of [[170, -128], [215, -128], [215, -42]]) {
    box(24, 0.22, 4.2, 0xb8af9f, px, 0.08, pz, root);
    box(23, 0.26, 3.4, 0x4b943e, px, 0.1, pz, root);
  }

  // Fort Kochi aged stone-cobble accent strips along Princess St
  for (let z = 18; z <= 125; z += 14) {
    box(1.6, 0.04, 8.5, 0x8d8578, -266.2, 0.095, z, root);
  }

  // Subtle green elevation/turf variation + red laterite earth pockets in residential/Fort Kochi
  const turfColors = [0x4c9a3f, 0x5fb04f, 0x4b913d, 0x57a647];
  [
    [-205, -110, 92, 66],
    [-190, 75, 110, 120],
    [0, -90, 130, 130],
    [175, -128, 74, 68],
    [175, -42, 74, 68],
    [0, 75, 128, 126],
  ].forEach(([x, z, w, d], i) => {
    const patch = new THREE.Mesh(new THREE.BoxGeometry(w, 0.05, d), new THREE.MeshStandardMaterial({
      color: turfColors[i % turfColors.length],
      map: tex.terrainGrass,
      roughness: 0.94,
    }));
    patch.position.set(x, -0.035, z);
    patch.receiveShadow = true;
    root.add(patch);
  });

  // Red laterite earth patches & landscaped garden beds
  [
    [-205, -110, 26, 18],
    [-175, 58, 30, 22],
    [-25, -110, 28, 22],
    [175, -128, 28, 22],
  ].forEach(([x, z, w, d]) => {
    const soil = new THREE.Mesh(new THREE.BoxGeometry(w, 0.07, d), tex.mats.terrainSoil);
    soil.position.set(x, -0.025, z);
    soil.receiveShadow = true;
    root.add(soil);
    // Low stone border around landscaped pocket
    box(w + 0.5, 0.14, 0.35, 0xb8af9f, x, 0.04, z - d / 2, root);
    box(w + 0.5, 0.14, 0.35, 0xb8af9f, x, 0.04, z + d / 2, root);
  });

  // Sandy coastal edge at Fort Kochi & South waterfront + shallow surf line
  const sandSouth = box(608, 0.25, 10, 0xdcc692, 4, -0.22, 160, root);
  sandSouth.receiveShadow = true;
  const sandWest = box(14, 0.25, 195, 0xdcc692, -293, -0.22, 70, root);
  sandWest.receiveShadow = true;
  // Subtle foamy surf lines along water edge (leave opening at Fort Kochi Jankar Jetty x=-260)
  box(33, 0.05, 1.4, 0xd9f5fc, -286.5, -2.14, 167.2, root);
  box(561, 0.05, 1.4, 0xd9f5fc, 30.5, -2.14, 167.2, root);
  box(1.4, 0.05, 404, 0xd9f5fc, -301.8, -2.14, -34, root);

  // Laterite & concrete seawalls (leave opening at x = -268..-252 for Fort Kochi Jankar Berth)
  box(33, 2.6, 1.8, 0xcac3b4, -284.5, -1.25, 164.6, root);
  box(33, 0.28, 2.2, 0x9b462e, -284.5, 0.14, 164.6, root);
  box(561, 2.6, 1.8, 0xcac3b4, 28.5, -1.25, 164.6, root);
  box(561, 0.28, 2.2, 0x9b462e, 28.5, 0.14, 164.6, root);
  box(1.8, 2.6, 398, 0xcac3b4, -299.5, -1.25, -34, root);
  box(2.2, 0.28, 398, 0x9b462e, -299.5, 0.14, -34, root);

  // Marine Drive paved waterfront promenade (between F-G coastal road and south seawall)
  const prom = new THREE.Mesh(new THREE.BoxGeometry(200, 0.14, 7.6), tex.mats.sidewalk);
  prom.position.set(0, 0.04, 160.2);
  prom.receiveShadow = true;
  root.add(prom);
  // Decorative promenade railing & benches
  const railGeos = [];
  for (let x = -96; x <= 96; x += 6) {
    railGeos.push(new THREE.BoxGeometry(0.14, 0.95, 0.14).translate(x, 0.52, 163.7));
  }
  railGeos.push(new THREE.BoxGeometry(194, 0.09, 0.14).translate(0, 0.95, 163.7));
  railGeos.push(new THREE.BoxGeometry(194, 0.06, 0.1).translate(0, 0.55, 163.7));
  const railMesh = new THREE.Mesh(mergeGeometries(railGeos), toon(0x283546));
  railMesh.castShadow = true;
  root.add(railMesh);

  for (let x = -80; x <= 80; x += 26) {
    box(2.4, 0.35, 0.7, 0x8f552e, x, 0.28, 161.6, root);
    box(2.4, 0.45, 0.12, 0x8f552e, x, 0.62, 161.95, root);
  }

  // Fort Kochi coastal boardwalk & rustic boulders (east of Jankar berth)
  const fkProm = new THREE.Mesh(new THREE.BoxGeometry(152, 0.12, 6.2), tex.mats.sidewalk);
  fkProm.position.set(-174, 0.03, 159.5);
  fkProm.receiveShadow = true;
  root.add(fkProm);
  for (let i = 0; i < 18; i++) {
    const bxPos = -292 + i * 16 + (i % 3) * 2.1;
    if (bxPos > -272 && bxPos < -248) continue;
    const bzPos = 166.2 + (i % 2) * 1.4;
    const bMesh = new THREE.Mesh(new THREE.DodecahedronGeometry(1.1 + (i % 3) * 0.45, 0), toon(0x6c665f));
    bMesh.position.set(bxPos, -0.7, bzPos);
    bMesh.scale.set(1.2, 0.75, 1.0);
    root.add(bMesh);
  }

  // 2. Curved Asphalt Road Surfaces & Junction Aprons
  const mainAsphaltGeos = [];
  const localAsphaltGeos = [];
  const walkGeos = [];
  const drainGeos = [];
  const whiteMarkGeos = [];
  const yellowMarkGeos = [];
  const blackKerbGeos = [];
  const whiteKerbGeos = [];
  const yellowKerbGeos = [];

  const kochiEdges = EDGES.filter(e => e.region === 'kochi' || e.region === 'kochi_pier');
  const nodeMaxHw = {};
  for (const id of Object.keys(NODES)) {
    const inc = (adj[id] || []).filter(x => x.e.region === 'kochi' || x.e.region === 'kochi_pier');
    nodeMaxHw[id] = inc.reduce((m, x) => Math.max(m, x.e.hw), 5);
  }

  // Junction asphalt discs so intersections blend cleanly without seams
  const mainHubGeos = [];
  const localHubGeos = [];
  for (const [id, [nx, nz]] of Object.entries(NODES)) {
    const inc = (adj[id] || []).filter(x => x.e.region === 'kochi' || x.e.region === 'kochi_pier');
    if (!inc.length) continue;
    const r = nodeMaxHw[id] + 0.65;
    const isMain = inc.some(x => x.e.kind === 'main' || x.e.kind === 'campus' || x.e.kind === 'coastal');
    const disc = new THREE.CylinderGeometry(r, r, 0.14, 24);
    disc.translate(nx, -0.068, nz);
    (isMain ? mainHubGeos : localHubGeos).push(disc);
  }

  const nearJunction = (x, z, e) => {
    const [ax, az] = NODES[e.a];
    const [bx, bz] = NODES[e.b];
    if (Math.hypot(x - ax, z - az) < nodeMaxHw[e.a] + 2.4) return true;
    if (Math.hypot(x - bx, z - bz) < nodeMaxHw[e.b] + 2.4) return true;
    // Also check if near another road edge
    return clearance(x, z, e) < 0.85;
  };

  for (const e of kochiEdges) {
    const spine = sampleEdgeSpine(e, 3.2);
    const isSmoothMain = e.kind === 'main' || e.kind === 'campus';
    const roadRibbon = buildRibbonGeo(spine, -e.hw, e.hw, 0.0, 0.08, e.hw * 0.22);
    if (roadRibbon) {
      (isSmoothMain ? mainAsphaltGeos : localAsphaltGeos).push(roadRibbon);
    }

    // Sidewalks, curbs & roadside drainage channels (trimmed near junctions)
    for (const side of [-1, 1]) {
      const runs = filterSpineRuns(spine, pt => {
        const sx = pt.x + pt.nx * side * (e.hw + 0.8);
        const sz = pt.z + pt.nz * side * (e.hw + 0.8);
        return !nearJunction(sx, sz, e);
      });
      for (const run of runs) {
        const inner = side * e.hw;
        const outer = side * (e.hw + 1.55);
        const sg = buildRaisedStripGeo(run, Math.min(inner, outer), Math.max(inner, outer), -0.05, 0.09, 0.35);
        if (sg) walkGeos.push(sg);

        // Drainage channel along outer edge of commercial & residential roads
        if (e.kind === 'commercial' || e.kind === 'residential' || e.kind === 'construction') {
          const dIn = side * (e.hw + 1.55);
          const dOut = side * (e.hw + 1.95);
          const dg = buildRibbonGeo(run, Math.min(dIn, dOut), Math.max(dIn, dOut), 0.02, 0.2, 1);
          if (dg) drainGeos.push(dg);
        }

        // Painted Indian curb dashes along main, commercial & campus roads
        if (e.kind !== 'residential') {
          for (let k = 0; k < run.length - 1; k++) {
            const p0 = run[k];
            const p1 = run[k + 1];
            const mx = (p0.x + p1.x) * 0.5 + p0.nx * side * (e.hw + 0.11);
            const mz = (p0.z + p1.z) * 0.5 + p0.nz * side * (e.hw + 0.11);
            const segLen = Math.hypot(p1.x - p0.x, p1.z - p0.z);
            const list = k % 2 === 0 ? blackKerbGeos : (e.kind === 'main' ? yellowKerbGeos : whiteKerbGeos);
            addOrientedQuad(list, mx, 0.096, mz, p0.tx, p0.tz, segLen * 0.48, 0.11);
          }
        }
      }
    }

    // Solid white edge lines along both sides of asphalt (curving with the road)
    for (const side of [-1, 1]) {
      const edgeRuns = filterSpineRuns(spine, pt => !nearJunction(pt.x + pt.nx * side * (e.hw - 0.3), pt.z + pt.nz * side * (e.hw - 0.3), e));
      for (const run of edgeRuns) {
        const off = side * (e.hw - 0.32);
        const eg = buildRibbonGeo(run, off - 0.08, off + 0.08, 0.015, 0.1, 1);
        if (eg) whiteMarkGeos.push(eg);
      }
    }

    // Centre lines & lane dividers following curves smoothly
    if (e.kind === 'main' || e.kind === 'campus') {
      // Double yellow centre line
      const centerRuns = filterSpineRuns(spine, pt => !nearJunction(pt.x, pt.z, e));
      for (const run of centerRuns) {
        for (const yOff of [-0.14, 0.14]) {
          const yg = buildRibbonGeo(run, yOff - 0.065, yOff + 0.065, 0.017, 0.1, 1);
          if (yg) yellowMarkGeos.push(yg);
        }
      }
      // White dashed lane dividers (left & right lanes)
      for (const laneSide of [-1, 1]) {
        const laneOff = laneSide * (e.hw * 0.5);
        for (let u = 14; u < e.len - 14; u += 7.5) {
          const dPts = [];
          for (let du = 0; du <= 3.0; du += 1.0) {
            const p = pointAt(e, u + du);
            if (!nearJunction(p.x, p.z, e)) {
              dPts.push({ x: p.x, z: p.z, u: u + du, tx: p.tx, tz: p.tz, nx: p.tz, nz: -p.tx });
            }
          }
          if (dPts.length >= 2) {
            const dg = buildRibbonGeo(dPts, laneOff - 0.075, laneOff + 0.075, 0.016, 0.1, 1);
            if (dg) whiteMarkGeos.push(dg);
          }
        }
      }
    } else if (e.hw >= 5.5) {
      // White dashed centre line (curves accurately with road geometry)
      for (let u = 12; u < e.len - 12; u += 7.5) {
        const dPts = [];
        for (let du = 0; du <= 3.0; du += 1.0) {
          const p = pointAt(e, u + du);
          if (!nearJunction(p.x, p.z, e)) {
            dPts.push({ x: p.x, z: p.z, u: u + du, tx: p.tx, tz: p.tz, nx: p.tz, nz: -p.tx });
          }
        }
        if (dPts.length >= 2) {
          const dg = buildRibbonGeo(dPts, -0.085, 0.085, 0.016, 0.1, 1);
          if (dg) whiteMarkGeos.push(dg);
        }
      }
    }

    // Zebra crossings & Stop lines at both ends of every edge
    for (const atEnd of [false, true]) {
      const nodeId = atEnd ? e.b : e.a;
      const distFromNode = nodeMaxHw[nodeId] + 2.4;
      if (e.len < distFromNode * 2 + 12) continue;
      const uZebra = atEnd ? e.len - distFromNode : distFromNode;
      const p = pointAt(e, uZebra);
      // Zebra stripes across road width
      const span = e.hw - 0.9;
      for (let lat = -span; lat <= span; lat += 1.05) {
        const sx = p.x + p.tz * lat;
        const sz = p.z - p.tx * lat;
        addOrientedQuad(whiteMarkGeos, sx, 0.018, sz, p.tx, p.tz, 1.35, 0.25);
      }
      // Left-hand traffic stop line behind zebra crossing
      const dirSign = atEnd ? 1 : -1; // travel direction toward junction
      const uStop = atEnd ? uZebra - 2.3 : uZebra + 2.3;
      const ps = pointAt(e, uStop);
      const fx = ps.tx * dirSign;
      const fz = ps.tz * dirSign;
      // Left-hand side relative to approach direction (fx, fz): left normal is (fz, -fx)
      const lx = fz;
      const lz = -fx;
      const stopHalf = (e.hw - 0.6) * 0.5;
      const scx = ps.x + lx * (stopHalf + 0.15);
      const scz = ps.z + lz * (stopHalf + 0.15);
      addOrientedQuad(whiteMarkGeos, scx, 0.019, scz, lx, lz, stopHalf, 0.22);

      // Painted directional lane arrow on main & campus roads
      if (e.kind === 'main' || e.kind === 'campus' || e.kind === 'coastal') {
        const uArr = atEnd ? e.len - distFromNode - 14 : distFromNode + 14;
        const pa = pointAt(e, uArr);
        const afx = pa.tx * dirSign;
        const afz = pa.tz * dirSign;
        const alx = afz;
        const alz = -afx;
        const ax = pa.x + alx * (e.hw * 0.45);
        const az = pa.z + alz * (e.hw * 0.45);
        addOrientedQuad(whiteMarkGeos, ax, 0.018, az, afx, afz, 1.3, 0.18);
        // Arrow head wings
        const tipX = ax + afx * 1.1;
        const tipZ = az + afz * 1.1;
        const head = new THREE.ConeGeometry(0.65, 1.1, 3);
        head.rotateX(Math.PI / 2);
        head.scale(1, 0.02, 1);
        head.rotateY(Math.atan2(afx, afz));
        head.translate(tipX, 0.018, tipZ);
        whiteMarkGeos.push(head);
      }
    }
  }

  const addMerged = (geos, mat, receive = true) => {
    if (!geos.length) return null;
    const m = new THREE.Mesh(mergeGeometries(geos), mat);
    m.receiveShadow = receive;
    root.add(m);
    return m;
  };

  addMerged(mainAsphaltGeos, tex.mats.asphaltMain);
  addMerged(mainHubGeos, tex.mats.asphaltMain);
  addMerged(localAsphaltGeos, tex.mats.asphaltLocal);
  addMerged(localHubGeos, tex.mats.asphaltLocal);
  addMerged(walkGeos, tex.mats.sidewalk);
  addMerged(drainGeos, toon(0x707780));
  addMerged(whiteMarkGeos, toon(0xf6f6f2), false);
  addMerged(yellowMarkGeos, toon(0xf5c52b), false);
  addMerged(blackKerbGeos, toon(0x23262d), false);
  addMerged(whiteKerbGeos, toon(0xf2efe9), false);
  addMerged(yellowKerbGeos, toon(0xf5c52b), false);

  // 3. Occasional Speed Breakers (yellow/black striped gentle humps)
  const humpSpots = [
    { edge: EDGES[5], u: 55 },
    { edge: EDGES[5], u: 112 },
    { edge: EDGES[9], u: 70 },
    { edge: EDGES[18], u: 40 },
    { edge: EDGES[15], u: 42 },
  ];
  for (const h of humpSpots) {
    const p = pointAt(h.edge, h.u);
    const hg = new THREE.Group();
    hg.position.set(p.x, 0, p.z);
    hg.rotation.y = Math.atan2(p.tx, p.tz);
    const w = h.edge.hw * 1.92;
    const segsCount = 7;
    const sw = w / segsCount;
    for (let i = 0; i < segsCount; i++) {
      box(sw, 0.11, 1.0, i % 2 === 0 ? 0xf5c52b : 0x22242a, -w / 2 + sw * (i + 0.5), 0.04, 0, hg);
    }
    root.add(hg);
  }

  // 4. Road Construction Zone along mid-section of EDGES[6] (C -> G)
  {
    const ce = EDGES[6];
    const barTex = canvasTex(128, 32, (g, w, h) => {
      g.fillStyle = '#ff7a18';
      g.fillRect(0, 0, w, h);
      g.fillStyle = '#ffffff';
      for (let x = -16; x < w + 16; x += 32) {
        g.beginPath();
        g.moveTo(x, h);
        g.lineTo(x + 14, 0);
        g.lineTo(x + 26, 0);
        g.lineTo(x + 12, h);
        g.closePath();
        g.fill();
      }
    });
    const barMat = new THREE.MeshBasicMaterial({ map: barTex });
    for (const u of [54, 66, 78]) {
      const p = pointAt(ce, u);
      const bxPos = p.x + p.tz * (ce.hw - 1.15);
      const bzPos = p.z - p.tx * (ce.hw - 1.15);
      const bg = new THREE.Group();
      bg.position.set(bxPos, 0, bzPos);
      bg.rotation.y = Math.atan2(p.tx, p.tz);
      box(0.14, 0.9, 0.14, 0x444444, 0, 0.45, -0.9, bg);
      box(0.14, 0.9, 0.14, 0x444444, 0, 0.45, 0.9, bg);
      const board = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.38, 2.2), barMat);
      board.position.set(0, 0.72, 0);
      board.castShadow = true;
      bg.add(board);
      // Traffic cone next to barrier
      const cone = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.65, 8), toon(0xff6b1a));
      cone.position.set(-0.6, 0.32, 0);
      cone.castShadow = true;
      bg.add(cone);
      root.add(bg);
    }
    // Uneven roadwork asphalt patch
    const pMid = pointAt(ce, 66);
    const patch = box(2.5, 0.04, 18, 0x676a70, pMid.x + pMid.tz * (ce.hw - 2.1), 0.02, pMid.z - pMid.tx * (ce.hw - 2.1), root);
    patch.rotation.y = Math.atan2(pMid.tx, pMid.tz);
  }

  // 5. Indian Road Signposts & Kochi Direction Boards
  const signPosts = [
    { edge: EDGES[0], u: 115, side: -1, title: 'FORT KOCHI ←', sub: 'BROADWAY ↓  MARINE DR ↓', bg: '#156544' },
    { edge: EDGES[1], u: 105, side: -1, title: 'LULU MALL →', sub: 'INFOPARK ↗  MG ROAD', bg: '#156544' },
    { edge: EDGES[7], u: 78, side: 1, title: 'MARINE DRIVE', sub: 'KOCHI WATERFRONT', bg: '#18588f' },
    { edge: EDGES[11], u: 45, side: -1, title: 'INFOPARK KOCHI', sub: 'KAKKANAD IT PARK', bg: '#18588f' },
    { edge: EDGES[10], u: 60, side: 1, title: 'FORT KOCHI', sub: 'CHINESE FISHING NETS', bg: '#156544' },
    { edge: EDGES[6], u: 42, side: 1, title: 'ROAD WORK', sub: 'DRIVE SLOWLY', bg: '#f5a623', fg: '#1d1b26' },
  ];
  for (const sp of signPosts) {
    const p = pointAt(sp.edge, sp.u);
    const x = p.x + p.tz * sp.side * (sp.edge.hw + 1.15);
    const z = p.z - p.tx * sp.side * (sp.edge.hw + 1.15);
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    g.rotation.y = Math.atan2(p.tx, p.tz);
    box(0.12, 3.6, 0.12, 0x6c757d, 0, 1.8, 0, g);
    const st = tex.signTex(sp.title, sp.sub, sp.bg, sp.fg || '#ffffff', '#ffffff');
    const face = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.85, 0.1), new THREE.MeshBasicMaterial({ map: st }));
    face.position.set(0, 3.3, 0);
    face.castShadow = true;
    g.add(face);
    root.add(g);
  }

  return root;
}
