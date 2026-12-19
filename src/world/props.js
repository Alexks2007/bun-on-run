import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { box, add, cyl, toon, shadows, makeRng, V, nightMats } from './materials.js';
import { EDGES, clearance, pointAt } from './network.js';

export function buildRoadsideProps(scene, tex, placedBuildings) {
  const root = new THREE.Group();
  scene.add(root);
  const rng = makeRng(7719);
  const _o = new THREE.Object3D();

  const kochiEdges = EDGES.filter(e => e.region === 'kochi');
  // 1. District-Specific Streetlights (Heritage Lanterns, Promenade Globes, Modern LEDs)
  const modernLamps = [];
  const heritageLamps = [];
  const promLamps = [];
  for (const e of kochiEdges) {
    if (e.kind === 'residential') continue;
    for (const side of [-1, 1]) {
      for (let u = 18 + (side > 0 ? 16 : 0); u < e.len - 14; u += 34) {
        const p = pointAt(e, u);
        const x = p.x + p.tz * side * (e.hw + 0.72);
        const z = p.z - p.tx * side * (e.hw + 0.72);
        if (clearance(x, z, e) > 0.75) {
          const item = { x, z, ry: Math.atan2(p.tx, p.tz) + (side > 0 ? Math.PI : 0) };
          if (e.zone === 'fort_kochi' || e.zone === 'cherai') heritageLamps.push(item);
          else if (e.zone === 'marine_drive') promLamps.push(item);
          else modernLamps.push(item);
        }
      }
    }
  }

  const addLampBatch = (items, poleGeo, bulbGeo, poleCol) => {
    if (!items.length) return;
    const lm = new THREE.InstancedMesh(poleGeo, toon(poleCol), items.length);
    lm.castShadow = true;
    lm.frustumCulled = false;
    const bm = new THREE.InstancedMesh(bulbGeo, nightMats.streetLampBulb, items.length);
    bm.frustumCulled = false;
    const poolGeo = new THREE.PlaneGeometry(11.5, 11.5);
    poolGeo.rotateX(-Math.PI / 2);
    poolGeo.translate(2.0, 0.032, 0);
    const pm = new THREE.InstancedMesh(poolGeo, tex.mats.streetLampPool, items.length);
    pm.frustumCulled = false;

    items.forEach((q, i) => {
      _o.position.set(q.x, 0, q.z);
      _o.rotation.set(0, q.ry, 0);
      _o.scale.set(1, 1, 1);
      _o.updateMatrix();
      lm.setMatrixAt(i, _o.matrix);
      bm.setMatrixAt(i, _o.matrix);
      pm.setMatrixAt(i, _o.matrix);
    });
    lm.instanceMatrix.needsUpdate = true;
    bm.instanceMatrix.needsUpdate = true;
    pm.instanceMatrix.needsUpdate = true;
    root.add(lm, bm, pm);
  };

  addLampBatch(
    modernLamps,
    mergeGeometries([
      new THREE.CylinderGeometry(0.09, 0.13, 6.2, 6).translate(0, 3.1, 0),
      new THREE.BoxGeometry(1.5, 0.12, 0.12).translate(0.75, 6.2, 0),
      new THREE.BoxGeometry(0.55, 0.18, 0.34).translate(1.48, 6.1, 0),
    ]),
    new THREE.BoxGeometry(0.46, 0.08, 0.28).translate(1.48, 5.99, 0),
    0x49505c
  );
  addLampBatch(
    heritageLamps,
    mergeGeometries([
      new THREE.CylinderGeometry(0.07, 0.15, 4.6, 8).translate(0, 2.3, 0),
      new THREE.BoxGeometry(0.95, 0.1, 0.1).translate(0.45, 4.6, 0),
      new THREE.CylinderGeometry(0.22, 0.14, 0.28, 6).translate(0.92, 4.46, 0),
    ]),
    new THREE.CylinderGeometry(0.16, 0.12, 0.28, 6).translate(0.92, 4.28, 0),
    0x1e242c
  );
  addLampBatch(
    promLamps,
    mergeGeometries([
      new THREE.CylinderGeometry(0.08, 0.12, 5.2, 8).translate(0, 2.6, 0),
      new THREE.BoxGeometry(1.4, 0.1, 0.1).translate(0, 5.2, 0),
    ]),
    mergeGeometries([
      new THREE.SphereGeometry(0.22, 8, 6).translate(-0.68, 5.38, 0),
      new THREE.SphereGeometry(0.22, 8, 6).translate(0.68, 5.38, 0),
    ]),
    0x273545
  );

  // 2. Concrete KSEB electric poles + overhead sagging electrical cables on residential & commercial streets
  const poleGeos = [];
  const cableMat = new THREE.LineBasicMaterial({ color: 0x22262e });
  for (const e of kochiEdges) {
    if (e.kind !== 'residential' && e.kind !== 'commercial' && e.zone !== 'fort_kochi') continue;
    const poleCoords = [];
    const side = e.i % 2 === 0 ? 1 : -1;
    for (let u = 16; u < e.len - 14; u += 34) {
      const p = pointAt(e, u);
      const x = p.x + p.tz * side * (e.hw + 1.25);
      const z = p.z - p.tx * side * (e.hw + 1.25);
      if (clearance(x, z, e) > 0.9) {
        poleCoords.push([x, z]);
        const pole = new THREE.BoxGeometry(0.22, 6.8, 0.22).translate(x, 3.4, z);
        const cross = new THREE.BoxGeometry(1.1, 0.12, 0.12).rotateY(Math.atan2(p.tx, p.tz)).translate(x, 6.4, z);
        poleGeos.push(pole, cross);
      }
    }
    // Overhead sagging wires spanning consecutive poles
    for (let i = 1; i < poleCoords.length; i++) {
      const [ax, az] = poleCoords[i - 1];
      const [bx, bz] = poleCoords[i];
      if (Math.hypot(bx - ax, bz - az) > 42) continue;
      for (const wireOff of [-0.35, 0.35]) {
        const pts = [];
        for (let t = 0; t <= 4; t++) {
          const f = t / 4;
          const sag = Math.sin(f * Math.PI) * 0.55;
          pts.push(V(ax + (bx - ax) * f + wireOff, 6.38 - sag, az + (bz - az) * f));
        }
        const line = new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), cableMat);
        root.add(line);
      }
    }
  }
  if (poleGeos.length) {
    const pm = new THREE.Mesh(mergeGeometries(poleGeos), toon(0x9a9ea4));
    pm.castShadow = true;
    root.add(pm);
  }

  // 3. Kerala Bus Shelters
  const stops = [
    { edge: EDGES[0], u: 85, side: -1, name: 'HIGH COURT JN' },
    { edge: EDGES[1], u: 80, side: 1, name: 'MG ROAD METRO' },
    { edge: EDGES[2], u: 95, side: -1, name: 'EDAPPALLY' },
    { edge: EDGES[7], u: 110, side: -1, name: 'MARINE DRIVE' },
    { edge: EDGES[11], u: 55, side: 1, name: 'INFOPARK GATE' },
  ];
  for (const st of stops) {
    const p = pointAt(st.edge, st.u);
    const x = p.x + p.tz * st.side * (st.edge.hw + 2.1);
    const z = p.z - p.tx * st.side * (st.edge.hw + 2.1);
    if (clearance(x, z, st.edge) < 1.2) continue;
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    g.rotation.y = Math.atan2(p.tx, p.tz) + (st.side > 0 ? -Math.PI / 2 : Math.PI / 2);
    box(4.6, 0.16, 1.8, 0xc9c2b2, 0, 0.08, 0, g);
    box(4.4, 2.3, 0.15, 0x1e5c96, 0, 1.3, -0.75, g);
    box(4.8, 0.18, 2.2, 0xff7a18, 0, 2.6, 0.05, g);
    for (const px of [-2.0, 2.0]) box(0.14, 2.5, 0.14, 0x3b4252, px, 1.25, 0.75, g);
    box(3.2, 0.16, 0.55, 0xd8a33a, 0, 0.55, -0.3, g);
    const sign = new THREE.Mesh(
      new THREE.BoxGeometry(3.6, 0.55, 0.12),
      nightMats.makeSignMat(tex.signTex(st.name, 'KSRTC BUS STOP', '#1d3557', '#ffffff', '#ffd23f'))
    );
    sign.position.set(0, 2.9, 0.9);
    g.add(sign);
    root.add(shadows(g));
  }

  // 4. Parked Scooters & Motorcycles neatly tucked on shopfronts / shoulders (curved wheels & bodies)
  const scootCols = [0xd62828, 0x1d4ed8, 0x2b2d42, 0xf4a261, 0x15803d];
  const tyreGeo = new THREE.TorusGeometry(0.18, 0.07, 8, 14);
  for (let i = 0; i < 24; i++) {
    const e = kochiEdges[Math.floor(rng() * kochiEdges.length)];
    const u = 18 + rng() * Math.max(8, e.len - 36);
    const side = rng() < 0.5 ? -1 : 1;
    const p = pointAt(e, u);
    const x = p.x + p.tz * side * (e.hw + 1.15);
    const z = p.z - p.tx * side * (e.hw + 1.15);
    if (clearance(x, z, e) < 0.7) continue;
    const sg = new THREE.Group();
    sg.position.set(x, 0.08, z);
    sg.rotation.y = Math.atan2(p.tx, p.tz) + (rng() - 0.5) * 0.35;
    const c = scootCols[i % scootCols.length];
    add(cyl(0.19, 0.24, 0.65, 8), c, 0, 0.56, -0.45, sg).rotation.x = -0.2;
    add(new THREE.SphereGeometry(0.24, 10, 8), c, 0, 0.56, 0.32, sg).scale.set(0.8, 0.85, 1.8);
    box(0.32, 0.12, 0.64, 0x23232b, 0, 0.78, 0.22, sg);
    add(cyl(0.025, 0.025, 0.62, 6), 0x22262e, 0, 1.02, -0.48, sg).rotation.z = Math.PI / 2;
    for (const wz of [-0.52, 0.52]) {
      const t = new THREE.Mesh(tyreGeo, toon(0x1f2229));
      t.rotation.y = Math.PI / 2;
      t.position.set(0, 0.24, wz);
      sg.add(t);
    }
    root.add(shadows(sg));
  }

  // 5. Local Twinky / Kochi Civic Notice Boards
  const boards = [
    { edge: EDGES[1], u: 44, side: -1, title: 'TWINKY EXPRESS', sub: 'HOT DELIVERY ACROSS KOCHI', bg: '#ff7a18' },
    { edge: EDGES[4], u: 78, side: 1, title: 'CLEAN KOCHI', sub: 'GREEN KERALA MISSION', bg: '#1b8a4b' },
    { edge: EDGES[10], u: 112, side: -1, title: 'FORT KOCHI HERITAGE', sub: 'WELCOME TO KOCHI', bg: '#7c2d12' },
  ];
  for (const b of boards) {
    const p = pointAt(b.edge, b.u);
    const x = p.x + p.tz * b.side * (b.edge.hw + 1.8);
    const z = p.z - p.tx * b.side * (b.edge.hw + 1.8);
    if (clearance(x, z, b.edge) < 1.0) continue;
    if (placedBuildings.some(q => Math.hypot(q.x - x, q.z - z) < q.r + 1.5)) continue;
    const bg = new THREE.Group();
    bg.position.set(x, 0, z);
    bg.rotation.y = Math.atan2(p.tx, p.tz);
    box(0.14, 3.2, 0.14, 0x333333, -1.2, 1.6, 0, bg);
    box(0.14, 3.2, 0.14, 0x333333, 1.2, 1.6, 0, bg);
    const panel = new THREE.Mesh(
      new THREE.BoxGeometry(2.8, 1.2, 0.14),
      nightMats.makeSignMat(tex.signTex(b.title, b.sub, b.bg))
    );
    panel.position.set(0, 2.5, 0);
    bg.add(panel);
    root.add(shadows(bg));
  }

  // 6. Broadway Market Stalls, Fort Kochi Art Easels & Cherai Coastal Fishing Props
  for (const u of [26, 58, 92, 126]) {
    const p = pointAt(EDGES[5], u); // Broadway commercial market lane
    const side = u % 2 === 0 ? 1 : -1;
    const x = p.x + p.tz * side * (EDGES[5].hw + 1.0);
    const z = p.z - p.tx * side * (EDGES[5].hw + 1.0);
    if (clearance(x, z, EDGES[5]) < 0.7) continue;
    const st = new THREE.Group();
    st.position.set(x, 0.08, z);
    st.rotation.y = Math.atan2(p.tx, p.tz);
    box(1.5, 0.72, 0.9, 0x8b5a2b, 0, 0.36, 0, st);
    box(1.6, 0.1, 1.1, side > 0 ? 0xd62828 : 0x1d4ed8, 0, 1.75, 0, st); // vendor umbrella/canopy
    for (const px of [-0.65, 0.65]) box(0.06, 1.7, 0.06, 0x4b5563, px, 0.85, 0, st);
    box(0.45, 0.25, 0.45, 0xf59e0b, -0.35, 0.84, 0, st);
    box(0.45, 0.25, 0.45, 0x22c55e, 0.35, 0.84, 0, st);
    root.add(shadows(st));
  }

  // Cherai sandy beach upturned fishing baskets & nets
  for (const cz of [30, 56, 86, 114]) {
    const fg = new THREE.Group();
    fg.position.set(302, -0.05, cz);
    add(cyl(0.42, 0.28, 0.45, 10), 0xa16207, 0, 0.22, 0, fg);
    add(new THREE.TorusGeometry(0.45, 0.14, 7, 12), 0x4f7755, 0.8, 0.14, 0.3, fg).rotation.x = Math.PI / 2;
    root.add(shadows(fg));
  }

  return root;
}
