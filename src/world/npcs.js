import * as THREE from 'three';
import { box, add, cyl, sph, toon, shadows, createContactShadow, clamp, damp, makeRng, G } from './materials.js';
import { EDGES, clearance, pointAt, getGroundY } from './network.js';
import { DISTRICTS } from './districts.js';

const SKIN_TONES = [0xc68b59, 0x9e673e, 0xd8a373, 0x845230];
const SHIRT_COLS = [0x2563eb, 0xd62828, 0x16a34a, 0xf59e0b, 0x7c3aed, 0x0d9488, 0xe11d48, 0xf8fafc];
const PANT_COLS = [0x1e293b, 0x334155, 0x4b5563, 0x3b2f2f, 0x1e3a5f];
const SAREE_COLS = [0xbe123c, 0x0f766e, 0xb45309, 0x6d28d9, 0x1d4ed8, 0xd97706];
const HAIR_COLS = [0x1b191e, 0x2c221e, 0x4a3728];

export function makeArticulatedHuman(archetype, rng, opts = {}) {
  const pickR = arr => arr[Math.floor(rng() * arr.length)];
  const g = new THREE.Group();
  const body = new THREE.Group();
  g.add(body);

  const skin = pickR(SKIN_TONES);
  const hair = opts.elderly ? 0xdbe3eb : pickR(HAIR_COLS);
  const isFemale = archetype === 'casualWoman' || archetype === 'officeWoman' || archetype === 'keralaSaree';
  const isMundu = archetype === 'keralaMundu';
  const isSaree = archetype === 'keralaSaree';
  const isOffice = archetype === 'officeMan' || archetype === 'officeWoman';
  const isTourist = archetype === 'touristCam';
  const isVendor = archetype === 'shopkeeper';

  const topCol = isOffice
    ? (isFemale ? pickR([0x0f766e, 0x1d4ed8, 0x9d174d]) : pickR([0xe2e8f0, 0xbae6fd, 0xfef3c7]))
    : isSaree
      ? pickR(SAREE_COLS)
      : isMundu
        ? pickR([0xf8fafc, 0x93c5fd, 0xfde68a])
        : isVendor
          ? pickR([0xf59e0b, 0x0d9488, 0xd97706])
          : pickR(SHIRT_COLS);
  const botCol = isMundu || isSaree ? 0xfaf6eb : pickR(PANT_COLS);

  // Pelvis / hip anchor at y = 0.88
  const pelvisY = 0.88;
  const torsoW = isFemale ? 0.34 : 0.4;
  const torsoH = 0.54;

  // Torso + clothing details
  const torso = add(G(`nt_${torsoW}`, () => new THREE.CylinderGeometry(torsoW * 0.54, torsoW * 0.44, torsoH, 8)), topCol, 0, pelvisY + torsoH * 0.5, 0, body);
  torso.scale.set(1.0, 1.0, 0.65);

  if (isOffice && !isFemale) {
    box(0.06, 0.32, 0.04, 0x1e293b, 0, pelvisY + 0.32, -0.14, body); // office tie
  }
  if (isSaree) {
    // Diagonal kasavu/gold-bordered saree pallu across torso
    const pallu = box(0.32, 0.48, 0.06, topCol, 0.02, pelvisY + 0.28, -0.12, body);
    pallu.rotation.z = 0.48;
    box(0.36, 0.08, 0.26, 0xd97706, 0, pelvisY + 0.04, 0, body); // gold kasavu waist border
  }
  if (isVendor) {
    box(0.32, 0.46, 0.05, 0xf8fafc, 0, pelvisY + 0.22, -0.14, body); // shopkeeper apron
  }
  if (isTourist) {
    box(0.3, 0.38, 0.18, 0xe8590c, 0, pelvisY + 0.3, 0.18, body); // tourist backpack
    box(0.14, 0.1, 0.09, 0x1e293b, 0, pelvisY + 0.34, -0.16, body); // camera on chest
    add(cyl(0.035, 0.035, 0.06, 8), 0x94a3b8, 0, pelvisY + 0.34, -0.22, body).rotation.x = Math.PI / 2;
  }

  // Neck + Head + Face + Hair
  const headGroup = new THREE.Group();
  headGroup.position.set(0, pelvisY + torsoH + 0.05, 0);
  body.add(headGroup);
  add(cyl(0.06, 0.07, 0.12, 7), skin, 0, 0.02, 0, headGroup);
  add(sph(0.155, 10, 8), skin, 0, 0.2, 0, headGroup);
  for (const ex of [-0.055, 0.055]) add(sph(0.02, 6, 5), 0x111111, ex, 0.21, -0.14, headGroup);
  // Hair crown + distinct style
  const hairCap = new THREE.Mesh(
    G('nhair', () => new THREE.SphereGeometry(0.165, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.58)),
    toon(hair)
  );
  hairCap.position.set(0, 0.21, 0.01);
  headGroup.add(hairCap);
  if (isFemale) {
    add(sph(0.085, 8, 6), hair, 0, 0.17, 0.15, headGroup); // hair bun
  } else if (isTourist) {
    const cap = new THREE.Mesh(G('ncap', () => new THREE.SphereGeometry(0.168, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.48)), toon(0x0284c7));
    cap.position.set(0, 0.22, 0);
    headGroup.add(cap);
    box(0.18, 0.025, 0.12, 0x0284c7, 0, 0.23, -0.16, headGroup);
  }

  // Articulated Upper + Lower Arms + Hands
  const makeArm = sx => {
    const shoulder = new THREE.Group();
    shoulder.position.set(sx * (torsoW * 0.5 + 0.05), pelvisY + torsoH - 0.06, 0);
    body.add(shoulder);
    add(cyl(0.052, 0.046, 0.26, 7), topCol, 0, -0.13, 0, shoulder);
    const elbow = new THREE.Group();
    elbow.position.set(0, -0.26, 0);
    shoulder.add(elbow);
    add(cyl(0.044, 0.036, 0.24, 7), skin, 0, -0.12, 0, elbow);
    add(sph(0.042, 6, 5), skin, 0, -0.25, 0, elbow);
    return { shoulder, elbow };
  };
  const leftArm = makeArm(-1);
  const rightArm = makeArm(1);
  if (isOffice) {
    box(0.06, 0.24, 0.32, 0x1f2937, 0.04, -0.28, 0, rightArm.elbow); // laptop briefcase
  }

  // Articulated Legs (upper thigh + knee + lower shin + shoe) OR Mundu/Saree lower drape
  const makeLeg = sx => {
    const hip = new THREE.Group();
    hip.position.set(sx * 0.1, pelvisY, 0);
    body.add(hip);
    add(cyl(0.068, 0.056, 0.42, 7), botCol, 0, -0.21, 0, hip);
    const knee = new THREE.Group();
    knee.position.set(0, -0.42, 0);
    hip.add(knee);
    add(cyl(0.052, 0.042, 0.4, 7), isMundu || isSaree ? skin : botCol, 0, -0.2, 0, knee);
    box(0.09, 0.07, 0.18, isMundu || isSaree ? 0x7c4a2b : 0x1e222a, 0, -0.42, -0.04, knee);
    return { hip, knee };
  };
  const leftLeg = makeLeg(-1);
  const rightLeg = makeLeg(1);

  if (isMundu || isSaree) {
    // Traditional Kerala wrap skirt / mundu around upper legs
    const wrap = add(cyl(0.18, 0.21, 0.68, 10), botCol, 0, pelvisY - 0.32, 0, body);
    add(cyl(0.212, 0.212, 0.07, 10), 0xd97706, 0, pelvisY - 0.61, 0, body); // golden kasavu border
    wrap.scale.set(1.0, 1.0, 0.85);
  }

  const hScale = (opts.scaleMult || (isFemale ? 0.94 : 1.0)) * (0.94 + rng() * 0.12);
  const wScale = (opts.child ? 0.84 : 1.0) * (0.94 + rng() * 0.12);
  body.scale.set(wScale, hScale, wScale);
  g.add(createContactShadow(0.36, 0.36));
  shadows(g, false);

  return {
    g,
    body,
    headGroup,
    leftArm,
    rightArm,
    leftLeg,
    rightLeg,
    isTourist,
  };
}

function pickWeighted(weights, rng) {
  const entries = Object.entries(weights);
  const sum = entries.reduce((a, [, w]) => a + w, 0);
  let r = rng() * sum;
  for (const [k, w] of entries) {
    if (r <= w) return k;
    r -= w;
  }
  return entries[0][0];
}

const MUNNAR_NPC_CFG = {
  munnar: {
    npc: {
      density: 12,
      archetypeWeights: { touristCam: 0.35, keralaSaree: 0.25, keralaMundu: 0.2, casualMan: 0.2 },
      behaviors: ['waterfront', 'walk', 'social', 'shop'],
      timeActivity: { sunrise: 0.9, day: 1.0, sunset: 0.85, night: 0.3 },
    },
  },
};

export function createNpcManager(scene, traffic, options = {}) {
  const root = new THREE.Group();
  scene.add(root);
  const region = options.region || 'kochi';
  const rng = makeRng(region === 'munnar' ? 8841 : 5509);
  const npcs = [];
  let frameTick = 0;

  // Build reusable spawn pools per district directly from road/sidewalk geometry
  const edgesByZone = {};
  for (const e of EDGES.filter(ed => ed.region === region)) {
    const key = region === 'munnar' ? 'munnar' : e.zone;
    (edgesByZone[key] = edgesByZone[key] || []).push(e);
  }

  const zoneMap = region === 'munnar' ? MUNNAR_NPC_CFG : DISTRICTS;
  for (const [zoneId, cfg] of Object.entries(zoneMap)) {
    const zoneEdges = edgesByZone[zoneId] || [];
    if (!zoneEdges.length) continue;

    const targetCount = cfg.npc.density;
    for (let i = 0; i < targetCount; i++) {
      const archetype = pickWeighted(cfg.npc.archetypeWeights, rng);
      const rig = makeArticulatedHuman(archetype, rng);
      const e = zoneEdges[i % zoneEdges.length];
      const side = i % 2 === 0 ? -1 : 1;
      const u = clamp(16 + rng() * Math.max(8, e.len - 32), 10, e.len - 10);
      const p = pointAt(e, u);
      const swOff = e.hw + 0.88;
      let x = p.x + p.tz * side * swOff;
      let z = p.z - p.tx * side * swOff;
      let y = getGroundY(x, z);

      const behavior = cfg.npc.behaviors[i % cfg.npc.behaviors.length];
      let yaw = Math.atan2(-p.tx, -p.tz);

      // Waterfront / viewpoint NPCs along Marine Drive promenade or Top Station Munnar deck
      if (behavior === 'waterfront' && zoneId === 'marine_drive') {
        x = -88 + rng() * 176;
        z = 159.5 + rng() * 2.5;
        y = getGroundY(x, z);
        yaw = Math.PI; // looking south toward backwaters & ferries
      } else if (behavior === 'waterfront' && zoneId === 'fort_kochi') {
        x = -255 + rng() * 140;
        z = 158.5 + rng() * 2.2;
        y = getGroundY(x, z);
        yaw = Math.PI;
      } else if (behavior === 'waterfront' && zoneId === 'munnar') {
        x = 696 + (rng() - 0.5) * 14;
        z = -100 + (rng() - 0.5) * 6;
        y = 39.2;
        yaw = Math.PI * 0.25;
      } else if (behavior === 'shop') {
        // Face shopfront/sidewalk slightly inward
        yaw = Math.atan2(p.tx, p.tz) + (side > 0 ? Math.PI * 0.5 : -Math.PI * 0.5);
      }

      // Social pair partner next to previous social NPC
      if (behavior === 'social' && i > 0 && npcs[npcs.length - 1]?.zoneId === zoneId && npcs[npcs.length - 1]?.behavior === 'social') {
        const prev = npcs[npcs.length - 1];
        x = prev.x + Math.cos(prev.yaw) * 0.95;
        z = prev.z + Math.sin(prev.yaw) * 0.95;
        y = prev.y ?? getGroundY(x, z);
        yaw = prev.yaw + Math.PI;
      }

      rig.g.position.set(x, y, z);
      rig.g.rotation.y = yaw;
      root.add(rig.g);

      npcs.push({
        id: npcs.length,
        zoneId,
        archetype,
        behavior,
        active: true,
        ...rig,
        e,
        u,
        dir: rng() < 0.5 ? 1 : -1,
        side,
        swOff,
        x,
        y,
        z,
        yaw,
        speed: behavior === 'walk' || behavior === 'office' ? 1.35 + rng() * 0.55 : 0,
        phase: rng() * Math.PI * 2,
        crossing: false,
        crossTargetSide: side,
        crossWait: 0,
        reactT: 0,
        reactDirX: 0,
        reactDirZ: 0,
      });
    }
  }

  function vehicleNearby(x, z) {
    for (const v of traffic) {
      if (Math.hypot(v.x - x, v.z - z) < 13) return true;
    }
    return false;
  }

  function update(dt, player, period, garageOpen) {
    frameTick++;
    const timeKey = period || 'day';

    // Determine active NPC budget per district based on time-of-day
    const activeCounters = {};
    for (const n of npcs) {
      const cfg = zoneMap[n.zoneId];
      const mult = cfg.npc.timeActivity[timeKey] ?? 1.0;
      const allowed = Math.max(1, Math.round(cfg.npc.density * mult));
      const count = (activeCounters[n.zoneId] = (activeCounters[n.zoneId] || 0) + 1);
      const shouldBeActive = count <= allowed;

      const dx = n.x - player.x;
      const dz = n.z - player.z;
      const distSq = dx * dx + dz * dz;

      if (!shouldBeActive || distSq > 135 * 135) {
        n.g.visible = false;
        n.active = false;
        continue;
      }
      n.active = true;
      n.g.visible = true;

      // Distance-based LOD throttling beyond 55m
      const farLod = distSq > 55 * 55;
      if (farLod && frameTick % 3 !== n.id % 3) continue;
      const stepDt = farLod ? dt * 3 : dt;

      // Surprised non-violent bump reaction
      if (n.reactT > 0) {
        n.reactT = Math.max(0, n.reactT - stepDt);
        n.x += n.reactDirX * 2.2 * stepDt;
        n.z += n.reactDirZ * 2.2 * stepDt;
        n.body.position.y = Math.abs(Math.sin(n.reactT * 8)) * 0.22;
        n.leftArm.shoulder.rotation.x = -1.6;
        n.rightArm.shoulder.rotation.x = -1.6;
        n.y = n.behavior === 'waterfront' && n.zoneId === 'munnar' ? n.y : getGroundY(n.x, n.z);
        n.g.position.set(n.x, n.y, n.z);
        continue;
      }
      n.body.position.y = 0;

      // Player collision check & gentle avoidance
      const dist = Math.sqrt(distSq);
      if (!garageOpen && dist < 1.3 && Math.abs(player.y - (n.y || 0)) < 1.5 && Math.abs(player.speed) > 1.5) {
        n.reactT = 0.72;
        const len = dist || 1;
        n.reactDirX = dx / len;
        n.reactDirZ = dz / len;
        continue;
      }

      const playerClose = !garageOpen && dist < 5.5 && Math.abs(player.speed) > 2;
      let lateralDodge = 0;
      if (playerClose) {
        // Step toward outer edge of sidewalk away from scooter
        lateralDodge = 0.55;
      }

      if (n.behavior === 'walk' || n.behavior === 'office' || n.behavior === 'cross') {
        if (n.crossing) {
          // Cross cleanly perpendicular across road at zebra crossing unless traffic/Bunji approaches
          if (playerClose || vehicleNearby(n.x, n.z)) {
            n.crossWait = 0.4;
          } else {
            const p = pointAt(n.e, n.u);
            const targetOff = n.crossTargetSide * (n.e.hw + 0.88);
            const curOff = n.swOff;
            const stepSign = Math.sign(targetOff - curOff);
            n.swOff += stepSign * 2.3 * stepDt;
            n.x = p.x + p.tz * n.swOff;
            n.z = p.z - p.tx * n.swOff;
            n.yaw = Math.atan2(-p.tz * stepSign, p.tx * stepSign);
            if ((stepSign > 0 && n.swOff >= targetOff) || (stepSign < 0 && n.swOff <= targetOff)) {
              n.swOff = n.e.hw + 0.88;
              n.side = n.crossTargetSide;
              n.crossing = false;
            }
          }
        } else {
          const moveSpeed = n.speed > 0 ? n.speed : 1.35;
          n.u += n.dir * moveSpeed * stepDt;
          if (n.u >= n.e.len - 12) {
            n.u = n.e.len - 12;
            if (n.behavior === 'cross' && !vehicleNearby(n.x, n.z) && !playerClose) {
              n.crossing = true;
              n.crossTargetSide = -n.side;
              n.swOff = n.side * (n.e.hw + 0.88);
            } else {
              n.dir = -1;
            }
          } else if (n.u <= 12) {
            n.u = 12;
            if (n.behavior === 'cross' && !vehicleNearby(n.x, n.z) && !playerClose) {
              n.crossing = true;
              n.crossTargetSide = -n.side;
              n.swOff = n.side * (n.e.hw + 0.88);
            } else {
              n.dir = 1;
            }
          }
          const p = pointAt(n.e, n.u);
          // Only stay on sidewalks clear of other roads
          const candX = p.x + p.tz * n.side * (n.e.hw + 0.88 + lateralDodge);
          const candZ = p.z - p.tx * n.side * (n.e.hw + 0.88 + lateralDodge);
          if (clearance(candX, candZ, n.e) > 0.25) {
            n.x = damp(n.x, candX, 10, stepDt);
            n.z = damp(n.z, candZ, 10, stepDt);
          } else {
            n.dir *= -1;
          }
          n.yaw = Math.atan2(-p.tx * n.dir, -p.tz * n.dir);
        }

        // Articulated walking cycle
        n.phase += stepDt * 6.8;
        const sw = Math.sin(n.phase) * 0.55;
        n.leftLeg.hip.rotation.x = sw;
        n.rightLeg.hip.rotation.x = -sw;
        n.leftLeg.knee.rotation.x = Math.max(0, -Math.cos(n.phase) * 0.55);
        n.rightLeg.knee.rotation.x = Math.max(0, Math.cos(n.phase) * 0.55);
        n.leftArm.shoulder.rotation.x = -sw * 0.7;
        n.rightArm.shoulder.rotation.x = sw * 0.7;
        n.leftArm.elbow.rotation.x = 0.25;
        n.rightArm.elbow.rotation.x = 0.25;
        n.headGroup.rotation.y = Math.sin(n.phase * 0.25) * 0.14;
      } else {
        // Stationary / shop / waterfront / social / photo-taking idle animations
        n.phase += stepDt * 2.2;
        n.leftLeg.hip.rotation.x = 0;
        n.rightLeg.hip.rotation.x = 0;
        n.leftLeg.knee.rotation.x = 0;
        n.rightLeg.knee.rotation.x = 0;

        if (n.isTourist && n.behavior === 'waterfront') {
          // Raise hands holding camera toward sea/view
          n.leftArm.shoulder.rotation.x = -1.15;
          n.rightArm.shoulder.rotation.x = -1.15;
          n.leftArm.elbow.rotation.x = -0.8;
          n.rightArm.elbow.rotation.x = -0.8;
          n.headGroup.rotation.y = Math.sin(n.phase * 0.6) * 0.22;
        } else if (n.behavior === 'social' || n.behavior === 'shop') {
          n.rightArm.shoulder.rotation.x = -0.45 + Math.sin(n.phase * 1.4) * 0.25;
          n.leftArm.shoulder.rotation.x = -0.15;
          n.rightArm.elbow.rotation.x = -0.6;
          n.headGroup.rotation.y = Math.sin(n.phase * 0.8) * 0.25;
        } else {
          n.leftArm.shoulder.rotation.x = Math.sin(n.phase) * 0.05;
          n.rightArm.shoulder.rotation.x = -Math.sin(n.phase) * 0.05;
          n.headGroup.rotation.y = Math.sin(n.phase * 0.5) * 0.3;
        }
      }

      n.y = n.behavior === 'waterfront' && n.zoneId === 'munnar' ? n.y : getGroundY(n.x, n.z);
      n.g.position.set(n.x, n.y, n.z);
      n.g.rotation.y = n.yaw;
    }
  }

  return { root, npcs, update };
}
