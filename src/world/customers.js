import * as THREE from 'three';
import { box, add, cyl, toon, shadows, clamp, damp, makeRng } from './materials.js';
import { clearance, near, getGroundY } from './network.js';
import { makeArticulatedHuman } from './npcs.js';

export const CUSTOMER_PERSONALITIES = ['child', 'office', 'elderly', 'hungry', 'family'];

function makeFoodPackageMesh() {
  const pkg = new THREE.Group();
  box(0.36, 0.22, 0.32, 0xff7a18, 0, 0, 0, pkg, 0.03);
  box(0.38, 0.055, 0.34, 0xffd23f, 0, 0.04, 0, pkg);
  box(0.08, 0.24, 0.35, 0xfff8ef, 0, 0, 0, pkg);
  shadows(pkg, false);
  return pkg;
}

function attachCustomerProps(rig, personality) {
  // Bright smile plaque on lower face (revealed/expanded on handover & celebration)
  const smileMesh = box(0.11, 0.04, 0.025, 0xfff8ef, 0, 0.125, -0.15, rig.headGroup);
  smileMesh.visible = false;

  // Smartphone held in right hand when idle waiting
  const phoneMesh = box(0.05, 0.095, 0.014, 0x0f172a, 0, -0.25, -0.045, rig.rightArm.elbow);
  box(0.04, 0.075, 0.008, 0x60a5fa, 0, -0.25, -0.052, rig.rightArm.elbow);
  phoneMesh.visible = true;

  // Elderly spectacles detail
  if (personality === 'elderly') {
    for (const ex of [-0.055, 0.055]) {
      box(0.06, 0.045, 0.018, 0xd4af37, ex, 0.21, -0.15, rig.headGroup);
    }
    box(0.04, 0.012, 0.015, 0xd4af37, 0, 0.215, -0.152, rig.headGroup);
  }

  // Child backpack detail
  if (personality === 'child') {
    box(0.24, 0.3, 0.14, 0x3b82f6, 0, 1.15, 0.16, rig.body);
  }

  // Delivered food package attached in front of torso/hands once received
  const heldPkg = makeFoodPackageMesh();
  heldPkg.position.set(0, 1.04, -0.34);
  heldPkg.visible = false;
  rig.body.add(heldPkg);

  return { smileMesh, phoneMesh, heldPkg };
}

function pickPersonality(order) {
  const idx = Math.abs((order?.id || 0) - 1001) % CUSTOMER_PERSONALITIES.length;
  return CUSTOMER_PERSONALITIES[idx];
}

function findSafeCustomerPlacement(dest, isBlocked) {
  clearance(dest.x, dest.z);
  const sg = near.seg;
  const roadX = near.x;
  const roadZ = near.z;
  const tx = sg && sg.len > 0.001 ? sg.dx / sg.len : 1;
  const tz = sg && sg.len > 0.001 ? sg.dz / sg.len : 0;
  const nx = tz;
  const nz = -tx;
  const hw = sg ? sg.hw : 5.0;

  const sideDot = (dest.x - roadX) * nx + (dest.z - roadZ) * nz;
  const prefSide = sideDot >= 0 ? 1 : -1;

  // Search safe sidewalk/entrance spots close to destination marker without overlapping roads or buildings
  for (const side of [prefSide, -prefSide]) {
    for (const along of [0, 2.2, -2.2, 4.2, -4.2]) {
      for (const latOff of [1.05, 1.4, 0.75]) {
        const distOut = hw + latOff;
        const cx = roadX + tx * along + nx * side * distOut;
        const cz = roadZ + tz * along + nz * side * distOut;
        const cl = clearance(cx, cz);
        if (cl < 0.25 || cl > 2.6) continue;
        if (isBlocked && isBlocked(cx, cz, 0.9)) continue;
        const cy = getGroundY(cx, cz);
        const targetRoadX = roadX + tx * along;
        const targetRoadZ = roadZ + tz * along;
        const baseYaw = Math.atan2(-(targetRoadX - cx), -(targetRoadZ - cz));
        return { x: cx, y: cy, z: cz, baseYaw, faceX: targetRoadX, faceZ: targetRoadZ };
      }
    }
  }

  // Fallback just outside road shoulder near dest
  const cx = roadX + nx * prefSide * (hw + 1.05);
  const cz = roadZ + nz * prefSide * (hw + 1.05);
  const cy = getGroundY(cx, cz);
  const baseYaw = Math.atan2(-(roadX - cx), -(roadZ - cz));
  return { x: cx, y: cy, z: cz, baseYaw, faceX: roadX, faceZ: roadZ };
}

function resetLimbs(rig) {
  rig.body.position.y = 0;
  rig.body.rotation.set(0, 0, 0);
  rig.headGroup.rotation.set(0, 0, 0);
  rig.leftArm.shoulder.rotation.set(0, 0, 0);
  rig.leftArm.elbow.rotation.set(0, 0, 0);
  rig.rightArm.shoulder.rotation.set(0, 0, 0);
  rig.rightArm.elbow.rotation.set(0, 0, 0);
  rig.leftLeg.hip.rotation.set(0, 0, 0);
  rig.leftLeg.knee.rotation.set(0, 0, 0);
  rig.rightLeg.hip.rotation.set(0, 0, 0);
  rig.rightLeg.knee.rotation.set(0, 0, 0);
}

// Physics-shaped joyful jump curve: anticipation crouch -> leap -> peak -> landing squash
function computeJumpPose(phaseT, jumpHeight = 0.62) {
  if (phaseT < 0.14) {
    // Anticipation crouch
    const u = phaseT / 0.14;
    return { y: -0.09 * Math.sin(u * Math.PI * 0.5), knee: 0.42 * u, crouch: u };
  }
  if (phaseT < 0.56) {
    // Primary parabolic airborne leap
    const u = (phaseT - 0.14) / 0.42;
    const h = 4 * u * (1 - u) * jumpHeight;
    return { y: h, knee: Math.sin(u * Math.PI) * 0.35, crouch: 0 };
  }
  if (phaseT < 0.68) {
    // Landing compression/absorb
    const u = (phaseT - 0.56) / 0.12;
    return { y: -0.07 * Math.sin(u * Math.PI), knee: 0.36 * Math.sin(u * Math.PI), crouch: 0.5 * Math.sin(u * Math.PI) };
  }
  if (phaseT < 1.08) {
    // Second celebratory bounce
    const u = (phaseT - 0.68) / 0.40;
    const h = 4 * u * (1 - u) * (jumpHeight * 0.68);
    return { y: h, knee: Math.sin(u * Math.PI) * 0.25, crouch: 0 };
  }
  if (phaseT < 1.2) {
    const u = (phaseT - 1.08) / 0.12;
    return { y: -0.04 * Math.sin(u * Math.PI), knee: 0.18 * Math.sin(u * Math.PI), crouch: 0 };
  }
  return { y: Math.abs(Math.sin((phaseT - 1.2) * 7.5)) * 0.12, knee: 0.08, crouch: 0 };
}

function applyPersonalityCelebration(actor, t, indexOffset = 0) {
  const { rig, personality, smileMesh, heldPkg } = actor;
  const lt = Math.max(0, t - indexOffset);
  resetLimbs(rig);
  smileMesh.visible = true;

  const jumpH = personality === 'child' ? 0.72 : personality === 'elderly' ? 0.34 : 0.6;
  const jp = computeJumpPose(lt % 1.65, jumpH);
  actor.maxJumpY = Math.max(actor.maxJumpY || 0, jp.y);

  rig.body.position.y = jp.y;
  rig.leftLeg.hip.rotation.x = -jp.knee * 0.5;
  rig.rightLeg.hip.rotation.x = -jp.knee * 0.5;
  rig.leftLeg.knee.rotation.x = jp.knee;
  rig.rightLeg.knee.rotation.x = jp.knee;

  if (personality === 'child') {
    // Excited high hopping + clapping arms overhead & in front
    const clap = Math.sin(lt * 16) * 0.32;
    rig.leftArm.shoulder.rotation.set(-2.35, 0, -0.35 + clap);
    rig.rightArm.shoulder.rotation.set(-2.35, 0, 0.35 - clap);
    rig.leftArm.elbow.rotation.set(-0.6, 0, -0.4);
    rig.rightArm.elbow.rotation.set(-0.6, 0, 0.4);
    rig.headGroup.rotation.z = Math.sin(lt * 10) * 0.14;
    rig.headGroup.rotation.x = -0.1;
  } else if (personality === 'office') {
    // Delighted smile, appreciative nod + energetic thumbs-up raise
    const pump = Math.sin(lt * 11) * 0.18;
    rig.leftArm.shoulder.rotation.set(-2.1 + pump, 0, -0.28);
    rig.rightArm.shoulder.rotation.set(-2.1 - pump, 0, 0.28);
    rig.leftArm.elbow.rotation.set(-0.95, 0, 0);
    rig.rightArm.elbow.rotation.set(-0.95, 0, 0);
    rig.headGroup.rotation.x = Math.sin(lt * 9) * 0.18 - 0.05;
  } else if (personality === 'elderly') {
    // Warm grateful nod, hands clasped / gentle celebratory wave + cheerful step
    const wave = Math.sin(lt * 7.5) * 0.22;
    rig.leftArm.shoulder.rotation.set(-1.35, 0, -0.18 + wave);
    rig.rightArm.shoulder.rotation.set(-1.35, 0, 0.18 - wave);
    rig.leftArm.elbow.rotation.set(-0.9, 0, -0.25);
    rig.rightArm.elbow.rotation.set(-0.9, 0, 0.25);
    rig.body.rotation.x = -0.08 + Math.sin(lt * 6) * 0.05;
    rig.headGroup.rotation.x = Math.sin(lt * 7) * 0.18;
  } else if (personality === 'hungry') {
    // Enthusiastic food-receiving bounce holding box & cheering with one arm
    if (heldPkg.visible) {
      rig.leftArm.shoulder.rotation.set(-0.95, 0, -0.15);
      rig.leftArm.elbow.rotation.set(-0.85, 0, -0.2);
      rig.rightArm.shoulder.rotation.set(-2.45 + Math.sin(lt * 13) * 0.25, 0, 0.35);
      rig.rightArm.elbow.rotation.set(-0.35, 0, 0);
    } else {
      rig.leftArm.shoulder.rotation.set(-2.4, 0, -0.3);
      rig.rightArm.shoulder.rotation.set(-2.4, 0, 0.3);
    }
    rig.headGroup.rotation.y = Math.sin(lt * 8) * 0.22;
  } else {
    // Family group celebratory cheering & synchronized waves
    const sway = Math.sin(lt * 12) * 0.28;
    rig.leftArm.shoulder.rotation.set(-2.5 + sway, 0, -0.38);
    rig.rightArm.shoulder.rotation.set(-2.5 - sway, 0, 0.38);
    rig.leftArm.elbow.rotation.set(-0.35, 0, 0);
    rig.rightArm.elbow.rotation.set(-0.35, 0, 0);
    rig.headGroup.rotation.z = Math.sin(lt * 8) * 0.12;
  }
}

export function createCustomerManager(scene, opts = {}) {
  const { isBlocked } = opts;
  const root = new THREE.Group();
  root.name = 'delivery_customers';
  scene.add(root);

  const transferPkg = makeFoodPackageMesh();
  transferPkg.visible = false;
  root.add(transferPkg);

  let active = null; // active customer group & state for current order
  let finishedLinger = null; // happily celebrating customer lingering briefly after completion

  function removeObj(rec) {
    if (!rec) return;
    if (rec.group && rec.group.parent === root) root.remove(rec.group);
  }

  function clear() {
    removeObj(active);
    active = null;
    removeObj(finishedLinger);
    finishedLinger = null;
    transferPkg.visible = false;
  }

  function spawnForOrder(order) {
    clear();
    if (!order || !order.dest) return null;

    const personality = pickPersonality(order);
    const rng = makeRng((order.id || 1000) * 131 + 17);
    const place = findSafeCustomerPlacement(order.dest, isBlocked);

    const group = new THREE.Group();
    group.position.set(place.x, place.y, place.z);
    root.add(group);

    // Subtle ground halo showing exact customer pickup/dropoff spot
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(0.65, 0.88, 22),
      new THREE.MeshBasicMaterial({ color: 0x3ddc84, transparent: true, opacity: 0.72, side: THREE.DoubleSide })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.04;
    group.add(ring);

    const primaryArch =
      personality === 'office'
        ? (rng() < 0.5 ? 'officeMan' : 'officeWoman')
        : personality === 'elderly'
          ? (rng() < 0.5 ? 'keralaMundu' : 'keralaSaree')
          : personality === 'child'
            ? 'casualMan'
            : personality === 'family'
              ? 'keralaSaree'
              : 'casualMan';

    const primaryRig = makeArticulatedHuman(primaryArch, rng, {
      child: personality === 'child',
      elderly: personality === 'elderly',
      scaleMult: personality === 'child' ? 0.74 : undefined,
    });
    primaryRig.g.rotation.y = place.baseYaw;
    group.add(primaryRig.g);
    const props = attachCustomerProps(primaryRig, personality);

    const actors = [
      {
        rig: primaryRig,
        personality,
        ...props,
        offsetIdx: 0,
        maxJumpY: 0,
      },
    ];

    // Family variation spawns 2 extra family members cheering alongside recipient
    if (personality === 'family') {
      const companions = [
        { arch: 'keralaMundu', ox: -0.95, oz: 0.35, opts: {} },
        { arch: 'casualMan', ox: 0.9, oz: 0.28, opts: { child: true, scaleMult: 0.72 }, p: 'child' },
      ];
      companions.forEach((comp, idx) => {
        const cRig = makeArticulatedHuman(comp.arch, rng, comp.opts);
        cRig.g.position.set(comp.ox, 0, comp.oz);
        cRig.g.rotation.y = place.baseYaw;
        group.add(cRig.g);
        const cProps = attachCustomerProps(cRig, comp.p || 'family');
        actors.push({
          rig: cRig,
          personality: comp.p || 'family',
          ...cProps,
          offsetIdx: 0.08 * (idx + 1),
          maxJumpY: 0,
        });
      });
    }

    active = {
      orderId: order.id,
      personality,
      state: 'waiting', // 'waiting' | 'handover' | 'celebrating' | 'completed'
      t: 0,
      phaseT: 0,
      x: place.x,
      y: place.y,
      z: place.z,
      baseYaw: place.baseYaw,
      yaw: place.baseYaw,
      group,
      ring,
      actors,
      handoverFrom: new THREE.Vector3(),
      transferProgress: 0,
      completedDispatched: false,
      lingerT: 0,
    };
    return active;
  }

  function startHandover(order, player) {
    if (!active || !order || active.orderId !== order.id) return false;
    if (active.state !== 'waiting') return false;
    active.state = 'handover';
    active.phaseT = 0;
    active.completedDispatched = false;
    active.handoverFrom.set(player.x, (player.y || 0) + 1.05, player.z);
    transferPkg.position.copy(active.handoverFrom);
    transferPkg.visible = true;
    active.ring.visible = false;
    return true;
  }

  function updateIdleActor(actor, t, baseYaw, playerYaw, distToPlayer, personality) {
    const { rig, phoneMesh, smileMesh } = actor;
    resetLimbs(rig);
    smileMesh.visible = distToPlayer < 18;

    // Orient toward Bunji when approaching with anticipation, otherwise face arrival street
    const targetYaw = distToPlayer < 22 ? playerYaw : baseYaw;
    let dy = targetYaw - rig.g.rotation.y;
    dy = Math.atan2(Math.sin(dy), Math.cos(dy));
    rig.g.rotation.y += dy * 0.14;

    if (distToPlayer < 20) {
      // Approaching anticipation: friendly wave + small eager bounce
      phoneMesh.visible = false;
      const wave = Math.sin(t * 9 + actor.offsetIdx * 4);
      rig.body.position.y = Math.abs(Math.sin(t * 5)) * 0.05;
      rig.leftArm.shoulder.rotation.set(-2.35, 0, -0.35 + wave * 0.28);
      rig.leftArm.elbow.rotation.set(-0.35, 0, 0);
      if (personality === 'hungry') {
        // Eager double wave / rubbing stomach anticipation
        rig.rightArm.shoulder.rotation.set(-0.75, 0, 0.25);
        rig.rightArm.elbow.rotation.set(-1.1, 0, -0.45 + Math.sin(t * 7) * 0.15);
      }
      rig.headGroup.rotation.x = -0.06;
      return;
    }

    // Varied natural waiting behavior cycle
    const cycle = (t + actor.offsetIdx * 3.1) % 9.0;
    rig.body.position.y = Math.sin(t * 2.2) * 0.015; // subtle weight shift breathing
    rig.body.rotation.z = Math.sin(t * 1.1) * 0.025;

    if (cycle < 3.4) {
      // Checking phone
      phoneMesh.visible = true;
      rig.rightArm.shoulder.rotation.set(-0.92, 0, 0.18);
      rig.rightArm.elbow.rotation.set(-1.05, 0, -0.2);
      rig.headGroup.rotation.x = 0.26;
      rig.headGroup.rotation.y = Math.sin(t * 1.4) * 0.08;
    } else if (cycle < 6.4) {
      // Looking around / toward approaching traffic
      phoneMesh.visible = false;
      rig.headGroup.rotation.y = Math.sin((t - 3.4) * 1.8) * 0.45;
      rig.headGroup.rotation.x = -0.03;
      rig.leftArm.shoulder.rotation.x = Math.sin(t * 1.6) * 0.06;
      rig.rightArm.shoulder.rotation.x = -Math.sin(t * 1.6) * 0.06;
    } else {
      // Impatient / hungry glance down street
      phoneMesh.visible = personality === 'office';
      rig.headGroup.rotation.y = Math.sin(t * 2.5) * 0.22;
      if (personality === 'hungry') {
        rig.rightArm.shoulder.rotation.set(-0.65, 0, 0.25);
        rig.rightArm.elbow.rotation.set(-1.05, 0, -0.4);
      } else {
        rig.leftArm.shoulder.rotation.set(-0.2, 0, -0.28);
        rig.leftArm.elbow.rotation.set(-1.2, 0, 0.15);
      }
    }
  }

  function update(dt, player, order, onDeliveryComplete) {
    // Animate lingering celebrated customer smoothly before removal
    if (finishedLinger) {
      finishedLinger.lingerT += dt;
      for (const act of finishedLinger.actors) {
        applyPersonalityCelebration(act, finishedLinger.phaseT + finishedLinger.lingerT, act.offsetIdx);
      }
      if (finishedLinger.lingerT >= 1.4) {
        removeObj(finishedLinger);
        finishedLinger = null;
      }
    }

    if (!active) return;

    // If active order changed or cleared unexpectedly, clean up orphan customer
    if (!order || order.id !== active.orderId) {
      clear();
      return;
    }

    active.t += dt;
    const distToPlayer = Math.hypot(player.x - active.x, player.z - active.z);
    const playerYaw = Math.atan2(-(player.x - active.x), -(player.z - active.z));

    if (active.state === 'waiting') {
      active.ring.scale.setScalar(0.92 + Math.sin(active.t * 4) * 0.1);
      for (const act of active.actors) {
        updateIdleActor(act, active.t, active.baseYaw, playerYaw, distToPlayer, act.personality);
      }
      return;
    }

    active.phaseT += dt;

    if (active.state === 'handover') {
      const HANDOVER_DUR = 0.65;
      const u = clamp(active.phaseT / HANDOVER_DUR, 0, 1);
      active.transferProgress = u;

      // Primary customer turns directly to Bunji & reaches out both hands
      const main = active.actors[0];
      main.phoneMesh.visible = false;
      main.smileMesh.visible = true;
      main.rig.g.rotation.y = playerYaw;
      main.rig.leftArm.shoulder.rotation.set(-1.15 * u, 0, -0.15);
      main.rig.leftArm.elbow.rotation.set(-0.45 * u, 0, 0);
      main.rig.rightArm.shoulder.rotation.set(-1.15 * u, 0, 0.15);
      main.rig.rightArm.elbow.rotation.set(-0.45 * u, 0, 0);

      // Visible food package arcs from Bunji's bag into customer's hands
      const destX = active.x - Math.sin(playerYaw) * 0.38;
      const destY = active.y + 1.04;
      const destZ = active.z - Math.cos(playerYaw) * 0.38;
      const px = active.handoverFrom.x + (destX - active.handoverFrom.x) * u;
      const py = active.handoverFrom.y + (destY - active.handoverFrom.y) * u + Math.sin(u * Math.PI) * 0.55;
      const pz = active.handoverFrom.z + (destZ - active.handoverFrom.z) * u;
      transferPkg.position.set(px, py, pz);
      transferPkg.rotation.y += dt * 4;
      transferPkg.visible = true;

      if (u >= 1) {
        transferPkg.visible = false;
        main.heldPkg.visible = true;
        active.state = 'celebrating';
        active.phaseT = 0;
      }
      return;
    }

    if (active.state === 'celebrating') {
      const CELEBRATE_DUR = 1.65;
      for (const act of active.actors) {
        act.rig.g.rotation.y = playerYaw;
        applyPersonalityCelebration(act, active.phaseT, act.offsetIdx);
      }

      if (active.phaseT >= CELEBRATE_DUR && !active.completedDispatched) {
        active.completedDispatched = true;
        active.state = 'completed';
        const finished = active;
        active = null;
        finishedLinger = finished;
        finishedLinger.lingerT = 0;
        if (onDeliveryComplete) onDeliveryComplete(order, finished);
      }
    }
  }

  return {
    root,
    spawnForOrder,
    startHandover,
    update,
    clear,
    getActive: () => active,
    getFinishedLinger: () => finishedLinger,
    getTransferMesh: () => transferPkg,
  };
}
