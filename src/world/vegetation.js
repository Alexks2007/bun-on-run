import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { toon, makeRng } from './materials.js';
import { EDGES, clearance, pointAt } from './network.js';

// Build an arched, tapered 3D palm frond with feathery leaflet wings (not a flat rectangular plank!)
function makeCurvedFrondGeo(len = 2.6, arch = 0.72, droop = 0.65, width = 0.58) {
  const segs = 6;
  const pos = [];
  const idx = [];
  for (let i = 0; i <= segs; i++) {
    const t = i / segs;
    const x = t * len;
    const y = Math.sin(t * Math.PI * 0.85) * arch - Math.pow(t, 2.2) * droop;
    const w = Math.sin(t * Math.PI * 0.92) * width * (1 - t * 0.35) + 0.04;
    // Slight V-fold along frond midrib for true 3D volume
    pos.push(x, y - 0.08 * w, -w,  x, y + 0.04, 0,  x, y - 0.08 * w, w);
    if (i > 0) {
      const a = (i - 1) * 3;
      const b = i * 3;
      idx.push(a, a + 1, b, a + 1, b + 1, b);
      idx.push(a + 1, a + 2, b + 1, a + 2, b + 2, b + 1);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

function makePalmVariant(leanScale = 1.0, frondCount = 10, curveBias = 0.0) {
  const trunk = [];
  const leaves = [];
  const coconuts = [];
  let sx = 0;
  let sy = 0;
  const segCount = 7;
  for (let i = 0; i < segCount; i++) {
    const a = (0.04 + i * 0.04) * leanScale;
    const h = 1.05;
    const rTop = 0.22 - i * 0.022;
    const rBot = 0.27 - i * 0.022;
    const g = new THREE.CylinderGeometry(rTop, rBot, h, 8);
    g.translate(0, h * 0.5, 0);
    g.rotateZ(-a);
    g.translate(sx, sy, 0);
    trunk.push(g);
    sx += h * Math.sin(a);
    sy += h * Math.cos(a);
  }

  for (let k = 0; k < frondCount; k++) {
    const phi = (k / frondCount) * Math.PI * 2 + (k % 2) * 0.14 + curveBias;
    const tier = k % 2 === 0 ? 1 : 0;
    const frond = makeCurvedFrondGeo(2.35 + tier * 0.35, 0.55 + tier * 0.35, 0.55 + tier * 0.2, 0.52);
    frond.rotateZ(tier ? 0.24 : -0.08);
    frond.rotateY(phi);
    frond.translate(sx, sy - 0.05, 0);
    leaves.push(frond);
  }

  // Cluster of 3 coconuts tucked under the crown
  for (let c = 0; c < 3; c++) {
    const ca = (c / 3) * Math.PI * 2;
    const nut = new THREE.SphereGeometry(0.16, 7, 6);
    nut.translate(sx + Math.cos(ca) * 0.22, sy - 0.22, Math.sin(ca) * 0.22);
    coconuts.push(nut);
  }

  return {
    trunk: mergeGeometries(trunk),
    leaves: mergeGeometries(leaves),
    coconuts: mergeGeometries(coconuts),
  };
}

function makeArecaGeo() {
  const trunk = new THREE.CylinderGeometry(0.1, 0.16, 7.8, 8).translate(0, 3.9, 0);
  const leaves = [];
  for (let k = 0; k < 8; k++) {
    const phi = (k / 8) * Math.PI * 2;
    const f = makeCurvedFrondGeo(1.45, 0.42, 0.48, 0.34);
    f.rotateZ(k % 2 ? 0.2 : -0.05);
    f.rotateY(phi);
    f.translate(0, 7.7, 0);
    leaves.push(f);
  }
  return { trunk, leaves: mergeGeometries(leaves) };
}

function makeBananaGeo() {
  const stem = new THREE.CylinderGeometry(0.12, 0.17, 1.6, 7).translate(0, 0.8, 0);
  const leaves = [];
  for (let k = 0; k < 7; k++) {
    const phi = (k / 7) * Math.PI * 2 + k * 0.25;
    const f = makeCurvedFrondGeo(1.5, 0.45, 0.42, 0.42);
    f.rotateZ(0.28 - (k % 2) * 0.22);
    f.rotateY(phi);
    f.translate(0, 1.5, 0);
    leaves.push(f);
  }
  return { stem, leaves: mergeGeometries(leaves) };
}

function makeRainTreeGeo() {
  const trunk = mergeGeometries([
    new THREE.CylinderGeometry(0.35, 0.56, 4.0, 9).translate(0, 2.0, 0),
    new THREE.CylinderGeometry(0.18, 0.28, 2.6, 7).rotateZ(0.55).translate(-0.75, 4.1, 0),
    new THREE.CylinderGeometry(0.18, 0.28, 2.6, 7).rotateZ(-0.55).translate(0.75, 4.1, 0),
    new THREE.CylinderGeometry(0.16, 0.24, 2.4, 7).rotateX(0.5).translate(0, 4.0, 0.7),
  ]);
  const canopy = mergeGeometries([
    new THREE.SphereGeometry(2.7, 12, 8).scale(1.45, 0.56, 1.45).translate(0, 5.4, 0),
    new THREE.SphereGeometry(2.0, 10, 7).scale(1.3, 0.52, 1.3).translate(-1.55, 4.85, 0.8),
    new THREE.SphereGeometry(2.0, 10, 7).scale(1.3, 0.52, 1.3).translate(1.55, 4.85, -0.7),
    new THREE.SphereGeometry(1.75, 10, 7).scale(1.25, 0.5, 1.25).translate(0.2, 5.1, 1.3),
  ]);
  return { trunk, canopy };
}

function makeGrassTuftGeo() {
  const blades = [];
  for (let k = 0; k < 4; k++) {
    const g = new THREE.ConeGeometry(0.11, 0.48, 4);
    g.translate(0, 0.24, 0);
    g.rotateZ((k % 2 ? 1 : -1) * 0.22);
    g.rotateY((k / 4) * Math.PI);
    blades.push(g);
  }
  return mergeGeometries(blades);
}

export function buildVegetation(scene, placedBuildings) {
  const root = new THREE.Group();
  scene.add(root);
  const rng = makeRng(3311);
  const _o = new THREE.Object3D();

  const inst = (geo, items, mat, cast = true) => {
    if (!items.length) return;
    const m = new THREE.InstancedMesh(geo, mat, items.length);
    m.frustumCulled = false;
    m.castShadow = cast;
    m.receiveShadow = true;
    items.forEach((it, i) => {
      _o.position.set(it.x, it.y || 0, it.z);
      _o.rotation.set(0, it.ry || 0, 0);
      _o.scale.set(it.sx || it.s || 1, it.sy || it.s || 1, it.sz || it.s || 1);
      _o.updateMatrix();
      m.setMatrixAt(i, _o.matrix);
    });
    m.instanceMatrix.needsUpdate = true;
    root.add(m);
  };

  const clearsAll = (x, z, pad = 2.0) => {
    if (x < -290 || x > 296 || z < -218 || z > 162) return false;
    if (x > -265 && x < 265 && Math.abs(z + 13) < 6.5) return false;
    if (clearance(x, z) < pad) return false;
    for (const b of placedBuildings) {
      if (Math.hypot(b.x - x, b.z - z) < b.r + pad) return false;
    }
    return true;
  };

  const palmsA = [];
  const palmsB = [];
  const palmsC = [];
  const arecas = [];
  const bananas = [];
  const rainTrees = [];
  const shrubs = [];
  const flowers = [];
  const grassTufts = [];

  const kochiEdges = EDGES.filter(e => e.region === 'kochi');
  for (const e of kochiEdges) {
    for (const side of [-1, 1]) {
      let u = 12 + rng() * 14;
      while (u < e.len - 10) {
        const p = pointAt(e, u);
        const offset = e.hw + 1.9 + rng() * 6.5;
        const x = p.x + p.tz * side * offset + (rng() - 0.5) * 2.5;
        const z = p.z - p.tx * side * offset + (rng() - 0.5) * 2.5;

        if (clearsAll(x, z, 1.5)) {
          const r = rng();
          if (e.zone === 'fort_kochi' && r < 0.36) {
            rainTrees.push({ x, z, ry: rng() * 6.28, s: 0.85 + rng() * 0.45 });
          } else if (e.zone === 'residential' && r < 0.3) {
            arecas.push({ x, z, ry: rng() * 6.28, s: 0.85 + rng() * 0.35 });
            if (clearsAll(x + 2.2, z + 1.5, 1.1)) {
              bananas.push({ x: x + 2.2, z: z + 1.5, ry: rng() * 6.28, s: 0.9 + rng() * 0.35 });
            }
          } else if (e.zone === 'infopark' && r < 0.45) {
            rainTrees.push({ x, z, ry: rng() * 6.28, s: 0.78 + rng() * 0.3 });
          } else {
            const target = r < 0.33 ? palmsA : r < 0.66 ? palmsB : palmsC;
            target.push({ x, z, ry: rng() * 6.28, s: 0.88 + rng() * 0.58 });
          }
        }
        u += 13 + rng() * 24;
      }
    }
  }

  for (let x = -275; x <= 95; x += 13 + rng() * 13) {
    const z = 158.2 + (rng() - 0.5) * 1.4;
    if (clearsAll(x, z, 1.0)) {
      const target = rng() < 0.5 ? palmsA : palmsC;
      target.push({ x, z, ry: rng() * 6.28, s: 1.0 + rng() * 0.42 });
    }
  }

  // Cherai East Coast dense coconut palm groves
  for (let z = 18; z <= 146; z += 9 + rng() * 9) {
    const x = 294 + (rng() - 0.5) * 8;
    if (clearsAll(x, z, 1.0)) {
      const target = rng() < 0.35 ? palmsA : rng() < 0.7 ? palmsB : palmsC;
      target.push({ x, z, ry: rng() * 6.28, s: 1.0 + rng() * 0.55 });
    }
  }

  for (let i = 0; i < 165; i++) {
    const x = -280 + rng() * 565;
    const z = -205 + rng() * 355;
    if (!clearsAll(x, z, 2.5)) continue;
    const roll = rng();
    if (roll < 0.44) {
      const target = roll < 0.15 ? palmsA : roll < 0.3 ? palmsB : palmsC;
      target.push({ x, z, ry: rng() * 6.28, s: 0.9 + rng() * 0.65 });
    } else if (roll < 0.64) {
      arecas.push({ x, z, ry: rng() * 6.28, s: 0.85 + rng() * 0.4 });
    } else if (roll < 0.8) {
      bananas.push({ x, z, ry: rng() * 6.28, s: 0.85 + rng() * 0.45 });
    } else {
      rainTrees.push({ x, z, ry: rng() * 6.28, s: 0.8 + rng() * 0.5 });
    }
  }

  for (let i = 0; i < 150; i++) {
    const e = kochiEdges[Math.floor(rng() * kochiEdges.length)];
    const u = 14 + rng() * Math.max(10, e.len - 28);
    const side = rng() < 0.5 ? -1 : 1;
    const p = pointAt(e, u);
    const x = p.x + p.tz * side * (e.hw + 2.0 + rng() * 2.5);
    const z = p.z - p.tx * side * (e.hw + 2.0 + rng() * 2.5);
    if (!clearsAll(x, z, 1.1)) continue;
    shrubs.push({ x, z, y: 0.35, s: 0.7 + rng() * 0.65 });
    if (rng() < 0.45) {
      flowers.push({ x: x + (rng() - 0.5) * 0.5, z: z + (rng() - 0.5) * 0.5, y: 0.62, s: 0.32 + rng() * 0.25 });
    }
  }

  // 3D grass tufts across yards & open green areas so terrain feels textured in 3D
  for (let i = 0; i < 380; i++) {
    const x = -280 + rng() * 565;
    const z = -205 + rng() * 355;
    if (!clearsAll(x, z, 1.8)) continue;
    grassTufts.push({ x, z, y: -0.02, ry: rng() * 6.28, s: 0.85 + rng() * 0.75 });
  }

  const palmGeoA = makePalmVariant(0.85, 10, 0.0);
  const palmGeoB = makePalmVariant(1.35, 11, 0.2);
  const palmGeoC = makePalmVariant(0.55, 9, 0.4);
  const arecaGeo = makeArecaGeo();
  const bananaGeo = makeBananaGeo();
  const rainGeo = makeRainTreeGeo();

  const cocMat = toon(0x527a2c, { roughness: 0.8 });
  inst(palmGeoA.trunk, palmsA, toon(0x885c36, { roughness: 0.9 }));
  inst(palmGeoA.leaves, palmsA, toon(0x2fa84a, { roughness: 0.68, side: THREE.DoubleSide }));
  inst(palmGeoA.coconuts, palmsA, cocMat, false);

  inst(palmGeoB.trunk, palmsB, toon(0x7c5330, { roughness: 0.9 }));
  inst(palmGeoB.leaves, palmsB, toon(0x38b853, { roughness: 0.68, side: THREE.DoubleSide }));
  inst(palmGeoB.coconuts, palmsB, cocMat, false);

  inst(palmGeoC.trunk, palmsC, toon(0x916740, { roughness: 0.9 }));
  inst(palmGeoC.leaves, palmsC, toon(0x289942, { roughness: 0.68, side: THREE.DoubleSide }));
  inst(palmGeoC.coconuts, palmsC, cocMat, false);

  inst(arecaGeo.trunk, arecas, toon(0x9a7a56, { roughness: 0.88 }));
  inst(arecaGeo.leaves, arecas, toon(0x279340, { roughness: 0.65, side: THREE.DoubleSide }));

  inst(bananaGeo.stem, bananas, toon(0x639945, { roughness: 0.78 }));
  inst(bananaGeo.leaves, bananas, toon(0x52c445, { roughness: 0.62, side: THREE.DoubleSide }));

  inst(rainGeo.trunk, rainTrees, toon(0x63442a, { roughness: 0.9 }));
  inst(rainGeo.canopy, rainTrees, toon(0x27883d, { roughness: 0.78 }));

  const shrubGeo = new THREE.IcosahedronGeometry(0.7, 1);
  inst(shrubGeo, shrubs, toon(0x2f9b44, { roughness: 0.82 }), false);
  const flowerGeo = new THREE.SphereGeometry(0.45, 7, 5);
  inst(flowerGeo, flowers, toon(0xe63975, { roughness: 0.65 }), false);
  const tuftGeo = makeGrassTuftGeo();
  inst(tuftGeo, grassTufts, toon(0x4cb542, { roughness: 0.85 }), false);

  return root;
}
