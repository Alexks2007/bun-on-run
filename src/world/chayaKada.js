import * as THREE from 'three';
import { box, add, cyl, sph, toon, shadows, nightMats, clamp, makeRng } from './materials.js';
import { makeArticulatedHuman } from './npcs.js';

// Authentic Kerala roadside Chaya Kada along North side of Residential Q-L road (facing South +Z toward -150)
export const CHAYA_KADA = {
  x: -205,
  z: -163.5,
  enterX: -205,
  enterZ: -154.4,
  parkX: -200.4,
  parkZ: -156.1,
  radius: 11.2,
};

function makeLathePoints(pairs) {
  return pairs.map(([r, y]) => new THREE.Vector2(r, y));
}

function makeCanvasMat(w, h, drawFn, opts = {}) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const g = c.getContext('2d');
  drawFn(g, w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return opts.emissive
    ? nightMats.makeSignMat(t)
    : new THREE.MeshStandardMaterial({ map: t, roughness: opts.roughness ?? 0.65, metalness: opts.metalness ?? 0.05 });
}

function drawMenuBoard(g, w, h) {
  g.fillStyle = '#1b3b2b';
  g.fillRect(0, 0, w, h);
  g.strokeStyle = '#d49a45';
  g.lineWidth = 10;
  g.strokeRect(8, 8, w - 16, h - 16);
  g.fillStyle = '#ffd23f';
  g.textAlign = 'center';
  g.font = 'bold 34px "Trebuchet MS", sans-serif';
  g.fillText('ചായക്കട MENU', w / 2, 48);
  g.fillStyle = '#fff8e7';
  g.textAlign = 'left';
  g.font = 'bold 24px "Trebuchet MS", sans-serif';
  const rows = [
    ['Nadan Chai', '₹12'],
    ['Pazhampori', '₹18'],
    ['Parippuvada', '₹15'],
    ['Unniyappam', '₹20'],
    ['Banana Chips', '₹25'],
  ];
  rows.forEach(([name, price], i) => {
    const y = 92 + i * 36;
    g.fillStyle = '#fff8e7';
    g.fillText(name, 26, y);
    g.fillStyle = '#ffd23f';
    g.textAlign = 'right';
    g.fillText(price, w - 26, y);
    g.textAlign = 'left';
  });
}

function drawNewspaperTex(g, w, h) {
  g.fillStyle = '#f2ede0';
  g.fillRect(0, 0, w, h);
  g.fillStyle = '#1e293b';
  g.fillRect(10, 10, w - 20, 28);
  g.fillStyle = '#ffffff';
  g.font = 'bold 17px serif';
  g.textAlign = 'center';
  g.fillText('മലയാളം ദിനപത്രം', w / 2, 30);
  g.fillStyle = '#475569';
  for (let col = 0; col < 2; col++) {
    const bx = 14 + col * (w * 0.46);
    g.fillRect(bx, 48, w * 0.4, 24);
    g.fillStyle = '#94a3b8';
    for (let r = 0; r < 8; r++) {
      g.fillRect(bx, 80 + r * 14, w * 0.38, 6);
    }
    g.fillStyle = '#334155';
  }
}

function drawPosterTex(g, w, h, title, bg, accent) {
  g.fillStyle = bg;
  g.fillRect(0, 0, w, h);
  g.strokeStyle = '#fffbeb';
  g.lineWidth = 6;
  g.strokeRect(6, 6, w - 12, h - 12);
  g.fillStyle = accent;
  g.beginPath();
  g.arc(w / 2, h * 0.46, Math.min(w, h) * 0.28, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = '#fffbeb';
  g.font = 'bold 24px "Trebuchet MS", sans-serif';
  g.textAlign = 'center';
  g.fillText(title, w / 2, h - 22);
}

function buildBananaBunch(parent, x, y, z) {
  const bunch = new THREE.Group();
  bunch.position.set(x, y, z);
  const stalk = add(cyl(0.03, 0.045, 0.56, 8), 0x4d7c0f, 0, -0.26, 0, bunch);
  stalk.castShadow = true;
  const bananaCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(0.05, -0.09, 0.02),
    new THREE.Vector3(0.02, -0.21, 0.0),
    new THREE.Vector3(-0.04, -0.27, -0.02),
  ]);
  const bGeo = new THREE.TubeGeometry(bananaCurve, 6, 0.026, 6, false);
  const bMat = toon(0xfacc15);
  const tipMat = toon(0x5c361a);
  for (let tier = 0; tier < 3; tier++) {
    const ty = -0.14 - tier * 0.13;
    const count = 6 - tier;
    for (let i = 0; i < count; i++) {
      const ang = (i / count) * Math.PI * 1.4 - Math.PI * 0.7 + tier * 0.25;
      const b = new THREE.Mesh(bGeo, bMat);
      b.position.set(Math.sin(ang) * 0.05, ty, Math.cos(ang) * 0.05);
      b.rotation.y = ang + Math.PI * 0.5;
      b.rotation.z = -0.35;
      bunch.add(b);
    }
  }
  add(cyl(0.02, 0.01, 0.06, 6), tipMat.color.getHex(), 0, -0.55, 0, bunch);
  parent.add(bunch);
  return bunch;
}

function buildGlassDisplay(parent, x, y, z) {
  const disp = new THREE.Group();
  disp.position.set(x, y, z);
  const wood = 0x5c361a;
  // Base teak tray & corner posts
  box(1.55, 0.06, 0.62, wood, 0, 0.03, 0, disp);
  box(1.55, 0.05, 0.62, wood, 0, 0.66, 0, disp);
  for (const px of [-0.74, 0.74]) {
    for (const pz of [-0.28, 0.28]) {
      box(0.05, 0.64, 0.05, wood, px, 0.34, pz, disp);
    }
  }
  // Mid glass shelf
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0xe6f7ff,
    transparent: true,
    opacity: 0.36,
    roughness: 0.08,
    metalness: 0.1,
    transmission: 0.25,
  });
  const frontGlass = new THREE.Mesh(new THREE.BoxGeometry(1.44, 0.56, 0.02), glassMat);
  frontGlass.position.set(0, 0.35, 0.29);
  disp.add(frontGlass);
  const shelf = new THREE.Mesh(new THREE.BoxGeometry(1.44, 0.025, 0.52), glassMat);
  shelf.position.set(0, 0.35, 0);
  disp.add(shelf);
  for (const sx of [-0.74, 0.74]) {
    const sideG = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.56, 0.54), glassMat);
    sideG.position.set(sx, 0.35, 0);
    disp.add(sideG);
  }
  // Glowing warm showcase bulb strip
  const strip = new THREE.Mesh(
    new THREE.BoxGeometry(1.2, 0.03, 0.04),
    new THREE.MeshStandardMaterial({ color: 0xffe4a0, emissive: 0xffb84d, emissiveIntensity: 1.1 })
  );
  strip.position.set(0, 0.61, 0.14);
  disp.add(strip);

  // Lower steel tray: Pazhampori & Parippuvada
  box(0.6, 0.02, 0.42, 0xd1d5db, -0.38, 0.075, 0.02, disp);
  const pazhaGeo = new THREE.CapsuleGeometry(0.038, 0.14, 4, 7);
  for (let i = 0; i < 6; i++) {
    const p = new THREE.Mesh(pazhaGeo, toon(0xf59e0b));
    p.position.set(-0.54 + (i % 3) * 0.14, 0.12 + Math.floor(i / 3) * 0.045, -0.05 + Math.floor(i / 3) * 0.11);
    p.rotation.set(0.25, (i - 2) * 0.18, Math.PI * 0.42);
    disp.add(p);
  }
  // Crispy Parippuvada discs on adjacent tray
  box(0.56, 0.02, 0.42, 0xd1d5db, 0.36, 0.075, 0.02, disp);
  for (let i = 0; i < 6; i++) {
    const v = add(cyl(0.068, 0.072, 0.028, 10), 0xb45309, 0.2 + (i % 3) * 0.14, 0.11 + Math.floor(i / 3) * 0.025, -0.06 + Math.floor(i / 3) * 0.11, disp);
    v.rotation.x = 0.25;
  }

  // Upper shelf: Jaggery Unniyappam bowl + Banana Chips jar
  add(cyl(0.18, 0.11, 0.08, 12), 0xb45309, -0.38, 0.4, 0, disp); // brass uruli bowl
  for (let i = 0; i < 6; i++) {
    const ang = (i / 6) * Math.PI * 2;
    add(sph(0.048, 8, 6), 0x6b2f10, -0.38 + Math.cos(ang) * 0.07, 0.44 + (i === 0 ? 0.04 : 0), Math.sin(ang) * 0.07, disp);
  }
  // Clear Banana Chips jar on upper right
  const jar = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.24, 12), glassMat);
  jar.position.set(0.32, 0.49, 0);
  disp.add(jar);
  for (let i = 0; i < 5; i++) {
    const chip = add(cyl(0.085, 0.085, 0.014, 8), 0xfde047, 0.32 + (i % 2 ? 0.02 : -0.02), 0.4 + i * 0.035, (i % 3 - 1) * 0.02, disp);
    chip.rotation.z = (i - 2) * 0.14;
  }
  add(cyl(0.15, 0.15, 0.035, 12), 0xdc2626, 0.32, 0.61, 0, disp); // red jar cap

  parent.add(disp);
  return disp;
}

function buildSamovarAndKettle(parent, x, y, z) {
  const brassMat = new THREE.MeshStandardMaterial({ color: 0xd99b38, roughness: 0.24, metalness: 0.86 });
  const steelMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.22, metalness: 0.88 });
  const urnGroup = new THREE.Group();
  urnGroup.position.set(x, y, z);

  // Gleaming Kerala brass samovar urn
  const urnPts = makeLathePoints([
    [0.0, 0.0], [0.22, 0.0], [0.2, 0.08], [0.16, 0.15],
    [0.24, 0.32], [0.24, 0.62], [0.17, 0.72], [0.2, 0.78], [0.14, 0.84], [0.04, 0.9], [0.0, 0.92],
  ]);
  const urn = new THREE.Mesh(new THREE.LatheGeometry(urnPts, 16), brassMat);
  urnGroup.add(urn);
  // Tap spout + glowing charcoal base window
  const spout = add(cyl(0.018, 0.024, 0.14, 8), 0xd99b38, 0.0, 0.24, 0.25, urnGroup);
  spout.rotation.x = Math.PI / 2;
  const ember = new THREE.Mesh(
    new THREE.BoxGeometry(0.1, 0.06, 0.06),
    new THREE.MeshStandardMaterial({ color: 0xff5a1f, emissive: 0xff4500, emissiveIntensity: 1.3 })
  );
  ember.position.set(0, 0.08, 0.19);
  urnGroup.add(ember);

  // Steam puffs array for animation
  const steams = [];
  const puffMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.45, depthWrite: false });
  for (let i = 0; i < 4; i++) {
    const pf = new THREE.Mesh(new THREE.SphereGeometry(0.065, 7, 6), puffMat.clone());
    pf.position.set(0, 0.96 + i * 0.18, 0);
    urnGroup.add(pf);
    steams.push({ m: pf, phase: i * 0.25 });
  }

  // Aluminum Chai Kettle beside Samovar
  const kettle = new THREE.Group();
  kettle.position.set(0.52, 0, 0.04);
  const kPts = makeLathePoints([
    [0.0, 0.0], [0.14, 0.0], [0.17, 0.14], [0.14, 0.26], [0.11, 0.31], [0.0, 0.33],
  ]);
  kettle.add(new THREE.Mesh(new THREE.LatheGeometry(kPts, 14), steelMat));
  const kSpout = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.03, 0.19, 8), steelMat);
  kSpout.position.set(0.15, 0.2, 0.0);
  kSpout.rotation.z = -0.65;
  kettle.add(kSpout);
  const kHandle = new THREE.Mesh(new THREE.TorusGeometry(0.12, 0.018, 6, 12, Math.PI), steelMat);
  kHandle.position.set(0, 0.3, 0);
  kettle.add(kHandle);
  urnGroup.add(kettle);

  // Steel tea tumblers on saucer rack
  for (let i = 0; i < 4; i++) {
    const gx = -0.45 + (i % 2) * 0.16;
    const gz = -0.08 + Math.floor(i / 2) * 0.16;
    const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.032, 0.1, 10), steelMat);
    cup.position.set(gx, 0.05, gz);
    urnGroup.add(cup);
    // Milky amber tea fill inside
    add(cyl(0.036, 0.03, 0.02, 8), 0xc97b42, gx, 0.095, gz, urnGroup);
  }

  parent.add(urnGroup);
  return { urnGroup, kettle, steams };
}

export function buildChayaKada(scene, tex) {
  const root = new THREE.Group();
  root.position.set(CHAYA_KADA.x, 0, CHAYA_KADA.z);
  scene.add(root);
  const rng = makeRng(1984);

  // 1. Terracotta Courtyard, Concrete Curb Apron & Road Connection to Q-L
  const apron = box(17.5, 0.1, 13.0, 0xb8a895, 0, 0.03, 3.8, root);
  apron.receiveShadow = true;
  const plinth = box(13.2, 0.28, 9.2, 0x8b4a32, -0.4, 0.14, 0.0, root);
  plinth.receiveShadow = true;
  // Verandah step & tiled floor mat
  const floorTile = box(12.8, 0.04, 8.8, 0xa8553a, -0.4, 0.29, 0.0, root);
  floorTile.receiveShadow = true;
  box(7.2, 0.14, 0.55, 0x94a3b8, -0.4, 0.07, 4.75, root).receiveShadow = true;

  // Designated Scooter Parking Bay on East side of Apron (aligned cleanly near road edge)
  const bayOffsetX = CHAYA_KADA.parkX - CHAYA_KADA.x; // +4.6
  const bayOffsetZ = CHAYA_KADA.parkZ - CHAYA_KADA.z; // +7.4
  box(2.8, 0.04, 3.8, 0x475569, bayOffsetX, 0.07, bayOffsetZ, root).receiveShadow = true;
  for (const sx of [-1.25, 1.25]) box(0.12, 0.05, 3.5, 0xff7a18, bayOffsetX + sx, 0.09, bayOffsetZ, root);
  box(2.5, 0.16, 0.22, 0xf59e0b, bayOffsetX, 0.14, bayOffsetZ - 1.65, root);
  const parkBoard = new THREE.Mesh(
    new THREE.BoxGeometry(2.0, 0.45, 0.1),
    makeCanvasMat(256, 64, g => {
      g.fillStyle = '#1d1b26';
      g.fillRect(0, 0, 256, 64);
      g.fillStyle = '#ffd23f';
      g.font = 'bold 24px sans-serif';
      g.textAlign = 'center';
      g.fillText('SCOOTER BAY', 128, 40);
    })
  );
  parkBoard.position.set(bayOffsetX, 0.65, bayOffsetZ - 1.78);
  root.add(parkBoard);
  add(cyl(0.05, 0.05, 0.7, 8), 0x334155, bayOffsetX - 0.7, 0.35, bayOffsetZ - 1.78, root);
  add(cyl(0.05, 0.05, 0.7, 8), 0x334155, bayOffsetX + 0.7, 0.35, bayOffsetZ - 1.78, root);

  const padRing = new THREE.Mesh(
    new THREE.RingGeometry(1.15, 1.45, 28),
    new THREE.MeshBasicMaterial({ color: 0xffd23f, side: THREE.DoubleSide, transparent: true, opacity: 0.55 })
  );
  padRing.rotation.x = -Math.PI / 2;
  padRing.position.set(bayOffsetX, 0.11, bayOffsetZ);
  root.add(padRing);

  // 2. Traditional Kerala Lime-Wash Walls + Turquoise Dado Wainscoting + Side Shutters
  const creamMat = new THREE.MeshStandardMaterial({ color: 0xf7eed8, map: tex.wallPlaster, roughness: 0.86 });
  const dadoMat = new THREE.MeshStandardMaterial({ color: 0x1a7f78, roughness: 0.78 });
  const teak = 0x543018;

  // Back wall
  const bw = new THREE.Mesh(new THREE.BoxGeometry(12.6, 3.65, 0.34), creamMat);
  bw.position.set(-0.4, 2.1, -4.2);
  root.add(bw);
  const bDado = new THREE.Mesh(new THREE.BoxGeometry(12.64, 1.15, 0.38), dadoMat);
  bDado.position.set(-0.4, 0.86, -4.2);
  root.add(bDado);

  // Left (West) wall with louvered wooden shutter window propped outward
  const lw = new THREE.Mesh(new THREE.BoxGeometry(0.34, 3.65, 8.4), creamMat);
  lw.position.set(-6.55, 2.1, -0.1);
  root.add(lw);
  const lDado = new THREE.Mesh(new THREE.BoxGeometry(0.38, 1.15, 8.44), dadoMat);
  lDado.position.set(-6.55, 0.86, -0.1);
  root.add(lDado);
  // Open shutter awning on West wall
  box(0.08, 1.25, 2.1, 0x3b2314, -6.55, 2.15, -0.2, root);
  const wShutter = box(1.15, 0.08, 2.15, 0x7c4a2b, -7.1, 2.75, -0.2, root);
  wShutter.rotation.z = -0.35;

  // Half-height East wall leaving open verandah breeze & view from Scooter Bay
  const rw = new THREE.Mesh(new THREE.BoxGeometry(0.34, 1.25, 8.4), dadoMat);
  rw.position.set(5.75, 0.91, -0.1);
  root.add(rw);
  box(0.42, 0.1, 8.5, teak, 5.75, 1.56, -0.1, root);

  // Turned Teak Verandah Pillars & Decorative Brackets
  for (const px of [-6.4, -2.5, 1.6, 5.75]) {
    box(0.38, 0.34, 0.38, 0x6b7280, px, 0.45, 4.05, root); // granite base block
    add(cyl(0.11, 0.14, 3.15, 10), teak, px, 2.16, 4.05, root);
    // Decorative brackets
    box(0.65, 0.18, 0.18, teak, px, 3.62, 4.05, root);
  }
  // Overhead timber lintel beam + rafters
  box(13.1, 0.24, 0.34, teak, -0.35, 3.8, 4.05, root);
  for (let rx = -6.0; rx <= 5.5; rx += 1.45) {
    box(0.1, 0.14, 9.6, 0x422411, rx, 3.88, 0.1, root);
  }

  // 3. Pitched Mangalore Tiled Roof + Facade Malayalam Signboard + Banana Bunch
  const roofGroup = new THREE.Group();
  roofGroup.position.set(-0.35, 3.92, -0.1);
  const frontSlope = new THREE.Mesh(new THREE.BoxGeometry(13.8, 0.16, 5.4), tex.mats.mangaloreRoof);
  frontSlope.position.set(0, 0.92, 2.45);
  frontSlope.rotation.x = 0.34;
  roofGroup.add(frontSlope);
  const backSlope = new THREE.Mesh(new THREE.BoxGeometry(13.8, 0.16, 5.4), tex.mats.mangaloreRoof);
  backSlope.position.set(0, 0.92, -2.35);
  backSlope.rotation.x = -0.34;
  roofGroup.add(backSlope);
  box(13.9, 0.24, 0.32, 0x8f2e16, 0, 1.82, 0.05, roofGroup); // terracotta ridge cap
  // Triangular side gable infill strictly beneath sloped roof planes
  const gableShape = new THREE.Shape();
  gableShape.moveTo(-4.4, 0);
  gableShape.lineTo(4.4, 0);
  gableShape.lineTo(0, 1.58);
  gableShape.closePath();
  const gableGeo = new THREE.ExtrudeGeometry(gableShape, { depth: 0.24, bevelEnabled: false });
  gableGeo.rotateY(Math.PI / 2);
  const gableMat = toon(0xf2e4c9);
  for (const gx of [-6.54, 5.64]) {
    const gm = new THREE.Mesh(gableGeo, gableMat);
    gm.position.set(gx, -0.05, 0.05);
    roofGroup.add(gm);
  }
  root.add(roofGroup);

  // Framed Illuminated Malayalam Signboard above Eaves ("ചായക്കട")
  box(7.8, 1.38, 0.22, 0x2a1810, -0.35, 4.55, 4.78, root);
  const signMesh = new THREE.Mesh(
    new THREE.BoxGeometry(7.4, 1.2, 0.1),
    nightMats.makeSignMat(tex.signTex('ചായക്കട', 'CHAYA KADA • TEA & SNACKS', '#b91c1c', '#fffbeb', '#ffd23f'))
  );
  signMesh.position.set(-0.35, 4.55, 4.86);
  root.add(signMesh);

  // Hanging yellow Nendran Banana Bunch & glowing filament pendant lantern
  buildBananaBunch(root, 1.25, 3.68, 3.85);
  const lampShade = add(new THREE.ConeGeometry(0.32, 0.18, 12), 0x15803d, -2.1, 3.18, 1.65, root);
  lampShade.castShadow = false;
  add(cyl(0.015, 0.015, 0.65, 6), 0x1e293b, -2.1, 3.55, 1.65, root);
  const bulbMat = new THREE.MeshStandardMaterial({ color: 0xfff3c4, emissive: 0xffb347, emissiveIntensity: 1.4 });
  const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.09, 8, 6), bulbMat);
  bulb.position.set(-2.1, 3.09, 1.65);
  root.add(bulb);
  const chayaLight = new THREE.PointLight(0xffb454, 1.35, 22, 1.5);
  chayaLight.position.set(-2.0, 2.95, 1.9);
  root.add(chayaLight);

  // 4. Serving Counter, Samovar, Tea Glasses, Snack Glass Display & Back Shelves
  // L-shaped counter on West/Center side
  box(4.6, 1.02, 0.92, teak, -3.55, 0.81, 1.35, root);
  box(4.74, 0.07, 1.04, 0x334155, -3.55, 1.34, 1.35, root); // granite counter top
  box(0.86, 1.02, 2.9, teak, -5.42, 0.81, -0.5, root);
  box(0.96, 0.07, 3.0, 0x334155, -5.42, 1.34, -0.5, root);

  const samovar = buildSamovarAndKettle(root, -4.85, 1.38, 1.32);
  buildGlassDisplay(root, -2.35, 1.38, 1.34);

  // Back wall wooden spice/jar shelves + framed Kerala Menu Board & Posters
  for (const sy of [1.75, 2.45]) {
    box(3.8, 0.07, 0.42, teak, -3.8, sy, -3.88, root);
    for (let j = 0; j < 6; j++) {
      const col = [0xfde047, 0xd97706, 0xdc2626, 0x84cc16, 0xf97316, 0x7c3aed][j];
      add(cyl(0.11, 0.11, 0.28, 10), col, -5.2 + j * 0.56, sy + 0.18, -3.88, root);
      add(cyl(0.115, 0.115, 0.04, 10), 0x1e293b, -5.2 + j * 0.56, sy + 0.33, -3.88, root);
    }
  }

  const menuBoard = new THREE.Mesh(
    new THREE.BoxGeometry(2.15, 1.45, 0.08),
    makeCanvasMat(512, 320, drawMenuBoard, { emissive: true })
  );
  menuBoard.position.set(-0.2, 2.42, -4.0);
  root.add(menuBoard);

  const poster1 = new THREE.Mesh(
    new THREE.BoxGeometry(1.15, 1.35, 0.06),
    makeCanvasMat(256, 300, (g, w, h) => drawPosterTex(g, w, h, 'KOCHI ART', '#0f766e', '#fbbf24'))
  );
  poster1.position.set(1.9, 2.45, -4.0);
  root.add(poster1);

  const poster2 = new THREE.Mesh(
    new THREE.BoxGeometry(1.15, 1.35, 0.06),
    makeCanvasMat(256, 300, (g, w, h) => drawPosterTex(g, w, h, 'CHAI TIME', '#991b1b', '#f59e0b'))
  );
  poster2.position.set(3.45, 2.45, -4.0);
  root.add(poster2);

  // Tea prep stove behind counter
  box(1.3, 0.85, 0.72, 0x475569, -4.3, 0.72, -3.55, root);
  add(cyl(0.24, 0.24, 0.05, 12), 0x1e293b, -4.3, 1.18, -3.55, root);
  add(cyl(0.22, 0.18, 0.22, 12), 0xcbd5e1, -4.3, 1.32, -3.55, root); // boiling kadai/milk pan

  // 5. Indoor & Verandah Wooden Tables + Benches + Newspaper Stand
  function makeBenchSet(bx, bz, horizontal = true) {
    const bg = new THREE.Group();
    bg.position.set(bx, 0.31, bz);
    if (!horizontal) bg.rotation.y = Math.PI / 2;
    box(2.1, 0.07, 0.72, teak, 0, 0.74, 0, bg);
    for (const lx of [-0.88, 0.88]) box(0.08, 0.72, 0.62, 0x3b2314, lx, 0.36, 0, bg);
    // Steel water jug & chai glass on table
    add(cyl(0.08, 0.09, 0.24, 10), 0xd1d5db, -0.45, 0.9, 0.05, bg);
    add(cyl(0.04, 0.03, 0.1, 8), 0xc97b42, 0.38, 0.83, -0.1, bg);
    // Front & back benches
    for (const sz of [-0.62, 0.62]) {
      box(2.05, 0.06, 0.36, 0x7c4a2b, 0, 0.44, sz, bg);
      for (const lx of [-0.82, 0.82]) box(0.07, 0.42, 0.3, 0x3b2314, lx, 0.21, sz, bg);
    }
    root.add(bg);
  }
  makeBenchSet(2.2, -1.65, true);
  makeBenchSet(0.45, 3.05, true);

  // Newspaper Rack by entrance pillar
  const newsStand = new THREE.Group();
  newsStand.position.set(-2.0, 0.31, 4.18);
  box(0.75, 1.15, 0.32, 0x3b2314, 0, 0.58, 0, newsStand);
  const npMat = makeCanvasMat(256, 200, drawNewspaperTex);
  for (let i = 0; i < 2; i++) {
    const sheet = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.42, 0.025), npMat);
    sheet.position.set(0, 0.46 + i * 0.45, 0.17);
    sheet.rotation.x = -0.16;
    newsStand.add(sheet);
  }
  root.add(newsStand);

  // 6. Regular Kerala Characters (using existing makeArticulatedHuman!)
  const ownerRig = makeArticulatedHuman('shopkeeper', makeRng(101));
  ownerRig.g.position.set(-4.05, 0.31, 0.45);
  ownerRig.g.rotation.y = Math.PI; // face South toward counter & customer
  // Hold a small stainless cup in left hand & kettle in right
  add(cyl(0.04, 0.03, 0.09, 8), 0xe2e8f0, 0, -0.26, -0.05, ownerRig.leftArm.elbow);
  add(cyl(0.055, 0.065, 0.14, 8), 0xcbd5e1, 0, -0.27, -0.04, ownerRig.rightArm.elbow);
  root.add(ownerRig.g);

  const elderRig = makeArticulatedHuman('keralaMundu', makeRng(202), { elderly: true });
  elderRig.g.position.set(1.9, 0.31, -2.28);
  elderRig.g.rotation.y = Math.PI;
  // Open newspaper held between hands
  const heldPaper = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.3, 0.02), npMat);
  heldPaper.position.set(0, 1.05, -0.3);
  heldPaper.rotation.x = -0.45;
  elderRig.body.add(heldPaper);
  root.add(elderRig.g);

  const local1Rig = makeArticulatedHuman('casualMan', makeRng(303));
  local1Rig.g.position.set(-0.35, 0.31, 2.38);
  local1Rig.g.rotation.y = Math.PI - 0.35;
  add(cyl(0.036, 0.028, 0.085, 8), 0xc97b42, 0, -0.26, -0.04, local1Rig.rightArm.elbow);
  root.add(local1Rig.g);

  const local2Rig = makeArticulatedHuman('keralaMundu', makeRng(404));
  local2Rig.g.position.set(1.78, 0.31, 3.05);
  local2Rig.g.rotation.y = Math.PI / 2;
  root.add(local2Rig.g);

  const fishermanRig = makeArticulatedHuman('keralaMundu', makeRng(505));
  fishermanRig.g.position.set(-5.7, 0.31, 2.9);
  fishermanRig.g.rotation.y = Math.PI + 0.5;
  // Woven blue fish/rope crate beside Antony
  box(0.58, 0.36, 0.44, 0x0284c7, 0.45, 0.18, 0.22, fishermanRig.g);
  box(0.62, 0.06, 0.48, 0x0369a1, 0.45, 0.38, 0.22, fishermanRig.g);
  root.add(fishermanRig.g);

  const officeRig = makeArticulatedHuman('officeWoman', makeRng(606));
  officeRig.g.position.set(-1.3, 0.31, 2.25);
  officeRig.g.rotation.y = Math.PI - 0.15;
  root.add(officeRig.g);

  // 7. Hangout Snack/Tea Prop held by Bunji during active Chaya Kada eating/drinking animation
  const snackHandGroup = new THREE.Group();
  snackHandGroup.position.set(0, 1.35, -0.45);
  snackHandGroup.visible = false;
  const cupMesh = new THREE.Group();
  add(cyl(0.045, 0.034, 0.11, 10), 0xe2e8f0, 0, 0, 0, cupMesh);
  add(cyl(0.04, 0.036, 0.02, 8), 0xc97b42, 0, 0.045, 0, cupMesh);
  const snackMesh = new THREE.Group();
  const pazhaSnack = new THREE.Mesh(new THREE.CapsuleGeometry(0.045, 0.14, 4, 8), toon(0xf59e0b));
  pazhaSnack.rotation.z = 0.7;
  snackMesh.add(pazhaSnack);
  snackHandGroup.add(cupMesh, snackMesh);
  root.add(snackHandGroup);

  let bunjiReaction = { timer: 0, kind: 'drink' };
  function triggerEatDrink(kind) {
    bunjiReaction = { timer: 2.6, kind: kind === 'drink' ? 'drink' : 'snack' };
  }

  function update(clock, dt, player, chayaOpen, nightFactor) {
    // Pulsing scooter parking pad indicator
    padRing.material.opacity = 0.38 + Math.sin(clock * 3.4) * 0.2;
    // Warm shop light brightens cleanly toward sunset & night
    const warmBoost = clamp((nightFactor - 0.1) / 0.65, 0, 1);
    chayaLight.intensity = 1.0 + warmBoost * 2.4;
    bulbMat.emissiveIntensity = 0.8 + warmBoost * 1.3;

    // Gentle rising Samovar steam puffs
    for (const st of samovar.steams) {
      st.phase = (st.phase + dt * 0.65) % 1;
      st.m.position.y = 0.96 + st.phase * 0.72;
      st.m.position.x = Math.sin(clock * 2.2 + st.phase * 6) * 0.06;
      const sc = 0.6 + st.phase * 0.9;
      st.m.scale.setScalar(sc);
      st.m.material.opacity = (1 - st.phase) * 0.35;
    }

    // Shop owner pulling/pouring chai animation
    const pourWave = Math.sin(clock * 3.1);
    ownerRig.rightArm.shoulder.rotation.x = -0.45 + pourWave * 0.38;
    ownerRig.leftArm.shoulder.rotation.x = -0.35 - pourWave * 0.35;
    ownerRig.headGroup.rotation.y = Math.sin(clock * 0.9) * 0.22;

    // Elder nodding subtly over newspaper
    elderRig.headGroup.rotation.x = 0.24 + Math.sin(clock * 1.4) * 0.06;
    elderRig.rightArm.shoulder.rotation.x = -0.78;
    elderRig.leftArm.shoulder.rotation.x = -0.78;

    // Chatting locals alternating gestures & occasional sip
    const chatA = Math.sin(clock * 2.6);
    local1Rig.rightArm.shoulder.rotation.x = -0.4 + Math.max(0, chatA) * 0.45;
    local1Rig.headGroup.rotation.y = -0.2 + Math.sin(clock * 1.2) * 0.14;
    local2Rig.leftArm.shoulder.rotation.x = -0.3 + Math.max(0, -chatA) * 0.55;
    local2Rig.headGroup.rotation.y = 0.2 + Math.cos(clock * 1.1) * 0.15;

    // Fisherman & office worker idle posture
    fishermanRig.headGroup.rotation.y = Math.sin(clock * 0.8 + 1.2) * 0.25;
    officeRig.rightArm.shoulder.rotation.x = -0.45 + Math.sin(clock * 1.9) * 0.12;
    officeRig.headGroup.rotation.x = Math.sin(clock * 1.3) * 0.08;

    // Active eating/sipping prop bobbing near parked Bunji during Chaya Kada hangout
    if (chayaOpen && bunjiReaction.timer > 0) {
      bunjiReaction.timer = Math.max(0, bunjiReaction.timer - dt);
      const wave = Math.sin(clock * 11) * 0.08;
      const localPx = player.x - CHAYA_KADA.x;
      const localPz = player.z - CHAYA_KADA.z;
      snackHandGroup.visible = true;
      cupMesh.visible = bunjiReaction.kind === 'drink';
      snackMesh.visible = bunjiReaction.kind === 'snack';
      snackHandGroup.position.set(localPx + 0.16, 1.52 + wave, localPz - 0.12);
      snackHandGroup.rotation.z = wave * 1.8;
    } else {
      snackHandGroup.visible = false;
    }
  }

  return {
    root,
    padRing,
    chayaLight,
    npcs: {
      owner: ownerRig,
      elder: elderRig,
      local1: local1Rig,
      local2: local2Rig,
      fisherman: fishermanRig,
      office: officeRig,
    },
    triggerEatDrink,
    update,
  };
}
