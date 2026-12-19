import * as THREE from 'three';
import { box, add, cyl, toon, shadows, nightMats } from './materials.js';

// Physical workshop location along south side of A-B main road (facing North -Z toward road)
export const GARAGE = {
  x: -128,
  z: 18,
  bayX: -128,
  bayZ: 12.5,
  enterX: -128,
  enterZ: 7.0,
  radius: 10.5,
};

export function buildGarage(scene, tex) {
  const root = new THREE.Group();
  root.position.set(GARAGE.x, 0, GARAGE.z);
  scene.add(root);

  // 1. Concrete workshop apron & driveway connecting to A-B sidewalk/road
  const apron = new THREE.Mesh(new THREE.BoxGeometry(18, 0.12, 16), tex.mats.sidewalk);
  apron.position.set(0, 0.04, -3.5);
  apron.receiveShadow = true;
  root.add(apron);

  // Workshop polished grey concrete bay floor
  box(14.5, 0.16, 10.5, 0x5c636e, 0, 0.07, 1.5, root).receiveShadow = true;

  // Yellow & black safety stripes at garage entrance threshold
  for (let i = -3; i <= 3; i++) {
    box(0.95, 0.03, 0.7, i % 2 === 0 ? 0xf5c518 : 0x1d1b26, i * 1.15, 0.155, -3.6, root);
  }

  // 2. Workshop Walls, Pillars & Sloped Modern Canopy Roof
  const wallMat = new THREE.MeshStandardMaterial({ color: 0xf4efe4, map: tex.wallPlaster, roughness: 0.85 });
  const backW = box(14.4, 5.2, 0.45, 0xf4efe4, 0, 2.6, 6.5, root);
  backW.material = wallMat;
  const leftW = box(0.45, 5.2, 10.2, 0xf4efe4, -7.0, 2.6, 1.5, root);
  leftW.material = wallMat;
  const rightW = box(0.45, 5.2, 10.2, 0xf4efe4, 7.0, 2.6, 1.5, root);
  rightW.material = wallMat;

  // Front framing piers & orange Twinky fascia trim
  for (const px of [-6.8, -4.3, 4.3, 6.8]) {
    box(0.55, 5.2, 0.55, 0x262b36, px, 2.6, -3.4, root);
  }
  box(15.2, 0.45, 11.4, 0x262b36, 0, 5.35, 1.5, root);
  box(15.4, 0.4, 1.0, 0xff7a18, 0, 5.15, -3.9, root); // Twinky orange front canopy lip

  // Partially raised corrugated rolling shutter above open workshop bay
  const shutter = new THREE.Mesh(new THREE.BoxGeometry(8.1, 1.15, 0.2), tex.mats.shutter);
  shutter.position.set(0, 4.15, -3.35);
  root.add(shutter);

  // Crisp TWINKY RIDER GARAGE Signboard
  const sign = new THREE.Mesh(
    new THREE.BoxGeometry(10.8, 1.55, 0.25),
    nightMats.makeSignMat(tex.signTex('TWINKY RIDER GARAGE', 'SCOOTER UPGRADES & CUSTOMS', '#ff7a18', '#ffffff', '#1d1b26'))
  );
  sign.position.set(0, 6.2, -3.7);
  root.add(sign);

  // 3. Workshop Interior Props: Tool Cabinets, Workbench, Spare Tyres, Scooter Parts & Lighting
  // Red tool cabinet + drawers on left wall
  box(2.2, 2.0, 0.85, 0xd62828, -5.6, 1.08, 4.8, root);
  for (const dy of [0.55, 1.05, 1.55]) {
    box(1.9, 0.12, 0.08, 0xdadfe5, -5.6, dy, 4.34, root);
  }
  // Steel workbench + vice + parts tray on back wall
  box(4.6, 0.14, 1.25, 0x9aa3ad, 0, 1.15, 5.5, root);
  for (const lx of [-2.1, 2.1]) {
    box(0.14, 1.1, 1.1, 0x333942, lx, 0.55, 5.5, root);
  }
  box(0.55, 0.25, 0.45, 0x1d4ed8, -1.1, 1.32, 5.4, root);
  box(0.65, 0.18, 0.45, 0xff7a18, 0.8, 1.28, 5.4, root);

  // Stacked spare tyres (TorusGeometry) on right corner
  const tyreGeo = new THREE.TorusGeometry(0.42, 0.16, 10, 18);
  const tyreMat = toon(0x1f2229, { roughness: 0.9 });
  for (let i = 0; i < 4; i++) {
    const t = new THREE.Mesh(tyreGeo, tyreMat);
    t.rotation.x = Math.PI / 2;
    t.position.set(5.4, 0.3 + i * 0.3, 4.6);
    root.add(t);
  }
  // Spare orange scooter fender & exhaust hanging on side rack
  box(0.45, 1.6, 0.45, 0x3b4252, 5.6, 0.85, 1.4, root);
  add(cyl(0.08, 0.08, 1.1, 8), 0xcfd6de, 5.2, 1.35, 1.4, root).rotation.x = Math.PI / 2;

  // Hydraulic scooter inspection pad inside bay
  box(2.6, 0.12, 3.6, 0xff7a18, 0, 0.16, 0.8, root);
  box(2.3, 0.14, 3.3, 0x323844, 0, 0.17, 0.8, root);

  // Warm overhead workshop LED light bars + workshop PointLight + glowing entrance indicator pad
  for (const lx of [-2.8, 2.8]) {
    const bar = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.12, 0.24), nightMats.garageLed);
    bar.position.set(lx, 4.95, 1.2);
    root.add(bar);
  }
  const garageLight = new THREE.PointLight(0xffe1a6, 0.35, 28, 1.6);
  garageLight.position.set(0, 4.4, 0.5);
  root.add(garageLight);
  const padRing = add(
    cyl(2.2, 2.2, 0.05, 24),
    new THREE.MeshBasicMaterial({ color: 0xff9a3c, transparent: true, opacity: 0.55 }),
    0,
    0.08,
    -11.0,
    root
  );

  shadows(root);
  return { root, padRing, garageLight };
}
