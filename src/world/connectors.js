import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { box, add, cyl, rod, toon, shadows, nightMats, V } from './materials.js';
import { EDGES, pointAt, sampleEdgeSpine } from './network.js';

// Build 3D elevated road & bridge deck ribbon following (x, y, z) spine
export function build3DRoadRibbon(spine, offLeft, offRight, yOffset = 0, uScale = 0.08, vSpan = 1) {
  if (spine.length < 2) return null;
  const pos = [];
  const uv = [];
  const idx = [];
  for (let i = 0; i < spine.length; i++) {
    const p = spine[i];
    const py = (p.y || 0) + yOffset;
    const lx = p.x + p.nx * offLeft;
    const lz = p.z + p.nz * offLeft;
    const rx = p.x + p.nx * offRight;
    const rz = p.z + p.nz * offRight;
    pos.push(lx, py, lz, rx, py, rz);
    const uu = p.u * uScale;
    uv.push(0, uu, vSpan, uu);
    if (i > 0) {
      const a = (i - 1) * 2;
      idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

// Build solid 3D bridge/ramp under-slab so elevated roads have thickness from below
export function build3DDeckSlab(spine, hw, thickness = 1.2) {
  const pos = [];
  const idx = [];
  const addQuad = (ax, ay, az, bx, by, bz, cx, cy, cz, dx, dy, dz) => {
    const b = pos.length / 3;
    pos.push(ax, ay, az, bx, by, bz, cx, cy, cz, dx, dy, dz);
    idx.push(b, b + 2, b + 1, b + 1, b + 2, b + 3);
  };
  for (let i = 1; i < spine.length; i++) {
    const p0 = spine[i - 1];
    const p1 = spine[i];
    const y0 = p0.y || 0;
    const y1 = p1.y || 0;
    const l0x = p0.x - p0.nx * (hw + 1.1), l0z = p0.z - p0.nz * (hw + 1.1);
    const r0x = p0.x + p0.nx * (hw + 1.1), r0z = p0.z + p0.nz * (hw + 1.1);
    const l1x = p1.x - p1.nx * (hw + 1.1), l1z = p1.z - p1.nz * (hw + 1.1);
    const r1x = p1.x + p1.nx * (hw + 1.1), r1z = p1.z + p1.nz * (hw + 1.1);
    // Left side wall, right side wall, and underside
    addQuad(l0x, y0 - thickness, l0z, l0x, y0, l0z, l1x, y1 - thickness, l1z, l1x, y1, l1z);
    addQuad(r0x, y0, r0z, r0x, y0 - thickness, r0z, r1x, y1, r1z, r1x, y1 - thickness, r1z);
    addQuad(r0x, y0 - thickness, r0z, l0x, y0 - thickness, l0z, r1x, y1 - thickness, r1z, l1x, y1 - thickness, l1z);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

// Build Kochi <-> Munnar Foothill Road + Periyar Gateway Suspension Bridge (always mounted)
export function buildKochiMunnarConnector(scene, tex) {
  const root = new THREE.Group();
  root.name = 'connector_kochi_munnar';
  scene.add(root);

  const asphaltGeos = [];
  const deckSlabGeos = [];
  const walkGeos = [];
  const whiteMarkGeos = [];
  const yellowMarkGeos = [];
  const railGeos = [];

  // Connector edges: 24 (D->G1), 25 (G1->G2 Suspension Bridge), 26 (G2->M_IN Climb)
  const connEdges = [EDGES[24], EDGES[25], EDGES[26]];
  for (const e of connEdges) {
    const spine = sampleEdgeSpine(e, 3.0);
    asphaltGeos.push(build3DRoadRibbon(spine, -e.hw, e.hw, 0.0, 0.08, e.hw * 0.22));
    if (e.i >= 25) {
      deckSlabGeos.push(build3DDeckSlab(spine, e.hw, e.kind === 'bridge' ? 1.45 : 2.2));
    }
    // Raised sidewalks / bridge walkways + railings
    for (const side of [-1, 1]) {
      const wIn = side < 0 ? -e.hw - 1.1 : e.hw;
      const wOut = side < 0 ? -e.hw : e.hw + 1.1;
      walkGeos.push(build3DRoadRibbon(spine, wIn, wOut, 0.14, 0.3, 1));
      const eOff = side * (e.hw - 0.3);
      whiteMarkGeos.push(build3DRoadRibbon(spine, eOff - 0.08, eOff + 0.08, 0.025, 0.1, 1));

      if (e.kind === 'bridge') {
        const rOff = side * (e.hw + 0.92);
        railGeos.push(build3DRoadRibbon(spine, rOff - 0.07, rOff + 0.07, 1.18, 0.1, 1));
        for (let k = 0; k < spine.length; k += 2) {
          const p = spine[k];
          railGeos.push(
            new THREE.BoxGeometry(0.14, 1.15, 0.14).translate(
              p.x + p.nx * rOff,
              (p.y || 0) + 0.62,
              p.z + p.nz * rOff
            )
          );
        }
      }
    }
    // Double yellow centre line
    for (const yOff of [-0.14, 0.14]) {
      yellowMarkGeos.push(build3DRoadRibbon(spine, yOff - 0.06, yOff + 0.06, 0.028, 0.1, 1));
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
  addM(asphaltGeos, tex.mats.asphaltMain);
  addM(deckSlabGeos, toon(0x949aa4, { roughness: 0.85 }), true);
  addM(walkGeos, tex.mats.sidewalk);
  addM(whiteMarkGeos, toon(0xf6f6f2));
  addM(yellowMarkGeos, toon(0xf5c52b));
  addM(railGeos, toon(0x283546, { roughness: 0.5, metalness: 0.4 }), true);

  // Periyar Gorge River Channel underneath the Suspension Bridge (x = 325..440)
  const river = new THREE.Mesh(
    new THREE.PlaneGeometry(128, 360),
    new THREE.MeshStandardMaterial({
      color: 0x168fb3,
      bumpMap: tex.waterBump,
      bumpScale: 0.25,
      roughness: 0.14,
      metalness: 0.22,
      envMapIntensity: 1.25,
    })
  );
  river.rotation.x = -Math.PI / 2;
  river.position.set(380, -2.05, -10);
  river.receiveShadow = true;
  root.add(river);

  // Foothill rocky banks & bridge abutment piers (kept cleanly below deck surface y)
  for (const [bx, bz, w, topY, d] of [
    [292, -4, 48, -0.1, 34],
    [452, -19, 32, 9.6, 26],
  ]) {
    const h = topY + 2.5;
    const bank = box(w, h, d, 0x4f9442, bx, -2.5 + h * 0.5, bz, root);
    bank.material = tex.mats.terrainGrass;
    bank.receiveShadow = true;
  }

  // Twin Suspension Bridge Towers, Parabolic Main Cables, Vertical Hangers & Piers
  const bridgeEdge = EDGES[25];
  const towerUs = [26, 102]; // near x ~ 345 and x ~ 415 along bridge
  const towerTops = [];

  for (const u of towerUs) {
    const p = pointAt(bridgeEdge, u);
    const yaw = Math.atan2(p.tx, p.tz);
    const tg = new THREE.Group();
    tg.position.set(p.x, p.y, p.z);
    tg.rotation.y = yaw;
    const tH = 22;
    for (const sx of [-bridgeEdge.hw - 0.9, bridgeEdge.hw + 0.9]) {
      // Pier down to riverbed + tall tower pylon above deck
      box(1.6, 15, 2.2, 0x9aa1ab, sx, -7.5, 0, tg);
      box(1.2, tH, 1.4, 0xdad5c9, sx, tH / 2 - 0.5, 0, tg);
      box(1.5, 0.8, 1.8, 0xff7a18, sx, tH - 0.3, 0, tg); // orange Kerala beacon crown
    }
    // Cross-beams
    box(bridgeEdge.hw * 2 + 2.4, 1.2, 1.1, 0xcac5b8, 0, tH - 2.5, 0, tg);
    box(bridgeEdge.hw * 2 + 2.4, 0.9, 1.0, 0xcac5b8, 0, tH * 0.52, 0, tg);
    root.add(shadows(tg));

    for (const side of [-1, 1]) {
      towerTops.push({
        side,
        pos: V(
          p.x + p.tz * side * (bridgeEdge.hw + 0.9),
          p.y + tH - 0.4,
          p.z - p.tx * side * (bridgeEdge.hw + 0.9)
        ),
      });
    }
  }

  // Catenary suspension cables & vertical hanger rods
  const cableMat = toon(0x334155, { roughness: 0.4, metalness: 0.6 });
  const spine = sampleEdgeSpine(bridgeEdge, 6.0);
  for (const side of [-1, 1]) {
    const pts = [];
    for (let i = 0; i < spine.length; i++) {
      const sp = spine[i];
      const frac = sp.u / bridgeEdge.len;
      // Parabolic sag between tower peaks (~0.2 and ~0.8) and deck anchor ends
      let cy;
      if (frac < 0.2) {
        const k = frac / 0.2;
        cy = sp.y + 1.0 + k * k * 20.5;
      } else if (frac > 0.8) {
        const k = (1 - frac) / 0.2;
        cy = sp.y + 1.0 + k * k * 20.5;
      } else {
        const k = (frac - 0.5) / 0.3;
        cy = sp.y + 5.5 + k * k * 16.0;
      }
      const wx = sp.x + sp.nx * side * (bridgeEdge.hw + 0.9);
      const wz = sp.z + sp.nz * side * (bridgeEdge.hw + 0.9);
      pts.push(V(wx, cy, wz));
      if (i > 0 && i < spine.length - 1 && i % 2 === 0) {
        rod(V(wx, sp.y + 1.1, wz), V(wx, cy, wz), 0.045, cableMat, root);
      }
    }
    for (let i = 1; i < pts.length; i++) {
      rod(pts[i - 1], pts[i], 0.11, cableMat, root);
    }
  }

  // Bridge streetlights (illuminate at night!) & Gateway Signboard
  for (const u of [18, 48, 78, 108]) {
    const p = pointAt(bridgeEdge, u);
    const side = u % 60 === 18 ? -1 : 1;
    const lx = p.x + p.tz * side * (bridgeEdge.hw + 0.85);
    const lz = p.z - p.tx * side * (bridgeEdge.hw + 0.85);
    const lg = new THREE.Group();
    lg.position.set(lx, p.y, lz);
    lg.rotation.y = Math.atan2(p.tx, p.tz) + (side > 0 ? Math.PI : 0);
    box(0.16, 5.2, 0.16, 0x334155, 0, 2.6, 0, lg);
    box(1.3, 0.12, 0.12, 0x334155, 0.65, 5.2, 0, lg);
    add(new THREE.BoxGeometry(0.45, 0.1, 0.26), nightMats.streetLampBulb, 1.25, 5.08, 0, lg);
    root.add(lg);
  }

  // Gateway Gantry Sign entering bridge from Kochi
  {
    const pg = pointAt(EDGES[24], 32);
    const gg = new THREE.Group();
    gg.position.set(pg.x, pg.y, pg.z);
    gg.rotation.y = Math.atan2(pg.tx, pg.tz);
    for (const sx of [-7.8, 7.8]) box(0.5, 7.6, 0.5, 0x334155, sx, 3.8, 0, gg);
    const sign = new THREE.Mesh(
      new THREE.BoxGeometry(15.2, 2.0, 0.25),
      nightMats.makeSignMat(tex.signTex('MUNNAR HIGHLANDS →', 'PERIYAR GATEWAY BRIDGE • 42 KM', '#156544', '#ffffff', '#ffd23f'))
    );
    sign.position.set(0, 6.8, 0);
    gg.add(sign);
    root.add(shadows(gg));
  }

  const update = () => {};

  return { root, update };
}
