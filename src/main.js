import * as THREE from 'three';
import './style.css';
import {
  V, clamp, damp, rnd, pick, makeRng,
  toon, cyl, sph, rod, box, add, shadows, createContactShadow, canvasTex, createWorldTextures,
} from './world/materials.js';
import { NODES, EDGES, adj, near, clearance, pointAt, getGroundY, SHOPS, DESTS, ITEMS, SPECIALS, MUNNAR_SHOPS, MUNNAR_DESTS, MUNNAR_ITEMS } from './world/network.js';
import { buildRoadsAndLand } from './world/roads.js';
import { buildKochiBuildings } from './world/buildings.js';
import { buildVegetation } from './world/vegetation.js';
import { buildRoadsideProps } from './world/props.js';
import { buildVehiclePrototypes, stepAgent, pickFar, spawnTraffic, updateTrafficSpacing } from './world/traffic.js';
import { makeFishingBoat, makeKeralaCountryBoat, makePassengerFerry, makeWaterMetroCatamaran } from './world/boats.js';
import { makeBunjiHero } from './world/bunjiModel.js';
import { GARAGE, buildGarage } from './world/garage.js';
import { createMinimap } from './world/minimap.js';
import { REGIONS, detectRegionAt, createRegionManager } from './world/regionManager.js';
import { buildKochiMunnarConnector } from './world/connectors.js';
import { buildMunnarRegion, MUNNAR_COLLECTIBLES } from './world/regions/munnar.js';
import { buildVypinAndTerminals, detectVypinArea, FK_TERMINAL, VYPIN_TERMINAL } from './world/regions/vypin.js';
import { createJankarController, JANKAR_CONFIG } from './world/jankar.js';
import {
  REWARDS, UPGRADES, COSMETICS,
  loadSave, writeSave, clearSave, getScooterStats, computeDeliveryReward,
} from './game/economy.js';
import { createGarageUi } from './ui/garageUi.js';
import { CHAYA_KADA, buildChayaKada } from './world/chayaKada.js';
import { CHAYA_MENU, CHAYA_NPCS, SECRET_MISSIONS } from './game/chayaData.js';
import { createChayaKadaUi } from './ui/chayaKadaUi.js';
import { createGameMenuUi } from './ui/gameMenuUi.js';
import {
  DAY_CYCLE_SECONDS, TIME_PRESETS, createSkyDome, applyTimeOfDay, getTimePeriodName, formatClock,
} from './world/timeOfDay.js';
import { DISTRICTS, getDistrictAt } from './world/districts.js';
import { createNpcManager } from './world/npcs.js';
import { CUSTOMER_PERSONALITIES, createCustomerManager } from './world/customers.js';
import { createRenderer, setupEnvironmentIBL, createLightingRig } from './engine/renderSetup.js';
import { createCameraRig } from './engine/cameraRig.js';
import { ASSET_MANIFEST, loadModelOrFallback } from './engine/assetLoader.js';

const $ = id => document.getElementById(id);

/* ================= renderer / scene / IBL ================= */
const renderer = createRenderer($('c'));
const scene = new THREE.Scene();
scene.background = new THREE.Color(0xdaf0fc);
scene.fog = new THREE.Fog(0xdaf0fc, 145, 455);
setupEnvironmentIBL(renderer, scene);

const camera = new THREE.PerspectiveCamera(60, 1, 0.1, 950);
function resize() {
  const w = window.innerWidth;
  const h = window.innerHeight;
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
}
window.addEventListener('resize', resize);
resize();

const { hemi, sun, fillLight, rimLight, bunjiLight } = createLightingRig(scene);

/* ================= world textures ================= */
const tex = createWorldTextures();

/* ================= sea, backwaters & 3D sky dome ================= */
const seaTex = canvasTex(256, 256, (g, w, h) => {
  g.fillStyle = '#179ac0';
  g.fillRect(0, 0, w, h);
  for (let i = 0; i < 18; i++) {
    g.fillStyle = i % 2 ? 'rgba(38, 185, 215, 0.25)' : 'rgba(12, 120, 155, 0.2)';
    g.beginPath();
    g.ellipse((i * 47) % w, (i * 73) % h, 38, 12, 0.2, 0, Math.PI * 2);
    g.fill();
  }
  g.strokeStyle = 'rgba(255,255,255,.32)';
  g.lineWidth = 2;
  for (let i = 0; i < 22; i++) {
    const x = Math.random() * (w - 30);
    const y = Math.random() * h;
    g.beginPath();
    g.moveTo(x, y);
    g.quadraticCurveTo(x + 14, y - 5, x + 28, y);
    g.stroke();
  }
});
seaTex.wrapS = seaTex.wrapT = THREE.RepeatWrapping;
seaTex.repeat.set(96, 96);
const sea = new THREE.Mesh(
  new THREE.PlaneGeometry(1700, 1700),
  new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: seaTex,
    bumpMap: tex.waterBump,
    bumpScale: 0.28,
    roughness: 0.12,
    metalness: 0.24,
    envMapIntensity: 1.35,
  })
);
sea.rotation.x = -Math.PI / 2;
sea.position.set(0, -2.2, 0);
sea.receiveShadow = true;
scene.add(sea);

// Shallow translucent turquoise water shelf hugging Fort Kochi, Marine Drive & Cherai shores
const shallowMat = new THREE.MeshStandardMaterial({
  color: 0x35d0db,
  roughness: 0.16,
  metalness: 0.12,
  transparent: true,
  opacity: 0.34,
  envMapIntensity: 1.1,
});
const shallowSouth = new THREE.Mesh(new THREE.PlaneGeometry(660, 26), shallowMat);
shallowSouth.rotation.x = -Math.PI / 2;
shallowSouth.position.set(8, -2.02, 177);
const shallowWest = new THREE.Mesh(new THREE.PlaneGeometry(24, 420), shallowMat);
shallowWest.rotation.x = -Math.PI / 2;
shallowWest.position.set(-312, -2.02, -30);
const shallowEast = new THREE.Mesh(new THREE.PlaneGeometry(24, 185), shallowMat);
shallowEast.rotation.x = -Math.PI / 2;
shallowEast.position.set(326, -2.02, 82);
scene.add(shallowSouth, shallowWest, shallowEast);

const sky = new THREE.Group();
scene.add(sky);
const skyDome = createSkyDome();
sky.add(skyDome.mesh);

const sunDisc = new THREE.Mesh(
  new THREE.SphereGeometry(14, 20, 14),
  new THREE.MeshBasicMaterial({ color: 0xfff3b2, fog: false })
);
sunDisc.position.set(110, 118, -320);
sky.add(sunDisc);
const halo = new THREE.Mesh(
  new THREE.SphereGeometry(26, 20, 14),
  new THREE.MeshBasicMaterial({ color: 0xfff3b2, transparent: true, opacity: 0.2, fog: false })
);
halo.position.copy(sunDisc.position);
sky.add(halo);
const moonDisc = new THREE.Mesh(
  new THREE.SphereGeometry(11, 18, 12),
  new THREE.MeshBasicMaterial({ color: 0xe6efff, fog: false })
);
moonDisc.position.set(-110, 118, -160);
sky.add(moonDisc);

const cloudMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.95, metalness: 0, fog: false });
const clouds = [];
for (let i = 0; i < 11; i++) {
  const c = new THREE.Group();
  for (let k = 0; k < 5; k++) {
    add(sph(1, 10, 8), cloudMat, k * 1.25 - 2.4, Math.sin(k * 1.8) * 0.42, (k % 2) * 0.4, c).scale.set(1.55 + (k % 2) * 0.45, 0.95, 1.15);
  }
  c.scale.setScalar(rnd(7, 13));
  c.position.set(rnd(-300, 300), rnd(58, 98), -rnd(150, 350));
  c.userData.s = rnd(0.5, 1.4);
  sky.add(c);
  clouds.push(c);
}

/* ================= Multi-Region World Manager (Kochi + Bridge + Munnar) ================= */
const regionManager = createRegionManager(scene);
const connectorBridge = buildKochiMunnarConnector(scene, tex);
const vypinWorld = buildVypinAndTerminals(scene, tex);
const jankarManager = createJankarController(scene, tex);

let S_bcount = 0;
let kochiPlaced = [];
let garageObj = { garageLight: null, padRing: null };
let chayaObj = { root: null, padRing: null, chayaLight: null, update: () => {}, triggerEatDrink: () => {} };
const cars = [];
const boats = [];
let kochiNpcManager = null;
let kochiTraffic = [];
let munnarData = null;
let munnarTraffic = [];
let munnarNpcManager = null;
const vehicleProtos = buildVehiclePrototypes();

regionManager.register('kochi', {
  build: () => {
    const root = new THREE.Group();
    buildRoadsAndLand(root, tex);
    const { buildingCount, placed } = buildKochiBuildings(root, tex);
    S_bcount = buildingCount;
    kochiPlaced = placed;
    garageObj = buildGarage(root, tex);
    chayaObj = buildChayaKada(root, tex);
    buildVegetation(root, placed);
    buildRoadsideProps(root, tex, placed);

    // Kochi Metro train
    cars.length = 0;
    for (let k = 0; k < 4; k++) {
      const c = new THREE.Group();
      box(2.7, 2.7, 9.8, 0xf3f6f8, 0, 0, 0, c, 0.02);
      box(2.72, 0.55, 9.82, 0x13a89e, 0, -0.55, 0, c);
      box(2.74, 0.8, 8.6, 0x1c3552, 0, 0.55, 0, c);
      box(2.74, 0.12, 9.8, 0x13a89e, 0, 1.3, 0, c);
      shadows(c);
      root.add(c);
      cars.push(c);
    }

    // Overhauled Kochi Boats & Water Metro Catamaran Ferries
    boats.length = 0;
    for (let i = 0; i < 6; i++) {
      const b = i % 3 === 0 ? makeKeralaCountryBoat() : makeFishingBoat(i % 2 ? 0xd62828 : 0x1d4ed8);
      const bx = -225 + i * 78;
      const bz = rnd(186, 224);
      b.position.set(bx, -2.05, bz);
      b.rotation.y = Math.PI / 2 + rnd(-0.25, 0.25);
      b.userData.baseX = bx;
      b.userData.baseZ = bz;
      b.userData.speed = i % 2 === 0 ? 1.8 : -1.4;
      b.userData.axis = 'x';
      root.add(b);
      boats.push(b);
    }
    for (let i = 0; i < 3; i++) {
      const b = i === 1 ? makeKeralaCountryBoat() : makeFishingBoat(0xe8590c);
      const bx = -328 - i * 18;
      const bz = 40 + i * 44;
      b.position.set(bx, -2.05, bz);
      b.rotation.y = rnd(-0.2, 0.2);
      b.userData.baseX = bx;
      b.userData.baseZ = bz;
      b.userData.speed = i % 2 === 0 ? 1.5 : -1.5;
      b.userData.axis = 'z';
      root.add(b);
      boats.push(b);
    }
    {
      const ferry = makePassengerFerry();
      ferry.position.set(-40, -2.0, 205);
      ferry.rotation.y = Math.PI / 2;
      ferry.userData.baseX = -40;
      ferry.userData.baseZ = 205;
      ferry.userData.speed = 4.2;
      ferry.userData.axis = 'x';
      root.add(ferry);
      boats.push(ferry);

      const metroFerry = makeWaterMetroCatamaran();
      metroFerry.position.set(140, -2.0, 222);
      metroFerry.rotation.y = -Math.PI / 2;
      metroFerry.userData.baseX = 140;
      metroFerry.userData.baseZ = 222;
      metroFerry.userData.speed = -5.4;
      metroFerry.userData.axis = 'x';
      root.add(metroFerry);
      boats.push(metroFerry);
    }

    kochiTraffic = spawnTraffic(root, vehicleProtos, { x: -200, z: -4 }, { region: 'kochi', count: 24 });
    kochiNpcManager = createNpcManager(root, kochiTraffic, { region: 'kochi' });
    return root;
  },
  update: (dt, ctx) => {
    if (kochiNpcManager) kochiNpcManager.update(dt, P, S.timePeriod, S.garageOpen || S.chayaOpen);
    if (chayaObj) chayaObj.update(S.clock, dt, P, S.chayaOpen, ctx?.nightFactor ?? 0);
  },
});

regionManager.register('munnar', {
  build: () => {
    munnarData = buildMunnarRegion(tex);
    munnarTraffic = spawnTraffic(munnarData.root, vehicleProtos, { x: -200, z: -4 }, {
      region: 'munnar',
      count: 8,
      hill: true,
      minStartDist: 10,
      speedMult: 0.9,
    });
    munnarNpcManager = createNpcManager(munnarData.root, munnarTraffic, { region: 'munnar' });
    // Apply already-collected state
    for (const c of munnarData.collectibles) {
      if (S.collectedIds && S.collectedIds.includes(c.id)) {
        c.collected = true;
        c.mesh.visible = false;
      }
    }
    return munnarData.root;
  },
  onLoad: () => {
    if (!munnarData) return;
    for (const c of munnarData.collectibles) {
      const has = S.collectedIds && S.collectedIds.includes(c.id);
      c.collected = !!has;
      if (c.mesh) c.mesh.visible = !has;
    }
  },
  update: (dt, ctx) => {
    if (munnarData) munnarData.update(dt, ctx);
    if (munnarNpcManager) munnarNpcManager.update(dt, P, S.timePeriod, S.garageOpen);
  },
});

/* ================= hazards, collectibles & props ================= */

function makePothole(scale = 1.0) {
  const g = new THREE.Group();
  const rim = add(cyl(1.55, 1.68, 0.045, 14), 0x353840, 0, 0.022, 0, g);
  rim.scale.set(1.08, 1, 0.88);
  const puddle = add(
    cyl(1.22, 1.32, 0.055, 14),
    toon(0x4cb5df, { roughness: 0.15, metalness: 0.2 }),
    0,
    0.036,
    0,
    g
  );
  puddle.scale.set(1.05, 1, 0.85);
  const r = new THREE.Mesh(
    new THREE.RingGeometry(0.75, 0.92, 20),
    new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.48, side: THREE.DoubleSide })
  );
  r.rotation.x = -Math.PI / 2;
  r.position.y = 0.08;
  r.name = 'rip';
  g.add(r);
  g.scale.setScalar(scale);
  return g;
}

function makePeel() {
  const g = new THREE.Group();
  add(sph(0.3, 10, 6), 0xffe135, 0, 0.1, 0, g).scale.set(1, 0.25, 0.6);
  for (let k = 0; k < 3; k++) {
    const p = box(0.13, 0.04, 0.6, 0xf2cf1d, 0, 0.12, 0, g);
    p.rotation.set(0, k * 2.1, 0.25);
    p.position.set(Math.sin(k * 2.1) * 0.3, 0.14, Math.cos(k * 2.1) * 0.3);
  }
  add(sph(0.06, 6, 5), 0x4a2f12, 0, 0.2, 0, g);
  return g;
}

function makeCoin() {
  const g = new THREE.Group();
  add(cyl(0.45, 0.45, 0.12, 14), toon(0xffc928, { roughness: 0.25, metalness: 0.45 }), 0, 0.9, 0, g, 0.08).rotation.x = Math.PI / 2;
  return g;
}

const proto = {
  ...vehicleProtos,
  pothole: makePothole(1.0),
  peel: shadows(makePeel()),
  coin: makeCoin(),
  ramp: (() => {
    const g = new THREE.Group();
    box(3.4, 0.3, 4.6, 0xe8a317, 0, 0.55, 0, g, 0.04).rotation.x = 0.3;
    return shadows(g);
  })(),
};

/* ================= drop-off gate ================= */
const gateCanvas = document.createElement('canvas');
gateCanvas.width = 1024;
gateCanvas.height = 160;
const gateTex = new THREE.CanvasTexture(gateCanvas);
gateTex.colorSpace = THREE.SRGBColorSpace;
const checkTex = canvasTex(256, 32, g => {
  for (let i = 0; i < 16; i++) {
    for (let j = 0; j < 2; j++) {
      g.fillStyle = (i + j) % 2 ? '#111' : '#fff';
      g.fillRect(i * 16, j * 16, 16, 16);
    }
  }
});
checkTex.magFilter = THREE.NearestFilter;
const gate = new THREE.Group();
for (const x of [-10, 10]) box(0.9, 9, 0.9, 0xff7a18, x, 4.5, 0, gate, 0.04);
const gm = [toon(0x333333), toon(0x333333), toon(0x333333), toon(0x333333), new THREE.MeshBasicMaterial({ map: gateTex }), new THREE.MeshBasicMaterial({ map: gateTex })];
add(new THREE.BoxGeometry(20, 3, 0.5), gm[0], 0, 8, 0, gate).material = gm;
const strip = new THREE.Mesh(new THREE.PlaneGeometry(17, 2.4), new THREE.MeshBasicMaterial({ map: checkTex }));
strip.rotation.x = -Math.PI / 2;
strip.position.y = 0.04;
gate.add(strip);
gate.visible = false;
scene.add(gate);

/* ================= Bunji Hero Scooter & Monty ================= */
const bunji = makeBunjiHero();
scene.add(bunji.g);
const bunjiShadow = createContactShadow(0.95, 1.45);
scene.add(bunjiShadow);

function makeMonty() {
  const g = new THREE.Group();
  const B = 0x8a5a2e;
  const T = 0xdaa869;
  const D = 0x3a2410;
  add(sph(0.42), B, 0, 0.95, 0.05, g, 0.05).scale.set(0.9, 1, 1.2);
  add(sph(0.3), T, 0, 0.85, -0.25, g).scale.set(0.7, 0.8, 0.5);
  add(sph(0.3), B, 0, 1.55, -0.35, g, 0.05);
  const cap = new THREE.Mesh(
    new THREE.SphereGeometry(0.31, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.5),
    toon(0x2a6fdb)
  );
  cap.position.set(0, 1.6, -0.33);
  g.add(cap);
  box(0.3, 0.03, 0.18, 0x2a6fdb, 0, 1.63, -0.04, g);
  add(sph(0.2), T, 0, 1.5, -0.58, g).scale.set(1, 0.9, 0.6);
  for (const s of [-1, 1]) {
    add(sph(0.045, 8, 6), 0x111111, s * 0.09, 1.58, -0.74, g);
    add(sph(0.11, 8, 6), T, s * 0.3, 1.6, -0.3, g);
    box(0.12, 0.025, 0.03, D, s * 0.09, 1.66, -0.76, g).rotation.z = -s * 0.35;
  }
  add(sph(0.05, 6, 5), D, 0, 1.5, -0.76, g);
  box(0.16, 0.03, 0.03, 0x3a1a10, 0, 1.42, -0.76, g);
  rod(V(0, 0.9, 0.55), V(0, 1.2, 0.95), 0.06, B, g);
  rod(V(0, 1.2, 0.95), V(0, 1.65, 1.0), 0.05, B, g);
  const bag = box(0.65, 0.55, 0.4, 0xff7a18, 0, 1.0, -0.85, g, 0.05);
  bag.add(box(0.67, 0.1, 0.42, 0xffd23f, 0, 0.1, 0, null));
  bag.visible = false;
  for (const s of [-1, 1]) rod(V(s * 0.35, 1.2, -0.1), V(s * 0.3, 1.0, -0.75), 0.07, B, g);
  const legs = [];
  for (const s of [-1, 1]) {
    const l = new THREE.Group();
    l.position.set(s * 0.22, 0.8, 0.3);
    add(cyl(0.1, 0.09, 0.8, 8), B, 0, -0.4, 0, l);
    add(sph(0.12, 8, 6), T, 0, -0.8, -0.08, l);
    g.add(l);
    legs.push(l);
  }
  g.add(createContactShadow(0.65, 0.75));
  g.scale.setScalar(1.25);
  shadows(g, false);
  return { g, legs, bag };
}

/* ================= game state, persistent wallet & garage ================= */
const START = { x: -200, z: -4, h: -Math.PI / 2 };
const WALL = 1.5;
const DAMAGE_COOLDOWN = 1.0;

let saveData = loadSave();

const S = {
  running: false,
  free: false,
  paused: false,
  garageOpen: false,
  chayaOpen: false,
  guideOpen: false,
  fullMapOpen: false,
  guideCompleted: Boolean(saveData.guideCompleted),
  suspendedOrder: null,
  clock: 0,
  timeOfDay: saveData.timeOfDay ?? 0.46,
  timeAuto: saveData.timeAuto ?? true,
  timePeriod: getTimePeriodName(saveData.timeOfDay ?? 0.46),
  timeSaveAcc: 0,
  salary: 0,
  tips: 0,
  wallet: saveData.wallet,
  upgrades: saveData.upgrades,
  unlockedCosmetics: saveData.unlockedCosmetics,
  equippedCosmetics: saveData.equippedCosmetics,
  currentRegion: 'kochi',
  discoveredRegions: saveData.discoveredRegions || ['kochi'],
  collectedIds: saveData.collectedIds || [],
  discoveredSecretOrders: saveData.discoveredSecretOrders || [],
  completedSecretOrders: saveData.completedSecretOrders || [],
  chayaVisits: saveData.chayaVisits || 0,
  chayaMonty: null,
  chayaMontyCd: 0,
  food: 100,
  timeLeft: 0,
  timeMax: 1,
  order: null,
  orderState: 'NONE', // 'NONE' | 'AVAILABLE' | 'COLLECTED' | 'DELIVERED'
  isCarryingFood: false,
  damageCd: 0,
  phase: 'pickup',
  hasBag: true,
  foodOwner: 'none', // 'none' | 'bunji' | 'monty'
  deliverySeq: null,
  customer: null,
  count: 0,
  monty: null,
  montyLogs: [],
  montyTimestamps: { theft: null, escapeStart: null, recovery: null },
  shake: 0,
  muted: false,
};

function logMontyEvent(reason, extra = {}) {
  const M = S.monty;
  const dist = M ? Math.hypot(M.x - P.x, M.z - P.z) : null;
  const entry = {
    t: Number(S.clock.toFixed(4)),
    montyState: M ? M.state : 'NONE',
    foodOwner: S.foodOwner,
    hasBag: S.hasBag,
    player: [Number(P.x.toFixed(2)), Number(P.y.toFixed(2)), Number(P.z.toFixed(2))],
    monty: M ? [Number(M.x.toFixed(2)), Number(getGroundY(M.x, M.z).toFixed(2)), Number(M.z.toFixed(2))] : null,
    dist: dist !== null ? Number(dist.toFixed(3)) : null,
    theftTs: S.montyTimestamps.theft,
    escapeTs: S.montyTimestamps.escapeStart,
    recoveryTs: S.montyTimestamps.recovery,
    reason,
    ...extra,
  };
  S.montyLogs.push(entry);
  if (S.montyLogs.length > 250) S.montyLogs.shift();
  if (S.montyDebugConsole) console.info('[MONTY-DIAG]', JSON.stringify(entry));
  return entry;
}

bunji.applyCosmetics(S.equippedCosmetics);

const P = {
  x: START.x,
  z: START.z,
  h: START.h,
  vx: 0,
  vz: 0,
  speed: 0,
  steer: 0,
  y: 0,
  vy: 0,
  air: false,
  airT: 0,
  spin: 0,
  inv: 0,
  slow: 0,
};
const keys = { up: false, down: false, left: false, right: false, boost: false };

function syncSave() {
  saveData.wallet = Math.max(0, Math.round(S.wallet));
  saveData.timeOfDay = S.timeOfDay;
  saveData.timeAuto = S.timeAuto;
  saveData.upgrades = S.upgrades;
  saveData.unlockedCosmetics = S.unlockedCosmetics;
  saveData.equippedCosmetics = S.equippedCosmetics;
  saveData.discoveredRegions = S.discoveredRegions;
  saveData.collectedIds = S.collectedIds;
  saveData.discoveredSecretOrders = S.discoveredSecretOrders;
  saveData.completedSecretOrders = S.completedSecretOrders;
  saveData.chayaVisits = S.chayaVisits;
  saveData.guideCompleted = Boolean(S.guideCompleted);
  writeSave(saveData);
}

function addMoney(amount, label = '') {
  if (!(amount > 0)) return;
  S.wallet = Math.max(0, Math.round(S.wallet + amount));
  saveData.totalEarned = (saveData.totalEarned || 0) + amount;
  syncSave();
  if (label) toast(`${label} +₹${Math.round(amount)}`, 'good');
}

function spendMoney(amount) {
  if (amount < 0 || S.wallet < amount) return false;
  S.wallet = Math.max(0, Math.round(S.wallet - amount));
  syncSave();
  return true;
}

function buyUpgrade(id) {
  const up = UPGRADES.find(u => u.id === id);
  if (!up) return { ok: false, msg: 'Unknown upgrade.' };
  const curLv = S.upgrades[id] || 0;
  if (curLv >= 3) return { ok: false, msg: `${up.name} is already at Max Level 3.` };
  const price = up.prices[curLv];
  if (S.wallet < price) return { ok: false, msg: `Insufficient funds! Need ₹${price} (have ₹${S.wallet}).` };
  if (!spendMoney(price)) return { ok: false, msg: 'Purchase failed.' };
  S.upgrades[id] = curLv + 1;
  syncSave();
  toast(`Upgraded ${up.name} Lv ${curLv + 1} (−₹${price})`, 'good');
  beep(760, 0.15, 'triangle', 0.06);
  hud();
  return { ok: true, msg: `Purchased ${up.levels[curLv].title} (−₹${price})!` };
}

function buyCosmetic(cat, id) {
  const list = COSMETICS[cat] || [];
  const item = list.find(x => x.id === id);
  if (!item) return { ok: false, msg: 'Item not found.' };
  const unlocked = S.unlockedCosmetics[cat] || (S.unlockedCosmetics[cat] = []);
  if (unlocked.includes(id)) return equipCosmetic(cat, id);
  if (S.wallet < item.price) return { ok: false, msg: `Need ₹${item.price} for ${item.name} (have ₹${S.wallet}).` };
  if (!spendMoney(item.price)) return { ok: false, msg: 'Purchase failed.' };
  unlocked.push(id);
  S.equippedCosmetics[cat] = id;
  syncSave();
  bunji.applyCosmetics(S.equippedCosmetics);
  toast(`Unlocked ${item.name} (−₹${item.price})`, 'good');
  beep(780, 0.14, 'triangle', 0.06);
  hud();
  return { ok: true, msg: `Unlocked & equipped ${item.name} (−₹${item.price})!` };
}

function equipCosmetic(cat, id) {
  const unlocked = S.unlockedCosmetics[cat] || [];
  if (!unlocked.includes(id)) return { ok: false, msg: 'Item is locked.' };
  S.equippedCosmetics[cat] = id;
  syncSave();
  bunji.applyCosmetics(S.equippedCosmetics);
  beep(620, 0.08, 'triangle', 0.05);
  return { ok: true, msg: 'Style equipped!' };
}

function reloadSave() {
  saveData = loadSave();
  S.wallet = saveData.wallet;
  S.timeOfDay = saveData.timeOfDay ?? 0.46;
  S.timeAuto = saveData.timeAuto ?? true;
  S.timePeriod = getTimePeriodName(S.timeOfDay);
  S.upgrades = saveData.upgrades;
  S.unlockedCosmetics = saveData.unlockedCosmetics;
  S.equippedCosmetics = saveData.equippedCosmetics;
  S.discoveredRegions = saveData.discoveredRegions || ['kochi'];
  S.collectedIds = saveData.collectedIds || [];
  S.discoveredSecretOrders = saveData.discoveredSecretOrders || [];
  S.completedSecretOrders = saveData.completedSecretOrders || [];
  S.chayaVisits = saveData.chayaVisits || 0;
  S.guideCompleted = Boolean(saveData.guideCompleted);
  if (munnarData) {
    for (const c of munnarData.collectibles) {
      const has = S.collectedIds.includes(c.id);
      c.collected = has;
      if (c.mesh) c.mesh.visible = !has;
    }
  }
  bunji.applyCosmetics(S.equippedCosmetics);
  updateTimeVisuals();
  hud();
}

/* ================= audio, toasts, particles ================= */
let AC = null;
function beep(f = 440, d = 0.12, type = 'square', v = 0.04, slide = 0) {
  if (S.muted) return;
  try {
    AC = AC || new (window.AudioContext || window.webkitAudioContext)();
    const o = AC.createOscillator();
    const g = AC.createGain();
    const t = AC.currentTime;
    o.type = type;
    o.frequency.setValueAtTime(f, t);
    if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(40, f + slide), t + d);
    g.gain.setValueAtTime(v, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + d);
    o.connect(g);
    g.connect(AC.destination);
    o.start(t);
    o.stop(t + d);
  } catch (e) { /* audio is optional */ }
}

function toast(text, cls = '') {
  const b = $('toasts');
  while (b.children.length > 3) b.firstChild.remove();
  const d = document.createElement('div');
  d.className = 'toast ' + cls;
  d.textContent = text;
  b.appendChild(d);
  setTimeout(() => d.remove(), 2100);
}

const parts = [];
let pIdx = 0;
{
  const pg = new THREE.SphereGeometry(0.12, 6, 5);
  for (let i = 0; i < 70; i++) {
    const m = new THREE.Mesh(pg, new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true }));
    m.visible = false;
    scene.add(m);
    parts.push({ m, life: 0, max: 1, v: new THREE.Vector3() });
  }
}
function burst(x, y, z, color, n = 14, power = 5) {
  for (let i = 0; i < n; i++) {
    const p = parts[pIdx++ % parts.length];
    p.life = p.max = rnd(0.4, 0.8);
    p.m.visible = true;
    p.m.material.color.setHex(color);
    p.m.position.set(x, y, z);
    p.v.set(rnd(-1, 1) * power + P.vx * 0.4, rnd(2, power + 3), rnd(-1, 1) * power + P.vz * 0.4);
  }
}

/* ================= props, hazards, traffic ================= */
const objs = [];
function addObj(type, x, z, yaw = 0, scale = 1) {
  const m = type === 'pothole' ? makePothole(scale) : proto[type].clone();
  const y = getGroundY(x, z);
  m.position.set(x, y, z);
  m.rotation.y = yaw;
  scene.add(m);
  const o = {
    type,
    m,
    x,
    y,
    z,
    yaw,
    scale,
    done: false,
    air: false,
    gone: false,
    ttl: 0,
    rip: m.getObjectByName('rip'),
  };
  objs.push(o);
  return o;
}

const KOCHI_EDGES = EDGES.filter(e => e.region === 'kochi');
const MUNNAR_EDGES = EDGES.filter(e => e.region === 'munnar');

function roadPoint(lat, pool = KOCHI_EDGES) {
  for (;;) {
    let r = Math.random() * pool.reduce((a, e) => a + e.len, 0);
    let e = pool[0];
    for (const q of pool) {
      if (r < q.len) {
        e = q;
        break;
      }
      r -= q.len;
    }
    const p = pointAt(e, rnd(24, Math.max(28, e.len - 24)));
    const l = rnd(-1, 1) * Math.min(lat, e.hw - 1.8);
    const x = p.x + p.tz * l;
    const z = p.z - p.tx * l;
    if (Math.hypot(x - START.x, z - START.z) > 48) return { x, z, yaw: Math.atan2(p.tx, p.tz), p, e };
  }
}

{
  const phRng = makeRng(2029);
  const potholes = [];
  const placeSparse = (pool, targetCount, scaleRange) => {
    let tries = 0;
    let placed = 0;
    while (placed < targetCount && tries < 80) {
      tries++;
      const e = pool[Math.floor(phRng() * pool.length)];
      if (e.len < 55) continue;
      const u = 26 + phRng() * (e.len - 52);
      const p = pointAt(e, u);
      const l = (phRng() * 2 - 1) * Math.max(0.8, e.hw - 2.0);
      const x = p.x + p.tz * l;
      const z = p.z - p.tx * l;
      if (Math.hypot(x - START.x, z - START.z) < 55) continue;
      if (potholes.some(q => Math.hypot(q.x - x, q.z - z) < 34)) continue;
      const sc = scaleRange[0] + phRng() * (scaleRange[1] - scaleRange[0]);
      potholes.push({ x, z, yaw: phRng() * Math.PI * 2, sc });
      addObj('pothole', x, z, phRng() * Math.PI * 2, sc);
      placed++;
    }
  };
  placeSparse(KOCHI_EDGES.filter(e => e.kind === 'main'), 1, [0.75, 0.9]);
  placeSparse(KOCHI_EDGES.filter(e => e.kind === 'commercial' || e.kind === 'coastal'), 3, [0.8, 1.05]);
  placeSparse(KOCHI_EDGES.filter(e => e.kind === 'residential'), 5, [0.8, 1.1]);
  placeSparse(KOCHI_EDGES.filter(e => e.kind === 'construction'), 2, [0.95, 1.15]);
  placeSparse(MUNNAR_EDGES, 3, [0.75, 0.95]);
}

for (let i = 0; i < 6; i++) {
  const q = roadPoint(3);
  addObj('ramp', q.x, q.z, q.yaw + Math.PI);
}
for (let i = 0; i < 8; i++) {
  const q = roadPoint(4);
  for (let k = 0; k < 5; k++) addObj('coin', q.x + q.p.tx * k * 4, q.z + q.p.tz * k * 4);
}

regionManager.load('kochi');
const traffic = kochiTraffic;
const npcManager = kochiNpcManager;

regionManager.onChange((kind, reg) => {
  if (kind === 'discover') {
    syncSave();
    toast(`✨ Discovered ${reg.name}: ${reg.subtitle}!`, 'big');
    beep(820, 0.18, 'triangle', 0.06);
  } else if (kind === 'enter' && S.running) {
    toast(`Entering ${reg.name}`, 'good');
  }
});

/* ================= marker, orders, Monty ================= */
const markCanvas = document.createElement('canvas');
markCanvas.width = 512;
markCanvas.height = 100;
const markTex = new THREE.CanvasTexture(markCanvas);
markTex.colorSpace = THREE.SRGBColorSpace;
function drawMark(t, c) {
  const g = markCanvas.getContext('2d');
  g.fillStyle = c;
  g.fillRect(0, 0, 512, 100);
  g.fillStyle = '#fff';
  g.font = 'bold 44px Trebuchet MS, Arial, sans-serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(t, 256, 52, 490);
  markTex.needsUpdate = true;
}

const mark = new THREE.Group();
scene.add(mark);
const beam = new THREE.Mesh(
  new THREE.CylinderGeometry(2.4, 2.4, 22, 16, 1, true),
  new THREE.MeshBasicMaterial({ color: 0xff9a3c, transparent: true, opacity: 0.35, side: THREE.DoubleSide, fog: false })
);
beam.position.y = 11;
mark.add(beam);
const ring = add(cyl(2.6, 2.6, 0.06, 20), 0xffc15c, 0, 0.06, 0, mark);
const sign = new THREE.Mesh(new THREE.PlaneGeometry(9, 1.76), new THREE.MeshBasicMaterial({ map: markTex, fog: false }));
sign.position.y = 24;
mark.add(sign);
mark.visible = false;

const customerManager = createCustomerManager(scene, {
  isBlocked: (x, z, pad = 0.85) => kochiPlaced.some(b => {
    if (b.solidRects) {
      return b.solidRects.some(r => x >= r.minX - pad && x <= r.maxX + pad && z >= r.minZ - pad && z <= r.maxZ + pad);
    }
    return Math.hypot(b.x - x, b.z - z) < b.r + pad;
  }),
});

const target = () => (S.order ? (S.phase === 'pickup' ? S.order.shop : S.order.dest) : null);
function setTarget() {
  const t = target();
  if (!t) {
    mark.visible = false;
    return;
  }
  mark.visible = true;
  mark.position.set(t.x, getGroundY(t.x, t.z), t.z);
  const pu = S.phase === 'pickup';
  beam.material.color.setHex(pu ? 0xff9a3c : 0x3ddc84);
  drawMark((pu ? 'PICK UP: ' : 'DROP-OFF: ') + t.n, pu ? '#d9502b' : '#1b9c5a');
}

function clearOrderState() {
  if (S.monty) logMontyEvent('clearOrderState_reset', { triggerFn: 'clearOrderState', condition: 'order_cleared' });
  endOrder();
  S.order = null;
  S.orderState = 'NONE';
  S.isCarryingFood = false;
  S.damageCd = 0;
  S.phase = 'pickup';
  S.hasBag = true;
  S.foodOwner = 'none';
  S.deliverySeq = null;
  S.customer = null;
  customerManager.clear();
  S.food = 100;
  setTarget();
}

function previewNextOrder(special = false) {
  const inMunnar = detectRegionAt(P.x, P.z).id === 'munnar';
  const shopPool = inMunnar ? MUNNAR_SHOPS : SHOPS;
  const destPool = inMunnar ? MUNNAR_DESTS : DESTS;
  const farShops = shopPool.filter(s => Math.hypot(s.x - P.x, s.z - P.z) > 60);
  const shop = pick(farShops.length ? farShops : shopPool);
  const farDests = destPool.filter(d => Math.hypot(d.x - shop.x, d.z - shop.z) > 85);
  const dest = pick(farDests.length ? farDests : destPool);
  const item = inMunnar ? pick(MUNNAR_ITEMS) : special ? pick(SPECIALS) : pick(ITEMS);
  const timeLimit = (Math.hypot(shop.x - P.x, shop.z - P.z) + Math.hypot(dest.x - shop.x, dest.z - shop.z)) * 1.5 / 16 + (special ? 60 : 40);
  return {
    id: 1000 + S.count + 1,
    item,
    shop,
    dest,
    special: !inMunnar && !!special,
    region: inMunnar ? 'munnar' : 'kochi',
    timeLimit,
    estPay: !inMunnar && special ? REWARDS.specialBase : REWARDS.normalBase,
  };
}

function acceptOrderFromOffer(offer) {
  if (!offer) return startOrder(false);
  S.count++;
  const o = {
    id: 1000 + S.count,
    item: offer.item,
    shop: offer.shop,
    dest: offer.dest,
    special: Boolean(offer.special),
    region: offer.region || 'kochi',
    rewarded: false,
  };
  S.order = o;
  S.orderState = 'AVAILABLE';
  S.isCarryingFood = false;
  S.damageCd = 0;
  S.phase = 'pickup';
  S.hasBag = true;
  S.foodOwner = 'none';
  S.deliverySeq = null;
  S.montyTimestamps = { theft: null, escapeStart: null, recovery: null };
  S.food = 100;
  S.timeMax = S.timeLeft = offer.timeLimit;
  $('orderTitle').innerHTML = `<b>#T-${o.id}</b> 🍛 ${o.item}${o.special ? '<span class="tag">SPECIAL</span>' : ''}<br><small>${o.shop.n} → ${o.dest.n}</small>`;
  if (S.monty) {
    scene.remove(S.monty.m);
    S.monty = null;
  }
  S.customer = customerManager.spawnForOrder(o);
  setTarget();
  toast(o.special ? 'Special order! Watch out for Monty…' : 'Order accepted — follow the blinking D marker!', o.special ? 'bad' : 'good');
  beep(700, 0.1, 'triangle', 0.05);
  return o;
}

function startOrder(special) {
  const offer = previewNextOrder(special);
  return acceptOrderFromOffer(offer);
}

const endOrder = () => {
  S.deliverySeq = null;
  customerManager.clear();
  S.customer = null;
  if (S.monty) {
    scene.remove(S.monty.m);
    S.monty = null;
  }
};
const nextOrder = () => {
  endOrder();
  startOrder(S.count % 3 === 1);
};
function fail(msg) {
  S.orderState = 'DELIVERED';
  S.isCarryingFood = false;
  S.salary = Math.max(0, S.salary - REWARDS.ruinedPenalty);
  toast(msg + ` (−₹${REWARDS.ruinedPenalty})`, 'bad');
  beep(200, 0.4, 'sawtooth', 0.05, -120);
  nextOrder();
}

function nearGarage() {
  return Math.hypot(P.x - GARAGE.enterX, P.z - GARAGE.enterZ) < GARAGE.radius;
}

function nearChayaKada() {
  return Math.hypot(P.x - CHAYA_KADA.enterX, P.z - CHAYA_KADA.enterZ) < CHAYA_KADA.radius;
}

function interactionMode() {
  if (!S.running || S.garageOpen || S.chayaOpen || S.deliverySeq || jankarManager.isCrossing()) return null;
  const t = target();
  if (t) {
    if (S.phase === 'deliver') {
      const cust = customerManager.getActive();
      if (cust && cust.orderId === S.order.id && cust.state === 'waiting') {
        if (Math.abs(P.speed) < 6 && Math.hypot(P.x - cust.x, P.z - cust.z) < 8.5) return 'order';
      }
    } else if (Math.abs(P.speed) < 8 && Math.hypot(P.x - t.x, P.z - t.z) < 9) {
      return 'order';
    }
  }
  if (Math.abs(P.speed) < 8 && nearGarage()) return 'garage';
  if (Math.abs(P.speed) < 8 && nearChayaKada()) return 'chaya';
  if (jankarManager.isPlayerOnDeck(P.x, P.z)) {
    if (jankarManager.isPlayerInParkingBay(P.x, P.z) && Math.abs(P.speed) < 5.5) {
      return jankarManager.state.dockState === 'docked_kochi' ? 'jankar_depart_vypin' : 'jankar_depart_kochi';
    }
    if (Math.abs(P.speed) < 6) return 'jankar_park_hint';
  } else if (Math.abs(P.speed) < 8 && jankarManager.nearBoardingTerminal(P.x, P.z)) {
    return 'jankar_board';
  }
  return null;
}

function canInteract() {
  return interactionMode() !== null;
}

/* ================= Garage UI + Enter / Exit ================= */
const garageUi = createGarageUi({
  getState: () => S,
  buyUpgrade,
  buyCosmetic,
  equipCosmetic,
  previewCosmetic: (cat, id) => {
    bunji.applyCosmetics({ ...S.equippedCosmetics, [cat]: id });
  },
  clearPreview: () => {
    bunji.applyCosmetics(S.equippedCosmetics);
  },
  exitGarage: () => exitGarage(),
});

function enterGarage() {
  if (S.garageOpen) return;
  S.garageOpen = true;
  for (const k in keys) keys[k] = false;
  P.speed = 0;
  P.vx = 0;
  P.vz = 0;
  P.steer = 0;
  // Park Bunji neatly on the workshop inspection pad facing slightly angled toward entrance
  P.x = GARAGE.bayX;
  P.z = GARAGE.bayZ + 6.2;
  P.h = Math.PI + 0.35;
  P.y = 0;
  P.vy = 0;
  garageUi.open();
  beep(580, 0.12, 'triangle', 0.06);
}

function exitGarage() {
  if (!S.garageOpen) return;
  S.garageOpen = false;
  garageUi.close();
  P.x = GARAGE.enterX;
  P.z = GARAGE.enterZ;
  P.h = -Math.PI / 2;
  P.speed = 0;
  P.vx = 0;
  P.vz = 0;
  cam.h = P.h;
  cam.initialized = false;
  beep(440, 0.1, 'triangle', 0.05);
}

/* ================= Chaya Kada Hangout, Snacks & Secret Missions ================= */
function playChayaSfx(kind) {
  if (kind === 'drink') {
    beep(740, 0.07, 'sine', 0.04, 180);
    setTimeout(() => beep(880, 0.08, 'triangle', 0.03), 90);
  } else {
    beep(310, 0.05, 'triangle', 0.04, -90);
    setTimeout(() => beep(420, 0.06, 'sine', 0.03, -60), 75);
  }
}

function buySnack(itemId) {
  const item = CHAYA_MENU.find(m => m.id === itemId);
  if (!item) return { ok: false, msg: 'Snack item unavailable.' };
  if (S.wallet < item.price) {
    return { ok: false, msg: `Insufficient balance! Need ₹${item.price} for ${item.name} (have ₹${S.wallet}).` };
  }
  if (!spendMoney(item.price)) return { ok: false, msg: 'Purchase failed.' };
  chayaObj?.triggerEatDrink?.(item.kind);
  playChayaSfx(item.kind);
  burst(P.x, 1.5, P.z, item.kind === 'drink' ? 0xf59e0b : 0xfde047, 10, 3);
  toast(`${item.icon} Enjoyed ${item.name} (−₹${item.price})`, 'good');
  hud();
  return { ok: true, msg: `${item.reaction} (−₹${item.price})`, item };
}

function unlockSecretOrder(missionId) {
  const mission = SECRET_MISSIONS.find(m => m.id === missionId);
  if (!mission) return { ok: false, reason: 'not_found', msg: 'Secret mission not found.' };
  if (S.discoveredSecretOrders.includes(missionId)) {
    return { ok: false, reason: 'already_unlocked', mission, msg: 'Already unlocked!' };
  }
  S.discoveredSecretOrders.push(missionId);
  syncSave();
  beep(840, 0.12, 'triangle', 0.06);
  setTimeout(() => beep(1040, 0.16, 'triangle', 0.05), 110);
  toast(`🔍 Secret Mission Unlocked: ${mission.title}!`, 'good');
  return { ok: true, mission, msg: `Unlocked ${mission.title}!` };
}

function startSecretOrder(mission) {
  endOrder();
  S.count++;
  const o = {
    id: 2000 + S.count,
    secretId: mission.id,
    secretReward: mission.reward,
    secretCondition: mission.condition,
    item: mission.item,
    shop: { ...mission.shop },
    dest: { ...mission.dest },
    special: false,
    region: 'kochi',
    rewarded: false,
  };
  S.order = o;
  S.orderState = 'AVAILABLE';
  S.isCarryingFood = false;
  S.damageCd = 0;
  S.phase = 'pickup';
  S.hasBag = true;
  S.foodOwner = 'none';
  S.deliverySeq = null;
  S.montyTimestamps = { theft: null, escapeStart: null, recovery: null };
  S.food = 100;
  S.timeMax = S.timeLeft = mission.timeLimit;
  S.free = false;
  $('orderTitle').innerHTML = `<b>#S-${o.id}</b> 📜 ${o.item}<span class="tag">SECRET</span><br><small>${o.shop.n} → ${o.dest.n}</small>`;
  S.customer = customerManager.spawnForOrder(o);
  setTarget();
  toast(`📜 Secret Mission Active: ${mission.title} (₹${mission.reward})`, 'good');
  beep(720, 0.12, 'triangle', 0.06);
}

function acceptSecretOrder(missionId) {
  const mission = SECRET_MISSIONS.find(m => m.id === missionId);
  if (!mission) return { ok: false, msg: 'Secret mission not found.' };
  if (!S.discoveredSecretOrders.includes(missionId)) {
    return { ok: false, msg: 'Talk to Chaya Kada regulars first to discover this secret!' };
  }
  exitChayaKada(false);
  startSecretOrder(mission);
  hud();
  return { ok: true, msg: `Accepted ${mission.title}!` };
}

// Isolated Monty Chaya Kada mischief — never touches active delivery S.order/S.food/S.hasBag/S.foodOwner
function triggerChayaMontyMischief(force = false) {
  if (S.chayaMonty || (!force && S.chayaMontyCd > 0)) return false;
  const mt = makeMonty();
  mt.bag.visible = false; // never display delivery bag in Chaya Kada mischief
  const pazha = new THREE.Mesh(new THREE.CapsuleGeometry(0.11, 0.28, 4, 8), toon(0xf59e0b));
  pazha.position.set(0.35, 1.35, -0.45);
  pazha.rotation.z = 0.6;
  mt.g.add(pazha);
  const roadEdge = EDGES[19]; // Q-L residential road right outside
  const startX = CHAYA_KADA.x - 2.3;
  const startZ = CHAYA_KADA.enterZ;
  mt.g.position.set(startX, 0, startZ);
  scene.add(mt.g);
  S.chayaMonty = {
    ...mt,
    m: mt.g,
    x: startX,
    z: startZ,
    edge: roadEdge,
    s: roadEdge.len * 0.5,
    dir: Math.random() < 0.5 ? 1 : -1,
    ttl: 14,
    phase: 'dash',
  };
  S.chayaMontyCd = 45;
  beep(360, 0.2, 'sawtooth', 0.05, 180);
  toast('🐒 Monty snatched a pazhampori from Chaya Kada! Catch him for +₹25!', 'bad');
  return true;
}

const chayaUi = createChayaKadaUi({
  getState: () => S,
  buySnack,
  unlockSecretOrder,
  acceptSecretOrder,
  exitChayaKada: () => exitChayaKada(true),
});

function enterChayaKada(initialTab = 'chat') {
  if (S.chayaOpen || S.garageOpen) return;
  S.chayaOpen = true;
  for (const k in keys) keys[k] = false;
  P.speed = 0;
  P.vx = 0;
  P.vz = 0;
  P.steer = 0;
  P.x = CHAYA_KADA.parkX;
  P.z = CHAYA_KADA.parkZ;
  P.h = -0.35;
  P.y = 0;
  P.vy = 0;
  S.chayaVisits = (S.chayaVisits || 0) + 1;
  syncSave();
  chayaUi.open(initialTab);
  beep(640, 0.1, 'triangle', 0.05);
}

function exitChayaKada(allowRandomMischief = true) {
  if (!S.chayaOpen) return;
  S.chayaOpen = false;
  chayaUi.close();
  P.x = CHAYA_KADA.enterX;
  P.z = CHAYA_KADA.enterZ;
  P.h = Math.PI;
  P.speed = 0;
  P.vx = 0;
  P.vz = 0;
  cam.h = P.h;
  cam.initialized = false;
  beep(480, 0.09, 'triangle', 0.04);
  if (allowRandomMischief && S.chayaVisits >= 1 && Math.random() < 0.28) {
    triggerChayaMontyMischief(false);
  }
}

function spawnMonty() {
  let best = null;
  let bs = -9;
  const aim = S.order
    ? Math.atan2(-(S.order.dest.x - P.x), -(S.order.dest.z - P.z))
    : P.h;
  for (let i = 0; i < 60; i++) {
    const a = aim + rnd(-1.1, 1.1);
    const d = rnd(48, 85);
    const x = P.x - Math.sin(a) * d;
    const z = P.z - Math.cos(a) * d;
    if (clearance(x, z) < -1.8) {
      const sc = Math.cos(a - aim) * 3 + rnd(0, 1);
      if (sc > bs) {
        bs = sc;
        best = { x, z };
      }
    }
  }
  if (!best) best = roadPoint(3);
  clearance(best.x, best.z);
  const startEdge = near.seg ? near.seg.e : EDGES[0];
  const mt = makeMonty();
  scene.add(mt.g);
  mt.g.position.set(best.x, getGroundY(best.x, best.z), best.z);
  S.monty = {
    ...mt,
    m: mt.g,
    x: best.x,
    z: best.z,
    state: 'lurk',
    t: 0,
    peelT: 1.5,
    v: 22,
    weave: true,
    off: 0,
    e: startEdge,
    dir: 1,
    s: 0,
    escaped: false,
    peakDist: 0,
  };
  logMontyEvent('spawned_lurk', { triggerFn: 'spawnMonty', condition: 'special_order_pickup' });
}

function completeActiveDelivery(order) {
  if (!order || order.rewarded || S.order !== order || S.orderState === 'DELIVERED') return false;
  S.deliverySeq = null;
  order.rewarded = true;
  S.orderState = 'DELIVERED';
  S.isCarryingFood = false;
  S.damageCd = 0;

  const r = computeDeliveryReward({
    special: order.special,
    foodPct: S.food,
    timeLeft: S.timeLeft,
    upgrades: S.upgrades,
  });
  if (order.secretId && order.secretReward) {
    r.pay = order.secretReward;
    r.total = r.pay + r.tip;
    if (!S.completedSecretOrders.includes(order.secretId)) {
      S.completedSecretOrders.push(order.secretId);
    }
  }
  S.salary += r.pay;
  S.tips += r.tip;
  addMoney(r.total);
  P.vy = 7;

  const badge = order.secretId ? 'SECRET MISSION! ' : r.perfect ? 'PERFECT! ' : r.pristine ? 'CLEAN! ' : '';
  toast(`${badge}${'★'.repeat(r.stars)}${'☆'.repeat(5 - r.stars)}  +₹${r.pay}  tips +₹${r.tip}  (Wallet ₹${S.wallet})`, 'big');
  beep(660, 0.12, 'triangle', 0.06);
  setTimeout(() => beep(880, 0.2, 'triangle', 0.06), 120);
  burst(order.dest.x, getGroundY(order.dest.x, order.dest.z) + 6, order.dest.z, 0xffd23f, 30, 8);
  nextOrder();
  return true;
}

function interact() {
  if (S.paused || S.garageOpen || S.chayaOpen || S.deliverySeq) return;
  const mode = interactionMode();
  if (!mode) return;
  if (mode === 'garage') {
    enterGarage();
    return;
  }
  if (mode === 'chaya') {
    enterChayaKada();
    return;
  }
  if (mode === 'jankar_board') {
    if (jankarManager.boardFromTerminal(P)) {
      beep(520, 0.14, 'triangle', 0.06);
      toast('Boarded Kerala Jankar! Park in yellow bay', 'good');
    }
    return;
  }
  if (mode === 'jankar_depart_vypin' || mode === 'jankar_depart_kochi') {
    if (jankarManager.startCrossing(P)) {
      S.jankarCrossing = true;
      S.jankarOnDeck = true;
      const destLabel = mode === 'jankar_depart_vypin' ? 'Vypin Island' : 'Fort Kochi';
      beep(320, 0.28, 'sawtooth', 0.05);
      toast(`Jankar departing for ${destLabel}...`, 'good');
    }
    return;
  }
  if (mode === 'jankar_park_hint') {
    toast('Pull into the yellow parking bay & stop to sail', 'good');
    return;
  }
  if (S.phase === 'pickup') {
    S.phase = 'deliver';
    S.orderState = 'COLLECTED';
    S.isCarryingFood = true;
    S.hasBag = true;
    S.foodOwner = 'bunji';
    S.food = 100;
    S.damageCd = 0;
    setTarget();
    beep(800, 0.12, 'triangle', 0.06);
    toast('Food collected (100%)! Now to ' + S.order.dest.n, 'good');
    if (S.order.special) {
      spawnMonty();
      setTimeout(() => S.monty && toast('🐒 Monty is lurking by the road…', 'bad'), 1200);
    }
    return;
  }
  if (S.order.special && !S.hasBag) {
    toast('Monty still has the bag!', 'bad');
    return;
  }
  // Prevent duplicate delivery handover or reward for the same order
  if (S.order.rewarded || S.orderState === 'DELIVERED' || S.deliverySeq) return;
  const cust = customerManager.getActive();
  if (!cust || cust.orderId !== S.order.id || cust.state !== 'waiting') return;

  P.speed = 0;
  P.vx = 0;
  P.vz = 0;
  P.steer = 0;
  P.h = Math.atan2(-(cust.x - P.x), -(cust.z - P.z));
  customerManager.startHandover(S.order, P);
  S.deliverySeq = { orderId: S.order.id, phase: 'handover' };
  toast('Delivering hot order…', 'good');
  beep(620, 0.12, 'triangle', 0.05);
}

function resetPlayer() {
  regionManager.load('kochi');
  Object.assign(P, { x: START.x, z: START.z, h: START.h, vx: 0, vz: 0, speed: 0, steer: 0, y: 0, vy: 0, spin: 0, inv: 0, slow: 0 });
  cam.h = P.h;
  cam.initialized = false;
}
function switchToFreeRoam({ mode = 'suspend' } = {}) {
  const hasActive = Boolean(!S.free && S.order && S.orderState !== 'DELIVERED');
  if (hasActive && mode === 'suspend') {
    S.suspendedOrder = {
      order: { ...S.order },
      orderState: S.orderState,
      isCarryingFood: S.isCarryingFood,
      phase: S.phase,
      hasBag: S.hasBag,
      foodOwner: S.foodOwner,
      food: S.food,
      timeLeft: S.timeLeft,
      timeMax: S.timeMax,
      montyTimestamps: { ...S.montyTimestamps },
    };
    toast(`Order #T-${S.order.id} suspended — Free Roam active`, 'good');
  } else {
    S.suspendedOrder = null;
    if (hasActive && mode === 'abandon') {
      toast(`Order #T-${S.order.id} abandoned — Free Roam active`, 'bad');
    } else {
      toast('Free Roam active — explore Kochi, Vypin & Munnar!', 'good');
    }
  }
  S.free = true;
  clearOrderState();
  $('orderTitle').textContent = 'Free Roam — explore Kochi';
  hud();
}

function switchToDelivery({ resumeSuspended = true, discardSuspended = false, offeredOrder = null } = {}) {
  S.free = false;
  if (resumeSuspended && S.suspendedOrder) {
    const su = S.suspendedOrder;
    S.suspendedOrder = null;
    S.order = su.order;
    S.orderState = su.orderState;
    S.isCarryingFood = su.isCarryingFood;
    S.phase = su.phase;
    S.hasBag = su.hasBag;
    S.foodOwner = su.foodOwner;
    S.food = su.food;
    S.timeLeft = su.timeLeft;
    S.timeMax = su.timeMax;
    S.montyTimestamps = { ...su.montyTimestamps };
    S.damageCd = 0;
    const o = S.order;
    const tag = o.secretId ? '<span class="tag">SECRET</span>' : o.special ? '<span class="tag">SPECIAL</span>' : '';
    const prefix = o.secretId ? 'S' : 'T';
    $('orderTitle').innerHTML = `<b>#${prefix}-${o.id}</b> 🍛 ${o.item}${tag}<br><small>${o.shop.n} → ${o.dest.n}</small>`;
    S.customer = customerManager.spawnForOrder(o);
    setTarget();
    if (o.special && !S.hasBag) {
      spawnMonty();
      if (S.monty) {
        S.monty.state = 'flee';
        S.monty.bag.visible = true;
      }
    }
    toast(`Resumed Order #${prefix}-${o.id} (${Math.round(S.food)}% food)!`, 'good');
  } else {
    if (discardSuspended) S.suspendedOrder = null;
    if (offeredOrder) acceptOrderFromOffer(offeredOrder);
    else startOrder(false);
  }
  hud();
}

function restartMission() {
  if (S.garageOpen) exitGarage();
  if (S.chayaOpen) exitChayaKada(false);
  S.suspendedOrder = null;
  const sp = S.order && S.order.special;
  endOrder();
  resetPlayer();
  objs.forEach(o => { o.done = false; });
  S.count--;
  if (!S.free) startOrder(!!sp);
  else clearOrderState();
  togglePause(false);
}

/* ================= input & unified menu UI ================= */
const gameMenuUi = createGameMenuUi({
  getState: () => S,
  getPlayer: () => P,
  previewNextOrder,
  switchToFreeRoam,
  switchToDelivery,
  closePause: () => togglePause(false),
  setPaused: v => togglePause(v),
  setGuideOpen: v => { S.guideOpen = Boolean(v); if (S.guideOpen) { for (const k in keys) keys[k] = false; } },
  setFullMapOpen: v => { S.fullMapOpen = Boolean(v); if (S.fullMapOpen) { for (const k in keys) keys[k] = false; } },
  markGuideCompleted: () => {
    if (!S.guideCompleted) {
      S.guideCompleted = true;
      syncSave();
    }
  },
  toggleMute: () => { S.muted = !S.muted; },
  toggleTimeAuto: () => { S.timeAuto = !S.timeAuto; syncSave(); hud(); },
  toggleMinimapZoom: () => { minimap.toggleMode(); hud(); },
  getMinimapMode: () => minimap.getMode(),
  renderFullMap: (canvas, fullMode, hoveredMarkerId) => {
    minimap.renderFullMap(canvas, getMapRenderState(hoveredMarkerId), fullMode);
  },
  hitTestMap: (cx, cy, isFull) => minimap.hitTest(cx, cy, isFull),
});

function startGame(free) {
  if (S.running) return;
  S.running = true;
  S.free = !!free;
  S.suspendedOrder = null;
  $('intro').classList.add('hidden');
  if (free) {
    clearOrderState();
    $('orderTitle').textContent = 'Free Roam — explore Kochi';
    toast('Free Roam active — Press P or Esc anytime to switch modes!', 'good');
  } else {
    startOrder(false);
  }
  if (!S.guideCompleted) {
    S.paused = true;
    for (const k in keys) keys[k] = false;
    gameMenuUi.openGuide({ fromPause: false });
  }
  hud();
  beep(520, 0.15, 'triangle', 0.06);
}
function togglePause(force) {
  if (!S.running || S.garageOpen || S.chayaOpen || S.guideOpen) return;
  if (S.fullMapOpen) gameMenuUi.closeFullMap();
  S.paused = force === undefined ? !S.paused : force;
  for (const k in keys) keys[k] = false;
  if (S.paused) gameMenuUi.openPause('main');
  else gameMenuUi.closePause();
}
const KEYMAP = {
  KeyW: 'up', ArrowUp: 'up',
  KeyS: 'down', ArrowDown: 'down',
  KeyA: 'left', ArrowLeft: 'left',
  KeyD: 'right', ArrowRight: 'right',
  ShiftLeft: 'boost', ShiftRight: 'boost',
};
window.addEventListener('keydown', e => {
  const c = e.code;
  if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Tab'].includes(c)) e.preventDefault();
  if (e.repeat) return;
  if (!S.running) {
    if (c === 'Space' || c === 'Enter') startGame(false);
    else if (c === 'KeyF') startGame(true);
    return;
  }
  if (S.guideOpen) {
    if (c === 'Space' || c === 'Enter' || c === 'Escape') gameMenuUi.closeGuide();
    return;
  }
  if (S.fullMapOpen) {
    if (c === 'Escape' || c === 'Tab') { gameMenuUi.closeFullMap(); return; }
    if (c === 'KeyV') { document.getElementById('fmZoomBtn')?.click(); return; }
    if (c === 'KeyP') { togglePause(true); return; }
    return;
  }
  if (S.garageOpen) {
    garageUi.handleKey(c);
    return;
  }
  if (S.chayaOpen) {
    chayaUi.handleKey(c);
    return;
  }
  if (c === 'KeyP' || c === 'Escape') {
    if (S.paused && gameMenuUi.handlePauseEscape()) return;
    togglePause();
    return;
  }
  if (S.paused) return;
  if (c === 'Tab') {
    gameMenuUi.openFullMap();
    return;
  }
  if (KEYMAP[c]) keys[KEYMAP[c]] = true;
  else if (c === 'Space' && !jankarManager.isCrossing() && P.y <= getEffectiveGroundY(P.x, P.z) + 0.08 && P.spin <= 0) {
    const stats = getScooterStats(S.upgrades);
    P.vy = stats.jumpImpulse;
    P.air = true;
    beep(380, 0.15, 'sine', 0.05, 300);
  } else if (c === 'KeyE') interact();
  else if (c === 'KeyM') S.muted = !S.muted;
  else if (c === 'KeyV') {
    const m = minimap.toggleMode();
    toast(`Map: ${m === 'overview' ? 'World View' : 'Local Follow'}`, 'good');
  }
  else if (c === 'KeyH') beep(330, 0.3, 'square', 0.05);
  else if (c === 'KeyT') {
    const order = ['sunrise', 'day', 'sunset', 'night'];
    const next = order[(order.indexOf(S.timePeriod) + 1) % order.length];
    setTimeOfDay(next);
    toast(`Kerala Time: ${next.toUpperCase()}`, 'good');
  }
});
window.addEventListener('keyup', e => { if (KEYMAP[e.code]) keys[KEYMAP[e.code]] = false; });
window.addEventListener('blur', () => { for (const k in keys) keys[k] = false; togglePause(true); });
$('startBtn').addEventListener('click', () => startGame(false));
$('freeBtn').addEventListener('click', () => startGame(true));
$('resumeBtn').addEventListener('click', () => togglePause(false));
$('restartBtn').addEventListener('click', restartMission);

/* ================= simulation ================= */
function getEffectiveGroundY(x, z) {
  const deckY = jankarManager.getDeckYAt(x, z);
  return deckY !== null ? deckY : getGroundY(x, z);
}

function canDamageFood() {
  return Boolean(S.running && !S.free && S.order && S.orderState === 'COLLECTED' && S.isCarryingFood);
}

function damageFood(customAmount) {
  if (!canDamageFood()) return false;
  if (S.damageCd > 0) return false;
  const stats = getScooterStats(S.upgrades);
  const amount = customAmount ?? stats.hazardDamage;
  S.food = clamp(S.food - amount, 0, 100);
  S.damageCd = DAMAGE_COOLDOWN;
  return { applied: true, amount };
}

function update(dt) {
  if (S.garageOpen || S.chayaOpen) return;
  const stats = getScooterStats(S.upgrades);
  S.chayaMontyCd = Math.max(0, (S.chayaMontyCd || 0) - dt);
  const jankarCrossing = jankarManager.isCrossing();
  S.jankarCrossing = jankarCrossing;
  S.jankarOnDeck = jankarManager.isPlayerOnDeck(P.x, P.z);

  P.inv = Math.max(0, P.inv - dt);
  P.spin = Math.max(0, P.spin - dt);
  P.slow = Math.max(0, P.slow - dt);
  S.damageCd = Math.max(0, S.damageCd - dt);

  const ctl = P.spin <= 0 && !S.deliverySeq && !jankarCrossing;
  const boosting = keys.boost && ctl && P.speed > 5;
  const maxV = (boosting ? stats.boostMaxV : stats.normalMaxV) * (P.slow > 0 ? 0.72 : 1);

  if (S.deliverySeq || jankarCrossing) {
    P.speed = 0;
    P.vx = 0;
    P.vz = 0;
  } else if (ctl && keys.up) {
    if (P.speed < maxV) P.speed = Math.min(maxV, P.speed + (boosting ? stats.boostAccel : 13 + (stats.normalMaxV - 30) * 0.5) * dt);
  } else if (ctl && keys.down) {
    P.speed -= (P.speed > 0 ? 32 : 8) * dt;
  } else {
    P.speed -= Math.sign(P.speed) * Math.min(Math.abs(P.speed), 3.2 * dt);
  }

  let groundY = getEffectiveGroundY(P.x, P.z);
  if (!jankarCrossing) {
    if (P.speed > maxV) P.speed = damp(P.speed, maxV, 1.5, dt);
    if (P.speed < -6) P.speed = -6;
    if (P.spin > 0) P.speed *= Math.exp(-2 * dt);

    P.steer = damp(P.steer, ctl ? (keys.left ? 1 : 0) - (keys.right ? 1 : 0) : 0, 10, dt);
    const sp = Math.abs(P.speed);
    const authority = clamp(sp / 5, 0, 1) * (1 - clamp((sp - 14) / 60, 0, 0.4)) * stats.steerAuthBoost;
    P.h += P.steer * 2.3 * authority * (P.speed < 0 ? -1 : 1) * dt;

    const preGroundY = getEffectiveGroundY(P.x, P.z);
    const baseGrip = boosting && Math.abs(P.steer) > 0.5 && P.y <= preGroundY + 0.08 ? 2.6 : 9;
    const grip = baseGrip * stats.gripMult;
    const k = 1 - Math.exp(-grip * dt);
    P.vx += (-Math.sin(P.h) * P.speed - P.vx) * k;
    P.vz += (-Math.cos(P.h) * P.speed - P.vz) * k;
    P.x += P.vx * dt;
    P.z += P.vz * dt;

    if (jankarManager.getDeckYAt(P.x, P.z) !== null) {
      jankarManager.clampPlayerOnDeck(P);
    } else if (clearance(P.x, P.z) > WALL) {
      const ex = P.x - near.x;
      const ez = P.z - near.z;
      const d = Math.hypot(ex, ez) || 1;
      const nx = ex / d;
      const nz = ez / d;
      const r = near.seg.hw + WALL;
      P.x = near.x + nx * r;
      P.z = near.z + nz * r;
      const vn = P.vx * nx + P.vz * nz;
      if (vn > 0) {
        P.vx -= nx * vn * 1.3;
        P.vz -= nz * vn * 1.3;
        P.speed = damp(P.speed, P.speed * 0.4, 6, dt);
        if (vn > 6 && P.inv <= 0) {
          P.inv = 0.5;
          S.shake = 0.38 * stats.shakeMult;
          burst(P.x, (near.y || 0) + 0.8, P.z, 0xffa94d, 8, 4);
          beep(130, 0.2, 'sawtooth', 0.05);
          if (vn > 8) {
            const dmg = damageFood();
            if (dmg) toast(`Hit a wall −${dmg.amount}%`, 'bad');
          }
        }
      }
    } else if (near.seg && Math.abs(near.slope || 0) > 0.005 && P.y <= (near.y || 0) + 0.25) {
      // Subtle mountain road incline gravity on bridge & Munnar climbs/descents
      const fwSlope = (-Math.sin(P.h) * (near.tx || 0) + -Math.cos(P.h) * (near.tz || 0)) * (near.slope || 0);
      if (Number.isFinite(fwSlope)) P.speed -= fwSlope * 5.2 * dt;
    }

    groundY = getEffectiveGroundY(P.x, P.z);
    P.vy -= 30 * dt;
    P.y += P.vy * dt;
    if (P.air) P.airT += dt;
    if (P.y <= groundY) {
      if (P.air) {
        burst(P.x, groundY + 0.2, P.z, 0xdddddd, 6, 2);
        if (P.vy < -13) {
          S.shake = 0.4 * stats.shakeMult;
          P.speed *= stats.landingKeep;
        }
        if (P.airT > 0.85) {
          S.tips += REWARDS.bigAir;
          addMoney(REWARDS.bigAir, 'BIG AIR');
          beep(800, 0.12, 'triangle', 0.06);
        }
      }
      P.y = groundY;
      P.vy = 0;
      P.air = false;
      P.airT = 0;
    }
  } else {
    P.steer = damp(P.steer, 0, 10, dt);
    P.air = false;
    P.airT = 0;
  }

  const fx = -Math.sin(P.h);
  const fz = -Math.cos(P.h);
  for (const o of objs) {
    if (o.gone) continue;
    const dx = o.x - P.x;
    const dz = o.z - P.z;
    const d = Math.hypot(dx, dz);
    const dy = P.y - (o.y || 0);
    if (o.type === 'coin') o.m.rotation.y = S.clock * 4;
    if (o.rip) o.rip.scale.setScalar(0.35 + (((S.clock * 0.8 + o.x * 0.1) % 1) + 1) % 1 * 0.65);
    if (o.ttl) {
      o.ttl -= dt;
      if (o.ttl <= 0) {
        o.gone = true;
        o.m.visible = false;
        continue;
      }
    }
    if (d > 5.0) {
      if (o.type === 'pothole') o.done = false;
      if (d > 12) continue;
    }
    if (o.type === 'pothole') {
      const hitR = 1.65 * (o.scale || 1);
      if (d < hitR) {
        if (dy < 0.55 && dy > -1.0) {
          if (!o.done) {
            o.done = true;
            P.slow = stats.potholeSlowTime;
            S.shake = 0.45 * stats.shakeMult;
            burst(P.x, (o.y || 0) + 0.3, P.z, 0x7fe3ff, 18, 5);
            beep(150, 0.25, 'sawtooth', 0.06, -60);
            const dmg = damageFood();
            if (dmg) toast(`SPLASH! Food −${dmg.amount}%`, 'bad');
          }
        } else if (dy >= 0.55) {
          o.air = true;
        }
      } else if (o.air) {
        o.air = false;
        if (!o.done) {
          o.done = true;
          S.tips += REWARDS.cleanJump;
          addMoney(REWARDS.cleanJump, 'CLEAN JUMP');
          beep(700, 0.1, 'triangle', 0.06);
          burst(P.x, groundY + 0.4, P.z, 0xffd23f, 10, 4);
        }
      }
    } else if (o.type === 'peel') {
      if (d < 1.1 && Math.abs(dy) < 0.6 && P.spin <= 0) {
        o.gone = true;
        o.m.visible = false;
        P.spin = 1.1;
        toast('BANANA SPIN-OUT!', 'bad');
        beep(500, 0.5, 'triangle', 0.05, -380);
      }
    } else if (o.type === 'coin') {
      if (d < 1.6 && dy < 2 && dy > -1) {
        o.gone = true;
        o.m.visible = false;
        S.tips += REWARDS.coin;
        addMoney(REWARDS.coin);
        burst(P.x, groundY + 1, P.z, 0xffd23f, 5, 3);
        beep(1100, 0.06, 'square', 0.03);
      }
    } else if (o.type === 'ramp') {
      const rfx = -Math.sin(o.yaw);
      const rfz = -Math.cos(o.yaw);
      if (!o.done && d < 2.2 && dy < 0.8 && P.speed > 10 && fx * rfx + fz * rfz > 0.5) {
        o.done = true;
        P.vy = 8 + P.speed * 0.2;
        P.air = true;
        P.airT = 0;
        beep(450, 0.2, 'sine', 0.05, 400);
      }
    }
  }

  // Munnar scenic collectibles
  if (munnarData && regionManager.isLoaded('munnar')) {
    for (const c of munnarData.collectibles) {
      if (c.collected) continue;
      if (Math.hypot(c.x - P.x, c.z - P.z) < 2.8 && Math.abs(c.y - P.y) < 3.0) {
        c.collected = true;
        if (c.mesh) c.mesh.visible = false;
        if (!S.collectedIds.includes(c.id)) S.collectedIds.push(c.id);
        S.tips += c.reward;
        addMoney(c.reward, `☕ ${c.name}`);
        burst(c.x, c.y + 1, c.z, 0x38bdf8, 16, 5);
        beep(960, 0.14, 'triangle', 0.06);
      }
    }
  }

  const activeTraffic = [
    ...(regionManager.isLoaded('kochi') ? kochiTraffic : []),
    ...(regionManager.isLoaded('munnar') ? munnarTraffic : []),
  ];
  if (regionManager.isLoaded('kochi')) updateTrafficSpacing(kochiTraffic, dt);
  if (regionManager.isLoaded('munnar')) updateTrafficSpacing(munnarTraffic, dt);
  for (const a of activeTraffic) {
    const rx = P.x - a.x;
    const rz = P.z - a.z;
    const ay = a.y || 0;
    if (rx * rx + rz * rz < 100 && P.inv <= 0 && Math.abs(P.y - ay) < 3.5) {
      const f2x = -Math.sin(a.h);
      const f2z = -Math.cos(a.h);
      const along = rx * f2x + rz * f2z;
      const lat = rx * f2z - rz * f2x;
      const hitL = a.halfLen || (a.type === 'bus' ? 4.0 : 2.0);
      const hitW = a.hitW || (a.type === 'bus' ? 1.8 : 1.4);
      const hitH = a.hitH || (a.type === 'bus' ? 3.1 : 1.6);
      if (Math.abs(along) < hitL && Math.abs(lat) < hitW && P.y - ay < hitH) {
        P.inv = 1.2;
        P.slow = 1.0;
        P.speed *= 0.35;
        P.vx += (rx > 0 ? 1 : -1) * 4;
        P.vz += (rz > 0 ? 1 : -1) * 4;
        S.shake = 0.7 * stats.shakeMult;
        burst(P.x, ay + 1, P.z, 0xffa94d, 16, 5);
        beep(110, 0.35, 'sawtooth', 0.07, -50);
        const dmg = damageFood();
        if (dmg) toast(`CRASH! Food −${dmg.amount}%`, 'bad');
      }
    }
  }

  // Authoritative bag recovery — only permitted via valid pursuit & catch of fleeing Monty
  function recoverBagFromMonty(M) {
    if (!M || M.state !== 'flee' || S.foodOwner !== 'monty' || S.hasBag) return false;
    M.state = 'caught';
    M.t = 0;
    S.hasBag = true;
    S.foodOwner = 'bunji';
    S.montyTimestamps.recovery = Number(S.clock.toFixed(4));
    logMontyEvent('state_flee_to_caught_recovery', {
      triggerFn: 'recoverBagFromMonty',
      condition: 'M.escaped && dist < 3.0 && Math.abs(P.speed) > 2.5 && P.spin <= 0',
    });
    S.tips += REWARDS.montyRecovery;
    addMoney(REWARDS.montyRecovery, 'BAG RECLAIMED!');
    M.bag.visible = false;
    beep(600, 0.1, 'triangle', 0.06);
    setTimeout(() => beep(900, 0.2, 'triangle', 0.06), 100);
    return true;
  }

  // Monty chase logic
  const M = S.monty;
  if (M) {
    M.t += dt;
    const dist = Math.hypot(M.x - P.x, M.z - P.z);
    if (M.state === 'lurk') {
      if (dist < 38) {
        M.state = 'grab';
        M.t = 0;
        logMontyEvent('state_lurk_to_grab', { triggerFn: 'update', condition: 'dist < 38' });
        toast('🐒 Monty is coming for your bag!', 'bad');
        beep(350, 0.25, 'sawtooth', 0.05, 200);
      }
    } else if (M.state === 'grab') {
      const a = Math.atan2(P.x - M.x, P.z - M.z);
      M.x += Math.sin(a) * 23 * dt;
      M.z += Math.cos(a) * 23 * dt;
      if (dist < 3.2) {
        clearance(M.x, M.z);
        const sg = near.seg;
        M.e = sg.e;
        M.s0u = sg.e.cum[sg.k] + near.t * sg.len;
        const nA = NODES[sg.e.a];
        const nB = NODES[sg.e.b];
        const dA = Math.hypot(nA[0] - P.x, nA[1] - P.z);
        const dB = Math.hypot(nB[0] - P.x, nB[1] - P.z);
        M.dir = dB >= dA ? 1 : -1;
        M.s = M.dir > 0 ? M.s0u : M.e.len - M.s0u;
        M.off = 0;
        M.state = 'flee';
        M.t = 0;
        M.escaped = false;
        M.peakDist = dist;
        M.bag.visible = true;
        S.hasBag = false;
        S.foodOwner = 'monty';
        S.montyTimestamps.theft = Number(S.clock.toFixed(4));
        S.montyTimestamps.escapeStart = Number(S.clock.toFixed(4));
        // Push Monty cleanly onto the escape lane away from Bunji on theft impact
        M.v = 30;
        stepAgent(M, Math.max(dt, 0.05), (node, from) => pickFar(node, from, P.x, P.z));
        const awayLen = Math.hypot(M.x - P.x, M.z - P.z) || 1;
        const ax = Math.abs(M.fx) + Math.abs(M.fz) > 0.01 ? M.fx : (M.x - P.x) / awayLen;
        const az = Math.abs(M.fx) + Math.abs(M.fz) > 0.01 ? M.fz : (M.z - P.z) / awayLen;
        M.x = P.x + ax * 4.5;
        M.z = P.z + az * 4.5;
        logMontyEvent('state_grab_to_flee_theft', { triggerFn: 'update', condition: 'dist < 3.2' });
        toast('MONTY STOLE THE BAG! Chase him!', 'bad');
        beep(260, 0.4, 'sawtooth', 0.06, -80);
      } else if (dist > 90) {
        logMontyEvent('state_grab_outran', { triggerFn: 'update', condition: 'dist > 90' });
        scene.remove(M.m);
        S.monty = null;
        toast('You outran Monty!', 'good');
      }
    } else if (M.state === 'flee' || M.state === 'caught') {
      if (M.state === 'flee') {
        M.peakDist = Math.max(M.peakDist || 0, dist);
        if (!M.escaped && M.peakDist >= 12) {
          M.escaped = true;
          logMontyEvent('escape_separation_reached', { triggerFn: 'update', condition: 'peakDist >= 12' });
        }
        M.v = !M.escaped ? 30 : dist > 110 ? 14 : 21;
      } else {
        M.v = 14;
      }
      stepAgent(M, dt, (node, from) => pickFar(node, from, P.x, P.z, [S.order?.region || 'kochi']));
      const wob = Math.sin(S.clock * 1.3) * Math.max(0, M.e.hw - 2.5);
      M.off = damp(M.off, wob, 3, dt);
      const followRate = M.state === 'flee' && !M.escaped ? 22 : 12;
      M.x = damp(M.x, M.tx, followRate, dt);
      M.z = damp(M.z, M.tz, followRate, dt);
      if (M.state === 'flee') {
        const postDist = Math.hypot(M.x - P.x, M.z - P.z);
        M.peakDist = Math.max(M.peakDist || 0, postDist);
        if (!M.escaped && M.peakDist >= 12) {
          M.escaped = true;
          logMontyEvent('escape_separation_reached', { triggerFn: 'update', condition: 'peakDist >= 12' });
        }
        M.peelT -= dt;
        if (M.peelT <= 0) {
          const o = addObj('peel', M.x - M.fx * 2.5, M.z - M.fz * 2.5);
          o.ttl = 25;
          M.peelT = rnd(1.2, 2);
        }
        const my = getGroundY(M.x, M.z);
        if (M.escaped && postDist < 3.0 && Math.abs(P.y - my) < 2.8 && P.spin <= 0 && Math.abs(P.speed) > 2.5) {
          recoverBagFromMonty(M);
        }
      } else if (M.t > 2.2) {
        logMontyEvent('state_caught_cleanup', { triggerFn: 'update', condition: 'M.t > 2.2' });
        scene.remove(M.m);
        S.monty = null;
      }
    }
    if (S.monty) {
      const run = M.state !== 'lurk';
      const ph = run ? S.clock * 14 : S.clock * 3;
      const my = getGroundY(M.x, M.z);
      M.m.position.set(M.x, my + Math.abs(Math.sin(S.clock * 14)) * 0.22 * (run ? 1 : 0.2), M.z);
      M.m.rotation.y =
        M.state === 'flee' || M.state === 'caught'
          ? Math.atan2(-M.fx, -M.fz)
          : Math.atan2(-(P.x - M.x), -(P.z - M.z));
      M.legs[0].rotation.x = Math.sin(ph) * (run ? 0.9 : 0.15);
      M.legs[1].rotation.x = -Math.sin(ph) * (run ? 0.9 : 0.15);
    }
  }

  // Isolated Chaya Kada Monty pazhampori mischief chase (strictly independent of active delivery S.order/S.food/S.hasBag)
  if (S.chayaMonty) {
    const CM = S.chayaMonty;
    CM.ttl -= dt;
    const u = clamp(CM.dir > 0 ? CM.s : CM.edge.len - CM.s, 0, CM.edge.len);
    const pPt = pointAt(CM.edge, u);
    CM.s += CM.dir * 16.5 * dt;
    if (CM.s >= CM.edge.len - 4 || CM.s <= 4) CM.dir *= -1;
    CM.x = damp(CM.x, pPt.x, 8, dt);
    CM.z = damp(CM.z, pPt.z + Math.sin(S.clock * 2.5) * 1.4, 8, dt);
    const cmy = getGroundY(CM.x, CM.z);
    CM.m.position.set(CM.x, cmy + Math.abs(Math.sin(S.clock * 15)) * 0.24, CM.z);
    CM.m.rotation.y = Math.atan2(-(pPt.tx * CM.dir), -(pPt.tz * CM.dir));
    CM.legs[0].rotation.x = Math.sin(S.clock * 15) * 0.95;
    CM.legs[1].rotation.x = -Math.sin(S.clock * 15) * 0.95;

    const cDist = Math.hypot(CM.x - P.x, CM.z - P.z);
    if (CM.ttl < 13.8 && cDist < 3.2 && Math.abs(P.y - cmy) < 2.8 && Math.abs(P.speed) > 2.2 && P.spin <= 0) {
      scene.remove(CM.m);
      S.chayaMonty = null;
      S.tips += 25;
      addMoney(25, 'PAZHAMPORI SAVED!');
      burst(P.x, cmy + 1.2, P.z, 0xfde047, 16, 5);
      beep(880, 0.14, 'triangle', 0.06);
      toast('🐒 Caught Monty! Kuttappan got his pazhampori back (+₹25)', 'good');
    } else if (CM.ttl <= 0 || cDist > 135) {
      scene.remove(CM.m);
      S.chayaMonty = null;
      toast('🐒 Monty escaped down the lane munching the pazhampori!', 'bad');
    }
  }

  const prevCustState = customerManager.getActive()?.state;
  customerManager.update(dt, P, S.order, completeActiveDelivery);
  const curCust = customerManager.getActive();
  if (curCust && prevCustState === 'handover' && curCust.state === 'celebrating') {
    if (S.deliverySeq) S.deliverySeq.phase = 'celebrating';
    burst(curCust.x, curCust.y + 1.5, curCust.z, 0xffd23f, 18, 5);
    beep(880, 0.14, 'triangle', 0.06);
  }

  jankarManager.update(dt, P, S.clock, (ev, nextState) => {
    if (ev === 'sail_start') {
      beep(240, 0.35, 'sawtooth', 0.04);
    } else if (ev === 'docked') {
      const atVypin = nextState === 'docked_vypin';
      if (atVypin && S.discoveredRegions && !S.discoveredRegions.includes('vypin')) {
        S.discoveredRegions.push('vypin');
        syncSave();
      }
      beep(660, 0.16, 'triangle', 0.06);
      toast(atVypin ? 'Docked at Vypin Island Jetty! Drive off the ramp' : 'Docked at Fort Kochi Jetty! Drive off the ramp', 'good');
    }
  });
  S.jankarCrossing = jankarManager.isCrossing();
  S.jankarOnDeck = jankarManager.isPlayerOnDeck(P.x, P.z);

  if (S.order && !S.free && !S.deliverySeq) {
    S.timeLeft -= dt;
    if (S.timeLeft <= 0) fail('Too late — order cancelled');
    else if (S.isCarryingFood && S.food < 30) fail('Food ruined');
  }
}

/* ================= camera + visuals ================= */
const camRig = createCameraRig(camera, P.h);
const cam = camRig.cam;

const timeCtx = {
  renderer,
  scene,
  sun,
  hemi,
  fillLight,
  rimLight,
  skyUniforms: skyDome.uniforms,
  sunDisc,
  halo,
  moonDisc,
  cloudMat,
  sea,
  tex,
  bunjiLight,
  garageLight: garageObj.garageLight,
  sunOffset: new THREE.Vector3(38, 62, 28),
};

function updateTimeVisuals() {
  const info = applyTimeOfDay(S.timeOfDay, timeCtx);
  S.timePeriod = info.period;
  return info;
}

function setTimeOfDay(valOrPreset, auto) {
  if (typeof valOrPreset === 'string' && TIME_PRESETS[valOrPreset] !== undefined) {
    S.timeOfDay = TIME_PRESETS[valOrPreset];
  } else if (typeof valOrPreset === 'number' && Number.isFinite(valOrPreset)) {
    S.timeOfDay = ((valOrPreset % 1) + 1) % 1;
  }
  if (auto !== undefined) S.timeAuto = !!auto;
  updateTimeVisuals();
  syncSave();
  hud();
}

document.querySelectorAll('[data-tod]').forEach(btn => {
  btn.addEventListener('click', () => setTimeOfDay(btn.dataset.tod));
});
$('timeAutoBtn').addEventListener('click', () => {
  S.timeAuto = !S.timeAuto;
  syncSave();
  hud();
});
updateTimeVisuals();

const _distTint = new THREE.Color();
const _distFog = new THREE.Color();
let districtFogBlend = 0;
function scenery(dt) {
  if (S.running && !S.garageOpen && !S.chayaOpen && S.timeAuto) {
    S.timeOfDay = (S.timeOfDay + dt / DAY_CYCLE_SECONDS) % 1;
    S.timeSaveAcc += dt;
    if (S.timeSaveAcc >= 5) {
      S.timeSaveAcc = 0;
      syncSave();
    }
  }
  const tInfo = updateTimeVisuals();
  const dist = getDistrictAt(P.x, P.z);
  S.district = dist.id;
  if (dist.atmosphere && tInfo.nightFactor < 0.7 && detectRegionAt(P.x, P.z).id === 'kochi') {
    _distTint.setHex(dist.atmosphere.fogTint);
    const targetBlend = dist.atmosphere.tintStrength * (1 - tInfo.nightFactor);
    districtFogBlend = damp(districtFogBlend, targetBlend, 4, dt);
    _distFog.copy(scene.fog.color).lerp(_distTint, districtFogBlend);
    scene.fog.color.copy(_distFog);
    scene.background.copy(_distFog);
  }
  connectorBridge?.update?.(dt, tInfo.nightFactor);
  vypinWorld?.update?.(dt, S.clock);
  regionManager.update(dt, P, S, { scene, nightFactor: tInfo.nightFactor });

  seaTex.offset.set(S.clock * 0.02, S.clock * 0.012);
  tex.waterBump.offset.set(-S.clock * 0.014, S.clock * 0.018);
  sky.position.set(camera.position.x, P.y * 0.35, camera.position.z);
  clouds.forEach(c => {
    c.position.x += c.userData.s * dt;
    if (c.position.x > 310) c.position.x = -310;
  });
  if (regionManager.isLoaded('kochi')) {
    const x0 = -300 + ((S.clock * 22) % 620);
    cars.forEach((c, k) => {
      c.position.set(x0 - k * 10.3, 9.7, -13);
      c.rotation.y = Math.PI / 2;
    });
    boats.forEach((b, i) => {
      b.position.y = -2.02 + Math.sin(S.clock * 1.2 + i) * 0.12;
      b.rotation.z = Math.sin(S.clock + i) * 0.03;
      if (b.userData.speed) {
        if (b.userData.axis === 'x') {
          const span = 240;
          const off = ((S.clock * b.userData.speed + i * 37) % (span * 2) + span * 2) % (span * 2) - span;
          b.position.x = off;
          b.rotation.y = b.userData.speed > 0 ? -Math.PI / 2 : Math.PI / 2;
        } else {
          b.position.z = b.userData.baseZ + Math.sin(S.clock * 0.18 + i) * 18;
        }
      }
    });
  }

  const gY = getEffectiveGroundY(P.x, P.z);
  const sx = Math.round(P.x * 2) * 0.5;
  const sz = Math.round(P.z * 2) * 0.5;
  sun.target.position.set(sx, gY, sz);
  sun.position.set(sx + timeCtx.sunOffset.x, gY + timeCtx.sunOffset.y, sz + timeCtx.sunOffset.z);
  bunjiLight.position.set(P.x - Math.sin(P.h) * 5.2, 1.35 + P.y, P.z - Math.cos(P.h) * 5.2);

  const curT = target();
  if (curT && S.phase === 'deliver') {
    const dMark = Math.hypot(curT.x - P.x, curT.z - P.z);
    beam.visible = dMark > 14 && !S.deliverySeq;
    sign.visible = dMark > 14 && !S.deliverySeq;
  } else {
    beam.visible = true;
    sign.visible = true;
  }
  beam.material.opacity = 0.3 + Math.sin(S.clock * 4) * 0.08;
  ring.rotation.y = S.clock;
  sign.lookAt(camera.position);
  if (garageObj.padRing) {
    garageObj.padRing.material.opacity = 0.4 + Math.sin(S.clock * 3.5) * 0.18;
  }

  for (const p of parts) {
    if (p.life <= 0) continue;
    p.life -= dt;
    if (p.life <= 0) {
      p.m.visible = false;
      continue;
    }
    p.v.y -= 18 * dt;
    p.m.position.addScaledVector(p.v, dt);
    p.m.scale.setScalar(p.life / p.max);
    p.m.material.opacity = p.life / p.max;
  }

  const g = bunji.g;
  const boosting = keys.boost && P.spin <= 0 && P.speed > 5 && !S.garageOpen && !S.chayaOpen;
  g.position.set(P.x, P.y, P.z);
  g.rotation.y = P.h;
  g.visible = !(P.inv > 0 && Math.floor(S.clock * 14) % 2);
  bunjiShadow.position.set(P.x, gY + 0.03, P.z);
  bunjiShadow.rotation.order = 'YXZ';
  bunjiShadow.rotation.set(-Math.PI / 2, P.h, 0);
  const shadowScale = clamp(1 - Math.max(0, P.y - gY) * 0.14, 0.35, 1);
  bunjiShadow.scale.setScalar(shadowScale);
  bunjiShadow.material.opacity = 0.9 * shadowScale;

  const spinA = P.spin > 0 ? (1 - P.spin / 1.1) * Math.PI * 2 : 0;
  const lean = P.steer * 0.35 * clamp(Math.abs(P.speed) / 15, 0, 1) * (boosting ? 1.4 : 1);
  bunji.body.rotation.set((boosting ? 0.1 : 0) + (keys.down && P.speed > 3 ? -0.06 : 0) + (P.air ? 0.1 : 0), spinA, lean);
  bunji.frontFork.rotation.y = P.steer * 0.32;
  bunji.wheels.forEach(w => { w.rotation.x -= P.speed * dt / 0.36; });
  const k = Math.abs(P.speed) / 21;
  const droop = S.isCarryingFood && S.food < 50 ? 0.5 : 0;
  bunji.ears[0].rotation.x = 1.0 + droop + Math.sin(S.clock * 16) * 0.25 * k;
  bunji.ears[1].rotation.x = 1.0 + droop + Math.sin(S.clock * 16 + 1.3) * 0.25 * k;
  S.shake = camRig.update(dt, { player: P, groundY: gY, customer: customerManager.getActive(), keys, state: S, shake: S.shake, clearance, wall: WALL });
  document.body.classList.toggle('boosting', boosting);
}

/* ================= HUD + north-up minimap ================= */
const el = Object.fromEntries(
  ['salary', 'wallet', 'tips', 'regionLabel', 'districtName', 'timePeriod', 'timeClock', 'timeAutoBtn', 'timer', 'foodBar', 'foodPct', 'routeBar', 'routeTxt', 'special', 'speed', 'prompt', 'wp'].map(k => [k, $(k)])
);
const minimap = createMinimap($('map'));

function detectMunnarArea(x, z) {
  if (x > 640 && z < -65) return 'Top Station';
  if (z > 65 && x < 635) return 'Attukad Waterfall';
  if (x > 690 && z > 10) return 'Tea Estate';
  if (x < 610 && z > -25) return 'Hill Village';
  return 'Tea Highlands';
}

function getMapRenderState(hoveredMarkerId = gameMenuUi.getHoveredMarkerId()) {
  const t = target();
  const activeDest = !S.free && S.order && S.orderState !== 'DELIVERED' ? S.order.dest : null;
  return {
    player: P,
    target: S.free ? null : t,
    deliveryDest: activeDest ? { n: activeDest.n, x: activeDest.x, z: activeDest.z, region: S.order?.region || 'kochi' } : null,
    free: Boolean(S.free),
    monty: S.monty,
    jankar: jankarManager.state,
    phase: S.phase,
    clock: S.clock,
    garages: [
      { id: 'kochi_garage', name: 'Twinky Rider Garage', x: GARAGE.enterX, z: GARAGE.enterZ, region: 'kochi' },
    ],
    jankars: [
      { id: 'fk_jankar', name: FK_TERMINAL.name, x: FK_TERMINAL.x, z: FK_TERMINAL.z, region: 'kochi' },
      { id: 'vypin_jankar', name: VYPIN_TERMINAL.name, x: VYPIN_TERMINAL.x, z: VYPIN_TERMINAL.z, region: 'vypin' },
    ],
    chayas: [
      { id: 'chaya_kochi', name: 'Chaya Kada (ചായക്കട)', x: CHAYA_KADA.enterX, z: CHAYA_KADA.enterZ, region: 'kochi' },
    ],
    collectibles: munnarData?.collectibles,
    discoveredRegions: S.discoveredRegions,
    hoveredMarkerId,
  };
}

function hud() {
  el.salary.textContent = '₹' + S.salary;
  el.wallet.textContent = '₹' + S.wallet;
  el.tips.textContent = '₹' + S.tips;
  const reg = detectRegionAt(P.x, P.z);
  if (jankarManager.isCrossing() || (P.z > 166 && P.z < 284 && Math.abs(P.x - JANKAR_CONFIG.x) < 12)) {
    el.regionLabel.textContent = 'Jankar Ferry';
    el.districtName.textContent = 'Fort Kochi ⇄ Vypin';
  } else if (reg.id === 'vypin') {
    el.regionLabel.textContent = 'Vypin Island';
    el.districtName.textContent = detectVypinArea(P.x, P.z);
    if (S.discoveredRegions && !S.discoveredRegions.includes('vypin')) {
      S.discoveredRegions.push('vypin');
      syncSave();
    }
  } else if (reg.id === 'munnar') {
    el.regionLabel.textContent = 'Munnar';
    el.districtName.textContent = detectMunnarArea(P.x, P.z);
  } else if (reg.id === 'connector') {
    el.regionLabel.textContent = 'Bridge';
    el.districtName.textContent = 'Periyar Pass';
  } else {
    el.regionLabel.textContent = 'Kochi';
    el.districtName.textContent = getDistrictAt(P.x, P.z).name;
  }
  el.timePeriod.textContent = S.timePeriod.toUpperCase();
  el.timeClock.textContent = formatClock(S.timeOfDay);
  el.timeAutoBtn.classList.toggle('on', S.timeAuto);
  document.querySelectorAll('[data-tod]').forEach(b => b.classList.toggle('on', b.dataset.tod === S.timePeriod));
  el.speed.textContent = Math.round(Math.abs(P.speed) * 3);
  const tl = Math.max(0, S.free ? 0 : S.timeLeft);
  const f = Math.max(0, Math.round(S.food));
  el.timer.textContent = S.free ? '--:--' : String(Math.floor(tl / 60)).padStart(2, '0') + ':' + String(Math.floor(tl % 60)).padStart(2, '0');
  el.timer.classList.toggle('low', !S.free && tl < 15);
  el.foodPct.textContent = S.isCarryingFood ? f + '%' : S.order ? 'Wait' : '—';
  el.foodBar.style.width = (S.isCarryingFood ? f : 100) + '%';
  el.foodBar.style.background = !S.isCarryingFood ? '#95a5a6' : f >= 80 ? '#2ecc71' : f >= 30 ? '#f5b82e' : '#e74c3c';

  const t = target();
  const M = S.monty;
  const o = S.order;
  let txt = S.free ? '🧭 Free drive — visit Twinky Rider Garage' : '';
  let cls = 'info';
  if (t) {
    const d = Math.hypot(t.x - P.x, t.z - P.z);
    el.routeTxt.textContent = Math.round(d) + ' m';
    el.routeBar.style.width = clamp(1 - d / 420, 0, 1) * 100 + '%';
    let rel = Math.atan2(-(t.x - P.x), -(t.z - P.z)) - P.h;
    rel = Math.atan2(Math.sin(rel), Math.cos(rel));
    el.wp.style.transform = `rotate(${-rel}rad)`;
  } else {
    el.routeTxt.textContent = '—';
  }
  if (S.deliverySeq) {
    txt = S.deliverySeq.phase === 'celebrating' ? '🎉 Customer is celebrating!' : '📦 Handing over order…';
    cls = 'good';
  }
  else if (M && M.state === 'lurk') { txt = '🐒 Monty is lurking nearby…'; cls = 'bad'; }
  else if (M && M.state === 'grab') { txt = '🐒 Monty is coming for the bag!'; cls = 'bad'; }
  else if (M && M.state === 'flee') { txt = `🐒 CHASE! Monty is ${Math.round(Math.hypot(M.x - P.x, M.z - P.z))} m away`; cls = 'bad'; }
  else if (o) txt = S.phase === 'pickup' ? `🏪 Pick up at ${o.shop.n}` : `🏠 Deliver to ${o.dest.n}`;
  el.special.className = 'special ' + cls;
  el.special.textContent = txt;

  const mode = interactionMode();
  el.prompt.classList.toggle('hidden', !mode);
  const overlayOpen = Boolean(S.chayaOpen || S.garageOpen || S.guideOpen || S.fullMapOpen);
  $('phone').classList.toggle('hidden', overlayOpen || S.free);
  $('freeBanner').classList.toggle('hidden', !S.running || !S.free || overlayOpen || S.paused);
  el.wp.classList.toggle('hidden', overlayOpen || S.free || !t);
  if (mode === 'garage') {
    el.prompt.textContent = 'Press E — enter Twinky Rider Garage';
  } else if (mode === 'chaya') {
    el.prompt.textContent = 'Press E — Visit Chaya Kada';
  } else if (mode === 'order') {
    el.prompt.textContent =
      S.phase === 'pickup'
        ? 'Press E — collect the order'
        : o.special && !S.hasBag
          ? 'Monty has the bag!'
          : 'Press E — DELIVER ORDER';
  } else if (mode === 'jankar_board') {
    el.prompt.textContent = 'E — Board Jankar';
  } else if (mode === 'jankar_depart_vypin') {
    el.prompt.textContent = 'E — Start Crossing to Vypin';
  } else if (mode === 'jankar_depart_kochi') {
    el.prompt.textContent = 'E — Start Crossing to Fort Kochi';
  } else if (mode === 'jankar_park_hint') {
    el.prompt.textContent = 'Park in Yellow Bay & stop to sail';
  }

  minimap.draw(getMapRenderState());
  if (S.fullMapOpen) gameMenuUi.renderFullMapFrame();
}

/* ================= main loop ================= */
function step(dt) {
  if (S.paused || S.guideOpen || S.fullMapOpen) {
    if (S.fullMapOpen) {
      S.clock += dt;
      minimap.draw(getMapRenderState());
      gameMenuUi.renderFullMapFrame();
    }
    renderer.render(scene, camera);
    return;
  }
  S.clock += dt;
  if (S.running) {
    update(dt);
    hud();
  }
  scenery(dt);
  renderer.render(scene, camera);
}

let last = performance.now();
function frame(now) {
  window.requestAnimationFrame(frame);
  let dt = (now - last) / 1000;
  last = now;
  if (!(dt > 0)) dt = 0.016;
  step(Math.min(dt, 0.05));
}
window.requestAnimationFrame(frame);

window.__bun = {
  S,
  P,
  cam,
  camRig,
  camera,
  scene,
  vehicleProtos,
  renderer,
  ASSET_MANIFEST,
  loadModelOrFallback,
  objs,
  traffic,
  boats,
  bunji,
  GARAGE,
  CHAYA_KADA,
  CHAYA_MENU,
  CHAYA_NPCS,
  SECRET_MISSIONS,
  REWARDS,
  UPGRADES,
  COSMETICS,
  getScooterStats,
  startOrder,
  clearOrderState,
  logMontyEvent,
  damageFood,
  canDamageFood,
  addMoney,
  spendMoney,
  buyUpgrade,
  buyCosmetic,
  equipCosmetic,
  enterGarage,
  exitGarage,
  enterChayaKada,
  exitChayaKada,
  buySnack,
  unlockSecretOrder,
  acceptSecretOrder,
  triggerChayaMontyMischief,
  chayaUi,
  gameMenuUi,
  chayaObj: () => chayaObj,
  switchToFreeRoam,
  switchToDelivery,
  previewNextOrder,
  acceptOrderFromOffer,
  togglePause,
  getMapRenderState,
  reloadSave,
  clearSave,
  setTimeOfDay,
  TIME_PRESETS,
  DAY_CYCLE_SECONDS,
  getTimePeriodName,
  timeCtx,
  DISTRICTS,
  getDistrictAt,
  REGIONS,
  detectRegionAt,
  regionManager,
  getGroundY,
  MUNNAR_COLLECTIBLES,
  munnar: () => munnarData,
  munnarTraffic: () => munnarTraffic,
  npcManager,
  customerManager,
  CUSTOMER_PERSONALITIES,
  completeActiveDelivery,
  jankarManager,
  JANKAR_CONFIG,
  FK_TERMINAL,
  VYPIN_TERMINAL,
  detectVypinArea,
  step,
  startGame,
  keys,
  NODES,
  EDGES,
  adj,
  clearance,
  START,
  minimap,
  buildings: () => S_bcount,
};
