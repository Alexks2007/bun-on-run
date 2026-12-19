import * as THREE from 'three';
import { box, add, cyl, rod, toon, shadows, clamp, damp, nightMats } from './materials.js';
import { FK_TERMINAL, VYPIN_TERMINAL } from './regions/vypin.js';

export const JANKAR_CONFIG = {
  x: -260,
  kochiBerthZ: 180.2, // north ramp (z - 13 = 167.2) rests cleanly on Fort Kochi jetty
  vypinBerthZ: 269.8, // south ramp (z + 13 = 282.8) rests cleanly on Vypin jetty
  deckY: 0.85,
  halfLen: 13.0,
  halfWidth: 5.75,
  bayHalfX: 2.8,
  bayHalfZ: 4.6,
  rampLen: 5.8,
  rampHalfW: 3.4,
};

function makeHullGeo(L = 26, W = 11.5, bottomY = -2.35, deckY = 0.82) {
  // Double-ended chamfered barge hull (narrower bevel bow/stern ends matching Kerala RORO Jankar)
  const pts = [
    [-W * 0.42, -L * 0.5], [W * 0.42, -L * 0.5],
    [W * 0.5, -L * 0.38], [W * 0.5, L * 0.38],
    [W * 0.42, L * 0.5], [-W * 0.42, L * 0.5],
    [-W * 0.5, L * 0.38], [-W * 0.5, -L * 0.38],
  ];
  const shape = new THREE.Shape();
  shape.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) shape.lineTo(pts[i][0], pts[i][1]);
  shape.closePath();
  const h = deckY - bottomY;
  const geo = new THREE.ExtrudeGeometry(shape, { depth: h, bevelEnabled: false });
  geo.rotateX(Math.PI / 2);
  geo.translate(0, deckY, 0);
  geo.computeVertexNormals();
  return geo;
}

export function buildJankarMesh(tex) {
  const g = new THREE.Group();
  g.name = 'kerala_jankar_ferry';

  const { halfLen: HL, halfWidth: HW, deckY: DY } = JANKAR_CONFIG;

  // 1. Marine Hull (dark waterline lower hull + bright teal/white RORO hull band + rubber tyre fenders)
  const lowerHull = new THREE.Mesh(makeHullGeo(HL * 2, HW * 2, -2.35, -0.35), toon(0x1b3048, { roughness: 0.65 }));
  const upperHull = new THREE.Mesh(makeHullGeo(HL * 2 + 0.1, HW * 2 + 0.1, -0.35, DY), toon(0x0f766e, { roughness: 0.5 }));
  lowerHull.castShadow = true;
  upperHull.castShadow = true;
  upperHull.receiveShadow = true;
  g.add(lowerHull, upperHull);

  // White gunwale stripe & side rubber tyre fenders
  box(HW * 2 + 0.25, 0.22, HL * 1.56, 0xf8fafc, 0, DY - 0.1, 0, g);
  for (const sx of [-HW - 0.12, HW + 0.12]) {
    for (let z = -9; z <= 9; z += 4.5) {
      const fender = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.14, 7, 12), toon(0x1f2229));
      fender.rotation.y = Math.PI / 2;
      fender.position.set(sx, 0.15, z);
      g.add(fender);
    }
  }

  // 2. Wide Flat Non-Slip Vehicle Deck + Lane Markings + Highlighted Scooter Parking Bay
  const deckPlate = box(HW * 1.88, 0.12, HL * 1.94, 0x3b414d, 0, DY - 0.04, 0, g);
  deckPlate.receiveShadow = true;
  // Center dashed yellow divider & outer vehicle lane lines
  for (let z = -9; z <= 9; z += 3.2) {
    box(0.14, 0.02, 1.5, 0xf5c52b, 0, DY + 0.025, z, g);
  }
  for (const lx of [-3.6, 3.6]) {
    box(0.14, 0.02, HL * 1.78, 0xf8fafc, lx, DY + 0.025, 0, g);
  }

  // Highlighted central Scooter / Bike Parking Bay (matches bayHalfX x bayHalfZ)
  const bayMat = new THREE.MeshBasicMaterial({ color: 0xffd23f, transparent: true, opacity: 0.32, side: THREE.DoubleSide });
  const bayW = JANKAR_CONFIG.bayHalfX * 2;
  const bayL = JANKAR_CONFIG.bayHalfZ * 2;
  const bayPad = new THREE.Mesh(new THREE.PlaneGeometry(bayW, bayL), bayMat);
  bayPad.rotation.x = -Math.PI / 2;
  bayPad.position.set(0, DY + 0.03, 0);
  g.add(bayPad);
  // Crisp yellow frame corners around bay
  for (const bx of [-JANKAR_CONFIG.bayHalfX, JANKAR_CONFIG.bayHalfX]) box(0.15, 0.03, bayL, 0xffd23f, bx, DY + 0.035, 0, g);
  for (const bz of [-JANKAR_CONFIG.bayHalfZ, JANKAR_CONFIG.bayHalfZ]) box(bayW + 0.15, 0.03, 0.15, 0xffd23f, 0, DY + 0.035, bz, g);

  // 3. Perimeter Bulwarks, Railings, Bollards & Orange Lifebuoys
  for (const sx of [-HW + 0.35, HW - 0.35]) {
    box(0.45, 0.95, HL * 1.55, 0xe2e8f0, sx, DY + 0.48, 0, g);
    box(0.5, 0.12, HL * 1.55, 0x0f766e, sx, DY + 0.96, 0, g);
    // Posts & lifebuoys
    for (const lz of [-6, 0, 6]) {
      const buoy = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.1, 7, 14), toon(0xff6b1a));
      buoy.rotation.y = Math.PI / 2;
      buoy.position.set(sx + (sx > 0 ? -0.3 : 0.3), DY + 0.72, lz);
      g.add(buoy);
    }
  }
  // Yellow mooring bollards at deck corners
  for (const bx of [-HW + 0.6, HW - 0.6]) {
    for (const bz of [-HL + 1.2, HL - 1.2]) {
      add(cyl(0.16, 0.2, 0.55, 8), 0xf59e0b, bx, DY + 0.28, bz, g);
    }
  }

  // 4. Starboard Side Operator Wheelhouse / Bridge Cabin
  const cab = new THREE.Group();
  cab.position.set(HW - 1.15, DY, 0.5);
  box(2.0, 2.8, 6.4, 0xf8fafc, 0, 1.4, 0, cab);
  box(2.1, 0.55, 6.5, 0x0ea5e9, 0, 0.4, 0, cab);
  // Upper wheelhouse deck & illuminated wrap-around bridge windows
  box(1.9, 1.8, 3.8, 0xf8fafc, 0, 3.5, 0, cab);
  const cabWin = box(1.98, 0.75, 3.4, 0x1e3a5f, 0, 3.65, 0, cab);
  cabWin.material = nightMats.buildingWindow;
  box(2.3, 0.18, 4.3, 0x0f766e, 0, 4.48, 0, cab); // wheelhouse roof
  // Radar mast, smokestack & navigation lights
  add(cyl(0.08, 0.1, 1.8, 8), 0x334155, 0, 5.4, 0, cab);
  box(0.9, 0.12, 0.12, 0xe2e8f0, 0, 6.15, 0, cab);
  add(cyl(0.16, 0.2, 1.4, 8), 0x334155, 0.3, 5.1, 1.5, cab);
  add(cyl(0.18, 0.18, 0.3, 8), 0xd62828, 0.3, 5.65, 1.5, cab);
  // Ferry signboard mounted on cabin side
  const fSign = new THREE.Mesh(
    new THREE.BoxGeometry(0.18, 0.75, 5.2),
    nightMats.makeSignMat(tex.signTex('KSINC JANKAR', 'FORT KOCHI ⇄ VYPIN', '#0f4c5c', '#ffffff', '#ffd23f'))
  );
  fSign.position.set(-1.05, 2.35, 0);
  cab.add(fSign);
  g.add(cab);

  // 5. Hinged North (-Z, Kochi) & South (+Z, Vypin) Loading Ramps
  const makeRamp = isSouth => {
    const pivot = new THREE.Group();
    pivot.position.set(0, DY, isSouth ? HL : -HL);
    const dir = isSouth ? 1 : -1;
    const len = JANKAR_CONFIG.rampLen;
    const rMesh = box(JANKAR_CONFIG.rampHalfW * 2, 0.16, len, 0x64748b, 0, -0.06, dir * len * 0.5, pivot);
    rMesh.receiveShadow = true;
    // Ribbed traction slats & hazard yellow tip
    for (let k = 0.8; k < len - 0.6; k += 0.9) {
      box(JANKAR_CONFIG.rampHalfW * 1.9, 0.04, 0.12, 0x334155, 0, 0.03, dir * k, pivot);
    }
    box(JANKAR_CONFIG.rampHalfW * 2, 0.12, 0.6, 0xf5c52b, 0, -0.02, dir * (len - 0.25), pivot);
    // Side low ramp guards
    for (const rx of [-JANKAR_CONFIG.rampHalfW + 0.15, JANKAR_CONFIG.rampHalfW - 0.15]) {
      box(0.2, 0.45, len, 0xf59e0b, rx, 0.2, dir * len * 0.5, pivot);
    }
    // Note: rotate X > 0 raises South (+Z) ramp UP (-dir * angle)
    pivot.userData.dir = dir;
    return pivot;
  };
  const northRamp = makeRamp(false);
  const southRamp = makeRamp(true);
  g.add(northRamp, southRamp);

  // Wake foam plane behind hull
  const wakeMat = new THREE.MeshBasicMaterial({ color: 0xe6f9ff, transparent: true, opacity: 0, side: THREE.DoubleSide });
  const wakeMesh = new THREE.Mesh(new THREE.PlaneGeometry(9.2, 11), wakeMat);
  wakeMesh.rotation.x = -Math.PI / 2;
  wakeMesh.position.set(0, -1.96, 0);
  g.add(wakeMesh);

  shadows(g);
  return { group: g, northRamp, southRamp, wakeMesh, bayMat };
}

export function createJankarController(scene, tex) {
  const { group, northRamp, southRamp, wakeMesh, bayMat } = buildJankarMesh(tex);
  scene.add(group);

  const { x: SHIP_X, kochiBerthZ: KZ, vypinBerthZ: VZ, deckY: DY, halfLen: HL, halfWidth: HW, rampLen: RL, rampHalfW: RW } = JANKAR_CONFIG;

  const J = {
    x: SHIP_X,
    y: 0,
    z: KZ,
    vx: 0,
    vz: 0,
    dockState: 'docked_kochi', // 'docked_kochi' | 'closing_to_vypin' | 'sailing_to_vypin' | 'docking_vypin' | 'docked_vypin' | 'closing_to_kochi' | 'sailing_to_kochi' | 'docking_kochi'
    t: 0,
    northRampOpen: 1.0, // 1 = lowered flat onto jetty, 0 = raised closed
    southRampOpen: 0.0,
    onBoard: false,
    playerAttached: false,
    relX: 0,
    relZ: 0,
    group,
  };

  const isDocked = () => J.dockState === 'docked_kochi' || J.dockState === 'docked_vypin';
  const isCrossing = () => !isDocked();

  function applyRamps() {
    // Tip rests ~0.8m down onto jetty when open=1 (~0.14 rad), and lifts +1.15 rad up when closed=0
    const nDownAngle = -0.14;
    const nUpAngle = 1.15;
    northRamp.rotation.x = nUpAngle + (nDownAngle - nUpAngle) * J.northRampOpen;

    const sDownAngle = 0.14;
    const sUpAngle = -1.15;
    southRamp.rotation.x = sUpAngle + (sDownAngle - sUpAngle) * J.southRampOpen;
  }
  applyRamps();
  group.position.set(J.x, J.y, J.z);

  function isPlayerOnDeck(x, z) {
    if (Math.abs(x - J.x) <= HW - 0.6 && Math.abs(z - J.z) <= HL) return true;
    // Also check lowered active ramp apron
    if (J.dockState === 'docked_kochi' && J.northRampOpen > 0.7 && Math.abs(x - J.x) <= RW && z >= J.z - HL - RL && z <= J.z - HL) {
      return true;
    }
    if (J.dockState === 'docked_vypin' && J.southRampOpen > 0.7 && Math.abs(x - J.x) <= RW && z >= J.z + HL && z <= J.z + HL + RL) {
      return true;
    }
    return false;
  }

  function isPlayerInParkingBay(x, z) {
    return Math.abs(x - J.x) <= JANKAR_CONFIG.bayHalfX && Math.abs(z - J.z) <= JANKAR_CONFIG.bayHalfZ;
  }

  function nearBoardingTerminal(x, z) {
    if (isCrossing() || isPlayerOnDeck(x, z)) return null;
    if (J.dockState === 'docked_kochi' && Math.hypot(x - FK_TERMINAL.x, z - FK_TERMINAL.z) < 10.5) return 'kochi';
    if (J.dockState === 'docked_vypin' && Math.hypot(x - VYPIN_TERMINAL.x, z - VYPIN_TERMINAL.z) < 10.5) return 'vypin';
    return null;
  }

  function getDeckYAt(x, z) {
    if (!isDocked() && !J.playerAttached) return null;
    // Flat main deck
    if (Math.abs(x - J.x) <= HW - 0.5 && Math.abs(z - J.z) <= HL) {
      return J.y + DY;
    }
    // North lowered ramp slope (Fort Kochi jetty)
    if (J.dockState === 'docked_kochi' && J.northRampOpen > 0.7 && Math.abs(x - J.x) <= RW + 0.3) {
      const zTip = J.z - HL - RL;
      const zDeck = J.z - HL;
      if (z >= zTip && z <= zDeck) {
        const u = clamp((z - zTip) / RL, 0, 1);
        return J.y + u * DY;
      }
    }
    // South lowered ramp slope (Vypin jetty)
    if (J.dockState === 'docked_vypin' && J.southRampOpen > 0.7 && Math.abs(x - J.x) <= RW + 0.3) {
      const zDeck = J.z + HL;
      const zTip = J.z + HL + RL;
      if (z >= zDeck && z <= zTip) {
        const u = clamp((zTip - z) / RL, 0, 1);
        return J.y + u * DY;
      }
    }
    return null;
  }

  // Keep Bunji safely within the deck railings and raised end ramp while docked on board
  function clampPlayerOnDeck(P) {
    if (!isDocked()) return;
    if (Math.abs(P.z - J.z) <= HL) {
      const maxX = HW - 1.1;
      if (Math.abs(P.x - J.x) > maxX) {
        P.x = J.x + Math.sign(P.x - J.x) * maxX;
        P.vx *= -0.3;
        P.speed *= 0.5;
      }
      // Block closed end
      if (J.dockState === 'docked_kochi' && P.z > J.z + HL - 0.9) {
        P.z = J.z + HL - 0.9;
        P.vz = Math.min(0, P.vz);
        P.speed *= 0.4;
      }
      if (J.dockState === 'docked_vypin' && P.z < J.z - HL + 0.9) {
        P.z = J.z - HL + 0.9;
        P.vz = Math.max(0, P.vz);
        P.speed *= 0.4;
      }
    } else if (isPlayerOnDeck(P.x, P.z)) {
      // Clamp lateral edges of lowered ramp
      const maxRX = RW - 0.7;
      if (Math.abs(P.x - J.x) > maxRX) {
        P.x = J.x + Math.sign(P.x - J.x) * maxRX;
        P.vx *= -0.25;
      }
    }
  }

  function boardFromTerminal(P) {
    const side = nearBoardingTerminal(P.x, P.z);
    if (!side) return false;
    // Align cleanly at the boarding apron & roll smoothly onto the Jankar deck
    P.x = J.x;
    if (side === 'kochi') {
      P.z = J.z - HL - 2.0;
      P.h = Math.PI; // face South onto Jankar deck
    } else {
      P.z = J.z + HL + 2.0;
      P.h = 0; // face North onto Jankar deck
    }
    P.speed = 9.5;
    P.vx = -Math.sin(P.h) * 9.5;
    P.vz = -Math.cos(P.h) * 9.5;
    P.y = getDeckYAt(P.x, P.z) ?? 0;
    P.vy = 0;
    return true;
  }

  function startCrossing(P) {
    if (!isDocked()) return false;
    if (!isPlayerOnDeck(P.x, P.z)) return false;
    if (!isPlayerInParkingBay(P.x, P.z) || Math.abs(P.speed) >= 5.5) return false;

    J.relX = clamp(P.x - J.x, -JANKAR_CONFIG.bayHalfX, JANKAR_CONFIG.bayHalfX);
    J.relZ = clamp(P.z - J.z, -JANKAR_CONFIG.bayHalfZ, JANKAR_CONFIG.bayHalfZ);
    J.playerAttached = true;
    J.t = 0;
    P.speed = 0;
    P.vx = 0;
    P.vz = 0;
    P.vy = 0;
    P.y = J.y + DY;
    J.dockState = J.dockState === 'docked_kochi' ? 'closing_to_vypin' : 'closing_to_kochi';
    return true;
  }

  function update(dt, P, clock, onEvent) {
    J.onBoard = isPlayerOnDeck(P.x, P.z);

    // Subtle bay highlight pulse while waiting on deck
    bayMat.opacity = J.onBoard && isDocked() ? (isPlayerInParkingBay(P.x, P.z) ? 0.55 : 0.28 + Math.sin(clock * 4) * 0.1) : 0.2;

    const CLOSE_DUR = 0.85;
    const SAIL_DUR = 10.5;
    const DOCK_DUR = 0.85;

    if (J.dockState === 'closing_to_vypin' || J.dockState === 'closing_to_kochi') {
      J.t += dt;
      const f = clamp(J.t / CLOSE_DUR, 0, 1);
      if (J.dockState === 'closing_to_vypin') J.northRampOpen = 1 - f;
      else J.southRampOpen = 1 - f;
      if (f >= 1) {
        J.northRampOpen = 0;
        J.southRampOpen = 0;
        J.dockState = J.dockState === 'closing_to_vypin' ? 'sailing_to_vypin' : 'sailing_to_kochi';
        J.t = 0;
        onEvent?.('sail_start', J.dockState);
      }
    } else if (J.dockState === 'sailing_to_vypin' || J.dockState === 'sailing_to_kochi') {
      J.t += dt;
      const toVypin = J.dockState === 'sailing_to_vypin';
      const u = clamp(J.t / SAIL_DUR, 0, 1);
      // Smooth S-curve acceleration & braking across harbor channel
      const s = u * u * (3 - 2 * u);
      const fromZ = toVypin ? KZ : VZ;
      const toZ = toVypin ? VZ : KZ;
      const nextZ = fromZ + (toZ - fromZ) * s;
      J.vz = (nextZ - J.z) / Math.max(dt, 0.001);
      J.z = nextZ;
      J.y = Math.sin(clock * 2.1) * 0.08;
      group.rotation.z = Math.sin(clock * 1.4) * 0.015;
      group.rotation.x = Math.cos(clock * 1.8) * 0.01;
      wakeMesh.visible = true;
      wakeMesh.material.opacity = 0.45 + Math.sin(clock * 7) * 0.12;
      wakeMesh.position.z = toVypin ? -HL - 4.5 : HL + 4.5;

      if (u >= 1) {
        J.z = toZ;
        J.vz = 0;
        J.y = 0;
        group.rotation.set(0, 0, 0);
        wakeMesh.visible = false;
        J.dockState = toVypin ? 'docking_vypin' : 'docking_kochi';
        J.t = 0;
        onEvent?.('dock_start', J.dockState);
      }
    } else if (J.dockState === 'docking_vypin' || J.dockState === 'docking_kochi') {
      J.t += dt;
      const f = clamp(J.t / DOCK_DUR, 0, 1);
      if (J.dockState === 'docking_vypin') J.southRampOpen = f;
      else J.northRampOpen = f;
      if (f >= 1) {
        J.dockState = J.dockState === 'docking_vypin' ? 'docked_vypin' : 'docked_kochi';
        J.playerAttached = false;
        J.t = 0;
        onEvent?.('docked', J.dockState);
      }
    } else {
      // Gentle idle harbor bob when docked (very small so ramp aligns solidly)
      J.y = Math.sin(clock * 1.3) * 0.015;
      J.vz = 0;
      wakeMesh.visible = false;
      group.rotation.set(0, 0, 0);
    }

    applyRamps();
    group.position.set(J.x, J.y, J.z);

    // Synchronize Bunji + scooter strictly to moving ferry deck during crossing
    if (J.playerAttached) {
      P.x = J.x + J.relX;
      P.z = J.z + J.relZ;
      P.y = J.y + DY;
      P.vx = 0;
      P.vz = 0;
      P.vy = 0;
      P.speed = 0;
    }
  }

  return {
    state: J,
    group,
    isDocked,
    isCrossing,
    isPlayerOnDeck,
    isPlayerInParkingBay,
    nearBoardingTerminal,
    getDeckYAt,
    clampPlayerOnDeck,
    boardFromTerminal,
    startCrossing,
    update,
  };
}
