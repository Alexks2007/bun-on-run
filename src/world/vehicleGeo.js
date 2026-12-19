import * as THREE from 'three';
import { toon, nightMats } from './materials.js';

/** Shared automotive material presets for polished stylized 3D vehicles */
export function makeVehicleMaterials(colorHex, opts = {}) {
  const paint = new THREE.MeshPhysicalMaterial({
    color: colorHex,
    roughness: opts.roughness ?? 0.28,
    metalness: opts.metalness ?? 0.22,
    clearcoat: opts.clearcoat ?? 0.85,
    clearcoatRoughness: opts.clearcoatRoughness ?? 0.16,
    envMapIntensity: 1.25,
  });
  const glass = new THREE.MeshPhysicalMaterial({
    color: opts.glassCol ?? 0x152534,
    roughness: 0.06,
    metalness: 0.22,
    clearcoat: 1.0,
    clearcoatRoughness: 0.05,
    side: THREE.DoubleSide,
    envMapIntensity: 1.55,
  });
  const trim = toon(0x1f242d, { roughness: 0.78, metalness: 0.08 });
  const chrome = toon(0xdce3ec, { roughness: 0.18, metalness: 0.85 });
  const rubber = toon(0x1b1e24, { roughness: 0.88, metalness: 0.04 });
  return { paint, glass, trim, chrome, rubber };
}

function ensureOutwardWinding(positions, indices) {
  let vol = 0;
  for (let i = 0; i < indices.length; i += 3) {
    const ia = indices[i] * 3;
    const ib = indices[i + 1] * 3;
    const ic = indices[i + 2] * 3;
    const ax = positions[ia], ay = positions[ia + 1], az = positions[ia + 2];
    const bx = positions[ib], by = positions[ib + 1], bz = positions[ib + 2];
    const cx = positions[ic], cy = positions[ic + 1], cz = positions[ic + 2];
    vol += ax * (by * cz - bz * cy) + ay * (bz * cx - bx * cz) + az * (bx * cy - by * cx);
  }
  if (vol < 0) {
    for (let i = 0; i < indices.length; i += 3) {
      const tmp = indices[i + 1];
      indices[i + 1] = indices[i + 2];
      indices[i + 2] = tmp;
    }
  }
}

/** Builds a closed, smooth-shaded 3D lofted solid from longitudinal stations. */
export function buildLoftedSolid(stations, { capFront = true, capRear = true } = {}) {
  const nS = stations.length;
  const nR = stations[0].ring.length;
  const pos = [];
  const idx = [];

  for (let s = 0; s < nS; s++) {
    const st = stations[s];
    for (let j = 0; j < nR; j++) {
      pos.push(st.ring[j][0], st.ring[j][1], st.z);
    }
  }

  for (let s = 0; s < nS - 1; s++) {
    const r0 = s * nR;
    const r1 = (s + 1) * nR;
    for (let j = 0; j < nR; j++) {
      const jn = (j + 1) % nR;
      const a = r0 + j;
      const b = r0 + jn;
      const c = r1 + j;
      const d = r1 + jn;
      idx.push(a, c, b, b, c, d);
    }
  }

  if (capFront) {
    let cx = 0, cy = 0;
    for (const [x, y] of stations[0].ring) { cx += x; cy += y; }
    cx /= nR; cy /= nR;
    const cIdx = pos.length / 3;
    pos.push(cx, cy, stations[0].z - (stations[0].capBulge || 0));
    for (let j = 0; j < nR; j++) {
      const jn = (j + 1) % nR;
      idx.push(cIdx, j, jn);
    }
  }
  if (capRear) {
    const last = stations[nS - 1];
    let cx = 0, cy = 0;
    for (const [x, y] of last.ring) { cx += x; cy += y; }
    cx /= nR; cy /= nR;
    const cIdx = pos.length / 3;
    const base = (nS - 1) * nR;
    pos.push(cx, cy, last.z + (last.capBulge || 0));
    for (let j = 0; j < nR; j++) {
      const jn = (j + 1) % nR;
      idx.push(cIdx, base + jn, base + j);
    }
  }

  ensureOutwardWinding(pos, idx);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  return geo;
}

/** Builds an open curved surface mesh from `[x, y, z]` slice rows. */
export function buildCurvedSurface(slices) {
  const nS = slices.length;
  const nA = slices[0].pts.length;
  const pos = [];
  const idx = [];
  for (let s = 0; s < nS; s++) {
    const sl = slices[s];
    for (let j = 0; j < nA; j++) {
      pos.push(sl.pts[j][0], sl.pts[j][1], sl.pts[j][2] ?? sl.z);
    }
  }
  for (let s = 0; s < nS - 1; s++) {
    for (let j = 0; j < nA - 1; j++) {
      const a = s * nA + j;
      const b = s * nA + j + 1;
      const c = (s + 1) * nA + j;
      const d = (s + 1) * nA + j + 1;
      idx.push(a, c, b, b, c, d);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Radial wheel with LatheGeometry tyre profile, cleanly visible alloy spokes,
 * lug center cap, and recessed brake rotor. Preserves `wheel` & `steerPivot` names.
 */
export function makeRadialWheel(r = 0.32, w = 0.2, rimCol = 0xd6dce5, steer = false, spokeCount = 5) {
  const pivot = steer ? new THREE.Group() : null;
  if (pivot) pivot.name = 'steerPivot';

  const wg = new THREE.Group();
  wg.name = 'wheel';

  const rimR = r * 0.62;
  const hw = w * 0.5;
  const wallR = r * 0.88;
  // Recessed inner tyre bead (at +/-hw * 0.45) leaves full space for visible alloy spokes & brake rotor
  const tyreProfile = [
    new THREE.Vector2(rimR * 0.96, -hw * 0.82),
    new THREE.Vector2(wallR, -hw * 0.98),
    new THREE.Vector2(r * 0.985, -hw * 0.72),
    new THREE.Vector2(r, 0),
    new THREE.Vector2(r * 0.985, hw * 0.72),
    new THREE.Vector2(wallR, hw * 0.98),
    new THREE.Vector2(rimR * 0.96, hw * 0.82),
    new THREE.Vector2(rimR * 0.93, hw * 0.42),
    new THREE.Vector2(rimR * 0.93, -hw * 0.42),
    new THREE.Vector2(rimR * 0.96, -hw * 0.82),
  ];
  const tyreGeo = new THREE.LatheGeometry(tyreProfile, 22);
  tyreGeo.rotateZ(Math.PI / 2);
  wg.add(new THREE.Mesh(tyreGeo, toon(0x1a1d23, { roughness: 0.86, metalness: 0.05 })));

  const rimMat = toon(rimCol, { roughness: 0.24, metalness: 0.74 });
  const barrel = new THREE.Mesh(
    new THREE.CylinderGeometry(rimR, rimR, w * 0.82, 18, 1, true),
    new THREE.MeshStandardMaterial({ color: rimCol, roughness: 0.25, metalness: 0.74, side: THREE.DoubleSide })
  );
  barrel.rotation.z = Math.PI / 2;
  wg.add(barrel);

  // Dark inner backing dish + metallic brake rotor
  const backing = new THREE.Mesh(
    new THREE.CylinderGeometry(rimR * 0.94, rimR * 0.94, w * 0.2, 16),
    toon(0x1e232c, { roughness: 0.7, metalness: 0.3 })
  );
  backing.rotation.z = Math.PI / 2;
  wg.add(backing);

  const rotor = new THREE.Mesh(
    new THREE.CylinderGeometry(rimR * 0.75, rimR * 0.75, w * 0.28, 14),
    toon(0x64748b, { roughness: 0.32, metalness: 0.78 })
  );
  rotor.rotation.z = Math.PI / 2;
  wg.add(rotor);

  // Spokes positioned clearly on the outer wheel dish (`±hw * 0.64`)
  const spokeLen = rimR * 0.88;
  for (const side of [-1, 1]) {
    const faceX = side * hw * 0.64;
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(rimR * 0.23, rimR * 0.27, w * 0.14, 10), rimMat);
    cap.rotation.z = Math.PI / 2;
    cap.position.x = faceX * 1.04;
    wg.add(cap);

    const logo = new THREE.Mesh(new THREE.CylinderGeometry(rimR * 0.11, rimR * 0.11, w * 0.16, 8), toon(0x232730, { roughness: 0.4, metalness: 0.6 }));
    logo.rotation.z = Math.PI / 2;
    logo.position.x = faceX * 1.1;
    wg.add(logo);

    for (let i = 0; i < spokeCount; i++) {
      const a = (i / spokeCount) * Math.PI * 2;
      const sp = new THREE.Mesh(new THREE.BoxGeometry(w * 0.13, spokeLen, r * 0.085), rimMat);
      sp.position.set(faceX, Math.cos(a) * spokeLen * 0.5, Math.sin(a) * spokeLen * 0.5);
      sp.rotation.x = a;
      wg.add(sp);
    }
  }

  if (pivot) {
    pivot.add(wg);
    return pivot;
  }
  return wg;
}

/** Smooth piecewise linear + corner-friendly interpolation across keyframes (avoids horizontal wavy ripples). */
function interpKeyframes(keys, z) {
  if (z <= keys[0].z) return keys[0];
  if (z >= keys[keys.length - 1].z) return keys[keys.length - 1];
  for (let i = 0; i < keys.length - 1; i++) {
    const a = keys[i], b = keys[i + 1];
    if (z >= a.z && z <= b.z) {
      const t = (z - a.z) / Math.max(1e-5, b.z - a.z);
      const out = { z };
      for (const k of Object.keys(a)) {
        if (k === 'z' || k === 'linear') continue;
        out[k] = a[k] + (b[k] - a[k]) * t;
      }
      return out;
    }
  }
  return keys[0];
}

function computeArchCutY(z, wz, wy, archR) {
  const dz = z - wz;
  if (Math.abs(dz) >= archR) return null;
  return wy + Math.sqrt(Math.max(0, archR * archR - dz * dz));
}

/**
 * Builds a clean, continuous sculpted 3D car body without side ripples or glass occlusion.
 */
export function buildSculptedCar(spec) {
  const g = new THREE.Group();
  const mats = makeVehicleMaterials(spec.colorHex, spec.matOpts);
  const {
    keyframes,
    frontWheelZ,
    rearWheelZ,
    wheelY,
    wheelR,
    wheelW = 0.2,
    archR = wheelR * 1.24,
    trackHalfX,
    rimCol = 0xd6dce5,
    cladding = false,
    roofRails = false,
    dualToneRoof = null,
    rearSpoiler = false,
  } = spec;

  const zSet = new Set(keyframes.map(k => Number(k.z.toFixed(4))));
  for (const wz of [frontWheelZ, rearWheelZ]) {
    for (let i = 0; i <= 10; i++) {
      const ang = (i / 10) * Math.PI;
      zSet.add(Number((wz - Math.cos(ang) * archR).toFixed(4)));
    }
    zSet.add(Number((wz - archR - 0.04).toFixed(4)));
    zSet.add(Number((wz + archR + 0.04).toFixed(4)));
  }
  const zs = [...zSet].sort((a, b) => a - b);

  const stations = zs.map(z => {
    const k = interpKeyframes(keyframes, z);
    const fCut = computeArchCutY(z, frontWheelZ, wheelY, archR);
    const rCut = computeArchCutY(z, rearWheelZ, wheelY, archR);
    const archCut = Math.max(fCut ?? -9, rCut ?? -9);
    const ySillBase = k.yBot;
    const ySkirt = archCut > ySillBase ? archCut : ySillBase;

    const wLow = k.wLow;
    const wWaist = k.wWaist;
    const wRoof = k.wRoof;
    // Clamp yMid & yWaist strictly above ySkirt so arch cutouts never fold inward or invert!
    const ySkirtTop = ySkirt + 0.02;
    const yMid = Math.max(k.yMid, ySkirtTop + 0.06);
    const yWaist = Math.max(k.yWaist, yMid + 0.08);
    const yRoof = Math.max(k.yRoof, yWaist + 0.02);
    const crown = k.crown ?? 0.04;
    const cornerTuck = k.tuck ?? 0.92;

    const ring = [
      [0, yRoof + crown],
      [wRoof * 0.66, yRoof + crown * 0.62],
      [wRoof, yRoof],
      [wWaist, yWaist],
      [wWaist * 1.02, yMid],
      [wLow * cornerTuck, ySkirtTop],
      [wLow * 0.68, ySillBase],
      [-wLow * 0.68, ySillBase],
      [-wLow * cornerTuck, ySkirtTop],
      [-wWaist * 1.02, yMid],
      [-wWaist, yWaist],
      [-wRoof, yRoof],
      [-wRoof * 0.66, yRoof + crown * 0.62],
    ];
    return { z, ring, capBulge: 0.03 };
  });

  g.add(new THREE.Mesh(buildLoftedSolid(stations), mats.paint));

  // Recessed inner dark wheel wells & raised fender flare arches
  const wellMat = mats.trim;
  const lipMat = cladding ? mats.trim : mats.paint;
  const wellGeo = new THREE.CylinderGeometry(archR * 0.93, archR * 0.93, wheelW * 1.5, 16, 1, false, 0, Math.PI);
  wellGeo.rotateZ(Math.PI / 2);
  const archFlareGeo = new THREE.TorusGeometry(archR * 0.985, cladding ? 0.046 : 0.034, 8, 18, Math.PI);

  for (const wz of [frontWheelZ, rearWheelZ]) {
    const k = interpKeyframes(keyframes, wz);
    for (const sx of [-1, 1]) {
      const well = new THREE.Mesh(wellGeo, wellMat);
      well.position.set(sx * (trackHalfX - wheelW * 0.42), wheelY, wz);
      g.add(well);

      const flare = new THREE.Mesh(archFlareGeo, lipMat);
      flare.rotation.y = Math.PI / 2;
      flare.position.set(sx * (k.wLow * 0.95), wheelY, wz);
      g.add(flare);
    }
  }

  if (cladding) {
    const midZ = (frontWheelZ + rearWheelZ) * 0.5;
    const span = Math.abs(rearWheelZ - frontWheelZ) - archR * 1.95;
    if (span > 0.3) {
      for (const sx of [-1, 1]) {
        const k = interpKeyframes(keyframes, midZ);
        const sk = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.12, span), mats.trim);
        sk.position.set(sx * (k.wLow * 0.95), k.yBot + 0.07, midZ);
        g.add(sk);
      }
    }
  }

  // Wrap-around Windshield, Rear Window & Side Greenhouse (cleanly framed, zero body protrusion)
  if (spec.ws) {
    const ws = spec.ws;
    const wsCurveD = spec.wsCurve ?? 0.035;
    const makeWsSlices = (zOff, yOff, wScale) => [0, 0.5, 1].map(u => {
      const y = ws.yBot + (ws.yTop - ws.yBot) * u + yOff;
      const z = ws.zBot + (ws.zTop - ws.zBot) * u + zOff;
      const hw = (ws.wBot + (ws.wTop - ws.wBot) * u) * wScale;
      return {
        z,
        pts: [
          [-hw, y, z + wsCurveD],
          [-hw * 0.5, y + 0.02, z - wsCurveD * 0.3],
          [0, y + 0.03, z - wsCurveD * 0.8],
          [hw * 0.5, y + 0.02, z - wsCurveD * 0.3],
          [hw, y, z + wsCurveD],
        ],
      };
    });
    g.add(new THREE.Mesh(buildCurvedSurface(makeWsSlices(-0.028, 0.024, 1.02)), mats.trim));
    g.add(new THREE.Mesh(buildCurvedSurface(makeWsSlices(-0.044, 0.034, 0.96)), mats.glass));

    if (spec.rg) {
      const rg = spec.rg;
      const makeRgSlices = (zOff, yOff, wScale) => [0, 0.5, 1].map(u => {
        const y = rg.yBot + (rg.yTop - rg.yBot) * u + yOff;
        const z = rg.zBot + (rg.zTop - rg.zBot) * u + zOff;
        const hw = (rg.wBot + (rg.wTop - rg.wBot) * u) * wScale;
        return {
          z,
          pts: [
            [-hw, y, z - 0.045],
            [-hw * 0.5, y + 0.025, z + 0.015],
            [0, y + 0.035, z + 0.035],
            [hw * 0.5, y + 0.025, z + 0.015],
            [hw, y, z - 0.045],
          ],
        };
      });
      g.add(new THREE.Mesh(buildCurvedSurface(makeRgSlices(0.026, 0.024, 1.02)), mats.trim));
      g.add(new THREE.Mesh(buildCurvedSurface(makeRgSlices(0.04, 0.032, 0.94)), mats.glass));
    }

    if (spec.sideWin) {
      const sw = spec.sideWin;
      for (const sx of [-1, 1]) {
        const makeSideSlices = (insetY, xPad) => sw.zs.map((z, idx) => {
          const k = interpKeyframes(keyframes, z);
          const endTaper = (idx === 0 || idx === sw.zs.length - 1) ? 0.075 : insetY;
          const xB = sx * (k.wWaist + xPad);
          const xT = sx * (k.wRoof + xPad);
          const yB = k.yWaist + endTaper;
          const yT = Math.max(yB + 0.06, k.yRoof - endTaper);
          return { z, pts: [[xB, yB, z], [xT, yT, z]] };
        });
        g.add(new THREE.Mesh(buildCurvedSurface(makeSideSlices(0.03, 0.022)), mats.trim));
        g.add(new THREE.Mesh(buildCurvedSurface(makeSideSlices(0.062, 0.032)), mats.glass));

      const pillars = sw.pillars || [sw.zs[Math.floor(sw.zs.length / 2)]];
        for (const pz of pillars) {
          const k = interpKeyframes(keyframes, pz);
          const hP = Math.max(0.14, (k.yRoof - k.yWaist) * 0.72);
          const pil = new THREE.Mesh(new THREE.BoxGeometry(0.026, hP, 0.082), mats.trim);
          pil.position.set(sx * ((k.wWaist + k.wRoof) * 0.5 + 0.025), (k.yWaist + k.yRoof) * 0.5, pz);
          pil.rotation.z = sx * Math.atan2(k.wWaist - k.wRoof, k.yRoof - k.yWaist);
          g.add(pil);
        }
      }
    }
  }

  // Optional dual-tone contoured roof cap, roof rails & rear spoiler
  if (dualToneRoof && spec.roofSpan) {
    const [rz0, rz1] = spec.roofSpan;
    const rSlices = [0, 0.35, 0.65, 1].map(u => {
      const z = rz0 + (rz1 - rz0) * u;
      const k = interpKeyframes(keyframes, z);
      const hw = k.wRoof * 0.94;
      const yr = k.yRoof + 0.015;
      const cr = k.crown ?? 0.04;
      return { z, pts: [[-hw, yr, z], [-hw * 0.5, yr + cr * 0.88, z], [0, yr + cr + 0.01, z], [hw * 0.5, yr + cr * 0.88, z], [hw, yr, z]] };
    });
    const rMat = new THREE.MeshPhysicalMaterial({ color: dualToneRoof, roughness: 0.24, metalness: 0.26, clearcoat: 0.92, side: THREE.DoubleSide });
    g.add(new THREE.Mesh(buildCurvedSurface(rSlices), rMat));
  }
  if (roofRails && spec.roofSpan) {
    const [rz0, rz1] = spec.roofSpan;
    const rLen = rz1 - rz0;
    const km = interpKeyframes(keyframes, (rz0 + rz1) * 0.5);
    for (const sx of [-1, 1]) {
      const railCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(sx * km.wRoof * 0.78, km.yRoof + 0.02, rz0 + 0.08),
        new THREE.Vector3(sx * km.wRoof * 0.78, km.yRoof + 0.085, rz0 + rLen * 0.2),
        new THREE.Vector3(sx * km.wRoof * 0.78, km.yRoof + 0.085, rz1 - rLen * 0.2),
        new THREE.Vector3(sx * km.wRoof * 0.78, km.yRoof + 0.02, rz1 - 0.08),
      ]);
      g.add(new THREE.Mesh(new THREE.TubeGeometry(railCurve, 12, 0.028, 6, false), mats.chrome));
    }
  }
  if (rearSpoiler && spec.rg) {
    const kR = interpKeyframes(keyframes, spec.rg.zTop);
    const sp = new THREE.Mesh(new THREE.BoxGeometry(kR.wRoof * 1.62, 0.05, 0.2), mats.trim);
    sp.position.set(0, kR.yRoof + 0.02, spec.rg.zTop + 0.06);
    sp.rotation.x = 0.14;
    g.add(sp);
  }

  // Front fascia: wide curved lower bumper lip, clean wide grille + chrome bar, swept almond headlamps
  const kFront = keyframes[0];
  const fZ = kFront.z;
  const fBumperCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-kFront.wLow * 0.88, kFront.yBot + 0.075, fZ + 0.2),
    new THREE.Vector3(-kFront.wLow * 0.52, kFront.yBot + 0.075, fZ - 0.02),
    new THREE.Vector3(0, kFront.yBot + 0.075, fZ - 0.05),
    new THREE.Vector3(kFront.wLow * 0.52, kFront.yBot + 0.075, fZ - 0.02),
    new THREE.Vector3(kFront.wLow * 0.88, kFront.yBot + 0.075, fZ + 0.2),
  ]);
  g.add(new THREE.Mesh(new THREE.TubeGeometry(fBumperCurve, 14, 0.048, 8, false), mats.trim));

  // Wide contoured front honeycomb radiator grille + chrome brow slat
  const gH = spec.grilleH || 0.2;
  const gY = spec.headY - 0.05;
  const gW = kFront.wWaist * 0.55;
  const grilleMat = new THREE.MeshStandardMaterial({ color: 0x161920, roughness: 0.86, side: THREE.DoubleSide });
  const gCurve = [0, 1].map(u => {
    const y = gY - gH * 0.5 + gH * u;
    const hw = gW * (0.9 + 0.1 * u);
    return {
      z: fZ,
      pts: [
        [-hw, y, fZ + 0.005],
        [-hw * 0.5, y, fZ - 0.024],
        [0, y, fZ - 0.032],
        [hw * 0.5, y, fZ - 0.024],
        [hw, y, fZ + 0.005],
      ],
    };
  });
  g.add(new THREE.Mesh(buildCurvedSurface(gCurve), grilleMat));
  const gSlat = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-gW * 0.92, gY + gH * 0.25, fZ - 0.002),
    new THREE.Vector3(0, gY + gH * 0.25, fZ - 0.042),
    new THREE.Vector3(gW * 0.92, gY + gH * 0.25, fZ - 0.002),
  ]);
  g.add(new THREE.Mesh(new THREE.TubeGeometry(gSlat, 10, 0.015, 6, false), mats.chrome));

  // Rear curved lower diffuser lip
  const kRear = keyframes[keyframes.length - 1];
  const rZ = kRear.z;
  const rBumperCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-kRear.wLow * 0.88, kRear.yBot + 0.08, rZ - 0.18),
    new THREE.Vector3(-kRear.wLow * 0.5, kRear.yBot + 0.08, rZ + 0.02),
    new THREE.Vector3(0, kRear.yBot + 0.08, rZ + 0.045),
    new THREE.Vector3(kRear.wLow * 0.5, kRear.yBot + 0.08, rZ + 0.02),
    new THREE.Vector3(kRear.wLow * 0.88, kRear.yBot + 0.08, rZ - 0.18),
  ]);
  g.add(new THREE.Mesh(new THREE.TubeGeometry(rBumperCurve, 14, 0.048, 8, false), mats.trim));

  // Recessed swept horizontal headlights, wrap-around horizontal taillights, wing mirrors & handles
  const hZOff = spec.headZOff ?? 0.065;
  for (const sx of [-1, 1]) {
    // Black headlamp bezel + bright glowing lens cleanly positioned on fascia corners
    const hlBox = new THREE.Mesh(new THREE.SphereGeometry(0.115, 10, 8), mats.trim);
    hlBox.scale.set(1.42, 0.58, 0.72);
    hlBox.position.set(sx * kFront.wWaist * 0.7, spec.headY, fZ + hZOff);
    hlBox.rotation.y = -sx * (spec.uprightFront ? 0.14 : 0.42);
    g.add(hlBox);
    const hlMat = new THREE.MeshStandardMaterial({
      color: 0xfefce8,
      emissive: 0xfff3b2,
      emissiveIntensity: 0.45,
      roughness: 0.12,
      metalness: 0.2,
    });
    const hl = new THREE.Mesh(new THREE.SphereGeometry(0.094, 10, 8), hlMat);
    hl.scale.set(1.34, 0.5, 0.72);
    hl.position.set(sx * kFront.wWaist * 0.71, spec.headY, fZ + hZOff - 0.024);
    hl.rotation.y = -sx * (spec.uprightFront ? 0.14 : 0.42);
    g.add(hl);

    const beam = new THREE.Mesh(new THREE.ConeGeometry(0.95, 4.7, 10, 1, true), nightMats.headlightBeam);
    beam.rotation.x = -Math.PI / 2 + 0.1;
    beam.position.set(sx * kFront.wWaist * 0.72, spec.headY - 0.16, fZ - 2.35);
    g.add(beam);

    // Horizontal wrap-around rear taillight cluster (bright ruby lens)
    const tlMat = new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: 0xdc2626, emissiveIntensity: 0.5, roughness: 0.18 });
    const tl = new THREE.Mesh(new THREE.CapsuleGeometry(0.046, 0.17, 4, 8), tlMat);
    tl.rotation.z = Math.PI / 2;
    tl.rotation.y = sx * 0.35;
    tl.position.set(sx * kRear.wWaist * 0.72, spec.tailY ?? spec.headY + 0.18, rZ - 0.015);
    g.add(tl);

    if (spec.ws) {
      const mY = spec.ws.yBot + 0.06;
      const mZ = spec.ws.zBot + 0.16;
      const kM = interpKeyframes(keyframes, mZ);
      const stalk = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.032, 0.045), mats.trim);
      stalk.position.set(sx * (kM.wWaist + 0.055), mY, mZ);
      g.add(stalk);
      const mir = new THREE.Mesh(new THREE.SphereGeometry(0.072, 8, 6), mats.paint);
      mir.scale.set(1.2, 0.72, 0.88);
      mir.position.set(sx * (kM.wWaist + 0.13), mY + 0.02, mZ + 0.02);
      g.add(mir);
    }

    for (const hz of [-0.08, 0.56]) {
      const kH = interpKeyframes(keyframes, hz);
      const dh = new THREE.Mesh(new THREE.CapsuleGeometry(0.02, 0.095, 4, 6), mats.chrome);
      dh.rotation.x = Math.PI / 2;
      dh.position.set(sx * (kH.wWaist + 0.012), kH.yWaist - 0.14, hz);
      g.add(dh);
    }
  }

  if (spec.plateTex) {
    const pMat = new THREE.MeshBasicMaterial({ map: spec.plateTex });
    for (const [pz, py, ry] of [
      [fZ - 0.042, kFront.yBot + 0.17, Math.PI],
      [rZ + 0.04, kRear.yBot + 0.25, 0],
    ]) {
      const pl = new THREE.Mesh(new THREE.PlaneGeometry(0.36, 0.098), pMat);
      pl.position.set(0, py, pz);
      pl.rotation.y = ry;
      g.add(pl);
    }
  }

  for (const [wx, wz, isFront] of [
    [-trackHalfX, frontWheelZ, true],
    [trackHalfX, frontWheelZ, true],
    [-trackHalfX, rearWheelZ, false],
    [trackHalfX, rearWheelZ, false],
  ]) {
    const w = makeRadialWheel(wheelR, wheelW, rimCol, isFront, spec.spokeCount || 5);
    w.position.set(wx, wheelY, wz);
    g.add(w);
  }

  return g;
}
