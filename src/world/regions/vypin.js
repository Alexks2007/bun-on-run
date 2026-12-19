import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { box, add, cyl, sph, toon, shadows, makeRng, nightMats } from '../materials.js';
import { NODES, EDGES, adj, clearance, pointAt, sampleEdgeSpine } from '../network.js';
import { makeArticulatedHuman } from '../npcs.js';
import { makeFishingBoat, makeKeralaCountryBoat } from '../boats.js';

export const FK_TERMINAL = { x: -260, z: 161.5, rampTipZ: 167.0, name: 'Fort Kochi Jankar Jetty' };
export const VYPIN_TERMINAL = { x: -260, z: 289.0, rampTipZ: 283.0, name: 'Vypin Island Jetty' };

export function detectVypinArea(x, z) {
  if (z < 312) return 'Vypin Jankar Jetty';
  if (x > -200 && z > 350) return 'Puthuvype Lighthouse';
  if (x < -290) return 'Vypin Harbour';
  return 'Vypin Town';
}

function buildFlatRibbon(spine, offLeft, offRight, y = 0.01, uScale = 0.08, vSpan = 1) {
  if (spine.length < 2) return null;
  const pos = [];
  const norm = [];
  const uv = [];
  const idx = [];
  for (let i = 0; i < spine.length; i++) {
    const p = spine[i];
    pos.push(p.x + p.nx * offLeft, y, p.z + p.nz * offLeft, p.x + p.nx * offRight, y, p.z + p.nz * offRight);
    norm.push(0, 1, 0, 0, 1, 0);
    const uu = p.u * uScale;
    uv.push(0, uu, vSpan, uu);
    if (i > 0) {
      const a = (i - 1) * 2;
      idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(norm, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  return g;
}

function buildTerminalStructure(root, tex, { x, roadZ, waterEdgeZ, isNorth, title, sub, rng }) {
  const dirToWater = waterEdgeZ > roadZ ? 1 : -1;
  const g = new THREE.Group();
  root.add(g);

  // Concrete jetty apron & structural pilings extending into water
  const jettyLen = Math.abs(waterEdgeZ - roadZ) + 2.5;
  const jettyCenterZ = (roadZ + waterEdgeZ) * 0.5;
  const deck = box(16, 0.36, jettyLen, 0xb8bec6, x, -0.14, jettyCenterZ, g);
  deck.receiveShadow = true;

  // Heavy concrete apron bumper along edge where Jankar ramp lands
  box(15.6, 0.42, 1.4, 0x7c8591, x, -0.1, waterEdgeZ - dirToWater * 0.5, g);
  // Black/yellow warning kerb stripes beside ramp bay
  for (let i = 0; i < 6; i++) {
    box(1.6, 0.04, 0.45, i % 2 ? 0x22262e : 0xf5c52b, x - 4.0 + i * 1.6, 0.06, waterEdgeZ - dirToWater * 0.9, g);
  }
  // Wooden fender pilings & jetty bollards at water face
  for (const fx of [-6.8, -4.8, 4.8, 6.8]) {
    box(0.45, 2.8, 0.45, 0x5c3a21, x + fx, -1.0, waterEdgeZ + dirToWater * 0.25, g);
    add(cyl(0.22, 0.26, 0.55, 8), 0xf59e0b, x + fx, 0.3, waterEdgeZ - dirToWater * 0.5, g);
  }

  // Painted yellow vehicle boarding lane guiding onto ramp
  for (const lx of [-2.4, 2.4]) {
    box(0.14, 0.03, jettyLen - 1.5, 0xf5c52b, x + lx, 0.05, jettyCenterZ, g);
  }

  // Waiting passenger shelter & ticket counter on west side of jetty
  const shX = x - 9.2;
  const shZ = roadZ + dirToWater * 2.5;
  const sg = new THREE.Group();
  sg.position.set(shX, 0, shZ);
  sg.rotation.y = Math.PI / 2;
  box(6.4, 0.18, 2.8, 0xcac3b4, 0, 0.09, 0, sg);
  box(6.0, 2.4, 0.18, 0x1e5c96, 0, 1.35, -1.1, sg);
  box(6.8, 0.22, 3.4, 0xd9481f, 0, 2.75, 0.1, sg); // Kerala terracotta canopy
  for (const px of [-2.7, 2.7]) box(0.16, 2.6, 0.16, 0x334155, px, 1.35, 1.15, sg);
  box(4.4, 0.16, 0.65, 0x8b5a2b, 0, 0.52, -0.4, sg); // wooden waiting bench
  // Ticket booth window panel
  box(1.8, 2.3, 1.8, 0xf5efe2, -4.3, 1.2, 0, sg);
  box(2.2, 0.2, 2.2, 0x156544, -4.3, 2.45, 0, sg);
  const sign = new THREE.Mesh(
    new THREE.BoxGeometry(5.6, 0.9, 0.16),
    nightMats.makeSignMat(tex.signTex(title, sub, '#156544', '#ffffff', '#ffd23f'))
  );
  sign.position.set(0, 3.35, 1.35);
  sg.add(sign);
  g.add(shadows(sg));

  // Waiting passengers standing & sitting neatly by shelter
  const waitingActors = [];
  const archs = ['keralaMundu', 'keralaSaree', 'casualMan', 'officeWoman'];
  for (let i = 0; i < 3; i++) {
    const rig = makeArticulatedHuman(archs[(i + (isNorth ? 0 : 2)) % archs.length], rng);
    const wx = shX + 1.8 + (i % 2) * 1.1;
    const wz = shZ + (i - 1) * 1.9;
    rig.g.position.set(wx, 0.18, wz);
    rig.g.rotation.y = Math.atan2(-(x - wx), -(jettyCenterZ - wz));
    g.add(rig.g);
    waitingActors.push({ rig, phase: rng() * 6.28 });
  }

  return { waitingActors };
}

export function buildVypinAndTerminals(scene, tex) {
  const root = new THREE.Group();
  root.name = 'vypin_and_terminals';
  scene.add(root);
  const rng = makeRng(4492);

  // 1. Both Jankar Terminals (Fort Kochi & Vypin Island)
  const fkTerm = buildTerminalStructure(root, tex, {
    x: FK_TERMINAL.x,
    roadZ: 159.0,
    waterEdgeZ: FK_TERMINAL.rampTipZ,
    isNorth: true,
    title: 'FORT KOCHI JANKAR JETTY',
    sub: 'VEHICLE FERRY ⇄ VYPIN ISLAND',
    rng,
  });

  const vyTerm = buildTerminalStructure(root, tex, {
    x: VYPIN_TERMINAL.x,
    roadZ: 291.5,
    waterEdgeZ: VYPIN_TERMINAL.rampTipZ,
    isNorth: false,
    title: 'VYPIN ISLAND JANKAR JETTY',
    sub: 'TO FORT KOCHI • PUTHUVYPE',
    rng,
  });

  // 2. Vypin Island Landmass, Sandy Beaches, Surf & Seawalls (z = 285..425, x = -362..-96)
  const island = new THREE.Mesh(new THREE.BoxGeometry(266, 0.85, 140), tex.mats.terrainGrass);
  island.position.set(-229, -0.48, 355);
  island.receiveShadow = true;
  root.add(island);

  // Sandy north harbor shore (leaving opening at Vypin Jankar Jetty x = -260) & wide south beach
  box(92, 0.25, 8, 0xe0cb96, -315, -0.22, 289, root).receiveShadow = true;
  box(156, 0.25, 8, 0xe0cb96, -173, -0.22, 289, root).receiveShadow = true;
  box(266, 0.25, 14, 0xe0cb96, -229, -0.22, 419, root).receiveShadow = true;
  // Foamy surf line around Vypin
  box(272, 0.05, 1.4, 0xd9f5fc, -229, -2.14, 427.5, root);
  box(92, 0.05, 1.2, 0xd9f5fc, -315, -2.14, 282.8, root);
  box(156, 0.05, 1.2, 0xd9f5fc, -173, -2.14, 282.8, root);

  // Concrete/laterite seawalls flanking Vypin jetty
  box(92, 2.5, 1.6, 0xcac3b4, -315, -1.25, 284.5, root);
  box(92, 0.26, 2.0, 0x9b462e, -315, 0.13, 284.5, root);
  box(155, 2.5, 1.6, 0xcac3b4, -173.5, -1.25, 284.5, root);
  box(155, 0.26, 2.0, 0x9b462e, -173.5, 0.13, 284.5, root);

  // 3. Vypin Island Roads, Sidewalks, Junction Discs & Lane Markings
  const vypinEdges = EDGES.filter(e => e.region === 'vypin');
  const asphaltGeos = [];
  const walkGeos = [];
  const whiteGeos = [];
  const yellowGeos = [];

  for (const id of ['VY_PIER', 'VY_SQ', 'VY_EAST', 'VY_BEACH', 'VY_WEST']) {
    const [nx, nz] = NODES[id];
    const disc = new THREE.CylinderGeometry(6.4, 6.4, 0.14, 22);
    disc.translate(nx, -0.068, nz);
    asphaltGeos.push(disc);
  }
  for (const e of vypinEdges) {
    const spine = sampleEdgeSpine(e, 3.0);
    asphaltGeos.push(buildFlatRibbon(spine, -e.hw, e.hw, 0.0, 0.08, e.hw * 0.22));
    for (const side of [-1, 1]) {
      const wIn = side < 0 ? -e.hw - 1.35 : e.hw;
      const wOut = side < 0 ? -e.hw : e.hw + 1.35;
      walkGeos.push(buildFlatRibbon(spine, wIn, wOut, 0.07, 0.3, 1));
      const off = side * (e.hw - 0.28);
      whiteGeos.push(buildFlatRibbon(spine, off - 0.07, off + 0.07, 0.016, 0.1, 1));
    }
    for (let u = 8; u < e.len - 8; u += 7.0) {
      const segPts = [];
      for (let du = 0; du <= 2.8; du += 0.9) {
        const p = pointAt(e, u + du);
        segPts.push({ x: p.x, z: p.z, u: u + du, nx: p.tz, nz: -p.tx });
      }
      if (segPts.length >= 2) yellowGeos.push(buildFlatRibbon(segPts, -0.08, 0.08, 0.018, 0.1, 1));
    }
  }
  const addMerged = (list, mat) => {
    const valid = list.filter(Boolean);
    if (!valid.length) return;
    const m = new THREE.Mesh(mergeGeometries(valid), mat);
    m.receiveShadow = true;
    root.add(m);
  };
  addMerged(asphaltGeos, tex.mats.asphaltLocal);
  addMerged(walkGeos, tex.mats.sidewalk);
  addMerged(whiteGeos, toon(0xf6f6f2));
  addMerged(yellowGeos, toon(0xf5c52b));

  // 4. Puthuvype Lighthouse Landmark & Vypin Coastal Village Buildings
  let lighthouseBeacon = null;
  {
    const lh = new THREE.Group();
    lh.position.set(-124, 0, 408);
    box(8.5, 0.8, 8.5, 0xcac3b4, 0, 0.4, 0, lh);
    const bandCols = [0xd62828, 0xffffff, 0xd62828, 0xffffff, 0xd62828];
    for (let i = 0; i < bandCols.length; i++) {
      const rBot = 2.6 - i * 0.26;
      const rTop = 2.6 - (i + 1) * 0.26;
      add(cyl(rTop, rBot, 4.4, 14), bandCols[i], 0, 3.0 + i * 4.4, 0, lh);
    }
    add(cyl(2.1, 1.7, 0.5, 14), 0x22262e, 0, 23.0, 0, lh);
    lighthouseBeacon = add(cyl(0.95, 0.95, 1.8, 12), toon(0xffea8a, { emissive: 0xffd23f, emissiveIntensity: 0.9 }), 0, 24.1, 0, lh);
    add(cyl(0.1, 1.3, 1.4, 12), 0xd62828, 0, 25.6, 0, lh);
    const lSign = new THREE.Mesh(
      new THREE.BoxGeometry(6.8, 1.0, 0.18),
      nightMats.makeSignMat(tex.signTex('PUTHUVYPE LIGHTHOUSE', 'VYPIN ISLAND COAST', '#9b1d1d', '#ffffff', '#ffd23f'))
    );
    lSign.position.set(0, 2.2, 4.4);
    lh.add(lSign);
    root.add(shadows(lh));
  }

  // Vypin coastal houses, tea stalls & seafood shacks
  const vypinBuildings = [
    { x: -242, z: 325, ry: -Math.PI / 2, w: 8.5, d: 7.2, title: 'VYPIN CHAYA KADA', sub: 'Fresh Tea & Banana Fry', bg: '#b45309', wall: 0xf7efe2 },
    { x: -214, z: 327, ry: Math.PI, w: 9.5, d: 8.0, title: 'SEA BREEZE GRILL', sub: 'Karimeen • Crab Roast', bg: '#0f766e', wall: 0xf1f5f9 },
    { x: -175, z: 326, ry: Math.PI, w: 8.2, d: 7.4, title: 'PUTHUVYPE BAKERY', sub: 'Halwa & Cold Drinks', bg: '#c92a2a', wall: 0xfef3c7 },
    { x: -244, z: 356, ry: Math.PI * 0.5, w: 9.0, d: 7.6, title: 'HARBOUR PROVISIONS', sub: 'Vypin Town Square', bg: '#1d4ed8', wall: 0xf8fafc },
    { x: -292, z: 358, ry: 0.4, w: 8.6, d: 7.5, title: 'COASTAL HOMESTAY', sub: 'Vypin Beach', bg: '#15803d', wall: 0xfef2e8 },
    { x: -195, z: 392, ry: 0, w: 8.0, d: 7.0, title: 'BEACH SHACK', sub: 'Tender Coconut', bg: '#0369a1', wall: 0xf4ead5 },
  ];
  for (const b of vypinBuildings) {
    const bg = new THREE.Group();
    bg.position.set(b.x, 0, b.z);
    bg.rotation.y = b.ry;
    box(b.w, 3.4, b.d, b.wall, 0, 1.7, 0, bg);
    const roof = new THREE.Mesh(new THREE.ConeGeometry(Math.max(b.w, b.d) * 0.72, 2.2, 4), tex.mats.mangaloreRoof);
    roof.rotation.y = Math.PI / 4;
    roof.scale.set(1.05, 1, 0.9);
    roof.position.set(0, 4.5, 0);
    bg.add(roof);
    const win = box(1.5, 1.1, 0.1, 0x3b6985, -b.w * 0.25, 1.8, b.d * 0.5 + 0.04, bg);
    win.material = nightMats.buildingWindow;
    const sb = new THREE.Mesh(
      new THREE.BoxGeometry(b.w * 0.8, 0.85, 0.16),
      nightMats.makeSignMat(tex.signTex(b.title, b.sub, b.bg))
    );
    sb.position.set(0, 3.0, b.d * 0.5 + 0.12);
    bg.add(sb);
    root.add(shadows(bg));
  }

  // 5. Vypin Coconut Palms & Moored Coastal Fishing Boats
  {
    const segs = 9;
    const trGeos = [];
    for (let i = 0; i < segs; i++) {
      const f = i / segs;
      const c = new THREE.CylinderGeometry(0.18 - f * 0.08, 0.21 - f * 0.08, 0.92, 6);
      c.translate(Math.sin(f * 1.1) * 0.45, f * 6.8 + 0.46, 0);
      trGeos.push(c);
    }
    const trunkGeo = mergeGeometries(trGeos);
    const fronds = [];
    for (let f = 0; f < 7; f++) {
      const a = (f / 7) * Math.PI * 2;
      const g = new THREE.ConeGeometry(0.45, 2.9, 4);
      g.scale(1, 1, 0.22);
      g.rotateZ(-1.25);
      g.translate(Math.cos(a) * 1.35 + 0.45, 7.1, Math.sin(a) * 1.35);
      g.rotateY(-a);
      fronds.push(g);
    }
    const leafGeo = mergeGeometries(fronds);
    const palms = [];
    for (let i = 0; i < 65; i++) {
      const px = -352 + rng() * 246;
      const pz = 294 + rng() * 116;
      if (clearance(px, pz) < 2.2) continue;
      if (vypinBuildings.some(q => Math.hypot(q.x - px, q.z - pz) < 9.5)) continue;
      if (Math.hypot(px - -124, pz - 408) < 10) continue;
      palms.push({ x: px, z: pz, ry: rng() * 6.28, s: 0.85 + rng() * 0.5 });
    }
    const _o = new THREE.Object3D();
    const tInst = new THREE.InstancedMesh(trunkGeo, toon(0x885c36), palms.length);
    const lInst = new THREE.InstancedMesh(leafGeo, toon(0x2fa84a, { side: THREE.DoubleSide }), palms.length);
    tInst.castShadow = true;
    tInst.frustumCulled = false;
    lInst.frustumCulled = false;
    palms.forEach((p, i) => {
      _o.position.set(p.x, 0, p.z);
      _o.rotation.set(0, p.ry, 0);
      _o.scale.setScalar(p.s);
      _o.updateMatrix();
      tInst.setMatrixAt(i, _o.matrix);
      lInst.setMatrixAt(i, _o.matrix);
    });
    tInst.instanceMatrix.needsUpdate = true;
    lInst.instanceMatrix.needsUpdate = true;
    root.add(tInst, lInst);
  }

  // Moored Vypin fishing boats near Vypin coast (clear of Jankar lane x=-260)
  for (const [bx, bz, col] of [
    [-315, 274, 0xd62828],
    [-335, 276, 0x1d4ed8],
    [-195, 274, 0xe8590c],
  ]) {
    const boat = col === 0xe8590c ? makeKeralaCountryBoat() : makeFishingBoat(col);
    boat.position.set(bx, -2.02, bz);
    boat.rotation.y = Math.PI * 0.45 + (rng() - 0.5) * 0.4;
    root.add(boat);
  }

  function update(dt, clock) {
    for (const w of [...fkTerm.waitingActors, ...vyTerm.waitingActors]) {
      const ph = clock * 2.2 + w.phase;
      w.rig.headGroup.rotation.y = Math.sin(ph * 0.7) * 0.3;
      w.rig.body.position.y = Math.sin(ph * 1.4) * 0.015;
    }
    if (lighthouseBeacon) {
      lighthouseBeacon.material.emissiveIntensity = 0.65 + Math.sin(clock * 3.2) * 0.35;
    }
  }

  return { root, update };
}
