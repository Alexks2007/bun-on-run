import { clamp, damp } from '../world/materials.js';

export function createCameraRig(camera, initialHeading) {
  const cam = {
    h: initialHeading,
    y: 3.7,
    d: 8.5,
    lookX: 0,
    lookY: 1.6,
    lookZ: 0,
    initialized: false,
  };

  function update(dt, { player, groundY = 0, customer = null, keys, state, shake, clearance, wall }) {
    const baseY = Math.min(player.y, groundY ?? player.y);
    if (state.deliverySeq && customer) {
      // Smooth 3/4 side view framing both Bunji and the receiving/celebrating customer cleanly
      const mx = (player.x + customer.x) * 0.5;
      const mz = (player.z + customer.z) * 0.5;
      const sideAng = player.h + 0.78;
      const cx = mx + Math.sin(sideAng) * 5.8;
      const cz = mz + Math.cos(sideAng) * 5.8;
      camera.position.x = damp(camera.position.x, cx, 7, dt);
      camera.position.y = damp(camera.position.y, baseY + 2.65, 7, dt);
      camera.position.z = damp(camera.position.z, cz, 7, dt);
      cam.lookX = damp(cam.lookX, mx, 9, dt);
      cam.lookY = damp(cam.lookY, baseY + 1.3, 9, dt);
      cam.lookZ = damp(cam.lookZ, mz, 9, dt);
      camera.lookAt(cam.lookX, cam.lookY, cam.lookZ);
      camera.fov = damp(camera.fov, 54, 6, dt);
      camera.updateProjectionMatrix();
      cam.initialized = false;
      return shake;
    }
    if (state.chayaOpen) {
      // Frame the warm open-front Chaya Kada interior, counter regulars & parked Bunji scooter
      const sway = Math.sin(state.clock * 0.35) * 0.4;
      const cx = -205 + 2.5 + sway;
      const cz = -163.5 + 13.0;
      camera.position.x = damp(camera.position.x, cx, 6, dt);
      camera.position.y = damp(camera.position.y, 3.15, 6, dt);
      camera.position.z = damp(camera.position.z, cz, 6, dt);
      cam.lookX = damp(cam.lookX, -205 - 0.25, 7, dt);
      cam.lookY = damp(cam.lookY, 1.6, 7, dt);
      cam.lookZ = damp(cam.lookZ, -163.5 + 1.1, 7, dt);
      camera.lookAt(cam.lookX, cam.lookY, cam.lookZ);
      camera.fov = damp(camera.fov, 55, 6, dt);
      camera.updateProjectionMatrix();
      cam.initialized = false;
      return shake;
    }
    if (state.garageOpen) {
      const ang = player.h + Math.sin(state.clock * 0.45) * 0.35 - 0.55;
      const gx = player.x + Math.sin(ang) * 4.4;
      const gz = player.z + Math.cos(ang) * 4.4;
      camera.position.set(gx, baseY + 2.35, gz);
      camera.lookAt(player.x + 1.1, baseY + 1.35, player.z);
      camera.fov = damp(camera.fov, 54, 6, dt);
      camera.updateProjectionMatrix();
      cam.initialized = false;
      return shake;
    }

    // Blend scooter heading with actual travel vector (or allow Jankar deck look-around during crossing)
    const speedMag = Math.hypot(player.vx, player.vz);
    let targetH = player.h;
    if (state.jankarCrossing) {
      const lookYaw = ((keys.left ? 1 : 0) - (keys.right ? 1 : 0)) * 1.45 * dt;
      cam.jankarYaw = clamp((cam.jankarYaw || 0) + lookYaw, -1.75, 1.75);
      targetH = player.h + cam.jankarYaw;
    } else {
      cam.jankarYaw = damp(cam.jankarYaw || 0, 0, 7, dt);
      if (speedMag > 4 && player.speed > 1) {
        const velH = Math.atan2(-player.vx, -player.vz);
        let diff = velH - player.h;
        diff = Math.atan2(Math.sin(diff), Math.cos(diff));
        targetH = player.h + diff * 0.28;
      }
    }

    let dh = targetH - cam.h;
    dh = Math.atan2(Math.sin(dh), Math.cos(dh));
    cam.h += dh * (1 - Math.exp(-5.0 * dt));

    const airH = Math.max(0, player.y - baseY);
    const targetY = state.jankarCrossing
      ? baseY + 4.35
      : baseY + 3.65 + airH * 0.38 + clamp(player.speed, 0, 48) * 0.012;
    cam.y = damp(cam.y, targetY, 8.5, dt);

    const nextShake = Math.max(0, shake - dt * 2.5);
    const boosting = keys.boost && player.speed > 5;
    const back = state.jankarCrossing ? 9.6 : 8.4 + Math.max(0, player.speed) * 0.055 + (boosting ? 0.85 : 0);
    const bx = Math.sin(cam.h);
    const bz = Math.cos(cam.h);

    let t = 1;
    if (!state.jankarCrossing && !state.jankarOnDeck) {
      while (t > 0.35 && clearance(player.x + bx * back * t, player.z + bz * back * t) > wall + 0.3) {
        t -= 0.1;
      }
    }
    const wantD = back * Math.max(0.35, t);
    cam.d = damp(cam.d, wantD, wantD < cam.d ? 15 : 3.5, dt);

    const sh = nextShake * 0.32;
    const desiredPosX = player.x + bx * cam.d + (Math.random() - 0.5) * sh;
    const desiredPosY = Math.max(baseY + 1.6, cam.y) + (Math.random() - 0.5) * sh;
    const desiredPosZ = player.z + bz * cam.d;

    const desiredLookX = player.x - bx * 12.5;
    const desiredLookY = baseY + 1.6 + airH * 0.28;
    const desiredLookZ = player.z - bz * 12.5;

    if (!cam.initialized) {
      cam.lookX = desiredLookX;
      cam.lookY = desiredLookY;
      cam.lookZ = desiredLookZ;
      cam.initialized = true;
    } else {
      cam.lookX = damp(cam.lookX, desiredLookX, 11, dt);
      cam.lookY = damp(cam.lookY, desiredLookY, 9, dt);
      cam.lookZ = damp(cam.lookZ, desiredLookZ, 11, dt);
    }

    camera.position.set(desiredPosX, desiredPosY, desiredPosZ);
    camera.lookAt(cam.lookX, cam.lookY, cam.lookZ);

    const targetFov = 60 + Math.abs(player.speed) * 0.24 + (boosting ? 2.2 : 0);
    camera.fov = damp(camera.fov, clamp(targetFov, 58, 71), 4.5, dt);
    camera.updateProjectionMatrix();

    return nextShake;
  }

  return { cam, update };
}
