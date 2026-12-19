import * as THREE from 'three';
import { box, add, cyl, rod, toon, shadows, makeRng, V, nightMats } from './materials.js';
import { EDGES, clearance, pointAt } from './network.js';
import { DISTRICTS } from './districts.js';

function makeHipRoofGeo() {
  const hw = 0.5;
  const hd = 0.5;
  const rw = 0.24;
  const h = 1.0;
  const verts = [
    -hw, 0, -hd,  rw, h, 0,   hw, 0, -hd,
    -hw, 0, -hd, -rw, h, 0,   rw, h, 0,
     hw, 0,  hd, -rw, h, 0,  -hw, 0,  hd,
     hw, 0,  hd,  rw, h, 0,  -rw, h, 0,
    -hw, 0,  hd, -rw, h, 0,  -hw, 0, -hd,
     hw, 0, -hd,  rw, h, 0,   hw, 0,  hd,
  ];
  const uvs = [
    0, 0,  0.75, 1,  1, 0,
    0, 0,  0.25, 1,  0.75, 1,
    0, 0,  0.75, 1,  1, 0,
    0, 0,  0.25, 1,  0.75, 1,
    0, 0,  0.5,  1,  1, 0,
    0, 0,  0.5,  1,  1, 0,
  ];
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  g.computeVertexNormals();
  return g;
}

const hipRoofGeo = makeHipRoofGeo();

const SHOP_PROFILES = [
  { kind: 'chaya', title: 'CHAYA KADA', sub: 'Hot Tea & Pazham Pori', bg: '#d9531e', wall: 0xf6ebd8, awning: 'awningOrange' },
  { kind: 'bakery', title: 'COCHIN BAKERY', sub: 'Plum Cake • Puffs • Halwa', bg: '#c92a2a', wall: 0xfef3e2, awning: 'awningRed' },
  { kind: 'hotel', title: 'MALABAR HOTEL', sub: 'Meals • Biriyani • Parotta', bg: '#1b8a4b', wall: 0xf4ead5, awning: 'awningGreen' },
  { kind: 'medical', title: 'JANASEVA MEDICALS', sub: '24x7 Pharmacy', bg: '#0f766e', wall: 0xf1f7f6, awning: 'awningBlue' },
  { kind: 'super', title: 'KERALA SUPERMART', sub: 'Groceries & Provisions', bg: '#1d4ed8', wall: 0xf4f6fa, awning: 'awningBlue' },
  { kind: 'veg', title: 'FRESH VEG & FISH', sub: 'Daily Coastal Catch', bg: '#15803d', wall: 0xeef5ec, awning: 'awningGreen' },
  { kind: 'textile', title: 'SILK HOUSE', sub: 'Kasavu Sarees & Mundu', bg: '#881337', wall: 0xfaf0f2, awning: 'awningRed' },
  { kind: 'mobile', title: 'KOCHI MOBILES', sub: 'Sales & Service', bg: '#0369a1', wall: 0xf0f6fa, awning: 'awningOrange' },
];

const HERITAGE_CAFES = [
  { title: 'KASHI ART CAFE', sub: 'Fort Kochi Heritage', bg: '#7c3aed', wall: 0xfbf5e9 },
  { title: 'FORT HOUSE', sub: 'Coastal Kitchen', bg: '#b45309', wall: 0xf7e7c8 },
  { title: 'SPICE BAZAAR', sub: 'Pepper • Cardamom • Tea', bg: '#991b1b', wall: 0xf5ecd9 },
  { title: 'PRINCESS ST CAFE', sub: 'Filter Coffee & Cake', bg: '#166534', wall: 0xfaf4e8 },
];

const CHERAI_SHACKS = [
  { title: 'CHERAI BEACH SHACK', sub: 'Fresh Catch & Toddy Shop', bg: '#0f766e', wall: 0xf5e8cf },
  { title: 'COASTAL GRILL', sub: 'Karimeen Pollichathu', bg: '#b45309', wall: 0xf3e4c9 },
  { title: 'COCONUT GROVE CAFE', sub: 'Tender Coconut & Snacks', bg: '#15803d', wall: 0xfaf3e0 },
];

const CORP_CAFES = [
  { title: 'INFOPARK CAFE', sub: 'Coffee • Meals • Snacks', bg: '#0369a1', wall: 0xf1f5f9, awning: 'awningBlue' },
  { title: 'TECH BISTRO', sub: 'Express Lunch & Juices', bg: '#0f766e', wall: 0xeff6ff, awning: 'awningGreen' },
];

// Add a real 3D recessed window bay (outer frame + glass pane + protruding chajja sunshade + sill)
function add3DWindow(g, x, y, z, w = 1.15, h = 1.25, rotY = 0, frameCol = 0x5c381f, shadeCol = 0xebe3d3) {
  const wg = new THREE.Group();
  wg.position.set(x, y, z);
  wg.rotation.y = rotY;
  // Frame bars (left, right, top, bottom sill)
  box(0.12, h, 0.14, frameCol, -w / 2, 0, 0.04, wg);
  box(0.12, h, 0.14, frameCol, w / 2, 0, 0.04, wg);
  box(w + 0.12, 0.12, 0.14, frameCol, 0, h / 2, 0.04, wg);
  box(w + 0.22, 0.12, 0.2, shadeCol, 0, -h / 2 - 0.04, 0.08, wg); // window sill
  // Mullion + recessed tinted glass pane (illuminates warmly at night)
  box(0.07, h - 0.1, 0.08, frameCol, 0, 0, 0.02, wg);
  const glass = box(w - 0.12, h - 0.12, 0.05, 0x3b6985, 0, 0, 0.0, wg);
  glass.material = nightMats.buildingWindow;
  // Protruding Kerala concrete sunshade (chajja)
  box(w + 0.42, 0.1, 0.48, shadeCol, 0, h / 2 + 0.1, 0.22, wg).rotation.x = 0.12;
  g.add(wg);
}

export function buildKochiBuildings(scene, tex) {
  const root = new THREE.Group();
  scene.add(root);
  const rng = makeRng(9107);
  const pickR = arr => arr[Math.floor(rng() * arr.length)];

  const plasterMat = col =>
    new THREE.MeshStandardMaterial({ color: col, map: tex.wallPlaster, roughness: 0.86, metalness: 0.02 });

  const shopSignMats = {};
  for (const p of [...SHOP_PROFILES, ...HERITAGE_CAFES, ...CHERAI_SHACKS, ...CORP_CAFES]) {
    shopSignMats[p.title] = nightMats.makeSignMat(tex.signTex(p.title, p.sub, p.bg));
  }
  const awningMats = {
    awningOrange: new THREE.MeshStandardMaterial({ color: 0xffffff, map: tex.awningOrange, roughness: 0.72 }),
    awningRed: new THREE.MeshStandardMaterial({ color: 0xffffff, map: tex.awningRed, roughness: 0.72 }),
    awningGreen: new THREE.MeshStandardMaterial({ color: 0xffffff, map: tex.awningGreen, roughness: 0.72 }),
    awningBlue: new THREE.MeshStandardMaterial({ color: 0xffffff, map: tex.awningBlue, roughness: 0.72 }),
  };

  function buildTraditionalKeralaHouse(w, d, twoTier) {
    const g = new THREE.Group();
    const wallCol = pickR([0xf6efe0, 0xf2dec0, 0xeae8d5, 0xf7d8be]);
    const h = twoTier ? 5.2 : 3.5;
    const bodyD = d - 1.4;
    const bodyZ = -0.55;
    const frontWallZ = bodyZ + bodyD / 2;

    // Raised granite/laterite plinth + front porch steps
    box(w + 0.4, 0.45, d + 0.4, 0x8a7e70, 0, 0.22, 0, g);
    box(2.0, 0.2, 0.6, 0x9b9082, 0, 0.1, d / 2 + 0.35, g);
    box(1.8, 0.2, 0.35, 0x9b9082, 0, 0.3, d / 2 + 0.15, g);

    // Main walls with subtle plaster variation
    const body = box(w, h, bodyD, wallCol, 0, 0.45 + h / 2, bodyZ, g);
    body.material = plasterMat(wallCol);

    // Sit-out Veranda (poured slab, timber eaves beam, moulded pillars, low balustrade)
    const vh = 2.75;
    box(w * 0.88, 0.16, 1.75, 0x7c4a2b, 0, 2.9, d / 2 - 0.5, g);
    box(w * 0.88, 0.5, 0.14, wallCol, 0, 0.7, d / 2 + 0.25, g); // low sitout wall (charupadi)
    for (const px of [-w * 0.36, -w * 0.14, w * 0.14, w * 0.36]) {
      box(0.32, 0.25, 0.32, 0xe8dfd0, px, 0.56, d / 2 + 0.15, g);
      add(cyl(0.11, 0.14, vh - 0.45, 8), 0xf6efe4, px, 0.55 + (vh - 0.45) / 2, d / 2 + 0.15, g);
    }

    // 3D recessed teak front door + frame + 3D front & side windows
    box(1.3, 2.25, 0.16, 0x3b2110, 0, 1.55, frontWallZ + 0.04, g);
    box(1.04, 2.08, 0.12, 0x6b3e1f, 0, 1.5, frontWallZ + 0.08, g);
    add3DWindow(g, -w * 0.28, 1.85, frontWallZ, 1.05, 1.15, 0);
    add3DWindow(g, w * 0.28, 1.85, frontWallZ, 1.05, 1.15, 0);
    add3DWindow(g, -w / 2, 1.9, bodyZ, 1.05, 1.1, -Math.PI / 2);
    add3DWindow(g, w / 2, 1.9, bodyZ, 1.05, 1.1, Math.PI / 2);

    // Roof timber fascia + Mangalore clay-tile sloping hip roof with deep overhang
    box(w + 1.25, 0.16, d + 1.15, 0x5c361a, 0, 0.45 + h - 0.06, -0.1, g);
    const roof = new THREE.Mesh(hipRoofGeo, tex.mats.mangaloreRoof);
    roof.scale.set(w + 1.6, twoTier ? 2.45 : 2.15, d + 1.5);
    roof.position.set(0, 0.45 + h, -0.1);
    g.add(roof);
    box((w + 1.6) * 0.48, 0.2, 0.26, 0x8f2e16, 0, 0.45 + h + (twoTier ? 2.45 : 2.15), -0.1, g);

    if (twoTier) {
      const upper = box(w * 0.58, 2.0, d * 0.52, wallCol, 0, 0.45 + h + 0.9, -0.4, g);
      upper.material = plasterMat(wallCol);
      add3DWindow(g, 0, 0.45 + h + 0.95, -0.4 + d * 0.26, 1.2, 0.9, 0);
      const topRoof = new THREE.Mesh(hipRoofGeo, tex.mats.mangaloreRoof);
      topRoof.scale.set(w * 0.72, 1.55, d * 0.65);
      topRoof.position.set(0, 0.45 + h + 1.9, -0.4);
      g.add(topRoof);
      box(w * 0.34, 0.16, 0.22, 0x8f2e16, 0, 0.45 + h + 3.45, -0.4, g);
    }

    // Laterite stone front yard & compound wall + pillars + metal gate
    const cwMat = rng() < 0.65 ? tex.mats.laterite : plasterMat(wallCol);
    const frontZ = d / 2 + 1.15;
    const wallW = w * 0.34;
    const lw = new THREE.Mesh(new THREE.BoxGeometry(wallW, 1.05, 0.3), cwMat);
    lw.position.set(-w * 0.33, 0.52, frontZ);
    const rw = new THREE.Mesh(new THREE.BoxGeometry(wallW, 1.05, 0.3), cwMat);
    rw.position.set(w * 0.33, 0.52, frontZ);
    g.add(lw, rw);
    box(0.4, 1.45, 0.4, 0xe8dfd0, -w * 0.16, 0.72, frontZ, g);
    box(0.4, 1.45, 0.4, 0xe8dfd0, w * 0.16, 0.72, frontZ, g);
    box(w * 0.3, 0.9, 0.08, 0x2c3540, 0, 0.55, frontZ, g);

    return shadows(g);
  }

  function buildModernKeralaHouse(w, d) {
    const g = new THREE.Group();
    const baseCol = pickR([0xf4f4ef, 0xede5d8, 0xe8eef2, 0xf3ece4]);
    const accentCol = pickR([0x3b4856, 0x994a2e, 0x265c69, 0x6b4f3a]);
    const stories = rng() < 0.55 ? 2 : 3;
    const h = stories * 3.1;

    // Stepped 3D massing: main volume + offset side wing
    const mainBox = box(w * 0.68, h, d * 0.85, baseCol, -w * 0.14, h / 2, -0.2, g);
    mainBox.material = plasterMat(baseCol);
    const sideWing = box(w * 0.34, h - 1.2, d * 0.72, accentCol, w * 0.32, (h - 1.2) / 2, -0.35, g);
    sideWing.material = plasterMat(accentCol);

    // 3D recessed windows & sunshades across floors
    for (let fl = 0; fl < stories; fl++) {
      add3DWindow(g, -w * 0.14, 1.65 + fl * 3.1, -0.2 + d * 0.425, 1.45, 1.3, 0, 0x2d3748, 0xf4f4ef);
      if (fl < stories - 1) {
        add3DWindow(g, w * 0.32, 1.65 + fl * 3.1, -0.35 + d * 0.36, 1.0, 1.2, 0, 0x2d3748, 0xf4f4ef);
      }
    }

    // Flat roof slabs & parapet coping
    box(w * 0.74, 0.28, d * 0.92, accentCol, -w * 0.14, h + 0.14, -0.2, g);
    // Cantilevered upper balcony with 3D balustrade posts & glass panel
    box(w * 0.52, 0.22, 1.5, 0xe8e4dc, w * 0.16, 3.25, d * 0.42, g);
    const railGlass = box(w * 0.5, 0.78, 0.07, 0x6ec3de, w * 0.16, 3.74, d * 0.42 + 0.68, g);
    railGlass.material = new THREE.MeshStandardMaterial({ color: 0x6ec3de, roughness: 0.12, metalness: 0.3, transparent: true, opacity: 0.7 });
    box(w * 0.54, 0.08, 0.12, 0x2d3748, w * 0.16, 4.14, d * 0.42 + 0.68, g);

    // Wooden vertical slat louver feature
    for (let lx = -0.35; lx <= 0.35; lx += 0.22) {
      box(0.08, h * 0.85, 0.18, 0x7c4a2b, -w * 0.38 + lx, h * 0.44, d * 0.42, g);
    }

    // Rooftop water tank on stand
    box(0.85, 0.35, 0.85, 0xb8b2a8, -w * 0.25, h + 0.42, -0.5, g);
    add(cyl(0.46, 0.46, 1.05, 10), 0x1664a8, -w * 0.25, h + 1.1, -0.5, g);

    // Compound wall + gate
    const frontZ = d / 2 + 0.95;
    box(w * 0.32, 1.1, 0.26, baseCol, -w * 0.34, 0.55, frontZ, g);
    box(w * 0.32, 1.1, 0.26, baseCol, w * 0.34, 0.55, frontZ, g);
    box(w * 0.34, 0.95, 0.1, 0x3b3f47, 0, 0.52, frontZ, g);

    return shadows(g);
  }

  function buildKeralaShop(w, d, profile, isHeritage = false) {
    const g = new THREE.Group();
    const upperFloors = isHeritage ? 1 : (rng() < 0.45 ? 1 : 0);
    const h = 3.7 + upperFloors * 3.1;

    const wall = box(w, h, d, profile.wall, 0, h / 2, 0, g);
    wall.material = plasterMat(profile.wall);

    // Upper floor 3D recessed windows
    if (upperFloors > 0) {
      add3DWindow(g, -w * 0.24, 5.15, d / 2, 1.15, 1.25, 0);
      add3DWindow(g, w * 0.24, 5.15, d / 2, 1.15, 1.25, 0);
      // Small upper balcony ledge
      box(w * 0.72, 0.18, 0.85, 0xe2dbd0, 0, 3.8, d / 2 + 0.4, g);
      box(w * 0.72, 0.65, 0.08, 0x3b4856, 0, 4.2, d / 2 + 0.78, g);
    }

    // Ground floor rolling shutter + deep recessed glass display bay
    const sh = new THREE.Mesh(new THREE.BoxGeometry(w * 0.44, 2.35, 0.16), tex.mats.shutter);
    sh.position.set(-w * 0.22, 1.18, d / 2 + 0.06);
    g.add(sh);
    box(w * 0.4, 2.35, 0.22, 0x1e293b, w * 0.22, 1.18, d / 2 + 0.02, g);
    const dispGlass = box(w * 0.34, 1.55, 0.08, 0x8fd3f0, w * 0.22, 1.48, d / 2 + 0.12, g);
    dispGlass.material = new THREE.MeshStandardMaterial({ color: 0x8fd3f0, roughness: 0.15, metalness: 0.35 });

    // Framed signboard casing
    box(w * 0.94, 1.02, 0.24, 0x262932, 0, 3.12, d / 2 + 0.1, g);
    const signBoard = new THREE.Mesh(new THREE.BoxGeometry(w * 0.9, 0.92, 0.1), shopSignMats[profile.title]);
    signBoard.position.set(0, 3.12, d / 2 + 0.2);
    g.add(signBoard);

    // 3D shop awning + support struts
    if (profile.awning && awningMats[profile.awning]) {
      const awn = new THREE.Mesh(new THREE.BoxGeometry(w * 0.92, 0.12, 1.45), awningMats[profile.awning]);
      awn.position.set(0, 2.52, d / 2 + 0.68);
      awn.rotation.x = 0.24;
      g.add(awn);
      for (const sx of [-w * 0.4, w * 0.4]) {
        rod(V(sx, 2.15, d / 2 + 0.08), V(sx, 2.38, d / 2 + 1.25), 0.03, 0x333333, g);
      }
    }

    if (profile.kind === 'chaya') {
      add(cyl(0.22, 0.22, 0.62, 10), 0xd8dee6, w * 0.22, 1.15, d / 2 + 0.38, g);
      box(0.8, 0.55, 0.45, 0xf2c94c, -w * 0.04, 0.95, d / 2 + 0.4, g);
      box(0.85, 0.7, 0.5, 0x7c4a2b, w * 0.1, 0.35, d / 2 + 0.44, g);
      for (const cx of [-w * 0.25, w * 0.32]) {
        box(0.42, 0.38, 0.42, 0xe63946, cx, 0.2, d / 2 + 0.95, g);
        box(0.42, 0.4, 0.08, 0xe63946, cx, 0.55, d / 2 + 1.12, g);
      }
    } else if (profile.kind === 'bakery') {
      box(1.5, 0.95, 0.55, 0xfff0db, w * 0.16, 0.48, d / 2 + 0.4, g);
      box(1.4, 0.45, 0.45, 0x99d9ea, w * 0.16, 1.05, d / 2 + 0.4, g);
    } else if (profile.kind === 'hotel') {
      box(0.95, 0.08, 0.95, 0xf4f4f4, 0, 0.68, d / 2 + 0.98, g);
      box(0.12, 0.68, 0.12, 0x333333, 0, 0.34, d / 2 + 0.98, g);
      for (const sx of [-0.65, 0.65]) box(0.38, 0.36, 0.38, 0x2a9d8f, sx, 0.18, d / 2 + 0.98, g);
    } else if (profile.kind === 'veg') {
      box(0.75, 0.45, 0.55, 0x52b788, -w * 0.22, 0.23, d / 2 + 0.48, g);
      box(0.75, 0.45, 0.55, 0xe9c46a, w * 0.04, 0.23, d / 2 + 0.48, g);
    } else if (profile.kind === 'medical') {
      box(0.5, 0.16, 0.1, 0x10b981, -w * 0.38, 3.12, d / 2 + 0.28, g);
      box(0.16, 0.5, 0.1, 0x10b981, -w * 0.38, 3.12, d / 2 + 0.28, g);
    }

    if (isHeritage) {
      box(w + 0.9, 0.16, d + 0.9, 0x5c361a, 0, h - 0.04, 0, g);
      const roof = new THREE.Mesh(hipRoofGeo, tex.mats.mangaloreRoof);
      roof.scale.set(w + 1.3, 2.2, d + 1.3);
      roof.position.set(0, h, 0);
      g.add(roof);
      box((w + 1.3) * 0.48, 0.2, 0.24, 0x8f2e16, 0, h + 2.2, 0, g);
      for (const px of [-w * 0.35, w * 0.35]) {
        add(cyl(0.24, 0.18, 0.4, 8), 0xa85232, px, 0.2, d / 2 + 0.65, g);
        add(new THREE.SphereGeometry(0.38, 8, 6), 0x2d9b44, px, 0.58, d / 2 + 0.65, g);
      }
    } else {
      box(w + 0.25, 0.35, d + 0.25, 0xd8d2c7, 0, h + 0.15, 0, g);
      if (rng() < 0.7) {
        add(cyl(0.42, 0.42, 0.95, 10), rng() < 0.6 ? 0x146eb4 : 0x262930, w * 0.22, h + 0.75, -d * 0.15, g);
      }
    }

    return shadows(g);
  }

  function buildKochiApartment(w, d, floors, isWaterfront = false) {
    const g = new THREE.Group();
    const h = floors * 3.1;
    const col = isWaterfront
      ? pickR([0xf5f6f8, 0xe8eff5, 0xf4ece1])
      : pickR([0xf2eadb, 0xebd7c3, 0xe0ebf2, 0xe5ebd6, 0xf2d9dc]);
    const trim = pickR([0x3c4d63, 0xa84b2c, 0x1d6a7a, 0x5f4e43]);

    const tower = box(w, h, d, col, 0, h / 2, 0, g);
    tower.material = plasterMat(col);

    // 3D recessed window bays + balconies on every floor
    for (let fl = 0; fl < floors; fl++) {
      const fy = fl * 3.1 + 1.6;
      if (fl > 0 || isWaterfront) {
        add3DWindow(g, -w * 0.28, fy, d / 2, 1.25, 1.3, 0, 0x334155, 0xf4f2ec);
        add3DWindow(g, w * 0.28, fy, d / 2, 1.25, 1.3, 0, 0x334155, 0xf4f2ec);
        add3DWindow(g, -w / 2, fy, 0, 1.2, 1.2, -Math.PI / 2, 0x334155, 0xf4f2ec);
        add3DWindow(g, w / 2, fy, 0, 1.2, 1.2, Math.PI / 2, 0x334155, 0xf4f2ec);
      }
      if (fl >= 1) {
        const by = fl * 3.1 + 0.12;
        box(w * 0.44, 0.2, 1.15, 0xeef2f5, 0, by, d / 2 + 0.55, g);
        box(w * 0.44, 0.78, 0.08, trim, 0, by + 0.48, d / 2 + 1.08, g);
        // 3D AC condenser unit on side bay
        box(0.6, 0.44, 0.34, 0xdbe2ea, w * 0.35, fl * 3.1 + 1.15, d / 2 + 0.18, g);
        add(cyl(0.14, 0.14, 0.06, 8), 0x334155, w * 0.35, fl * 3.1 + 1.15, d / 2 + 0.36, g).rotation.x = Math.PI / 2;
      }
    }

    if (!isWaterfront) {
      const sp = pickR(SHOP_PROFILES);
      box(w * 0.88, 0.92, 0.2, 0x262932, 0, 2.9, d / 2 + 0.1, g);
      const sb = new THREE.Mesh(new THREE.BoxGeometry(w * 0.84, 0.82, 0.1), shopSignMats[sp.title]);
      sb.position.set(0, 2.9, d / 2 + 0.18);
      g.add(sb);
      const sh = new THREE.Mesh(new THREE.BoxGeometry(w * 0.72, 2.15, 0.14), tex.mats.shutter);
      sh.position.set(0, 1.08, d / 2 + 0.06);
      g.add(sh);
    }

    // External staircase shaft + stepped landing slabs
    box(1.7, h * 0.94, 1.35, trim, -w * 0.36, h * 0.47, -d / 2 - 0.5, g);
    for (let fl = 1; fl < floors; fl++) {
      box(2.1, 0.2, 1.65, 0xd8dee6, -w * 0.36, fl * 3.1, -d / 2 - 0.55, g);
    }

    // Roof parapet + lift room + water tanks on stands
    box(w + 0.35, 0.48, d + 0.35, trim, 0, h + 0.24, 0, g);
    box(w * 0.34, 1.7, d * 0.34, col, 0, h + 1.05, -d * 0.1, g);
    for (const tx of [-w * 0.24, w * 0.24]) {
      box(0.8, 0.3, 0.8, 0xa8a49c, tx, h + 0.55, d * 0.18, g);
      add(cyl(0.46, 0.46, 1.05, 10), tx < 0 ? 0x1565c0 : 0x22262c, tx, h + 1.15, d * 0.18, g);
    }

    return shadows(g);
  }

  function buildInfoparkTower(w, d, floors) {
    const g = new THREE.Group();
    const h = floors * 3.4;
    const frameCol = pickR([0xdce4ec, 0x2c3e50, 0xe8eef3]);

    const core = box(w, h, d, 0xffffff, 0, h / 2, 0, g);
    core.material = tex.mats.glassFacade;

    for (let fl = 1; fl <= floors; fl++) {
      box(w + 0.45, 0.26, d + 0.45, frameCol, 0, fl * 3.4, 0, g);
    }
    // Vertical architectural concrete fins
    for (const fx of [-w * 0.48, w * 0.48]) {
      box(0.45, h + 0.8, 0.75, frameCol, fx, h / 2 + 0.4, d * 0.46, g);
    }
    const crown = box(w + 0.9, 0.45, d * 0.72, 0x1b7a94, 0, h + 0.9, -0.3, g);
    crown.rotation.x = -0.14;
    // Entrance canopy
    box(w * 0.56, 0.3, 2.4, 0x164e63, 0, 3.4, d / 2 + 1.1, g);
    box(0.35, 3.4, 0.35, frameCol, -w * 0.24, 1.7, d / 2 + 2.0, g);
    box(0.35, 3.4, 0.35, frameCol, w * 0.24, 1.7, d / 2 + 2.0, g);

    return shadows(g);
  }

  function buildBeachShack(w, d, profile) {
    const g = new THREE.Group();
    const h = 3.0;
    // Wooden deck & airy timber pillars
    box(w + 0.6, 0.28, d + 1.6, 0x8b5a2b, 0, 0.14, 0.4, g);
    const body = box(w * 0.86, h, d * 0.72, profile.wall, 0, 0.28 + h / 2, -0.5, g);
    body.material = plasterMat(profile.wall);
    for (const px of [-w * 0.42, 0, w * 0.42]) {
      add(cyl(0.1, 0.12, h, 8), 0x6b3e1f, px, 0.28 + h / 2, d * 0.42, g);
    }
    // Thatched / coastal clay hip roof overhanging deck
    const roof = new THREE.Mesh(hipRoofGeo, tex.mats.mangaloreRoof);
    roof.scale.set(w + 1.5, 2.0, d + 2.0);
    roof.position.set(0, 0.28 + h, 0.1);
    g.add(roof);
    const sb = new THREE.Mesh(new THREE.BoxGeometry(w * 0.85, 0.75, 0.14), shopSignMats[profile.title]);
    sb.position.set(0, h + 0.1, d * 0.46);
    g.add(sb);
    // Beach umbrella & outdoor table
    box(0.95, 0.08, 0.95, 0xfef3c7, 0, 0.76, d * 0.35, g);
    add(cyl(0.05, 0.05, 1.9, 6), 0x7c4a2b, 0, 1.25, d * 0.35, g);
    add(new THREE.ConeGeometry(1.1, 0.42, 8), 0x0ea5e9, 0, 2.2, d * 0.35, g);
    return shadows(g);
  }

  const placed = [
    // Reserve TWINKY RIDER GARAGE plot along south side of A-B (-128, 18)
    { x: -128, z: 18, r: 22 },
    // Reserve CHAYA KADA HANGOUT plot along north side of Q-L (-205, -163.5)
    { x: -205, z: -162, r: 17 },
  ];

  // 1. Lulu Mall Kochi
  {
    const lg = new THREE.Group();
    const lx = 200;
    const lz = 36;
    lg.position.set(lx, 0, lz);
    lg.rotation.y = Math.PI;

    box(64, 15, 32, 0xf2efe9, 0, 7.5, 0, lg);
    box(22, 18.5, 22, 0xe4e9f0, 0, 9.25, 8, lg);
    const atr = box(20, 14.5, 6, 0xffffff, 0, 7.25, 19.5, lg);
    atr.material = tex.mats.glassFacade;
    box(26, 0.7, 5, 0xff7a18, 0, 4.6, 21.5, lg);
    const luluSign = new THREE.Mesh(
      new THREE.BoxGeometry(22, 3.0, 0.4),
      nightMats.makeSignMat(tex.signTex('LULU MALL KOCHI', 'SHOPPING • FOOD COURT • CINEMAS', '#0d3b66', '#ffffff', '#ffd23f'))
    );
    luluSign.position.set(0, 16.5, 19.8);
    lg.add(luluSign);

    box(68, 0.08, 15, 0x5c626e, 0, 0.03, 21, lg).receiveShadow = true;
    // Taxi & Auto Drop-off lane + signboard
    box(24, 0.1, 4.5, 0x334155, 0, 0.05, 28, lg);
    const dropSign = new THREE.Mesh(
      new THREE.BoxGeometry(10, 1.2, 0.2),
      nightMats.makeSignMat(tex.signTex('TAXI & AUTO DROP-OFF', 'LULU MALL PLAZA', '#ff7a18', '#ffffff', '#1d1b26'))
    );
    dropSign.position.set(0, 3.2, 26);
    lg.add(dropSign);
    // Multi-level parking structure on west wing
    const park = new THREE.Group();
    park.position.set(-44, 0, 2);
    for (let fl = 0; fl < 3; fl++) {
      box(18, 0.4, 24, 0xd1d5db, 0, fl * 3.2 + 0.2, 0, park);
      box(18.2, 0.9, 0.25, 0x475569, 0, fl * 3.2 + 0.85, 12, park);
    }
    for (const px of [-8.5, 8.5]) for (const pz of [-11, 0, 11]) box(0.6, 9.8, 0.6, 0x94a3b8, px, 4.9, pz, park);
    lg.add(park);

    const carCols = [0xf5f5f5, 0xc92a2a, 0x1c7ed6, 0xd9480f, 0x868e96];
    for (let i = 0; i < 6; i++) {
      const cx = -24 + i * 9.5;
      if (Math.abs(cx) < 6) continue;
      box(1.9, 0.9, 3.9, carCols[i % carCols.length], cx, 0.65, 23, lg);
      box(1.7, 0.65, 2.0, 0x263445, cx, 1.35, 23, lg);
    }

    shadows(lg);
    root.add(lg);
    placed.push({
      x: lx,
      z: lz,
      r: 44,
      // Use exact masonry/parking footprints for NPC/customer collision so the front drop-off plaza stays walkable
      solidRects: [
        { minX: lx - 32, maxX: lx + 32, minZ: lz - 16, maxZ: lz + 16 },
        { minX: lx - 10, maxX: lx + 10, minZ: lz - 22.5, maxZ: lz - 15.5 },
        { minX: lx + 35, maxX: lx + 53, minZ: lz - 14, maxZ: lz + 10 },
      ],
    });
  }

  // 2. Kochi Metro Viaduct & Station
  {
    const metro = new THREE.Group();
    box(560, 1.3, 6.8, 0xbab7ae, 0, 7.6, -13, metro);
    for (let x = -250; x <= 250; x += 25) {
      if (Math.abs(x + 80) > 12 && Math.abs(x - 80) > 12) {
        box(2, 10, 2, 0xa9a69e, x, 2, -13, metro);
        box(5.5, 0.9, 2.6, 0xb4b1a8, x, 6.5, -13, metro);
      }
    }
    box(38, 0.45, 10.5, 0xeaf2f6, 0, 11.4, -13, metro);
    box(38, 0.5, 0.4, 0x13a89e, 0, 11.2, -7.8, metro);
    box(38, 0.5, 0.4, 0x13a89e, 0, 11.2, -18.2, metro);
    const msSign = new THREE.Mesh(
      new THREE.BoxGeometry(16, 1.4, 0.2),
      nightMats.makeSignMat(tex.signTex('KOCHI METRO', 'MG ROAD / BROADWAY', '#13a89e', '#ffffff', '#ffd23f'))
    );
    msSign.position.set(0, 10.2, -7.6);
    metro.add(msSign);
    shadows(metro);
    root.add(metro);
  }

  // 3. Infopark Entrance Arch
  {
    const ig = new THREE.Group();
    ig.position.set(170, 0, -125);
    box(22, 0.1, 22, 0x4b943e, 0, 0.04, 0, ig);
    const arch = new THREE.Mesh(
      new THREE.BoxGeometry(14, 2.6, 0.8),
      nightMats.makeSignMat(tex.signTex('INFOPARK KOCHI', 'KAKKANAD IT CAMPUS', '#0f4c5c', '#ffffff', '#5bc0be'))
    );
    arch.position.set(0, 5.4, 0);
    box(1.1, 6.5, 1.1, 0xd8e2ea, -6.8, 3.25, 0, ig);
    box(1.1, 6.5, 1.1, 0xd8e2ea, 6.8, 3.25, 0, ig);
    ig.add(arch);
    shadows(ig);
    root.add(ig);
    placed.push({ x: 170, z: -125, r: 12 });
  }

  // 4. Chinese Fishing Nets (Cheena Vala) & Marine Drive Ferry Jetty
  function makeNet() {
    const g = new THREE.Group();
    const wood = 0x7a4a22;
    box(5, 0.4, 5, 0x9a6a3a, 0, 0, 0, g);
    rod(V(2.6, 0, -1.4), V(1.5, 5.6, 0), 0.16, wood, g);
    rod(V(2.6, 0, 1.4), V(1.5, 5.6, 0), 0.16, wood, g);
    const arm = add(cyl(0.12, 0.14, 9.08, 8), wood, -3, 5.6, 0, g);
    arm.rotation.z = Math.atan2(9, 1.2);
    rod(V(1.5, 5, 0), V(1.8, 0.2, 0), 0.04, 0x222222, g);
    const net = new THREE.ConeGeometry(3, 8, 4);
    net.rotateY(Math.PI / 4);
    const n1 = new THREE.Mesh(net, new THREE.MeshBasicMaterial({ color: 0x6b8f71, transparent: true, opacity: 0.3, side: THREE.DoubleSide }));
    const n2 = new THREE.Mesh(net, new THREE.MeshBasicMaterial({ color: 0x2b3a2b, wireframe: true }));
    n1.position.set(-7.5, 2.2, 0);
    n2.position.copy(n1.position);
    g.add(n1, n2);
    return shadows(g);
  }

  for (const x of [-242, -206, -168, -128]) {
    const n = makeNet();
    n.position.set(x, -0.1, 162.8);
    n.rotation.y = Math.PI / 2;
    root.add(n);
  }
  for (const z of [48, 88, 128]) {
    const n = makeNet();
    n.position.set(-296.5, -0.1, z);
    n.rotation.y = 0;
    root.add(n);
  }

  {
    const jg = new THREE.Group();
    jg.position.set(-18, 0, 164);
    box(6.5, 0.4, 15, 0x8b5a2b, 0, 0.0, 7.5, jg);
    box(7.2, 3.0, 5, 0x18588f, 0, 1.7, 3, jg);
    const jSign = new THREE.Mesh(
      new THREE.BoxGeometry(6.8, 1.0, 0.2),
      nightMats.makeSignMat(tex.signTex('MARINE DRIVE JETTY', 'KOCHI WATER METRO', '#13a89e'))
    );
    jSign.position.set(0, 3.6, 5.6);
    jg.add(jSign);
    root.add(shadows(jg));
  }

  // 5. Distant Background Skyline Silhouettes for Atmospheric Depth
  const bgMat = new THREE.MeshStandardMaterial({ color: 0x8fb0c7, roughness: 0.95 });
  for (let x = -270; x <= 280; x += 38) {
    const h = 18 + (Math.abs(Math.sin(x * 0.13)) * 26);
    const w = 16 + (Math.abs(Math.cos(x * 0.07)) * 12);
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, 14), bgMat);
    m.position.set(x, h / 2 - 0.5, -242 - (x % 3) * 8);
    root.add(m);
  }
  for (let z = -200; z <= 120; z += 44) {
    if (z > -45 && z < 32) continue; // keep Periyar Gateway & Munnar highway corridor clear
    const h = 16 + (Math.abs(Math.sin(z * 0.11)) * 24);
    const m = new THREE.Mesh(new THREE.BoxGeometry(16, h, 18), bgMat);
    m.position.set(324 + (z % 2) * 8, h / 2 - 0.5, z);
    root.add(m);
  }

  // --- Place Procedural Zone-Specific Kerala Buildings along Roads (using DISTRICTS config) ---
  let shopIdx = 0;
  let cafeIdx = 0;
  let shackIdx = 0;
  let corpIdx = 0;
  let buildingCount = 0;

  for (const e of EDGES.filter(ed => ed.region === 'kochi')) {
    const zone = e.zone;
    const cfg = DISTRICTS[zone] || DISTRICTS.broadway;
    for (const side of [-1, 1]) {
      let u = 7 + rng() * 5;
      while (u < e.len - 7) {
        let w = 9;
        let d = 8.5;
        if (zone === 'residential' || zone === 'cherai') {
          w = 8 + rng() * 3.2;
          d = 7.5 + rng() * 2.2;
        } else if (zone === 'fort_kochi') {
          w = 7.5 + rng() * 3.2;
          d = 7.5 + rng() * 2.2;
        } else if (zone === 'infopark') {
          w = 13 + rng() * 5;
          d = 11 + rng() * 4;
        } else if (zone === 'marine_drive') {
          w = 11 + rng() * 4;
          d = 9.5 + rng() * 3;
        } else if (zone === 'broadway') {
          w = 7.2 + rng() * 3.0;
          d = 7.5 + rng() * 2.5;
        } else {
          w = 8 + rng() * 4;
          d = 8 + rng() * 3;
        }

        const p = pointAt(e, Math.min(u + w / 2, e.len));
        const nx = p.tz;
        const nz = -p.tx;
        const setback = cfg.architecture.setback;
        const distOut = e.hw + setback + d / 2;
        const x = p.x + nx * side * distOut;
        const z = p.z + nz * side * distOut;
        const r = Math.hypot(w, d) * 0.52;

        let ok = z < 149 && z > -216 && x > -285 && x < 296;
        if (ok && x > -265 && x < 265 && Math.abs(z + 13) < 9.5 + d * 0.35) ok = false;
        if (ok && zone === 'marine_drive' && z > 138) ok = false;
        if (ok && e === EDGES[10] && z > 136) ok = false;
        if (ok && zone === 'cherai' && x > 290) ok = false; // preserve Cherai sandy beach open to water
        if (ok) {
          for (const [a, b] of [[0, 0], [1, 1], [1, -1], [-1, 1], [-1, -1]]) {
            const cx = x + p.tx * a * (w * 0.5) + nx * b * (d * 0.5);
            const cz = z + p.tz * a * (w * 0.5) + nz * b * (d * 0.5);
            if (clearance(cx, cz) < (zone === 'broadway' ? 1.4 : 1.9)) {
              ok = false;
              break;
            }
          }
        }
        if (ok && placed.some(q => Math.hypot(q.x - x, q.z - z) < q.r + r + (zone === 'broadway' ? 0.3 : 1.0))) ok = false;

        if (ok) {
          let mesh;
          const floors = cfg.architecture.minFloors + Math.floor(rng() * (cfg.architecture.maxFloors - cfg.architecture.minFloors + 1));
          if (zone === 'infopark') {
            if (rng() < 0.22) mesh = buildKeralaShop(w * 0.72, d * 0.72, CORP_CAFES[corpIdx++ % CORP_CAFES.length], false);
            else mesh = buildInfoparkTower(w, d, floors);
          } else if (zone === 'cherai') {
            if (rng() < 0.55) mesh = buildBeachShack(w, d, CHERAI_SHACKS[shackIdx++ % CHERAI_SHACKS.length]);
            else mesh = buildTraditionalKeralaHouse(w, d, false);
          } else if (zone === 'residential') {
            const roll = rng();
            if (roll < 0.55) mesh = buildTraditionalKeralaHouse(w, d, rng() < 0.35);
            else if (roll < 0.85) mesh = buildModernKeralaHouse(w, d);
            else mesh = buildKeralaShop(w * 0.85, d * 0.85, SHOP_PROFILES[shopIdx++ % 3]);
          } else if (zone === 'fort_kochi') {
            if (rng() < 0.55) {
              mesh = buildKeralaShop(w, d, HERITAGE_CAFES[cafeIdx++ % HERITAGE_CAFES.length], true);
            } else {
              mesh = buildTraditionalKeralaHouse(w, d, rng() < 0.45);
            }
          } else if (zone === 'marine_drive') {
            if (rng() < 0.68) mesh = buildKochiApartment(w, d, floors, true);
            else mesh = buildKeralaShop(w, d, SHOP_PROFILES[shopIdx++ % SHOP_PROFILES.length]);
          } else if (zone === 'lulu') {
            if (rng() < 0.62) mesh = buildKochiApartment(w, d, floors, false);
            else mesh = buildModernKeralaHouse(w, d);
          } else {
            const roll = rng();
            if (roll < 0.72) mesh = buildKeralaShop(w, d, SHOP_PROFILES[shopIdx++ % SHOP_PROFILES.length], false);
            else mesh = buildKochiApartment(w, d, Math.min(3, floors), false);
          }

          mesh.position.set(x, 0, z);
          mesh.rotation.y = Math.atan2(p.tx, p.tz) + (side > 0 ? -Math.PI / 2 : Math.PI / 2);
          root.add(mesh);
          placed.push({ x, z, r });
          buildingCount++;
        }

        u += w + cfg.architecture.spacing + rng() * 2.2;
      }
    }
  }

  return { root, buildingCount, placed };
}
