import * as THREE from 'three';
import { box, add, cyl, sph, rod, toon, shadows, canvasTex, V, nightMats } from './materials.js';
import { makeRadialWheel, buildLoftedSolid, buildCurvedSurface, buildSculptedCar, makeVehicleMaterials } from './vehicleGeo.js';

function roundedRing(hw, yBot, yTop, crown = 0.04, botBevel = 0.1, topBevel = 0.14) {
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

export function makeWheel(r = 0.34, w = 0.22, rimCol = 0xd6dce5, steer = false) {
  return makeRadialWheel(r, w, rimCol, steer, 5);
}

function addHeadlightBeams(g, xs, y, z, scale = 1) {
  for (const x of xs) {
    const beam = new THREE.Mesh(new THREE.ConeGeometry(1.1 * scale, 5.2 * scale, 10, 1, true), nightMats.headlightBeam);
    beam.rotation.x = -Math.PI / 2 + 0.1;
    beam.position.set(x, y - 0.18 * scale, z - 2.6 * scale);
    g.add(beam);
  }
}

const plateTex = canvasTex(128, 32, (g, w, h) => {
  g.fillStyle = '#f8f9fa';
  g.fillRect(0, 0, w, h);
  g.strokeStyle = '#111827';
  g.lineWidth = 3;
  g.strokeRect(2, 2, w - 4, h - 4);
  g.fillStyle = '#111827';
  g.font = 'bold 18px Arial, sans-serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText('KL 07 BR', w / 2, h / 2 + 1);
});

const busSign = (title, sub, bg, fg, accent) =>
  nightMats.makeSignMat(canvasTex(256, 48, (g, w, h) => {
    g.fillStyle = bg;
    g.fillRect(0, 0, w, h);
    g.fillStyle = accent;
    g.fillRect(0, 0, w, 7);
    g.fillStyle = fg;
    g.font = 'bold 24px Arial, sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(title, w / 2, sub ? 21 : 26, w - 16);
    if (sub) {
      g.font = 'bold 12px Arial, sans-serif';
      g.fillStyle = accent;
      g.fillText(sub, w / 2, 39, w - 16);
    }
  }));

/** Articulated stylized rider for traffic scooters and motorcycles (no rectangular box torsos). */
function makeSeatedRider({ jacketCol = 0x2a6fdb, helmetCol = 0x1e293b, lean = 0.08, gripY = 1.15, gripZ = -0.5, footY = 0.48, footZ = -0.24, straddleX = 0.2 }) {
  const rg = new THREE.Group();
  const cloth = toon(jacketCol, { roughness: 0.72 });
  const pants = toon(0x232730, { roughness: 0.78 });
  const skin = toon(0xd99b72, { roughness: 0.65 });
  const helmet = new THREE.MeshPhysicalMaterial({ color: helmetCol, roughness: 0.24, metalness: 0.16, clearcoat: 0.8 });
  const visor = toon(0x16202a, { roughness: 0.1, metalness: 0.4 });

  // Sculpted torso tilted forward naturally
  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.16, 0.26, 6, 10), cloth);
  torso.scale.set(1.12, 1, 0.78);
  torso.position.set(0, 1.16, 0.16);
  torso.rotation.x = lean;
  rg.add(torso);

  // Backpack strap accent / shoulder pads
  const shY = 1.32;
  const shZ = 0.16 - Math.sin(lean) * 0.14;
  // Helmeted head + visor
  const head = add(sph(0.165, 12, 10), helmet, 0, 1.54 - Math.sin(lean) * 0.1, shZ - 0.03, rg);
  head.scale.set(0.95, 1.02, 1.05);
  const vMesh = add(new THREE.CylinderGeometry(0.168, 0.17, 0.09, 12, 1, false, -0.7, 1.4), visor, 0, head.position.y + 0.01, head.position.z - 0.01, rg);
  vMesh.rotation.y = Math.PI;

  for (const sx of [-1, 1]) {
    // Arm reaching cleanly to handlebar grip
    rod(V(sx * 0.17, shY, shZ), V(sx * 0.29, gripY, gripZ), 0.048, cloth, rg);
    add(sph(0.045, 6, 6), skin, sx * 0.29, gripY, gripZ, rg);
    // Thigh & lower leg reaching footboard/footpeg
    rod(V(sx * 0.11, 0.92, 0.24), V(sx * straddleX, 0.74, -0.05), 0.058, pants, rg);
    rod(V(sx * straddleX, 0.74, -0.05), V(sx * straddleX, footY + 0.04, footZ), 0.05, pants, rg);
    const shoe = add(new THREE.CapsuleGeometry(0.042, 0.11, 4, 6), toon(0x14161b), sx * straddleX, footY, footZ - 0.04, rg);
    shoe.rotation.x = Math.PI / 2;
  }
  return rg;
}

/* ================= 10 MINIATURE SCULPTED KERALA CARS ================= */

// 1. Swift-style: compact curvy hatchback, rounded nose, sloping rear hatch
export function makeSwift(colorHex = 0xd62828) {
  return shadows(buildSculptedCar({
    colorHex,
    frontWheelZ: -1.04,
    rearWheelZ: 1.04,
    wheelY: 0.31,
    wheelR: 0.31,
    wheelW: 0.2,
    trackHalfX: 0.81,
    dualToneRoof: 0x1e242d,
    roofSpan: [-0.36, 0.96],
    rearSpoiler: true,
    headY: 0.68,
    tailY: 0.86,
    grilleH: 0.24,
    plateTex,
    keyframes: [
      { z: -1.82, wLow: 0.68, wWaist: 0.68, wRoof: 0.56, yBot: 0.26, yMid: 0.6,  yWaist: 0.76, yRoof: 0.78, crown: 0.03, tuck: 0.9 },
      { z: -1.56, wLow: 0.83, wWaist: 0.84, wRoof: 0.74, yBot: 0.24, yMid: 0.72, yWaist: 0.9,  yRoof: 0.93, crown: 0.04, tuck: 0.94 },
      { z: -0.96, wLow: 0.87, wWaist: 0.88, wRoof: 0.75, yBot: 0.24, yMid: 0.78, yWaist: 0.98, yRoof: 1.0,  crown: 0.04, tuck: 0.96 },
      { z: -0.34, wLow: 0.86, wWaist: 0.87, wRoof: 0.67, yBot: 0.24, yMid: 0.78, yWaist: 1.01, yRoof: 1.46, crown: 0.05, tuck: 0.95 },
      { z: 0.42,  wLow: 0.86, wWaist: 0.87, wRoof: 0.66, yBot: 0.24, yMid: 0.78, yWaist: 1.03, yRoof: 1.48, crown: 0.05, tuck: 0.95 },
      { z: 1.04,  wLow: 0.87, wWaist: 0.88, wRoof: 0.65, yBot: 0.24, yMid: 0.79, yWaist: 1.06, yRoof: 1.44, crown: 0.04, tuck: 0.95 },
      { z: 1.54,  wLow: 0.83, wWaist: 0.83, wRoof: 0.68, yBot: 0.27, yMid: 0.76, yWaist: 0.98, yRoof: 1.02, crown: 0.04, tuck: 0.93 },
      { z: 1.74,  wLow: 0.7,  wWaist: 0.7,  wRoof: 0.58, yBot: 0.29, yMid: 0.68, yWaist: 0.86, yRoof: 0.89, crown: 0.03, tuck: 0.9 },
    ],
    ws: { yBot: 1.0, yTop: 1.44, zBot: -0.95, zTop: -0.36, wBot: 0.71, wTop: 0.61 },
    rg: { yBot: 1.03, yTop: 1.42, zBot: 1.53, zTop: 1.05, wBot: 0.65, wTop: 0.59 },
    sideWin: { zs: [-0.82, -0.34, 0.35, 0.98, 1.38], pillars: [0.22] },
  }));
}

// 2. WagonR-style: tall-boy city hatchback, compact short bonnet & upright airy greenhouse
export function makeWagonR(colorHex = 0xf4f5f7) {
  return shadows(buildSculptedCar({
    colorHex,
    frontWheelZ: -1.0,
    rearWheelZ: 1.0,
    wheelY: 0.3,
    wheelR: 0.3,
    wheelW: 0.19,
    trackHalfX: 0.78,
    headY: 0.72,
    tailY: 0.9,
    grilleH: 0.2,
    plateTex,
    keyframes: [
      { z: -1.68, wLow: 0.68, wWaist: 0.68, wRoof: 0.58, yBot: 0.26, yMid: 0.62, yWaist: 0.84, yRoof: 0.87, crown: 0.03, tuck: 0.9 },
      { z: -1.36, wLow: 0.8,  wWaist: 0.81, wRoof: 0.72, yBot: 0.24, yMid: 0.74, yWaist: 0.98, yRoof: 1.02, crown: 0.04, tuck: 0.94 },
      { z: -1.02, wLow: 0.82, wWaist: 0.82, wRoof: 0.73, yBot: 0.24, yMid: 0.76, yWaist: 1.04, yRoof: 1.07, crown: 0.04, tuck: 0.95 },
      { z: -0.68, wLow: 0.82, wWaist: 0.82, wRoof: 0.68, yBot: 0.24, yMid: 0.78, yWaist: 1.06, yRoof: 1.66, crown: 0.05, tuck: 0.95 },
      { z: 0.45,  wLow: 0.82, wWaist: 0.82, wRoof: 0.68, yBot: 0.24, yMid: 0.78, yWaist: 1.06, yRoof: 1.67, crown: 0.05, tuck: 0.95 },
      { z: 1.38,  wLow: 0.82, wWaist: 0.81, wRoof: 0.67, yBot: 0.25, yMid: 0.78, yWaist: 1.06, yRoof: 1.64, crown: 0.04, tuck: 0.95 },
      { z: 1.62,  wLow: 0.74, wWaist: 0.74, wRoof: 0.62, yBot: 0.28, yMid: 0.7,  yWaist: 0.98, yRoof: 1.12, crown: 0.03, tuck: 0.9 },
    ],
    ws: { yBot: 1.06, yTop: 1.64, zBot: -1.01, zTop: -0.69, wBot: 0.7, wTop: 0.63 },
    rg: { yBot: 1.08, yTop: 1.62, zBot: 1.56, zTop: 1.38, wBot: 0.65, wTop: 0.61 },
    sideWin: { zs: [-0.9, -0.66, 0.25, 1.08, 1.34], pillars: [0.16, 1.02] },
  }));
}

// 3. Dzire-style: compact 3-box sedan with extended rounded boot decklid
export function makeDzire(colorHex = 0xb8c2cc) {
  return shadows(buildSculptedCar({
    colorHex,
    frontWheelZ: -1.14,
    rearWheelZ: 1.22,
    wheelY: 0.31,
    wheelR: 0.31,
    wheelW: 0.2,
    trackHalfX: 0.82,
    headY: 0.68,
    tailY: 0.88,
    grilleH: 0.22,
    plateTex,
    keyframes: [
      { z: -2.02, wLow: 0.68, wWaist: 0.68, wRoof: 0.56, yBot: 0.26, yMid: 0.58, yWaist: 0.74, yRoof: 0.76, crown: 0.03, tuck: 0.9 },
      { z: -1.72, wLow: 0.84, wWaist: 0.85, wRoof: 0.74, yBot: 0.24, yMid: 0.72, yWaist: 0.88, yRoof: 0.91, crown: 0.04, tuck: 0.94 },
      { z: -0.98, wLow: 0.87, wWaist: 0.88, wRoof: 0.75, yBot: 0.24, yMid: 0.78, yWaist: 0.96, yRoof: 0.98, crown: 0.04, tuck: 0.95 },
      { z: -0.4,  wLow: 0.87, wWaist: 0.88, wRoof: 0.67, yBot: 0.24, yMid: 0.78, yWaist: 0.99, yRoof: 1.44, crown: 0.05, tuck: 0.95 },
      { z: 0.62,  wLow: 0.87, wWaist: 0.88, wRoof: 0.67, yBot: 0.24, yMid: 0.78, yWaist: 1.0,  yRoof: 1.44, crown: 0.05, tuck: 0.95 },
      { z: 1.26,  wLow: 0.87, wWaist: 0.86, wRoof: 0.74, yBot: 0.25, yMid: 0.78, yWaist: 0.98, yRoof: 1.02, crown: 0.04, tuck: 0.94 },
      { z: 1.92,  wLow: 0.8,  wWaist: 0.8,  wRoof: 0.68, yBot: 0.28, yMid: 0.74, yWaist: 0.94, yRoof: 0.96, crown: 0.03, tuck: 0.92 },
      { z: 2.02,  wLow: 0.68, wWaist: 0.68, wRoof: 0.58, yBot: 0.3,  yMid: 0.66, yWaist: 0.84, yRoof: 0.87, crown: 0.02, tuck: 0.9 },
    ],
    ws: { yBot: 0.98, yTop: 1.43, zBot: -0.97, zTop: -0.41, wBot: 0.71, wTop: 0.62 },
    rg: { yBot: 1.0, yTop: 1.43, zBot: 1.25, zTop: 0.64, wBot: 0.69, wTop: 0.62 },
    sideWin: { zs: [-0.82, -0.38, 0.22, 0.64, 1.06], pillars: [0.16] },
  }));
}

// 4. Grand i10 Nios-style: compact urban hatchback with swept nose
export function makeNios(colorHex = 0x0ea5e9) {
  return shadows(buildSculptedCar({
    colorHex,
    frontWheelZ: -0.99,
    rearWheelZ: 1.01,
    wheelY: 0.3,
    wheelR: 0.3,
    wheelW: 0.19,
    trackHalfX: 0.8,
    headY: 0.66,
    tailY: 0.84,
    grilleH: 0.24,
    plateTex,
    keyframes: [
      { z: -1.76, wLow: 0.66, wWaist: 0.66, wRoof: 0.54, yBot: 0.25, yMid: 0.58, yWaist: 0.72, yRoof: 0.75, crown: 0.03, tuck: 0.9 },
      { z: -1.46, wLow: 0.81, wWaist: 0.82, wRoof: 0.72, yBot: 0.23, yMid: 0.7,  yWaist: 0.88, yRoof: 0.91, crown: 0.04, tuck: 0.94 },
      { z: -0.88, wLow: 0.85, wWaist: 0.85, wRoof: 0.73, yBot: 0.23, yMid: 0.75, yWaist: 0.97, yRoof: 0.99, crown: 0.04, tuck: 0.95 },
      { z: -0.26, wLow: 0.85, wWaist: 0.85, wRoof: 0.66, yBot: 0.23, yMid: 0.75, yWaist: 0.99, yRoof: 1.45, crown: 0.05, tuck: 0.95 },
      { z: 0.56,  wLow: 0.85, wWaist: 0.85, wRoof: 0.65, yBot: 0.23, yMid: 0.76, yWaist: 1.01, yRoof: 1.45, crown: 0.05, tuck: 0.95 },
      { z: 1.06,  wLow: 0.85, wWaist: 0.85, wRoof: 0.64, yBot: 0.24, yMid: 0.76, yWaist: 1.02, yRoof: 1.42, crown: 0.04, tuck: 0.95 },
      { z: 1.54,  wLow: 0.79, wWaist: 0.79, wRoof: 0.65, yBot: 0.27, yMid: 0.72, yWaist: 0.94, yRoof: 0.98, crown: 0.03, tuck: 0.92 },
      { z: 1.66,  wLow: 0.68, wWaist: 0.68, wRoof: 0.56, yBot: 0.29, yMid: 0.66, yWaist: 0.84, yRoof: 0.88, crown: 0.02, tuck: 0.9 },
    ],
    ws: { yBot: 0.99, yTop: 1.43, zBot: -0.87, zTop: -0.27, wBot: 0.69, wTop: 0.61 },
    rg: { yBot: 0.97, yTop: 1.41, zBot: 1.52, zTop: 1.07, wBot: 0.63, wTop: 0.59 },
    sideWin: { zs: [-0.74, -0.26, 0.36, 0.98, 1.38], pillars: [0.3] },
  }));
}

// 5. i20-style: wider, sleeker sporty hatchback
export function makeI20(colorHex = 0x2563eb) {
  return shadows(buildSculptedCar({
    colorHex,
    frontWheelZ: -1.1,
    rearWheelZ: 1.14,
    wheelY: 0.32,
    wheelR: 0.32,
    wheelW: 0.21,
    trackHalfX: 0.84,
    rearSpoiler: true,
    headY: 0.64,
    tailY: 0.84,
    grilleH: 0.22,
    plateTex,
    keyframes: [
      { z: -1.98, wLow: 0.7,  wWaist: 0.7,  wRoof: 0.58, yBot: 0.24, yMid: 0.6,  yWaist: 0.72, yRoof: 0.74, crown: 0.03, tuck: 0.9 },
      { z: -1.66, wLow: 0.86, wWaist: 0.87, wRoof: 0.76, yBot: 0.22, yMid: 0.72, yWaist: 0.86, yRoof: 0.89, crown: 0.04, tuck: 0.94 },
      { z: -0.92, wLow: 0.89, wWaist: 0.89, wRoof: 0.76, yBot: 0.22, yMid: 0.76, yWaist: 0.94, yRoof: 0.96, crown: 0.04, tuck: 0.95 },
      { z: -0.24, wLow: 0.89, wWaist: 0.89, wRoof: 0.68, yBot: 0.22, yMid: 0.76, yWaist: 0.96, yRoof: 1.4,  crown: 0.05, tuck: 0.95 },
      { z: 0.58,  wLow: 0.89, wWaist: 0.89, wRoof: 0.67, yBot: 0.22, yMid: 0.78, yWaist: 0.99, yRoof: 1.41, crown: 0.05, tuck: 0.95 },
      { z: 1.12,  wLow: 0.89, wWaist: 0.89, wRoof: 0.66, yBot: 0.23, yMid: 0.79, yWaist: 1.02, yRoof: 1.38, crown: 0.04, tuck: 0.95 },
      { z: 1.68,  wLow: 0.84, wWaist: 0.84, wRoof: 0.68, yBot: 0.26, yMid: 0.74, yWaist: 0.96, yRoof: 1.0,  crown: 0.03, tuck: 0.93 },
      { z: 1.84,  wLow: 0.7,  wWaist: 0.7,  wRoof: 0.58, yBot: 0.28, yMid: 0.68, yWaist: 0.86, yRoof: 0.89, crown: 0.02, tuck: 0.9 },
    ],
    ws: { yBot: 0.96, yTop: 1.39, zBot: -0.91, zTop: -0.25, wBot: 0.72, wTop: 0.62 },
    rg: { yBot: 0.99, yTop: 1.37, zBot: 1.66, zTop: 1.13, wBot: 0.66, wTop: 0.6 },
    sideWin: { zs: [-0.76, -0.24, 0.38, 1.04, 1.48], pillars: [0.34] },
  }));
}

// 6. Creta-style: mid-size SUV with muscular bonnet, black cladding, flared arches & roof rails
export function makeCreta(colorHex = 0x334155) {
  return shadows(buildSculptedCar({
    colorHex,
    frontWheelZ: -1.22,
    rearWheelZ: 1.18,
    wheelY: 0.37,
    wheelR: 0.37,
    wheelW: 0.23,
    trackHalfX: 0.88,
    cladding: true,
    roofRails: true,
    roofSpan: [-0.46, 1.42],
    rearSpoiler: true,
    headY: 0.84,
    tailY: 1.06,
    grilleH: 0.32,
    plateTex,
    keyframes: [
      { z: -2.08, wLow: 0.76, wWaist: 0.78, wRoof: 0.66, yBot: 0.34, yMid: 0.74, yWaist: 0.94, yRoof: 0.97, crown: 0.04, tuck: 0.92 },
      { z: -1.8,  wLow: 0.91, wWaist: 0.92, wRoof: 0.82, yBot: 0.32, yMid: 0.86, yWaist: 1.1,  yRoof: 1.13, crown: 0.05, tuck: 0.95 },
      { z: -1.06, wLow: 0.93, wWaist: 0.93, wRoof: 0.82, yBot: 0.32, yMid: 0.9,  yWaist: 1.18, yRoof: 1.2,  crown: 0.05, tuck: 0.96 },
      { z: -0.48, wLow: 0.93, wWaist: 0.93, wRoof: 0.74, yBot: 0.32, yMid: 0.92, yWaist: 1.2,  yRoof: 1.76, crown: 0.05, tuck: 0.96 },
      { z: 0.56,  wLow: 0.93, wWaist: 0.93, wRoof: 0.74, yBot: 0.32, yMid: 0.92, yWaist: 1.22, yRoof: 1.77, crown: 0.05, tuck: 0.96 },
      { z: 1.44,  wLow: 0.93, wWaist: 0.93, wRoof: 0.73, yBot: 0.33, yMid: 0.92, yWaist: 1.22, yRoof: 1.73, crown: 0.04, tuck: 0.96 },
      { z: 1.88,  wLow: 0.88, wWaist: 0.88, wRoof: 0.74, yBot: 0.35, yMid: 0.86, yWaist: 1.14, yRoof: 1.18, crown: 0.03, tuck: 0.93 },
      { z: 1.96,  wLow: 0.76, wWaist: 0.76, wRoof: 0.64, yBot: 0.37, yMid: 0.76, yWaist: 1.0,  yRoof: 1.04, crown: 0.02, tuck: 0.9 },
    ],
    ws: { yBot: 1.2, yTop: 1.74, zBot: -1.04, zTop: -0.49, wBot: 0.78, wTop: 0.69 },
    rg: { yBot: 1.18, yTop: 1.71, zBot: 1.85, zTop: 1.45, wBot: 0.71, wTop: 0.67 },
    sideWin: { zs: [-0.92, -0.46, 0.35, 1.08, 1.66], pillars: [0.22, 1.08] },
  }));
}

// 7. Nexon-style: sculpted coupe-SUV with dual-tone contrast roof
export function makeNexon(colorHex = 0x0f766e) {
  return shadows(buildSculptedCar({
    colorHex,
    frontWheelZ: -1.14,
    rearWheelZ: 1.13,
    wheelY: 0.36,
    wheelR: 0.36,
    wheelW: 0.22,
    trackHalfX: 0.86,
    cladding: true,
    dualToneRoof: 0xf8fafc,
    roofSpan: [-0.38, 1.05],
    rearSpoiler: true,
    headY: 0.82,
    tailY: 1.04,
    grilleH: 0.24,
    plateTex,
    keyframes: [
      { z: -1.98, wLow: 0.72, wWaist: 0.74, wRoof: 0.62, yBot: 0.32, yMid: 0.7,  yWaist: 0.9,  yRoof: 0.93, crown: 0.04, tuck: 0.91 },
      { z: -1.7,  wLow: 0.88, wWaist: 0.89, wRoof: 0.78, yBot: 0.3,  yMid: 0.82, yWaist: 1.06, yRoof: 1.09, crown: 0.05, tuck: 0.94 },
      { z: -0.98, wLow: 0.91, wWaist: 0.91, wRoof: 0.79, yBot: 0.3,  yMid: 0.88, yWaist: 1.14, yRoof: 1.16, crown: 0.05, tuck: 0.96 },
      { z: -0.36, wLow: 0.91, wWaist: 0.91, wRoof: 0.71, yBot: 0.3,  yMid: 0.88, yWaist: 1.16, yRoof: 1.68, crown: 0.05, tuck: 0.96 },
      { z: 0.54,  wLow: 0.91, wWaist: 0.91, wRoof: 0.7,  yBot: 0.3,  yMid: 0.88, yWaist: 1.18, yRoof: 1.67, crown: 0.05, tuck: 0.96 },
      { z: 1.08,  wLow: 0.91, wWaist: 0.91, wRoof: 0.68, yBot: 0.31, yMid: 0.88, yWaist: 1.2,  yRoof: 1.63, crown: 0.04, tuck: 0.96 },
      { z: 1.72,  wLow: 0.85, wWaist: 0.85, wRoof: 0.7,  yBot: 0.34, yMid: 0.82, yWaist: 1.12, yRoof: 1.16, crown: 0.03, tuck: 0.92 },
      { z: 1.86,  wLow: 0.72, wWaist: 0.72, wRoof: 0.6,  yBot: 0.36, yMid: 0.74, yWaist: 0.96, yRoof: 1.0,  crown: 0.02, tuck: 0.9 },
    ],
    ws: { yBot: 1.16, yTop: 1.66, zBot: -0.96, zTop: -0.37, wBot: 0.75, wTop: 0.66 },
    rg: { yBot: 1.15, yTop: 1.61, zBot: 1.69, zTop: 1.09, wBot: 0.68, wTop: 0.63 },
    sideWin: { zs: [-0.82, -0.34, 0.32, 1.02, 1.52], pillars: [0.24] },
  }));
}

// 8. Punch-style: upright compact micro-SUV with chunky cladding & roof rails
export function makePunch(colorHex = 0xf59e0b) {
  return shadows(buildSculptedCar({
    colorHex,
    frontWheelZ: -1.07,
    rearWheelZ: 1.03,
    wheelY: 0.35,
    wheelR: 0.35,
    wheelW: 0.21,
    trackHalfX: 0.83,
    cladding: true,
    roofRails: true,
    roofSpan: [-0.5, 1.36],
    headY: 0.8,
    tailY: 1.0,
    grilleH: 0.24,
    plateTex,
    keyframes: [
      { z: -1.82, wLow: 0.72, wWaist: 0.74, wRoof: 0.62, yBot: 0.32, yMid: 0.72, yWaist: 0.9,  yRoof: 0.93, crown: 0.03, tuck: 0.91 },
      { z: -1.58, wLow: 0.86, wWaist: 0.86, wRoof: 0.76, yBot: 0.3,  yMid: 0.82, yWaist: 1.06, yRoof: 1.09, crown: 0.04, tuck: 0.95 },
      { z: -0.96, wLow: 0.88, wWaist: 0.88, wRoof: 0.77, yBot: 0.3,  yMid: 0.86, yWaist: 1.12, yRoof: 1.14, crown: 0.04, tuck: 0.95 },
      { z: -0.52, wLow: 0.88, wWaist: 0.88, wRoof: 0.71, yBot: 0.3,  yMid: 0.86, yWaist: 1.14, yRoof: 1.66, crown: 0.05, tuck: 0.95 },
      { z: 0.55,  wLow: 0.88, wWaist: 0.88, wRoof: 0.71, yBot: 0.3,  yMid: 0.86, yWaist: 1.15, yRoof: 1.67, crown: 0.05, tuck: 0.95 },
      { z: 1.36,  wLow: 0.88, wWaist: 0.88, wRoof: 0.7,  yBot: 0.31, yMid: 0.86, yWaist: 1.15, yRoof: 1.63, crown: 0.04, tuck: 0.95 },
      { z: 1.68,  wLow: 0.8,  wWaist: 0.8,  wRoof: 0.66, yBot: 0.34, yMid: 0.78, yWaist: 1.06, yRoof: 1.1,  crown: 0.03, tuck: 0.92 },
    ],
    ws: { yBot: 1.14, yTop: 1.64, zBot: -0.95, zTop: -0.53, wBot: 0.73, wTop: 0.66 },
    rg: { yBot: 1.08, yTop: 1.61, zBot: 1.65, zTop: 1.37, wBot: 0.65, wTop: 0.63 },
    sideWin: { zs: [-0.82, -0.5, 0.32, 1.02, 1.42], pillars: [0.24, 1.02] },
  }));
}

// 9. Mahindra Thar-style: iconic rugged off-roader, high clearance, vertical 7-slot grille, chunky wheels, rear spare wheel
export function makeThar(colorHex = 0x991b1b) {
  const g = buildSculptedCar({
    colorHex,
    frontWheelZ: -1.05,
    rearWheelZ: 1.02,
    wheelY: 0.42,
    wheelR: 0.42,
    wheelW: 0.27,
    archR: 0.5,
    trackHalfX: 0.93,
    rimCol: 0x334155,
    cladding: true,
    dualToneRoof: 0x18181b,
    roofSpan: [-0.74, 1.62],
    uprightFront: true,
    headZOff: 0.005,
    wsCurve: 0.015,
    headY: 0.96,
    tailY: 1.05,
    grilleH: 0.38,
    plateTex,
    keyframes: [
      { z: -1.92, wLow: 0.84, wWaist: 0.85, wRoof: 0.78, yBot: 0.44, yMid: 0.94, yWaist: 1.14, yRoof: 1.17, crown: 0.03, tuck: 0.94 },
      { z: -1.04, wLow: 0.91, wWaist: 0.91, wRoof: 0.82, yBot: 0.44, yMid: 0.98, yWaist: 1.18, yRoof: 1.2,  crown: 0.04, tuck: 0.95 },
      { z: -0.76, wLow: 0.91, wWaist: 0.91, wRoof: 0.77, yBot: 0.44, yMid: 1.0,  yWaist: 1.2,  yRoof: 1.85, crown: 0.04, tuck: 0.95 },
      { z: 0.5,   wLow: 0.91, wWaist: 0.91, wRoof: 0.77, yBot: 0.44, yMid: 1.0,  yWaist: 1.2,  yRoof: 1.86, crown: 0.04, tuck: 0.95 },
      { z: 1.6,   wLow: 0.91, wWaist: 0.91, wRoof: 0.76, yBot: 0.44, yMid: 1.0,  yWaist: 1.2,  yRoof: 1.84, crown: 0.04, tuck: 0.95 },
      { z: 1.72,  wLow: 0.86, wWaist: 0.86, wRoof: 0.74, yBot: 0.46, yMid: 0.96, yWaist: 1.14, yRoof: 1.22, crown: 0.02, tuck: 0.93 },
    ],
    ws: { yBot: 1.2, yTop: 1.83, zBot: -0.96, zTop: -0.76, wBot: 0.78, wTop: 0.72 },
    rg: { yBot: 1.22, yTop: 1.82, zBot: 1.69, zTop: 1.61, wBot: 0.71, wTop: 0.7 },
    sideWin: { zs: [-0.84, -0.7, 0.25, 1.0, 1.54], pillars: [0.22, 1.0] },
  });
  for (let gx = -0.33; gx <= 0.33; gx += 0.11) {
    box(0.042, 0.34, 0.05, 0x334155, gx, 0.94, -1.96, g);
  }
  const spare = makeRadialWheel(0.38, 0.23, 0x334155, false, 5);
  spare.rotation.y = Math.PI / 2;
  spare.position.set(0, 1.08, 1.84);
  g.add(spare);
  return shadows(g);
}

// 10. Innova Crysta-style: long 7-seater MPV with sleek nose and 3-row greenhouse
export function makeInnova(colorHex = 0xe2e8f0) {
  return shadows(buildSculptedCar({
    colorHex,
    frontWheelZ: -1.34,
    rearWheelZ: 1.42,
    wheelY: 0.35,
    wheelR: 0.35,
    wheelW: 0.22,
    trackHalfX: 0.88,
    rearSpoiler: true,
    headY: 0.82,
    tailY: 1.04,
    grilleH: 0.3,
    plateTex,
    keyframes: [
      { z: -2.32, wLow: 0.74, wWaist: 0.76, wRoof: 0.62, yBot: 0.3,  yMid: 0.68, yWaist: 0.86, yRoof: 0.88, crown: 0.03, tuck: 0.91 },
      { z: -2.02, wLow: 0.9,  wWaist: 0.91, wRoof: 0.8,  yBot: 0.28, yMid: 0.8,  yWaist: 1.04, yRoof: 1.07, crown: 0.04, tuck: 0.95 },
      { z: -1.2,  wLow: 0.93, wWaist: 0.93, wRoof: 0.81, yBot: 0.28, yMid: 0.88, yWaist: 1.16, yRoof: 1.18, crown: 0.05, tuck: 0.96 },
      { z: -0.5,  wLow: 0.93, wWaist: 0.93, wRoof: 0.74, yBot: 0.28, yMid: 0.88, yWaist: 1.18, yRoof: 1.78, crown: 0.05, tuck: 0.96 },
      { z: 0.68,  wLow: 0.93, wWaist: 0.93, wRoof: 0.74, yBot: 0.28, yMid: 0.88, yWaist: 1.2,  yRoof: 1.79, crown: 0.05, tuck: 0.96 },
      { z: 1.88,  wLow: 0.92, wWaist: 0.92, wRoof: 0.73, yBot: 0.3,  yMid: 0.88, yWaist: 1.2,  yRoof: 1.74, crown: 0.04, tuck: 0.95 },
      { z: 2.18,  wLow: 0.84, wWaist: 0.84, wRoof: 0.7,  yBot: 0.34, yMid: 0.8,  yWaist: 1.08, yRoof: 1.12, crown: 0.03, tuck: 0.92 },
    ],
    ws: { yBot: 1.18, yTop: 1.76, zBot: -1.18, zTop: -0.52, wBot: 0.77, wTop: 0.69 },
    rg: { yBot: 1.12, yTop: 1.72, zBot: 2.14, zTop: 1.88, wBot: 0.68, wTop: 0.66 },
    sideWin: { zs: [-1.02, -0.48, 0.28, 1.05, 1.82], pillars: [0.18, 1.06] },
  }));
}

/* ================= 3 SCULPTED KERALA PUBLIC BUS VARIANTS ================= */

function buildBusVariant({ upperCol, lowerCol, roofStripeCol, routeTitle, routeSub, routeBg, routeFg, routeAccent, modernAc }) {
  const g = new THREE.Group();
  const trim = toon(0x1f242d, { roughness: 0.78, metalness: 0.08 });
  const chrome = toon(0xdce3ec, { roughness: 0.18, metalness: 0.85 });
  const glass = new THREE.MeshPhysicalMaterial({
    color: 0x16293a,
    roughness: 0.08,
    metalness: 0.22,
    clearcoat: 1.0,
    side: THREE.DoubleSide,
  });

  // Sculpted coach shell with rounded front nose/crown & subtle upper cabin tumblehome (no flat slab box!)
  const coach = buildSculptedCar({
    colorHex: upperCol,
    frontWheelZ: -2.4,
    rearWheelZ: 2.45,
    wheelY: 0.48,
    wheelR: 0.48,
    wheelW: 0.32,
    archR: 0.58,
    trackHalfX: 1.2,
    rimCol: 0xcbd5e1,
    spokeCount: 6,
    dualToneRoof: roofStripeCol,
    roofSpan: [-3.4, 3.65],
    uprightFront: true,
    headZOff: -0.01,
    wsCurve: 0.008,
    headY: 0.98,
    tailY: 1.08,
    grilleH: 0.34,
    plateTex,
    keyframes: [
      { z: -3.88, wLow: 1.18, wWaist: 1.18, wRoof: 1.12, yBot: 0.44, yMid: 1.25, yWaist: 1.66, yRoof: 1.72, crown: 0.05, tuck: 0.95 },
      { z: -3.6,  wLow: 1.27, wWaist: 1.27, wRoof: 1.18, yBot: 0.44, yMid: 1.32, yWaist: 1.8,  yRoof: 3.04, crown: 0.1,  tuck: 0.96 },
      { z: -2.8,  wLow: 1.28, wWaist: 1.28, wRoof: 1.2,  yBot: 0.44, yMid: 1.35, yWaist: 1.82, yRoof: 3.1,  crown: 0.1,  tuck: 0.97 },
      { z: 0.0,   wLow: 1.28, wWaist: 1.28, wRoof: 1.2,  yBot: 0.44, yMid: 1.35, yWaist: 1.82, yRoof: 3.1,  crown: 0.1,  tuck: 0.97 },
      { z: 3.3,   wLow: 1.28, wWaist: 1.28, wRoof: 1.2,  yBot: 0.44, yMid: 1.35, yWaist: 1.82, yRoof: 3.1,  crown: 0.1,  tuck: 0.97 },
      { z: 3.74,  wLow: 1.24, wWaist: 1.24, wRoof: 1.14, yBot: 0.44, yMid: 1.32, yWaist: 1.8,  yRoof: 2.98, crown: 0.08, tuck: 0.95 },
      { z: 3.86,  wLow: 1.14, wWaist: 1.14, wRoof: 1.06, yBot: 0.46, yMid: 1.24, yWaist: 1.72, yRoof: 1.78, crown: 0.05, tuck: 0.93 },
    ],
    ws: { yBot: 1.76, yTop: 2.66, zBot: -3.86, zTop: -3.63, wBot: 1.06, wTop: 1.02 },
    rg: { yBot: 1.8, yTop: 2.74, zBot: 3.84, zTop: 3.72, wBot: 1.04, wTop: 1.0 },
    sideWin: { zs: [-3.1, -2.0, -0.8, 0.4, 1.6, 2.8, 3.4], pillars: [-2.4, -1.35, -0.3, 0.75, 1.8, 2.85] },
  });
  g.add(coach);

  // Lower sculpted painted livery skirt wrapping front nose & sides (recessed cleanly above wheel arches)
  const skirtMat = new THREE.MeshPhysicalMaterial({ color: lowerCol, roughness: 0.34, metalness: 0.16, clearcoat: 0.7 });
  for (const sx of [-1, 1]) {
    for (const [z0, z1] of [[-3.52, -3.02], [-1.75, 1.8], [3.08, 3.56]]) {
      const p = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.86, z1 - z0), skirtMat);
      p.position.set(sx * 1.282, 1.34, (z0 + z1) * 0.5);
      g.add(p);
    }
  }
  // Front colored bumper cowl accent below windshield
  const fLivery = new THREE.Mesh(new THREE.BoxGeometry(2.24, 0.34, 0.04), skirtMat);
  fLivery.position.set(0, 1.48, -3.87);
  g.add(fLivery);

  if (!modernAc) {
    const centerBar = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.96, 0.05), trim);
    centerBar.position.set(0, 2.24, -3.77);
    centerBar.rotation.x = 0.25;
    g.add(centerBar);
  }

  // Front illuminated destination board & side route livery boards
  const signMat = busSign(routeTitle, routeSub, routeBg, routeFg, routeAccent);
  const fBoard = new THREE.Mesh(new THREE.BoxGeometry(1.56, 0.3, 0.08), signMat);
  fBoard.position.set(0, 2.88, -3.65);
  g.add(fBoard);
  for (const s of [-1, 1]) {
    const p = new THREE.Mesh(new THREE.PlaneGeometry(3.45, 0.62), signMat);
    p.position.set(s * 1.298, 1.34, 0.02);
    p.rotation.y = s * Math.PI / 2;
    g.add(p);
  }

  // Rear engine vent louvres & long coach stalk mirrors (`TubeGeometry`)
  box(1.65, 0.56, 0.04, 0x22262e, 0, 1.24, 3.86, g);
  for (const sx of [-1, 1]) {
    const arm = new THREE.CatmullRomCurve3([
      new THREE.Vector3(sx * 1.2, 2.46, -3.45),
      new THREE.Vector3(sx * 1.46, 2.52, -3.72),
      new THREE.Vector3(sx * 1.46, 2.34, -3.76),
    ]);
    g.add(new THREE.Mesh(new THREE.TubeGeometry(arm, 8, 0.024, 6, false), trim));
    const mir = new THREE.Mesh(new THREE.CapsuleGeometry(0.065, 0.24, 4, 8), trim);
    mir.position.set(sx * 1.46, 2.32, -3.77);
    g.add(mir);
  }

  // Sculpted roof AC pod (Swift) or roof luggage/vent racks (Classic/Local)
  if (modernAc) {
    const acPod = new THREE.Mesh(
      buildLoftedSolid([
        { z: -2.1, ring: roundedRing(0.7, 3.12, 3.34, 0.05, 0.2, 0.25), capBulge: 0.12 },
        { z: -1.4, ring: roundedRing(0.84, 3.12, 3.44, 0.06, 0.12, 0.18) },
        { z: 1.2,  ring: roundedRing(0.84, 3.12, 3.44, 0.06, 0.12, 0.18) },
        { z: 1.85, ring: roundedRing(0.68, 3.12, 3.34, 0.05, 0.2, 0.25), capBulge: 0.1 },
      ]),
      toon(0xe2e8f0, { roughness: 0.35 })
    );
    g.add(acPod);
  } else {
    for (const rz of [-1.8, 1.2]) {
      const rCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(-0.75, 3.14, rz - 0.55),
        new THREE.Vector3(-0.75, 3.24, rz + 0.55),
        new THREE.Vector3(0.75, 3.24, rz + 0.55),
        new THREE.Vector3(0.75, 3.14, rz - 0.55),
      ], true);
      g.add(new THREE.Mesh(new THREE.TubeGeometry(rCurve, 14, 0.028, 6, true), chrome));
    }
  }

  return shadows(g);
}

export const makeBusKsrtcClassic = () =>
  buildBusVariant({
    upperCol: 0xf7f2e4,
    lowerCol: 0xc92121,
    roofStripeCol: 0xc92121,
    routeTitle: 'KSRTC  KERALA',
    routeSub: 'ERNAKULAM • FORT KOCHI',
    routeBg: '#c92121',
    routeFg: '#ffffff',
    routeAccent: '#fde68a',
    modernAc: false,
  });

export const makeBusKsrtcSwift = () =>
  buildBusVariant({
    upperCol: 0xf8fafc,
    lowerCol: 0x0284c7,
    roofStripeCol: 0xf97316,
    routeTitle: 'KSRTC  SWIFT',
    routeSub: 'KOCHI METRO FEEDER',
    routeBg: '#0369a1',
    routeFg: '#ffffff',
    routeAccent: '#fbbf24',
    modernAc: true,
  });

export const makeBusLocal = () =>
  buildBusVariant({
    upperCol: 0xfef3c7,
    lowerCol: 0x15803d,
    roofStripeCol: 0x166534,
    routeTitle: 'KOCHI CITY BUS',
    routeSub: 'BROADWAY • EDAPPALLY',
    routeBg: '#166534',
    routeFg: '#ffffff',
    routeAccent: '#fde047',
    modernAc: false,
  });

/* ================= KERALA AUTO-RICKSHAW (BAJAJ RE) ================= */

export function makeAutoRickshaw() {
  const g = new THREE.Group();
  const yellowPaint = new THREE.MeshPhysicalMaterial({ color: 0xf7b801, roughness: 0.28, metalness: 0.16, clearcoat: 0.8 });
  const canopyMat = toon(0x1b1d22, { roughness: 0.85, metalness: 0.04 });
  const trim = toon(0x1f242d, { roughness: 0.78 });
  const chrome = toon(0xdbe2ea, { roughness: 0.2, metalness: 0.82 });
  const glass = new THREE.MeshPhysicalMaterial({ color: 0x8cc9e8, roughness: 0.08, metalness: 0.15, clearcoat: 1.0, transparent: true, opacity: 0.65, side: THREE.DoubleSide });

  // 1. Sculpted rounded front nose apron & passenger lower tub (continuous lofted curves!)
  const frontCowl = new THREE.Mesh(
    buildLoftedSolid([
      { z: -1.3,  ring: roundedRing(0.2,  0.42, 0.72, 0.04, 0.25, 0.25), capBulge: 0.05 },
      { z: -1.1,  ring: roundedRing(0.4,  0.34, 0.94, 0.05, 0.2,  0.22) },
      { z: -0.78, ring: roundedRing(0.56, 0.32, 1.04, 0.04, 0.15, 0.18) },
      { z: -0.48, ring: roundedRing(0.62, 0.32, 1.04, 0.03, 0.12, 0.14) },
      { z: -0.35, ring: roundedRing(0.62, 0.32, 0.44, 0.02, 0.12, 0.12) },
      { z: 0.2,   ring: roundedRing(0.63, 0.32, 0.44, 0.02, 0.12, 0.12) },
    ]),
    yellowPaint
  );
  g.add(frontCowl);

  // Rear passenger compartment tub & rear engine cowl bulge
  const rearTub = new THREE.Mesh(
    buildLoftedSolid([
      { z: 0.18, ring: roundedRing(0.62, 0.34, 0.66, 0.02, 0.12, 0.14) },
      { z: 0.42, ring: roundedRing(0.65, 0.34, 0.86, 0.03, 0.12, 0.14) },
      { z: 0.88, ring: roundedRing(0.65, 0.36, 0.96, 0.04, 0.14, 0.16) },
      { z: 1.12, ring: roundedRing(0.56, 0.42, 0.92, 0.03, 0.18, 0.2), capBulge: 0.04 },
    ]),
    yellowPaint
  );
  g.add(rearTub);

  // Flared black rubber fender arches over the 2 rear wheels + curved front wheel mudguard
  const fMud = new THREE.Mesh(new THREE.CylinderGeometry(0.325, 0.335, 0.2, 16, 1, false, Math.PI * 0.22, Math.PI * 0.72), yellowPaint);
  fMud.rotation.z = Math.PI / 2;
  fMud.position.set(0, 0.28, -0.96);
  g.add(fMud);
  for (const sx of [-1, 1]) {
    const rArch = new THREE.Mesh(new THREE.TorusGeometry(0.34, 0.04, 8, 14, Math.PI), trim);
    rArch.rotation.y = Math.PI / 2;
    rArch.position.set(sx * 0.61, 0.28, 0.78);
    g.add(rArch);
  }

  // Iconic curved black rexine soft-top roof canopy + open passenger sides + curved rear canvas
  const canopySlices = [
    { z: -0.52, pts: [[-0.5, 1.62, -0.52], [-0.3, 1.77, -0.52], [0, 1.81, -0.52], [0.3, 1.77, -0.52], [0.5, 1.62, -0.52]] },
    { z: -0.15, pts: [[-0.6, 1.64, -0.15], [-0.36, 1.86, -0.15], [0, 1.92, -0.15], [0.36, 1.86, -0.15], [0.6, 1.64, -0.15]] },
    { z: 0.55,  pts: [[-0.63, 1.62, 0.55], [-0.38, 1.88, 0.55], [0, 1.94, 0.55], [0.38, 1.88, 0.55], [0.63, 1.62, 0.55]] },
    { z: 1.0,   pts: [[-0.61, 1.56, 1.0],  [-0.36, 1.82, 1.0],  [0, 1.87, 1.0],  [0.36, 1.82, 1.0],  [0.61, 1.56, 1.0]] },
    { z: 1.12,  pts: [[-0.56, 0.94, 1.12], [-0.32, 0.96, 1.12], [0, 0.96, 1.12], [0.32, 0.96, 1.12], [0.56, 0.94, 1.12]] },
  ];
  const canopy = new THREE.Mesh(buildCurvedSurface(canopySlices), new THREE.MeshStandardMaterial({ color: 0x1b1d22, roughness: 0.85, side: THREE.DoubleSide }));
  g.add(canopy);
  // Side canvas curtains framing the rear bench smoothly
  for (const sx of [-1, 1]) {
    const sCur = buildCurvedSurface([
      { z: 0.58, pts: [[sx * 0.62, 0.96, 0.58], [sx * 0.61, 1.62, 0.58]] },
      { z: 1.0,  pts: [[sx * 0.61, 0.96, 1.0],  [sx * 0.59, 1.58, 1.0]] },
      { z: 1.11, pts: [[sx * 0.55, 0.94, 1.11], [sx * 0.54, 1.52, 1.11]] },
    ]);
    g.add(new THREE.Mesh(sCur, new THREE.MeshStandardMaterial({ color: 0x1b1d22, roughness: 0.85, side: THREE.DoubleSide })));
  }

  // Curved panoramic front windshield + tubular A-pillars + interior seat/handlebar
  const wsSlices = [0, 1].map(u => {
    const y = 1.06 + u * 0.56;
    const z = -0.68 + u * 0.16;
    const hw = 0.54 - u * 0.05;
    return { z, pts: [[-hw, y, z + 0.04], [-hw * 0.5, y, z - 0.02], [0, y, z - 0.04], [hw * 0.5, y, z - 0.02], [hw, y, z + 0.04]] };
  });
  g.add(new THREE.Mesh(buildCurvedSurface(wsSlices), glass));
  for (const sx of [-1, 1]) {
    rod(V(sx * 0.54, 1.02, -0.64), V(sx * 0.5, 1.64, -0.49), 0.026, trim, g);
    rod(V(sx * 0.59, 0.92, 0.42), V(sx * 0.6, 1.62, 0.52), 0.022, trim, g); // B-hoop
  }
  // Contoured vinyl bench seat & handlebar inside cabin
  const seatMesh = new THREE.Mesh(
    buildLoftedSolid([
      { z: 0.25, ring: roundedRing(0.5, 0.66, 0.8, 0.02, 0.15, 0.2) },
      { z: 0.6,  ring: roundedRing(0.52, 0.66, 0.82, 0.02, 0.15, 0.2) },
      { z: 0.72, ring: roundedRing(0.5, 0.82, 1.24, 0.02, 0.15, 0.2) },
    ]),
    toon(0x3a2a24, { roughness: 0.75 })
  );
  g.add(seatMesh);
  add(cyl(0.022, 0.022, 0.54, 8), trim, 0, 1.04, -0.58, g).rotation.z = Math.PI / 2;

  // Front chrome bumper bar, central round chrome-bezel headlamp & indicators, taillights & plate
  const fbCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.42, 0.46, -1.16),
    new THREE.Vector3(-0.24, 0.46, -1.32),
    new THREE.Vector3(0.24, 0.46, -1.32),
    new THREE.Vector3(0.42, 0.46, -1.16),
  ]);
  g.add(new THREE.Mesh(new THREE.TubeGeometry(fbCurve, 10, 0.026, 6, false), chrome));
  add(new THREE.TorusGeometry(0.11, 0.02, 8, 16), chrome, 0, 0.8, -1.24, g);
  add(sph(0.095, 10, 8), nightMats.headlight, 0, 0.8, -1.23, g);
  addHeadlightBeams(g, [0], 0.8, -1.24, 0.78);
  for (const sx of [-0.42, 0.42]) {
    add(new THREE.CapsuleGeometry(0.036, 0.09, 4, 6), nightMats.taillight, sx, 0.68, 1.12, g).rotation.z = Math.PI / 2;
  }

  const wf = makeRadialWheel(0.28, 0.15, 0xd6dce5, true, 4);
  wf.position.set(0, 0.28, -0.96);
  const wl = makeRadialWheel(0.28, 0.17, 0xd6dce5, false, 4);
  wl.position.set(-0.62, 0.28, 0.78);
  const wr = makeRadialWheel(0.28, 0.17, 0xd6dce5, false, 4);
  wr.position.set(0.62, 0.28, 0.78);
  g.add(wf, wl, wr);
  return shadows(g);
}

/* ================= TRAFFIC SCOOTERS & MOTORCYCLES (SCULPTED + ARTICULATED RIDERS) ================= */

export function makeScooterActiva(colorHex = 0xe2e8f0) {
  const g = new THREE.Group();
  const mats = makeVehicleMaterials(colorHex);
  const dark = mats.trim;
  const chrome = mats.chrome;

  // Flowing sculpted front apron & rear cowl body (mini-hero quality)
  const frontShield = new THREE.Mesh(
    buildLoftedSolid([
      { z: -0.74, ring: roundedRing(0.1,  0.46, 0.78, 0.02, 0.25, 0.25), capBulge: 0.03 },
      { z: -0.6,  ring: roundedRing(0.22, 0.38, 1.06, 0.03, 0.16, 0.18) },
      { z: -0.42, ring: roundedRing(0.24, 0.36, 0.88, 0.02, 0.12, 0.15) },
      { z: -0.25, ring: roundedRing(0.22, 0.34, 0.44, 0.02, 0.14, 0.12) },
      { z: 0.1,   ring: roundedRing(0.23, 0.35, 0.47, 0.02, 0.14, 0.12) },
    ]),
    mats.paint
  );
  const rearCowls = new THREE.Mesh(
    buildLoftedSolid([
      { z: 0.08, ring: roundedRing(0.22, 0.36, 0.56, 0.02, 0.15, 0.15) },
      { z: 0.34, ring: roundedRing(0.3,  0.42, 0.8,  0.03, 0.2,  0.2) },
      { z: 0.62, ring: roundedRing(0.28, 0.48, 0.8,  0.03, 0.24, 0.2) },
      { z: 0.82, ring: roundedRing(0.16, 0.56, 0.74, 0.02, 0.28, 0.25), capBulge: 0.03 },
    ]),
    mats.paint
  );
  g.add(frontShield, rearCowls);

  const fMud = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.31, 0.15, 14, 1, false, Math.PI * 0.22, Math.PI * 0.72), mats.paint);
  fMud.rotation.z = Math.PI / 2;
  fMud.position.set(0, 0.26, -0.58);
  g.add(fMud);

  // Contoured seat, handlebar cowl, headlamp, exhaust, rider
  const seat = new THREE.Mesh(
    buildLoftedSolid([
      { z: 0.06, ring: roundedRing(0.15, 0.75, 0.87, 0.02, 0.2, 0.24), capBulge: 0.03 },
      { z: 0.44, ring: roundedRing(0.19, 0.78, 0.91, 0.025, 0.18, 0.22) },
      { z: 0.74, ring: roundedRing(0.14, 0.78, 0.9,  0.02, 0.22, 0.26), capBulge: 0.03 },
    ]),
    dark
  );
  g.add(seat);
  add(cyl(0.026, 0.026, 0.66, 8), dark, 0, 1.14, -0.5, g).rotation.z = Math.PI / 2;
  add(sph(0.11, 10, 8), mats.paint, 0, 1.14, -0.54, g).scale.set(1.3, 0.8, 1.0);
  add(cyl(0.085, 0.085, 0.05, 12), nightMats.headlight, 0, 1.14, -0.63, g).rotation.x = Math.PI / 2;
  addHeadlightBeams(g, [0], 1.14, -0.63, 0.7);
  add(new THREE.CapsuleGeometry(0.035, 0.12, 4, 6), nightMats.taillight, 0, 0.68, 0.84, g).rotation.z = Math.PI / 2;
  add(cyl(0.042, 0.034, 0.48, 8), chrome, 0.22, 0.36, 0.52, g).rotation.x = Math.PI / 2 - 0.18;

  g.add(makeSeatedRider({ jacketCol: 0x2a6fdb, helmetCol: 0x1f242d, lean: 0.1, gripY: 1.14, gripZ: -0.5, footY: 0.46, footZ: -0.14, straddleX: 0.18 }));

  const wf = makeRadialWheel(0.26, 0.12, 0xd6dce5, true, 5);
  wf.position.set(0, 0.26, -0.58);
  const wr = makeRadialWheel(0.26, 0.12, 0xd6dce5, false, 5);
  wr.position.set(0, 0.26, 0.56);
  g.add(wf, wr);
  return shadows(g);
}

export function makeScooterJupiter(colorHex = 0x7c2d12) {
  const g = new THREE.Group();
  const mats = makeVehicleMaterials(colorHex);
  const dark = mats.trim;
  const chrome = mats.chrome;

  const frontShield = new THREE.Mesh(
    buildLoftedSolid([
      { z: -0.78, ring: roundedRing(0.09, 0.48, 0.84, 0.02, 0.25, 0.25), capBulge: 0.03 },
      { z: -0.6,  ring: roundedRing(0.2,  0.38, 1.1,  0.03, 0.16, 0.18) },
      { z: -0.4,  ring: roundedRing(0.22, 0.36, 0.88, 0.02, 0.12, 0.15) },
      { z: -0.22, ring: roundedRing(0.2,  0.34, 0.45, 0.02, 0.14, 0.12) },
      { z: 0.12,  ring: roundedRing(0.21, 0.36, 0.48, 0.02, 0.14, 0.12) },
    ]),
    mats.paint
  );
  const rearCowls = new THREE.Mesh(
    buildLoftedSolid([
      { z: 0.08, ring: roundedRing(0.2,  0.36, 0.58, 0.02, 0.15, 0.15) },
      { z: 0.36, ring: roundedRing(0.27, 0.42, 0.82, 0.03, 0.2,  0.2) },
      { z: 0.64, ring: roundedRing(0.25, 0.5,  0.82, 0.03, 0.24, 0.2) },
      { z: 0.84, ring: roundedRing(0.14, 0.58, 0.76, 0.02, 0.28, 0.25), capBulge: 0.03 },
    ]),
    mats.paint
  );
  g.add(frontShield, rearCowls);

  const fMud = new THREE.Mesh(new THREE.CylinderGeometry(0.31, 0.32, 0.15, 14, 1, false, Math.PI * 0.22, Math.PI * 0.72), mats.paint);
  fMud.rotation.z = Math.PI / 2;
  fMud.position.set(0, 0.27, -0.6);
  g.add(fMud);

  const seat = new THREE.Mesh(
    buildLoftedSolid([
      { z: 0.06, ring: roundedRing(0.14, 0.76, 0.88, 0.02, 0.2, 0.24), capBulge: 0.03 },
      { z: 0.44, ring: roundedRing(0.18, 0.79, 0.92, 0.025, 0.18, 0.22) },
      { z: 0.74, ring: roundedRing(0.13, 0.79, 0.91, 0.02, 0.22, 0.26), capBulge: 0.03 },
    ]),
    toon(0x4a2a18, { roughness: 0.7 })
  );
  g.add(seat);
  add(cyl(0.026, 0.026, 0.66, 8), dark, 0, 1.16, -0.48, g).rotation.z = Math.PI / 2;
  add(cyl(0.085, 0.085, 0.05, 12), nightMats.headlight, 0, 0.92, -0.74, g).rotation.x = Math.PI / 2;
  addHeadlightBeams(g, [0], 0.92, -0.74, 0.7);
  add(new THREE.CapsuleGeometry(0.035, 0.12, 4, 6), nightMats.taillight, 0, 0.7, 0.85, g).rotation.z = Math.PI / 2;
  add(cyl(0.042, 0.034, 0.48, 8), chrome, 0.22, 0.37, 0.52, g).rotation.x = Math.PI / 2 - 0.18;

  g.add(makeSeatedRider({ jacketCol: 0x15803d, helmetCol: 0xf8fafc, lean: 0.1, gripY: 1.16, gripZ: -0.48, footY: 0.47, footZ: -0.14, straddleX: 0.18 }));

  const wf = makeRadialWheel(0.27, 0.12, 0xcbd5e1, true, 5);
  wf.position.set(0, 0.27, -0.6);
  const wr = makeRadialWheel(0.27, 0.12, 0xcbd5e1, false, 5);
  wr.position.set(0, 0.27, 0.56);
  g.add(wf, wr);
  return shadows(g);
}

// Splendor-style commuter motorcycle (sculpted teardrop fuel tank, finned crankcase, tubular frame, articulated rider)
export function makeMotoSplendor(colorHex = 0x1e293b) {
  const g = new THREE.Group();
  const mats = makeVehicleMaterials(colorHex);
  const dark = mats.trim;
  const chrome = mats.chrome;

  // Frame spine + twin telescopic front forks + front mudguard
  rod(V(0, 0.42, -0.25), V(0, 1.02, -0.46), 0.036, dark, g);
  rod(V(0, 0.42, 0.45), V(0, 0.8, 0.12), 0.034, dark, g);
  for (const sx of [-0.095, 0.095]) rod(V(sx, 0.32, -0.72), V(sx, 1.08, -0.42), 0.028, chrome, g);
  const fMud = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.36, 0.13, 14, 1, false, Math.PI * 0.22, Math.PI * 0.72), dark);
  fMud.rotation.z = Math.PI / 2;
  fMud.position.set(0, 0.32, -0.72);
  g.add(fMud);

  // Sculpted teardrop petrol tank & sleek side panels
  const tank = new THREE.Mesh(
    buildLoftedSolid([
      { z: -0.44, ring: roundedRing(0.12, 0.86, 1.04, 0.03, 0.2, 0.25), capBulge: 0.03 },
      { z: -0.22, ring: roundedRing(0.16, 0.84, 1.08, 0.035, 0.16, 0.22) },
      { z: 0.02,  ring: roundedRing(0.11, 0.8,  0.96, 0.02, 0.2, 0.25), capBulge: 0.02 },
    ]),
    mats.paint
  );
  g.add(tank);

  // Engine crankcase + finned cylinder barrel + swept chrome muffler
  add(cyl(0.12, 0.13, 0.28, 10), toon(0x7c8591, { roughness: 0.38, metalness: 0.65 }), 0, 0.5, -0.06, g).rotation.z = Math.PI / 2;
  add(cyl(0.095, 0.1, 0.22, 10), toon(0x4b5563, { roughness: 0.45, metalness: 0.55 }), 0, 0.68, -0.1, g).rotation.x = 0.25;
  const exhCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.08, 0.58, -0.2),
    new THREE.Vector3(0.18, 0.38, 0.02),
    new THREE.Vector3(0.19, 0.38, 0.45),
  ]);
  g.add(new THREE.Mesh(new THREE.TubeGeometry(exhCurve, 10, 0.026, 6, false), chrome));
  add(cyl(0.048, 0.038, 0.52, 10), chrome, 0.19, 0.41, 0.62, g).rotation.x = Math.PI / 2 - 0.1;

  // Contoured commuter saddle, round chrome headlamp, taillight & articulated rider
  const seat = new THREE.Mesh(
    buildLoftedSolid([
      { z: 0.0,  ring: roundedRing(0.12, 0.78, 0.89, 0.02, 0.2, 0.22), capBulge: 0.02 },
      { z: 0.38, ring: roundedRing(0.14, 0.79, 0.9,  0.02, 0.18, 0.22) },
      { z: 0.68, ring: roundedRing(0.11, 0.8,  0.9,  0.02, 0.22, 0.25), capBulge: 0.02 },
    ]),
    dark
  );
  g.add(seat);
  add(cyl(0.024, 0.024, 0.7, 8), dark, 0, 1.09, -0.44, g).rotation.z = Math.PI / 2;
  add(new THREE.TorusGeometry(0.1, 0.018, 8, 14), chrome, 0, 0.96, -0.58, g);
  add(cyl(0.09, 0.09, 0.07, 10), nightMats.headlight, 0, 0.96, -0.58, g).rotation.x = Math.PI / 2;
  addHeadlightBeams(g, [0], 0.96, -0.58, 0.72);
  add(new THREE.CapsuleGeometry(0.032, 0.09, 4, 6), nightMats.taillight, 0, 0.84, 0.75, g).rotation.z = Math.PI / 2;

  g.add(makeSeatedRider({ jacketCol: 0x334155, helmetCol: 0x1e293b, lean: 0.14, gripY: 1.09, gripZ: -0.44, footY: 0.44, footZ: 0.02, straddleX: 0.19 }));

  const wf = makeRadialWheel(0.32, 0.11, 0xdbe2ea, true, 6);
  wf.position.set(0, 0.32, -0.72);
  const wr = makeRadialWheel(0.32, 0.13, 0xdbe2ea, false, 6);
  wr.position.set(0, 0.32, 0.62);
  g.add(wf, wr);
  return shadows(g);
}

// Pulsar-style sport motorcycle (muscular shrouded tank, split step seat, bikini cowl, black alloys, leaning rider)
export function makeMotoPulsar(colorHex = 0xc92a2a) {
  const g = new THREE.Group();
  const mats = makeVehicleMaterials(colorHex);
  const dark = mats.trim;

  rod(V(0, 0.42, -0.25), V(0, 1.04, -0.45), 0.038, dark, g);
  for (const sx of [-0.095, 0.095]) rod(V(sx, 0.32, -0.74), V(sx, 1.06, -0.44), 0.03, dark, g);
  const fMud = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.36, 0.14, 14, 1, false, Math.PI * 0.22, Math.PI * 0.72), dark);
  fMud.rotation.z = Math.PI / 2;
  fMud.position.set(0, 0.32, -0.74);
  g.add(fMud);

  // Muscular shrouded fuel tank + sculpted belly pan + upswept tail cowl
  const tank = new THREE.Mesh(
    buildLoftedSolid([
      { z: -0.46, ring: roundedRing(0.15, 0.84, 1.05, 0.03, 0.18, 0.22), capBulge: 0.03 },
      { z: -0.24, ring: roundedRing(0.19, 0.82, 1.12, 0.04, 0.14, 0.2) },
      { z: 0.02,  ring: roundedRing(0.12, 0.8,  0.96, 0.02, 0.2, 0.24), capBulge: 0.02 },
    ]),
    mats.paint
  );
  g.add(tank);

  add(cyl(0.13, 0.14, 0.28, 10), dark, 0, 0.5, -0.05, g).rotation.z = Math.PI / 2;
  add(cyl(0.06, 0.04, 0.68, 10), dark, 0.19, 0.44, 0.44, g).rotation.x = Math.PI / 2 - 0.22;

  const seat = new THREE.Mesh(
    buildLoftedSolid([
      { z: 0.0,  ring: roundedRing(0.12, 0.76, 0.87, 0.02, 0.2, 0.22) },
      { z: 0.34, ring: roundedRing(0.14, 0.78, 0.89, 0.02, 0.18, 0.22) },
      { z: 0.66, ring: roundedRing(0.11, 0.88, 1.0,  0.02, 0.22, 0.26), capBulge: 0.03 },
    ]),
    dark
  );
  g.add(seat);

  // Sculpted bikini nose cowl + headlamp
  const bikini = new THREE.Mesh(
    buildLoftedSolid([
      { z: -0.66, ring: roundedRing(0.08, 0.88, 1.04, 0.02, 0.25, 0.25), capBulge: 0.03 },
      { z: -0.5,  ring: roundedRing(0.15, 0.9,  1.16, 0.03, 0.2, 0.22) },
    ]),
    mats.paint
  );
  g.add(bikini);
  add(cyl(0.024, 0.024, 0.66, 8), dark, 0, 1.06, -0.45, g).rotation.z = Math.PI / 2;
  add(sph(0.095, 10, 8), nightMats.headlight, 0, 0.96, -0.66, g);
  addHeadlightBeams(g, [0], 0.96, -0.66, 0.78);
  add(new THREE.CapsuleGeometry(0.032, 0.1, 4, 6), nightMats.taillight, 0, 0.94, 0.72, g).rotation.z = Math.PI / 2;

  g.add(makeSeatedRider({ jacketCol: 0x1e293b, helmetCol: colorHex, lean: 0.34, gripY: 1.06, gripZ: -0.45, footY: 0.46, footZ: 0.12, straddleX: 0.19 }));

  const wf = makeRadialWheel(0.32, 0.13, 0x334155, true, 6);
  wf.position.set(0, 0.32, -0.74);
  const wr = makeRadialWheel(0.32, 0.15, 0x334155, false, 6);
  wr.position.set(0, 0.32, 0.62);
  g.add(wf, wr);
  return shadows(g);
}

/* ================= COMMERCIAL VAN & MINI PICKUP ================= */

// Commercial Van (Twinky Express Delivery Van)
export function makeCommercialVan() {
  const van = buildSculptedCar({
    colorHex: 0xf8f9fa,
    frontWheelZ: -1.15,
    rearWheelZ: 1.18,
    wheelY: 0.34,
    wheelR: 0.34,
    wheelW: 0.22,
    trackHalfX: 0.85,
    rimCol: 0xcbd5e1,
    uprightFront: true,
    headZOff: 0.01,
    wsCurve: 0.02,
    headY: 0.74,
    tailY: 0.96,
    grilleH: 0.24,
    plateTex,
    keyframes: [
      { z: -1.92, wLow: 0.74, wWaist: 0.76, wRoof: 0.72, yBot: 0.28, yMid: 0.72, yWaist: 1.04, yRoof: 1.08, crown: 0.04, tuck: 0.92 },
      { z: -1.62, wLow: 0.87, wWaist: 0.88, wRoof: 0.78, yBot: 0.28, yMid: 0.82, yWaist: 1.18, yRoof: 1.24, crown: 0.05, tuck: 0.95 },
      { z: -1.06, wLow: 0.88, wWaist: 0.88, wRoof: 0.78, yBot: 0.28, yMid: 0.86, yWaist: 1.2,  yRoof: 1.86, crown: 0.05, tuck: 0.96 },
      { z: 0.5,   wLow: 0.88, wWaist: 0.88, wRoof: 0.78, yBot: 0.28, yMid: 0.86, yWaist: 1.2,  yRoof: 1.88, crown: 0.05, tuck: 0.96 },
      { z: 1.82,  wLow: 0.88, wWaist: 0.88, wRoof: 0.78, yBot: 0.3,  yMid: 0.86, yWaist: 1.2,  yRoof: 1.85, crown: 0.05, tuck: 0.95 },
      { z: 1.95,  wLow: 0.8,  wWaist: 0.8,  wRoof: 0.68, yBot: 0.34, yMid: 0.8,  yWaist: 1.12, yRoof: 1.72, crown: 0.03, tuck: 0.92 },
    ],
    ws: { yBot: 1.2, yTop: 1.84, zBot: -1.58, zTop: -1.08, wBot: 0.74, wTop: 0.72 },
    sideWin: { zs: [-1.42, -1.06, -0.52], pillars: [] },
  });
  // Flush contoured Twinky orange cargo livery strip on both sides
  const stripeMat = new THREE.MeshPhysicalMaterial({ color: 0xff7a18, roughness: 0.32, clearcoat: 0.6 });
  for (const sx of [-1, 1]) {
    const st = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.22, 2.25), stripeMat);
    st.position.set(sx * 0.882, 1.02, 0.6);
    van.add(st);
  }
  return shadows(van);
}

// Mini Pickup / Goods Carrier (Tata Ace / Ashok Leyland Dost style sculpted cab + detailed cargo bed)
export function makePickupTruck(colorHex = 0xf8fafc) {
  const g = new THREE.Group();
  const trim = toon(0x1f242d, { roughness: 0.78 });
  const wood = toon(0xc28b4e, { roughness: 0.75 });
  const bedCol = toon(0x1d4ed8, { roughness: 0.45, metalness: 0.15 });

  // Sculpted cab front half using buildSculptedCar
  const cab = buildSculptedCar({
    colorHex,
    frontWheelZ: -1.2,
    rearWheelZ: 1.25,
    wheelY: 0.32,
    wheelR: 0.32,
    wheelW: 0.21,
    trackHalfX: 0.83,
    rimCol: 0x94a3b8,
    uprightFront: true,
    headZOff: 0.01,
    wsCurve: 0.02,
    headY: 0.72,
    tailY: 0.68,
    grilleH: 0.22,
    plateTex,
    keyframes: [
      { z: -1.95, wLow: 0.72, wWaist: 0.74, wRoof: 0.64, yBot: 0.28, yMid: 0.68, yWaist: 1.0,  yRoof: 1.04, crown: 0.03, tuck: 0.91 },
      { z: -1.66, wLow: 0.83, wWaist: 0.84, wRoof: 0.76, yBot: 0.28, yMid: 0.78, yWaist: 1.16, yRoof: 1.2,  crown: 0.04, tuck: 0.94 },
      { z: -1.32, wLow: 0.84, wWaist: 0.84, wRoof: 0.75, yBot: 0.28, yMid: 0.82, yWaist: 1.2,  yRoof: 1.84, crown: 0.05, tuck: 0.95 },
      { z: -0.35, wLow: 0.84, wWaist: 0.84, wRoof: 0.75, yBot: 0.28, yMid: 0.82, yWaist: 1.2,  yRoof: 1.84, crown: 0.05, tuck: 0.95 },
      { z: -0.2,  wLow: 0.8,  wWaist: 0.78, wRoof: 0.7,  yBot: 0.32, yMid: 0.6,  yWaist: 0.72, yRoof: 0.76, crown: 0.02, tuck: 0.92 },
      { z: 1.94,  wLow: 0.82, wWaist: 0.8,  wRoof: 0.72, yBot: 0.34, yMid: 0.62, yWaist: 0.74, yRoof: 0.76, crown: 0.02, tuck: 0.92 },
    ],
    ws: { yBot: 1.18, yTop: 1.82, zBot: -1.64, zTop: -1.32, wBot: 0.72, wTop: 0.69 },
    sideWin: { zs: [-1.52, -1.28, -0.46], pillars: [] },
  });
  g.add(cab);

  // Open rear drop-side steel cargo bed with vertical ribs, corner stakes & cargo crates
  box(1.74, 0.12, 2.15, 0x334155, 0, 0.74, 0.88, g);
  box(1.74, 0.44, 0.09, bedCol, 0, 0.98, 1.92, g);
  for (const sx of [-0.82, 0.82]) {
    box(0.09, 0.44, 2.12, bedCol, sx, 0.98, 0.88, g);
    for (let rz = 0.0; rz <= 1.8; rz += 0.6) {
      box(0.11, 0.46, 0.06, trim, sx, 0.98, rz, g);
    }
  }
  box(0.82, 0.56, 0.82, wood, -0.32, 1.06, 0.55, g);
  box(0.72, 0.48, 0.74, 0x16a34a, 0.36, 1.02, 1.25, g);
  return shadows(g);
}

export function buildVehiclePrototypes() {
  return {
    busClassic: makeBusKsrtcClassic(),
    busSwift: makeBusKsrtcSwift(),
    busLocal: makeBusLocal(),
    rick: makeAutoRickshaw(),
    swift: makeSwift(0xd62828),
    wagonr: makeWagonR(0xf4f5f7),
    dzire: makeDzire(0xb8c2cc),
    nios: makeNios(0x0ea5e9),
    i20: makeI20(0x2563eb),
    creta: makeCreta(0x334155),
    nexon: makeNexon(0x0f766e),
    punch: makePunch(0xf59e0b),
    thar: makeThar(0x991b1b),
    innova: makeInnova(0xe2e8f0),
    scooterActiva: makeScooterActiva(0xe2e8f0),
    scooterJupiter: makeScooterJupiter(0x7c2d12),
    motoSplendor: makeMotoSplendor(0x1e293b),
    motoPulsar: makeMotoPulsar(0xc92a2a),
    van: makeCommercialVan(),
    pickup: makePickupTruck(0xf8fafc),
  };
}
