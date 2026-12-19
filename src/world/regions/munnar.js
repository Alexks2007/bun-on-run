import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import {
  box, add, cyl, sph, toon, shadows, makeRng, clamp, nightMats, canvasTex,
} from '../materials.js';
import { EDGES, pointAt, sampleEdgeSpine, clearance, near } from '../network.js';
import { build3DRoadRibbon, build3DDeckSlab } from '../connectors.js';

export const MUNNAR_COLLECTIBLES = [
  { id: 'munnar_peak', name: 'Top Station Viewpoint', x: 790, y: 42, z: -130, reward: 50 },
  { id: 'munnar_fall', name: 'Attukad Waterfall Vista', x: 565, y: 20, z: 65, reward: 50 },
  { id: 'munnar_tea', name: 'Kannan Devan Tea Estate', x: 810, y: 30, z: 35, reward: 50 },
];

export function buildMunnarRegion(tex) {
  const root = new THREE.Group();
  const rng = makeRng(7721);
  const munnarEdges = EDGES.filter(e => e.region === 'munnar');

  // Helper to get nearest Munnar road height & clearance
  const munnarRoadSample = (x, z) => {
    clearance(x, z);
    return { dist: clearance(x, z), y: near.y };
  };

  // Terrain elevation function matching Munnar roads smoothly while rising into tea hills & misty peaks
  function sampleTerrainY(x, z) {
    const c = clearance(x, z);
    const roadY = near.seg ? near.y : 22;
    const w = clamp((c - 3.5) / 20, 0, 1);
    const smoothW = w * w * (3 - 2 * w);
    const rolling =
      Math.sin(x * 0.024) * Math.cos(z * 0.026) * 9.5 +
      Math.sin(x * 0.011 - z * 0.014) * 11.5;

    // Dramatic perimeter mountain peaks around North, East & South flanks
    let peakBoost = 0;
    if (z < -150) peakBoost += (-150 - z) * 0.34;
    if (x > 835) peakBoost += (x - 835) * 0.36;
    if (z > 105) peakBoost += (z - 105) * 0.28;
    // Steep waterfall cliff behind Attukad (x ~ 520..550, z ~ 85..135)
    const dCliff = Math.hypot(x - 535, z - 102);
    if (dCliff < 48) peakBoost += (48 - dCliff) * 0.55;

    return roadY - 0.14 + smoothW * (rolling + peakBoost);
  }

  // 1. Contoured 3D Highland Terrain Mesh with Vertex Colours (Tea Emerald, Earth, Granite Peak)
  {
    const segX = 56;
    const segZ = 46;
    const geo = new THREE.PlaneGeometry(520, 440, segX, segZ);
    geo.rotateX(-Math.PI / 2);
    geo.translate(690, 0, -25);

    const pos = geo.attributes.position;
    const cols = new Float32Array(pos.count * 3);
    const cTea = new THREE.Color(0x2f7d44);
    const cSlope = new THREE.Color(0x4aa152);
    const cSoil = new THREE.Color(0x705841);
    const cRock = new THREE.Color(0x6c757d);
    const tmp = new THREE.Color();

    for (let i = 0; i < pos.count; i++) {
      const vx = pos.getX(i);
      const vz = pos.getZ(i);
      const vy = sampleTerrainY(vx, vz);
      pos.setY(i, vy);

      if (vy > 48) {
        tmp.copy(cTea).lerp(cRock, clamp((vy - 48) / 24, 0, 1));
      } else if (vy < 16) {
        tmp.copy(cSoil).lerp(cSlope, clamp((vy - 8) / 8, 0, 1));
      } else {
        const n = 0.5 + 0.5 * Math.sin(vx * 0.06 + vz * 0.05);
        tmp.copy(cTea).lerp(cSlope, n * 0.7);
      }
      cols[i * 3] = tmp.r;
      cols[i * 3 + 1] = tmp.g;
      cols[i * 3 + 2] = tmp.b;
    }
    geo.setAttribute('color', new THREE.BufferAttribute(cols, 3));
    geo.computeVertexNormals();

    const terrain = new THREE.Mesh(
      geo,
      new THREE.MeshStandardMaterial({
        vertexColors: true,
        map: tex.terrainGrass,
        roughness: 0.92,
        metalness: 0.0,
        envMapIntensity: 0.3,
      })
    );
    terrain.receiveShadow = true;
    root.add(terrain);
  }

  // 2. Winding Mountain Roads, Guardrails & Hairpin Markings
  {
    const asphaltGeos = [];
    const slabGeos = [];
    const shoulderGeos = [];
    const whiteGeos = [];
    const yellowGeos = [];
    const railGeos = [];

    for (const e of munnarEdges) {
      const spine = sampleEdgeSpine(e, 3.2);
      asphaltGeos.push(build3DRoadRibbon(spine, -e.hw, e.hw, 0.02, 0.09, e.hw * 0.22));
      slabGeos.push(build3DDeckSlab(spine, e.hw, 2.4));

      for (const side of [-1, 1]) {
        const sIn = side < 0 ? -e.hw - 1.0 : e.hw;
        const sOut = side < 0 ? -e.hw : e.hw + 1.0;
        shoulderGeos.push(build3DRoadRibbon(spine, sIn, sOut, 0.12, 0.25, 1));
        const eOff = side * (e.hw - 0.28);
        whiteGeos.push(build3DRoadRibbon(spine, eOff - 0.08, eOff + 0.08, 0.04, 0.1, 1));

        // Mountain cliffside guardrails on outer bend shoulders
        const rOff = side * (e.hw + 0.85);
        railGeos.push(build3DRoadRibbon(spine, rOff - 0.06, rOff + 0.06, 0.85, 0.1, 1));
        for (let k = 0; k < spine.length; k += 3) {
          const p = spine[k];
          railGeos.push(
            new THREE.BoxGeometry(0.14, 0.85, 0.14).translate(
              p.x + p.nx * rOff,
              (p.y || 0) + 0.45,
              p.z + p.nz * rOff
            )
          );
        }
      }
      // Dashed yellow mountain centre line
      for (let u = 8; u < e.len - 8; u += 7.0) {
        const segPts = [];
        for (let du = 0; du <= 2.8; du += 0.9) {
          const p = pointAt(e, u + du);
          segPts.push({ x: p.x, y: p.y, z: p.z, u: u + du, tx: p.tx, tz: p.tz, nx: p.tz, nz: -p.tx });
        }
        if (segPts.length >= 2) {
          yellowGeos.push(build3DRoadRibbon(segPts, -0.09, 0.09, 0.045, 0.1, 1));
        }
      }
    }

    const addM = (geos, mat, cast = false) => {
      const valid = geos.filter(Boolean);
      if (!valid.length) return;
      const m = new THREE.Mesh(mergeGeometries(valid), mat);
      m.receiveShadow = true;
      m.castShadow = cast;
      root.add(m);
    };
    addM(asphaltGeos, tex.mats.asphaltLocal);
    addM(slabGeos, toon(0x706c64, { roughness: 0.9 }));
    addM(shoulderGeos, toon(0x9a8f7e, { roughness: 0.92 }));
    addM(whiteGeos, toon(0xf5f5f0));
    addM(yellowGeos, toon(0xf5c52b));
    addM(railGeos, toon(0xcbd5e1, { roughness: 0.5, metalness: 0.4 }), true);
  }

  // 3. Rolling Tea Plantation Hedge Rows (InstancedMesh following hill height)
  {
    const teaPtsA = [];
    const teaPtsB = [];
    for (let x = 500; x <= 865; x += 11) {
      for (let z = -185; z <= 125; z += 8.5) {
        const px = x + (rng() - 0.5) * 3.5;
        const pz = z + (rng() - 0.5) * 2.5;
        if (clearance(px, pz) < 6.0) continue;
        const py = sampleTerrainY(px, pz);
        if (py > 47) continue; // rocky peaks above tree/tea line
        const item = {
          x: px,
          y: py + 0.35,
          z: pz,
          ry: Math.atan2(Math.cos(px * 0.02), Math.sin(pz * 0.02)),
          sx: 2.8 + rng() * 1.6,
          sy: 0.85 + rng() * 0.35,
          sz: 1.5 + rng() * 0.7,
        };
        (rng() < 0.5 ? teaPtsA : teaPtsB).push(item);
      }
    }

    const teaGeo = new THREE.IcosahedronGeometry(1.0, 1);
    const _o = new THREE.Object3D();
    const spawnBatch = (pts, col) => {
      if (!pts.length) return;
      const m = new THREE.InstancedMesh(teaGeo, toon(col, { roughness: 0.86 }), pts.length);
      m.castShadow = true;
      m.receiveShadow = true;
      m.frustumCulled = false;
      pts.forEach((p, i) => {
        _o.position.set(p.x, p.y, p.z);
        _o.rotation.set(0, p.ry, 0);
        _o.scale.set(p.sx, p.sy, p.sz);
        _o.updateMatrix();
        m.setMatrixAt(i, _o.matrix);
      });
      m.instanceMatrix.needsUpdate = true;
      root.add(m);
    };
    spawnBatch(teaPtsA, 0x2a8c3f);
    spawnBatch(teaPtsB, 0x45ab48);
  }

  // 4. Highland Pine & Eucalyptus Trees (distinct from Kochi palms!)
  {
    const pineGeoTrunk = new THREE.CylinderGeometry(0.18, 0.32, 3.6, 7).translate(0, 1.8, 0);
    const pineGeoCrown = mergeGeometries([
      new THREE.ConeGeometry(2.2, 3.8, 8).translate(0, 4.4, 0),
      new THREE.ConeGeometry(1.7, 3.4, 8).translate(0, 6.4, 0),
      new THREE.ConeGeometry(1.1, 2.6, 8).translate(0, 8.2, 0),
    ]);
    const eucaGeoTrunk = new THREE.CylinderGeometry(0.14, 0.22, 8.2, 7).translate(0, 4.1, 0);
    const eucaGeoCrown = mergeGeometries([
      new THREE.SphereGeometry(1.6, 8, 6).translate(0, 8.4, 0),
      new THREE.SphereGeometry(1.2, 7, 5).translate(0.9, 7.6, 0.5),
      new THREE.SphereGeometry(1.2, 7, 5).translate(-0.8, 7.8, -0.6),
    ]);

    const pines = [];
    const eucas = [];
    for (let i = 0; i < 150; i++) {
      const x = 480 + rng() * 420;
      const z = -220 + rng() * 380;
      if (clearance(x, z) < 5.5) continue;
      const y = sampleTerrainY(x, z);
      const s = 0.85 + rng() * 0.65;
      (rng() < 0.6 ? pines : eucas).push({ x, y: y - 0.1, z, ry: rng() * 6.28, s });
    }

    const _o = new THREE.Object3D();
    const inst = (geo, items, mat) => {
      if (!items.length) return;
      const m = new THREE.InstancedMesh(geo, mat, items.length);
      m.castShadow = true;
      m.receiveShadow = true;
      m.frustumCulled = false;
      items.forEach((it, i) => {
        _o.position.set(it.x, it.y, it.z);
        _o.rotation.set(0, it.ry, 0);
        _o.scale.setScalar(it.s);
        _o.updateMatrix();
        m.setMatrixAt(i, _o.matrix);
      });
      m.instanceMatrix.needsUpdate = true;
      root.add(m);
    };
    inst(pineGeoTrunk, pines, toon(0x5c3e26));
    inst(pineGeoCrown, pines, toon(0x1f6b3b, { roughness: 0.85 }));
    inst(eucaGeoTrunk, eucas, toon(0xb8b2a6));
    inst(eucaGeoCrown, eucas, toon(0x589668, { roughness: 0.8 }));
  }

  // 5. Giant Attukad Waterfall & Animated Cascade Stream (near M_FALL [565, 65])
  const waterfallTex = canvasTex(128, 256, (g, w, h) => {
    const grd = g.createLinearGradient(0, 0, w, 0);
    grd.addColorStop(0, '#5ecbe8');
    grd.addColorStop(0.5, '#c7f4ff');
    grd.addColorStop(1, '#5ecbe8');
    g.fillStyle = grd;
    g.fillRect(0, 0, w, h);
    g.fillStyle = 'rgba(255,255,255,0.65)';
    for (let i = 0; i < 45; i++) {
      g.fillRect((i * 19) % w, (i * 37) % h, 4 + (i % 5), 24 + (i % 20));
    }
  });
  waterfallTex.wrapS = waterfallTex.wrapT = THREE.RepeatWrapping;

  const wfGroup = new THREE.Group();
  wfGroup.position.set(538, 19.2, 88);
  wfGroup.rotation.y = 0.55;
  // Rocky cliff boulders flanking waterfall
  for (const [rx, ry, rz, sc] of [[-7, 10, -2, 6], [7, 11, -2, 6.5], [0, 17, -4, 7], [-5, 3, 2, 3.2], [6, 3, 2, 3.4]]) {
    const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(sc, 0), toon(0x646c75, { roughness: 0.92 }));
    rock.position.set(rx, ry, rz);
    wfGroup.add(rock);
  }
  const cascade = new THREE.Mesh(
    new THREE.PlaneGeometry(8.5, 22),
    new THREE.MeshStandardMaterial({
      map: waterfallTex,
      emissiveMap: waterfallTex,
      emissive: new THREE.Color(0x9be7ff),
      emissiveIntensity: 0.25,
      roughness: 0.15,
      transparent: true,
      opacity: 0.88,
      side: THREE.DoubleSide,
    })
  );
  cascade.position.set(0, 10.5, 1.4);
  cascade.rotation.x = -0.15;
  wfGroup.add(cascade);
  // Splash pool & flowing stream
  const pool = new THREE.Mesh(
    new THREE.CircleGeometry(10, 18),
    new THREE.MeshStandardMaterial({ color: 0x3ec5e0, roughness: 0.12, metalness: 0.2 })
  );
  pool.rotation.x = -Math.PI / 2;
  pool.position.set(0, 0.2, 5.5);
  wfGroup.add(pool);
  root.add(shadows(wfGroup));

  // 6. Tea Factory, Hill Village Cottages, Roadside Tea Stalls, Top Station Viewpoint & Road Signs
  // Kannan Devan Hills Tea Factory at M_EST [810, 35, y=30]
  {
    const fg = new THREE.Group();
    fg.position.set(828, 30, 35);
    fg.rotation.y = -Math.PI / 2;
    box(16, 6.5, 10, 0xf2eee4, 0, 3.25, 0, fg);
    box(16.6, 0.3, 10.6, 0xb94429, 0, 6.65, 0, fg);
    const roof = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 9.2, 3.2, 4), tex.mats.mangaloreRoof);
    roof.rotation.y = Math.PI / 4;
    roof.scale.set(1.3, 1, 0.85);
    roof.position.set(0, 8.2, 0);
    fg.add(roof);
    add(cyl(0.65, 0.85, 10.5, 10), 0x7c3e26, 5.5, 5.25, -3.2, fg); // tea factory chimney
    const fSign = new THREE.Mesh(
      new THREE.BoxGeometry(11, 1.5, 0.25),
      nightMats.makeSignMat(tex.signTex('KANNAN DEVAN TEA', 'MUNNAR ESTATE FACTORY', '#14532d', '#ffffff', '#fde047'))
    );
    fSign.position.set(0, 5.4, 5.15);
    fg.add(fSign);
    root.add(shadows(fg));
  }

  // Top Station Scenic Viewpoint Deck at M_PEAK [790, -130, y=42]
  {
    const vg = new THREE.Group();
    vg.position.set(790, 42, -142);
    box(14, 0.4, 9, 0x7c4a2b, 0, 0.2, 0, vg);
    for (const px of [-6.5, 0, 6.5]) box(0.35, 3.5, 0.35, 0x5c361a, px, -1.6, -4.0, vg);
    box(14, 0.9, 0.2, 0x5c361a, 0, 0.85, -4.4, vg);
    // Brass viewpoint telescope
    add(cyl(0.08, 0.12, 1.2, 8), 0x334155, 0, 1.0, -3.4, vg);
    add(cyl(0.1, 0.06, 0.7, 8), 0xd97706, 0, 1.6, -3.5, vg).rotation.x = Math.PI / 2 - 0.15;
    const vSign = new THREE.Mesh(
      new THREE.BoxGeometry(8.5, 1.2, 0.2),
      nightMats.makeSignMat(tex.signTex('TOP STATION • 1700M', 'MUNNAR CLOUD VIEWPOINT', '#0f4c5c', '#ffffff', '#ffd23f'))
    );
    vSign.position.set(0, 2.2, 3.5);
    vg.add(vSign);
    root.add(shadows(vg));
  }

  // Hill Village Cottages & Roadside Mountain Chaya Kada Stalls
  const cottageSpots = [
    [665, 24, 98, 0, 'HIGHLAND CHAYA KADA', 'Hot Tea & Cardamom', '#9a3412'],
    [648, 24, 72, Math.PI, 'MUNNAR SPICE SHOP', 'Tea • Honey • Pepper', '#166534'],
    [685, 34, -32, Math.PI, 'CLOUD RIDGE COTTAGE', 'Homestay & Cafe', '#1e40af'],
    [522, 18, -50, 0, 'WELCOME TO MUNNAR', 'Tea Country • Drive Safe', '#156544'],
  ];
  for (const [cx, cy, cz, ry, title, sub, bg] of cottageSpots) {
    const cg = new THREE.Group();
    cg.position.set(cx, cy, cz);
    cg.rotation.y = ry;
    box(7.5, 3.2, 6.2, 0xf6efe2, 0, 1.6, 0, cg);
    const rMesh = new THREE.Mesh(new THREE.ConeGeometry(5.8, 2.2, 4), tex.mats.mangaloreRoof);
    rMesh.rotation.y = Math.PI / 4;
    rMesh.scale.set(1.05, 1, 0.9);
    rMesh.position.set(0, 4.3, 0);
    cg.add(rMesh);
    const win = box(1.2, 1.1, 0.1, 0x3b6985, -1.8, 1.7, 3.12, cg);
    win.material = nightMats.buildingWindow;
    const sb = new THREE.Mesh(
      new THREE.BoxGeometry(6.2, 0.9, 0.16),
      nightMats.makeSignMat(tex.signTex(title, sub, bg))
    );
    sb.position.set(0, 2.85, 3.2);
    cg.add(sb);
    root.add(shadows(cg));
  }

  // 7. Drifting Valley Mist Clouds below & around Munnar peaks
  const mistMat = new THREE.MeshStandardMaterial({
    color: 0xf4fafd,
    transparent: true,
    opacity: 0.42,
    roughness: 1,
    depthWrite: false,
  });
  const mists = [];
  for (let i = 0; i < 10; i++) {
    const mg = new THREE.Group();
    for (let k = 0; k < 3; k++) {
      const p = new THREE.Mesh(new THREE.SphereGeometry(10 + k * 2, 10, 7), mistMat);
      p.scale.set(2.2, 0.35, 1.5);
      p.position.set((k - 1) * 14, 0, (k % 2) * 5);
      mg.add(p);
    }
    mg.position.set(520 + i * 36, 15 + (i % 3) * 5, -140 + (i % 4) * 75);
    mg.userData.baseX = mg.position.x;
    root.add(mg);
    mists.push(mg);
  }

  // 8. Scenic Collectibles (Waterfalls & Viewpoints)
  const collectibleMeshes = MUNNAR_COLLECTIBLES.map(c => {
    const cg = new THREE.Group();
    cg.position.set(c.x, c.y + 1.4, c.z);
    const gem = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.95, 0),
      toon(0xffd23f, { emissive: 0xff9a18, emissiveIntensity: 0.55, roughness: 0.2, metalness: 0.4 })
    );
    cg.add(gem);
    root.add(cg);
    return { ...c, m: cg, mesh: cg, collected: false };
  });

  function update(dt, ctx) {
    waterfallTex.offset.y -= dt * 0.9;
    const t = ctx?.state?.clock || 0;
    for (let i = 0; i < mists.length; i++) {
      mists[i].position.x = mists[i].userData.baseX + Math.sin(t * 0.25 + i) * 14;
    }
    for (const c of collectibleMeshes) {
      if (c.collected) continue;
      c.m.rotation.y += dt * 2.4;
      c.m.position.y = c.y + 1.4 + Math.sin(t * 3) * 0.25;
    }
  }

  return {
    root,
    collectibles: collectibleMeshes,
    update,
    sampleTerrainY,
  };
}
