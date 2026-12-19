import * as THREE from 'three';
import { box, add, cyl, sph, rod, toon, shadows, canvasTex, V, nightMats } from './materials.js';
import { makeRadialWheel, buildLoftedSolid } from './vehicleGeo.js';
import { COSMETICS } from '../game/economy.js';

/** Smooth superellipse cross-section ring helper for sculpted scooter & pack volumes */
function roundedRectRing(hw, yBot, yTop, crown = 0.03, botBevel = 0.06, topBevel = 0.08) {
  const ym = (yBot + yTop) * 0.5;
  const ht = yTop - yBot;
  const wT = hw * (1 - topBevel);
  const wB = hw * (1 - botBevel);
  return [
    [0, yTop + crown],
    [wT * 0.68, yTop + crown * 0.5],
    [wT, yTop - ht * 0.08],
    [hw, ym + ht * 0.14],
    [hw * 0.98, ym - ht * 0.18],
    [wB, yBot + ht * 0.08],
    [wB * 0.62, yBot],
    [-wB * 0.62, yBot],
    [-wB, yBot + ht * 0.08],
    [-hw * 0.98, ym - ht * 0.18],
    [-hw, ym + ht * 0.14],
    [-wT, yTop - ht * 0.08],
    [-wT * 0.68, yTop + crown * 0.5],
  ];
}

export function makeBunjiHero() {
  const g = new THREE.Group();
  const b = new THREE.Group();
  g.add(b);

  // Automotive glossy clearcoat bodywork + textured trim + rider fabrics
  const paintMat = new THREE.MeshPhysicalMaterial({
    color: 0xff7a18,
    roughness: 0.26,
    metalness: 0.18,
    clearcoat: 0.88,
    clearcoatRoughness: 0.15,
    envMapIntensity: 1.3,
  });
  const trimMat = new THREE.MeshStandardMaterial({ color: 0xf7efe4, roughness: 0.58, metalness: 0.06 });
  const darkMat = toon(0x20242c, { roughness: 0.78, metalness: 0.08 });
  const chromeMat = toon(0xdbe2ea, { roughness: 0.18, metalness: 0.86 });
  const leatherMat = toon(0x5b3018, { roughness: 0.68, metalness: 0.04 });

  const helmetMat = new THREE.MeshPhysicalMaterial({ color: 0xff7a18, roughness: 0.24, metalness: 0.16, clearcoat: 0.85 });
  const helmetStripeMat = new THREE.MeshStandardMaterial({ color: 0xfff8ef, roughness: 0.4 });
  const visorMat = new THREE.MeshPhysicalMaterial({ color: 0x1a222d, roughness: 0.1, metalness: 0.35, clearcoat: 1.0 });
  const jacketMat = new THREE.MeshStandardMaterial({ color: 0xff7a18, roughness: 0.7 });
  const bagMat = new THREE.MeshStandardMaterial({ color: 0xff7a18, roughness: 0.55 });
  const bagAccentMat = new THREE.MeshStandardMaterial({ color: 0xffd23f, roughness: 0.42 });
  const bagStrapMat = new THREE.MeshStandardMaterial({ color: 0x23232b, roughness: 0.8 });
  const decalMat = new THREE.MeshPhysicalMaterial({ color: 0xffd23f, roughness: 0.32, clearcoat: 0.6, visible: false });

  const W = 0xfdfdfd;
  const K = 0x23232b;

  // --- 1. Steerable Front Fork Assembly + Sculpted Arch Fender + Radial Wheel + Brake Disc ---
  const frontFork = new THREE.Group();
  frontFork.position.set(0, 0.34, -0.94);
  b.add(frontFork);

  const frontWheel = makeRadialWheel(0.34, 0.16, 0xdbe2ea, false, 6);
  frontFork.add(frontWheel);
  // Brake disc & red caliper inside front fork
  const fDisc = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.02, 14), chromeMat);
  fDisc.rotation.z = Math.PI / 2;
  fDisc.position.set(-0.08, 0, 0);
  frontFork.add(fDisc);
  box(0.05, 0.09, 0.07, 0xd62828, -0.09, 0.08, 0.1, frontFork);

  // Curved front fender hugging upper crown of front tyre cleanly
  const fFender = new THREE.Mesh(
    new THREE.CylinderGeometry(0.385, 0.395, 0.2, 18, 1, false, Math.PI * 0.22, Math.PI * 0.72),
    paintMat
  );
  fFender.rotation.z = Math.PI / 2;
  frontFork.add(fFender);

  // Angled twin telescopic fork legs + dark rubber gaiters
  for (const sx of [-0.11, 0.11]) {
    rod(V(sx, 0.0, 0), V(sx, 0.66, 0.21), 0.03, chromeMat, frontFork);
    rod(V(sx, 0.28, 0.09), V(sx, 0.44, 0.14), 0.042, darkMat, frontFork);
  }

  // --- 2. Rear Wheel, Swingarm, Coil Shock & Curved Upswept Exhaust ---
  const rearWheel = makeRadialWheel(0.34, 0.18, 0xdbe2ea, false, 6);
  rearWheel.position.set(0, 0.34, 0.86);
  b.add(rearWheel);
  const wheels = [frontWheel, rearWheel];

  // Left aluminum CVT swingarm cover + red coil-over rear shock
  const cvtCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.19, 0.38, 0.28),
    new THREE.Vector3(-0.2, 0.37, 0.6),
    new THREE.Vector3(-0.17, 0.34, 0.86),
  ]);
  b.add(new THREE.Mesh(new THREE.TubeGeometry(cvtCurve, 10, 0.085, 8, false), toon(0x4b5563, { roughness: 0.45, metalness: 0.55 })));
  rod(V(-0.2, 0.38, 0.84), V(-0.2, 0.86, 0.58), 0.036, 0xd62828, b);

  // Right curved exhaust header pipe + tapered chrome canister + black heat shield
  const exhHeader = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.08, 0.32, 0.24),
    new THREE.Vector3(0.24, 0.28, 0.42),
    new THREE.Vector3(0.26, 0.38, 0.68),
  ]);
  b.add(new THREE.Mesh(new THREE.TubeGeometry(exhHeader, 12, 0.032, 8, false), chromeMat));
  const muffler = add(cyl(0.068, 0.052, 0.56, 12), chromeMat, 0.27, 0.46, 0.9, b);
  muffler.rotation.x = Math.PI / 2 - 0.24;
  const endCap = add(cyl(0.046, 0.068, 0.08, 12), darkMat, 0.27, 0.53, 1.19, b);
  endCap.rotation.x = Math.PI / 2 - 0.24;

  // --- 3. Sculpted Tear-Drop Scooter Leg Shield & Floorboard Spine (Lofted BufferGeometry) ---
  const frontShieldStations = [
    { z: -1.16, ring: roundedRectRing(0.13, 0.54, 0.86, 0.02, 0.25, 0.25), capBulge: 0.05 },
    { z: -1.04, ring: roundedRectRing(0.25, 0.44, 1.16, 0.03, 0.16, 0.18) },
    { z: -0.84, ring: roundedRectRing(0.32, 0.42, 1.38, 0.03, 0.1, 0.15) },
    { z: -0.68, ring: roundedRectRing(0.31, 0.42, 1.32, 0.02, 0.1, 0.14) },
    { z: -0.56, ring: roundedRectRing(0.29, 0.41, 0.82, 0.02, 0.12, 0.16) },
    { z: -0.42, ring: roundedRectRing(0.3, 0.39, 0.52, 0.03, 0.14, 0.12) },
    { z: -0.1,  ring: roundedRectRing(0.3, 0.39, 0.5, 0.03, 0.14, 0.12) },
    { z: 0.24,  ring: roundedRectRing(0.31, 0.41, 0.56, 0.03, 0.14, 0.14) },
  ];
  b.add(new THREE.Mesh(buildLoftedSolid(frontShieldStations), paintMat));

  // Brushed chrome horn crest tie on front apron + flush LED DRL turn indicators
  const tiePts = [
    { z: -1.18, ring: roundedRectRing(0.045, 0.62, 0.88, 0.01, 0.2, 0.2) },
    { z: -1.05, ring: roundedRectRing(0.055, 0.82, 1.14, 0.015, 0.2, 0.2) },
    { z: -0.92, ring: roundedRectRing(0.04, 1.06, 1.24, 0.01, 0.2, 0.2) },
  ];
  b.add(new THREE.Mesh(buildLoftedSolid(tiePts), chromeMat));
  for (const sx of [-0.19, 0.19]) {
    const ind = add(new THREE.CapsuleGeometry(0.024, 0.11, 4, 6), nightMats.headlight, sx, 0.92, -1.07, b);
    ind.rotation.z = sx * 0.4;
    ind.rotation.x = 0.22;
  }

  // Sculpted dark non-slip floorboard mat & center tunnel cover
  const matStations = [
    { z: -0.44, ring: roundedRectRing(0.24, 0.48, 0.545, 0.025, 0.1, 0.12) },
    { z: -0.12, ring: roundedRectRing(0.25, 0.48, 0.53, 0.02, 0.1, 0.12) },
    { z: 0.18,  ring: roundedRectRing(0.24, 0.49, 0.56, 0.025, 0.1, 0.12) },
  ];
  b.add(new THREE.Mesh(buildLoftedSolid(matStations), trimMat));
  // Center spine ridge for feet step-through depth
  const spineStations = [
    { z: -0.48, ring: roundedRectRing(0.085, 0.51, 0.6, 0.02, 0.1, 0.15) },
    { z: -0.14, ring: roundedRectRing(0.08, 0.5, 0.58, 0.02, 0.1, 0.15) },
    { z: 0.18,  ring: roundedRectRing(0.09, 0.51, 0.63, 0.02, 0.1, 0.15) },
  ];
  b.add(new THREE.Mesh(buildLoftedSolid(spineStations), darkMat));

  // --- 4. Flowing Tear-Drop Rear Monocoque Cowls & Inner Rear Fender ---
  const rearBodyStations = [
    { z: 0.16, ring: roundedRectRing(0.28, 0.43, 0.64, 0.03, 0.15, 0.15) },
    { z: 0.34, ring: roundedRectRing(0.36, 0.46, 0.88, 0.035, 0.16, 0.18) },
    { z: 0.58, ring: roundedRectRing(0.41, 0.52, 0.94, 0.04, 0.22, 0.2) },
    { z: 0.84, ring: roundedRectRing(0.38, 0.58, 0.94, 0.035, 0.26, 0.2) },
    { z: 1.06, ring: roundedRectRing(0.29, 0.64, 0.91, 0.03, 0.28, 0.22) },
    { z: 1.2,  ring: roundedRectRing(0.18, 0.69, 0.88, 0.02, 0.3, 0.25), capBulge: 0.04 },
  ];
  b.add(new THREE.Mesh(buildLoftedSolid(rearBodyStations), paintMat));

  // Curved side racing decal strips sculpted right onto the rear flank swells
  for (const sx of [-1, 1]) {
    const decCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(sx * 0.35, 0.72, 0.36),
      new THREE.Vector3(sx * 0.41, 0.76, 0.6),
      new THREE.Vector3(sx * 0.38, 0.78, 0.86),
      new THREE.Vector3(sx * 0.28, 0.79, 1.08),
    ]);
    b.add(new THREE.Mesh(new THREE.TubeGeometry(decCurve, 10, 0.032, 6, false), decalMat));
  }

  // Rear dark inner mudguard hugging upper-rear crown of rear tyre
  const rMud = new THREE.Mesh(new THREE.CylinderGeometry(0.385, 0.385, 0.21, 16, 1, false, 0.12, Math.PI * 0.56), darkMat);
  rMud.rotation.z = Math.PI / 2;
  rMud.position.set(0, 0.34, 0.86);
  b.add(rMud);

  // --- 5. Contoured Two-Tier Leather Saddle ---
  const seatStations = [
    { z: 0.14, ring: roundedRectRing(0.18, 0.86, 0.98, 0.025, 0.2, 0.24), capBulge: 0.04 },
    { z: 0.32, ring: roundedRectRing(0.23, 0.89, 1.04, 0.03, 0.16, 0.2) },
    { z: 0.56, ring: roundedRectRing(0.25, 0.91, 1.07, 0.03, 0.16, 0.2) },
    { z: 0.82, ring: roundedRectRing(0.24, 0.92, 1.11, 0.03, 0.18, 0.22) },
    { z: 1.02, ring: roundedRectRing(0.18, 0.91, 1.09, 0.02, 0.22, 0.26), capBulge: 0.04 },
  ];
  b.add(new THREE.Mesh(buildLoftedSolid(seatStations), leatherMat));

  // Curved chrome pillion grab rail + sculpted LED taillight bar
  const grabCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.21, 0.94, 0.84),
    new THREE.Vector3(-0.22, 1.0, 1.06),
    new THREE.Vector3(0, 1.02, 1.18),
    new THREE.Vector3(0.22, 1.0, 1.06),
    new THREE.Vector3(0.21, 0.94, 0.84),
  ]);
  b.add(new THREE.Mesh(new THREE.TubeGeometry(grabCurve, 14, 0.024, 6, false), chromeMat));
  const tlBar = add(new THREE.CapsuleGeometry(0.045, 0.22, 5, 8), nightMats.taillight, 0, 0.82, 1.21, b);
  tlBar.rotation.z = Math.PI / 2;

  // --- 6. Sculpted Handlebar Cowl, Chrome-Bezel Headlamp, Grips & Curved Stalk Mirrors ---
  const cowlStations = [
    { z: -0.92, ring: roundedRectRing(0.14, 1.24, 1.44, 0.02, 0.25, 0.25), capBulge: 0.05 },
    { z: -0.78, ring: roundedRectRing(0.24, 1.26, 1.47, 0.03, 0.18, 0.22) },
    { z: -0.64, ring: roundedRectRing(0.18, 1.27, 1.43, 0.02, 0.22, 0.24), capBulge: 0.03 },
  ];
  b.add(new THREE.Mesh(buildLoftedSolid(cowlStations), paintMat));
  // Tinted instrument meter visor
  const meterVisor = add(new THREE.CylinderGeometry(0.14, 0.18, 0.1, 12, 1, false, -0.7, 1.4), visorMat, 0, 1.45, -0.74, b);
  meterVisor.rotation.x = 0.55;
  // Chrome headlight bezel + inner dark housing + glowing lens + beam
  const hlBezel = add(new THREE.TorusGeometry(0.132, 0.024, 8, 18), chromeMat, 0, 1.35, -0.96, b);
  hlBezel.rotation.x = 0.08;
  add(cyl(0.12, 0.12, 0.05, 14), darkMat, 0, 1.35, -0.94, b).rotation.x = Math.PI / 2;
  add(cyl(0.105, 0.105, 0.06, 14), nightMats.headlight, 0, 1.35, -0.955, b).rotation.x = Math.PI / 2;
  const beam = new THREE.Mesh(new THREE.ConeGeometry(1.6, 6.8, 12, 1, true), nightMats.headlightBeam);
  beam.rotation.x = -Math.PI / 2 + 0.12;
  beam.position.set(0, 0.92, -4.3);
  b.add(beam);

  // Handlebar rubber grips, brake levers & curved chrome mirror stalks
  for (const sx of [-1, 1]) {
    add(cyl(0.038, 0.038, 0.24, 10), darkMat, sx * 0.36, 1.37, -0.71, b).rotation.z = Math.PI / 2;
    rod(V(sx * 0.26, 1.35, -0.74), V(sx * 0.44, 1.34, -0.8), 0.014, chromeMat, b); // brake lever

    const stalkCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(sx * 0.34, 1.41, -0.71),
      new THREE.Vector3(sx * 0.41, 1.56, -0.68),
      new THREE.Vector3(sx * 0.46, 1.65, -0.66),
    ]);
    b.add(new THREE.Mesh(new THREE.TubeGeometry(stalkCurve, 8, 0.016, 6, false), chromeMat));
    const mBack = add(sph(0.068, 10, 8), darkMat, sx * 0.46, 1.65, -0.66, b);
    mBack.scale.set(1.3, 0.85, 0.42);
    mBack.rotation.y = sx * 0.22;
  }

  // --- 7. Optional Garage Scooter Accessories (Contoured Windscreen, Tubular Front Rack, Chrome Crash Guard) ---
  const accWindscreen = new THREE.Mesh(
    new THREE.CylinderGeometry(0.3, 0.33, 0.54, 14, 1, true, -0.85, 1.7),
    new THREE.MeshPhysicalMaterial({ color: 0xbae6fd, roughness: 0.08, metalness: 0.15, clearcoat: 1.0, transparent: true, opacity: 0.65, side: THREE.DoubleSide })
  );
  accWindscreen.position.set(0, 1.68, -0.86);
  accWindscreen.rotation.x = -0.22;
  accWindscreen.visible = false;
  b.add(accWindscreen);

  const accCarrier = new THREE.Group();
  const rackCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.22, 1.0, -1.02),
    new THREE.Vector3(-0.23, 0.99, -1.32),
    new THREE.Vector3(0.23, 0.99, -1.32),
    new THREE.Vector3(0.22, 1.0, -1.02),
  ]);
  accCarrier.add(new THREE.Mesh(new THREE.TubeGeometry(rackCurve, 12, 0.022, 6, false), chromeMat));
  const rackRail = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.22, 1.12, -1.05),
    new THREE.Vector3(-0.22, 1.12, -1.3),
    new THREE.Vector3(0.22, 1.12, -1.3),
    new THREE.Vector3(0.22, 1.12, -1.05),
  ]);
  accCarrier.add(new THREE.Mesh(new THREE.TubeGeometry(rackRail, 12, 0.018, 6, false), chromeMat));
  accCarrier.visible = false;
  b.add(accCarrier);

  const accGuard = new THREE.Group();
  for (const sx of [-1, 1]) {
    const gCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(sx * 0.34, 0.58, 0.25),
      new THREE.Vector3(sx * 0.45, 0.66, 0.55),
      new THREE.Vector3(sx * 0.43, 0.72, 0.92),
      new THREE.Vector3(sx * 0.3, 0.72, 1.12),
    ]);
    accGuard.add(new THREE.Mesh(new THREE.TubeGeometry(gCurve, 12, 0.026, 6, false), chromeMat));
  }
  accGuard.visible = false;
  b.add(accGuard);

  // --- 8. Bunji Rider + Sculpted Insulated Delivery Backpack ---
  const torso = add(sph(0.34, 12, 10), jacketMat, 0, 1.56, 0.24, b, 0.04);
  torso.scale.set(1.02, 1.15, 0.92);

  const packGroup = new THREE.Group();
  packGroup.position.set(0, 1.66, 0.68);
  b.add(packGroup);
  const packStations = [
    { z: -0.22, ring: roundedRectRing(0.28, -0.32, 0.3, 0.03, 0.14, 0.16), capBulge: 0.03 },
    { z: 0.0,   ring: roundedRectRing(0.31, -0.33, 0.32, 0.04, 0.12, 0.14) },
    { z: 0.22,  ring: roundedRectRing(0.28, -0.32, 0.3, 0.03, 0.14, 0.16), capBulge: 0.03 },
  ];
  packGroup.add(new THREE.Mesh(buildLoftedSolid(packStations), bagMat));
  // Contoured thermal top lid + reflective accent band + rounded side pockets + shoulder straps
  const lidStations = [
    { z: -0.24, ring: roundedRectRing(0.29, 0.22, 0.36, 0.03, 0.14, 0.2), capBulge: 0.02 },
    { z: 0.0,   ring: roundedRectRing(0.32, 0.22, 0.38, 0.035, 0.12, 0.18) },
    { z: 0.24,  ring: roundedRectRing(0.29, 0.22, 0.36, 0.03, 0.14, 0.2), capBulge: 0.02 },
  ];
  packGroup.add(new THREE.Mesh(buildLoftedSolid(lidStations), bagMat));
  const stripeStations = [
    { z: -0.23, ring: roundedRectRing(0.3, 0.11, 0.2, 0.01, 0.1, 0.1) },
    { z: 0.0,   ring: roundedRectRing(0.325, 0.11, 0.2, 0.01, 0.1, 0.1) },
    { z: 0.23,  ring: roundedRectRing(0.3, 0.11, 0.2, 0.01, 0.1, 0.1) },
  ];
  packGroup.add(new THREE.Mesh(buildLoftedSolid(stripeStations), bagAccentMat));
  for (const sx of [-1, 1]) {
    const pock = add(new THREE.CapsuleGeometry(0.08, 0.2, 4, 8), bagAccentMat, sx * 0.31, -0.06, 0, packGroup);
    pock.scale.set(0.65, 1, 1.35);
    const sCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(sx * 0.18, 0.26, -0.22),
      new THREE.Vector3(sx * 0.23, 0.14, -0.42),
      new THREE.Vector3(sx * 0.2, -0.24, -0.44),
    ]);
    packGroup.add(new THREE.Mesh(new THREE.TubeGeometry(sCurve, 10, 0.036, 6, false), bagStrapMat));
  }
  const twinkyBadge = new THREE.Mesh(
    new THREE.PlaneGeometry(0.44, 0.15),
    new THREE.MeshBasicMaterial({
      map: canvasTex(128, 44, (ctx, w, h) => {
        ctx.fillStyle = '#1d1b26';
        ctx.fillRect(0, 0, w, h);
        ctx.fillStyle = '#ffd23f';
        ctx.font = 'bold 24px Trebuchet MS, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('TWINKY', w / 2, h / 2 + 1);
      }),
    })
  );
  twinkyBadge.position.set(0, -0.05, 0.255);
  packGroup.add(twinkyBadge);

  // Bunny head, tail, helmet, curved visor, racing stripe & floppy ears
  add(cyl(0.12, 0.12, 0.02, 10), 0xffffff, 0, 1.5, 0.98, b).rotation.x = Math.PI / 2;
  add(sph(0.3), W, 0, 2.07, 0.02, b, 0.045);
  for (const x of [-0.11, 0.11]) add(sph(0.045, 8, 6), 0x111111, x, 2.1, -0.27, b);
  add(sph(0.04, 8, 6), 0xff8fa3, 0, 2.03, -0.3, b);
  for (const x of [-0.17, 0.17]) add(sph(0.06, 8, 6), 0xffb3c1, x, 2.0, -0.25, b);

  const hel = new THREE.Mesh(
    new THREE.SphereGeometry(0.35, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.56),
    helmetMat
  );
  hel.position.set(0, 2.1, 0.03);
  b.add(hel);
  const helStripe = new THREE.Mesh(
    new THREE.CylinderGeometry(0.355, 0.355, 0.09, 14, 1, false, -Math.PI * 0.55, Math.PI * 1.1),
    helmetStripeMat
  );
  helStripe.rotation.z = Math.PI / 2;
  helStripe.rotation.y = Math.PI / 2;
  helStripe.position.set(0, 2.1, 0.03);
  helStripe.visible = false;
  b.add(helStripe);

  const visor = new THREE.Mesh(
    new THREE.CylinderGeometry(0.35, 0.36, 0.12, 14, 1, false, -0.8, 1.6),
    visorMat
  );
  visor.position.set(0, 2.13, 0.01);
  visor.rotation.y = Math.PI;
  b.add(visor);

  const ears = [];
  for (const s of [-1, 1]) {
    const piv = new THREE.Group();
    piv.position.set(s * 0.13, 2.36, 0.05);
    piv.rotation.x = 0.55;
    b.add(piv);
    add(new THREE.CapsuleGeometry(0.1, 0.5, 4, 8), W, 0, 0.35, 0, piv, 0.07);
    const low = new THREE.Group();
    low.position.y = 0.7;
    piv.add(low);
    add(new THREE.CapsuleGeometry(0.09, 0.4, 4, 8), 0xffd9e0, 0, 0.25, 0, low, 0.07);
    ears.push(low);
  }
  for (const s of [-1, 1]) {
    rod(V(s * 0.3, 1.62, 0.15), V(s * 0.38, 1.38, -0.71), 0.088, W, b);
    rod(V(s * 0.18, 1.2, 0.3), V(s * 0.25, 0.62, -0.26), 0.098, W, b);
    const shoe = add(new THREE.CapsuleGeometry(0.075, 0.18, 4, 8), K, s * 0.25, 0.57, -0.32, b);
    shoe.rotation.x = Math.PI / 2;
  }

  function applyCosmetics(equipped) {
    const p = COSMETICS.paint.find(x => x.id === equipped?.paint) || COSMETICS.paint[0];
    paintMat.color.setHex(p.color);
    trimMat.color.setHex(p.trim);

    const h = COSMETICS.helmet.find(x => x.id === equipped?.helmet) || COSMETICS.helmet[0];
    helmetMat.color.setHex(h.shell);
    visorMat.color.setHex(h.visor);
    if (h.stripe != null) {
      helStripe.visible = true;
      helmetStripeMat.color.setHex(h.stripe);
    } else {
      helStripe.visible = false;
    }

    const bp = COSMETICS.backpack.find(x => x.id === equipped?.backpack) || COSMETICS.backpack[0];
    bagMat.color.setHex(bp.body);
    bagAccentMat.color.setHex(bp.accent);
    bagStrapMat.color.setHex(bp.strap);

    const dec = COSMETICS.decal.find(x => x.id === equipped?.decal) || COSMETICS.decal[0];
    if (dec.color != null) {
      decalMat.visible = true;
      decalMat.color.setHex(dec.color);
    } else {
      decalMat.visible = false;
    }

    const out = COSMETICS.outfit.find(x => x.id === equipped?.outfit) || COSMETICS.outfit[0];
    jacketMat.color.setHex(out.color);

    const acc = COSMETICS.accessory.find(x => x.id === equipped?.accessory) || COSMETICS.accessory[0];
    accWindscreen.visible = acc.type === 'windscreen';
    accCarrier.visible = acc.type === 'carrier';
    accGuard.visible = acc.type === 'guard';
  }

  shadows(g, false);
  return { g, body: b, wheels, frontFork, ears, applyCosmetics };
}
