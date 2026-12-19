import { NODES, EDGES } from './network.js';

/** Convert world yaw `h` (radians, where h=0 faces -Z North) to canvas rotation. */
export function headingToMapAngle(h) {
  return -h;
}

export function createMinimap(canvas) {
  const ctx = canvas.getContext('2d');
  const W = canvas.width;
  const H = canvas.height;

  // Full interconnected world bounds (Kochi + Vypin Island + Periyar Bridge + Munnar + planned spurs)
  const WORLD_MIN_X = -372;
  const WORLD_MAX_X = 835;
  const WORLD_MIN_Z = -215;
  const WORLD_MAX_Z = 432;
  const PAD = 6;
  const OVERVIEW_MK = Math.min((W - PAD * 2) / (WORLD_MAX_X - WORLD_MIN_X), (H - PAD * 2) / (WORLD_MAX_Z - WORLD_MIN_Z));
  const OVERVIEW_MID_X = (WORLD_MIN_X + WORLD_MAX_X) * 0.5;
  const OVERVIEW_MID_Z = (WORLD_MIN_Z + WORLD_MAX_Z) * 0.5;

  let mode = 'overview'; // 'overview' | 'local'
  let curMK = OVERVIEW_MK;
  let curMidX = OVERVIEW_MID_X;
  let curMidZ = OVERVIEW_MID_Z;

  const mmx = x => W * 0.5 + (x - curMidX) * curMK;
  const mmz = z => H * 0.5 + (z - curMidZ) * curMK;

  const toggleMode = () => {
    mode = mode === 'overview' ? 'local' : 'overview';
    if (mode === 'overview') {
      curMK = OVERVIEW_MK;
      curMidX = OVERVIEW_MID_X;
      curMidZ = OVERVIEW_MID_Z;
    }
    return mode;
  };
  canvas.style.cursor = 'pointer';
  canvas.title = 'Click or press V to toggle World / Local minimap';
  canvas.addEventListener('click', () => { toggleMode(); });

  function renderMapTerrain(g, toX, toZ, mk, cw, ch, discovered) {
    const discSet = new Set(discovered || ['kochi']);

    // Water & mountain valley backdrop
    g.fillStyle = '#2da8be';
    g.fillRect(0, 0, cw, ch);

    // Eastern misty highland valley background (east of x=430)
    g.fillStyle = '#2d5b4e';
    g.fillRect(toX(425), 0, cw - toX(425), ch);

    // Kochi land peninsula polygon
    g.fillStyle = '#73be61';
    g.fillRect(toX(-298), toZ(-215), (312 - -298) * mk, (164 - -215) * mk);

    // Vypin Island coastal landmass & golden south beach (connected via Fort Kochi ⇄ Vypin Jankar)
    g.fillStyle = discSet.has('vypin') ? '#6bb85c' : '#5aa653';
    g.fillRect(toX(-362), toZ(284), 266 * mk, 141 * mk);
    g.fillStyle = '#e7d298';
    g.fillRect(toX(-362), toZ(413), 266 * mk, 12 * mk);
    g.fillRect(toX(-362), toZ(284), 92 * mk, 8 * mk);
    g.fillRect(toX(-248), toZ(284), 152 * mk, 8 * mk);

    // Highlighted Fort Kochi ⇄ Vypin Jankar Ferry Route
    g.save();
    g.setLineDash([4, 3]);
    g.strokeStyle = '#ffd23f';
    g.lineWidth = Math.max(1.4, mk * 5.2);
    g.beginPath();
    g.moveTo(toX(-260), toZ(163));
    g.lineTo(toX(-260), toZ(286));
    g.stroke();
    g.restore();

    // Periyar Gorge river channel separating Kochi from Western Ghats
    g.fillStyle = '#2694ab';
    g.fillRect(toX(348), 0, (425 - 348) * mk, ch);

    // Kochi district shading
    g.fillStyle = 'rgba(255, 240, 200, 0.25)';
    g.fillRect(toX(-292), toZ(10), 92 * mk, 150 * mk);
    g.fillStyle = 'rgba(80, 165, 220, 0.22)';
    g.fillRect(toX(90), toZ(-185), 185 * mk, 175 * mk);
    g.fillStyle = 'rgba(235, 212, 155, 0.36)';
    g.fillRect(toX(265), toZ(10), 42 * mk, 148 * mk);

    // Munnar highland massif + tea terrace contours
    g.fillStyle = discSet.has('munnar') ? '#4f9c4e' : '#4a8b4d';
    g.beginPath();
    g.ellipse(toX(665), toZ(-20), 178 * mk, 165 * mk, 0, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = 'rgba(130, 214, 118, 0.34)';
    g.beginPath();
    g.ellipse(toX(680), toZ(-45), 110 * mk, 95 * mk, -0.2, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = 'rgba(220, 246, 255, 0.22)';
    g.beginPath();
    g.ellipse(toX(705), toZ(-105), 55 * mk, 40 * mk, 0, 0, Math.PI * 2);
    g.fill();

    // Planned future regional connections (dashed routes)
    g.save();
    g.setLineDash([3, 3]);
    g.strokeStyle = 'rgba(255, 255, 255, 0.45)';
    g.lineWidth = Math.max(1, mk * 4);
    const planned = [
      { from: [110, 142], to: [110, 194], label: 'ALAPPUZHA' },
      { from: [265, -165], to: [390, -198], label: 'WAYANAD' },
      { from: [795, 10], to: [825, 95], label: 'LOST VALLEY' },
    ];
    for (const pl of planned) {
      g.beginPath();
      g.moveTo(toX(pl.from[0]), toZ(pl.from[1]));
      g.lineTo(toX(pl.to[0]), toZ(pl.to[1]));
      g.stroke();
      g.fillStyle = 'rgba(29, 27, 38, 0.72)';
      g.beginPath();
      g.arc(toX(pl.to[0]), toZ(pl.to[1]), 2.2, 0, Math.PI * 2);
      g.fill();
    }
    g.restore();

    // Road casing + crisp fill for Kochi, Periyar Bridge & Munnar
    g.lineCap = 'round';
    g.lineJoin = 'round';
    for (const pass of ['casing', 'fill']) {
      for (const e of EDGES) {
        const w = Math.max(1.2, e.hw * 2 * mk);
        g.lineWidth = pass === 'casing' ? w + 1.8 : w;
        if (pass === 'casing') {
          g.strokeStyle = e.region === 'connector' ? '#7c3f18' : '#2d323e';
        } else if (e.region === 'connector') {
          g.strokeStyle = '#ffd08a';
        } else if (e.region === 'munnar') {
          g.strokeStyle = e.kind === 'main' ? '#f6efe0' : '#dbe8db';
        } else {
          g.strokeStyle =
            e.kind === 'main' || e.kind === 'campus'
              ? '#fff7e6'
              : e.kind === 'coastal'
                ? '#f4ede0'
                : '#e2ded6';
        }
        g.beginPath();
        e.pts.forEach((p, i) => (i ? g.lineTo(toX(p[0]), toZ(p[1])) : g.moveTo(toX(p[0]), toZ(p[1]))));
        g.stroke();
      }
    }

    // Junction dots
    g.fillStyle = '#fff7e6';
    for (const [x, z] of Object.values(NODES)) {
      g.beginPath();
      g.arc(toX(x), toZ(z), Math.max(1.1, mk * 4.5), 0, Math.PI * 2);
      g.fill();
    }

    // Region & key area labels
    const labelScale = cw > 350 ? 1.55 : 1.0;
    g.fillStyle = 'rgba(20, 26, 34, 0.78)';
    g.font = `bold ${Math.round(7 * labelScale)}px "Trebuchet MS", sans-serif`;
    g.textAlign = 'center';
    g.fillText('KOCHI', toX(-15), toZ(-175));
    g.fillText('FORT KOCHI', toX(-195), toZ(134));
    g.fillText('INFOPARK', toX(210), toZ(-125));
    g.fillText('BRIDGE', toX(382), toZ(-26));
    if (mk > 0.32) {
      g.fillText('BROADWAY', toX(-5), toZ(-12));
      g.fillText('MARINE DRIVE', toX(0), toZ(138));
      g.fillText('LULU MALL', toX(200), toZ(48));
      g.fillText('CHERAI', toX(276), toZ(64));
    }
    g.fillStyle = '#fff2a6';
    g.fillText('JANKAR', toX(-224), toZ(226));
    g.fillStyle = '#183a28';
    g.fillText('VYPIN', toX(-232), toZ(355));
    if (mk > 0.25) {
      g.fillText('LIGHTHOUSE', toX(-132), toZ(396));
    }
    g.fillStyle = '#eaffef';
    g.fillText('MUNNAR', toX(675), toZ(-155));
    if (mk > 0.25) {
      g.fillText('TOP STATION', toX(680), toZ(-115));
      g.fillText('TEA ESTATE', toX(738), toZ(65));
      g.fillText('WATERFALL', toX(575), toZ(88));
    }
  }

  let baseOverview = null;
  let lastDiscKey = '';
  if (typeof document !== 'undefined') {
    baseOverview = document.createElement('canvas');
    baseOverview.width = W;
    baseOverview.height = H;
    renderMapTerrain(
      baseOverview.getContext('2d'),
      x => W * 0.5 + (x - OVERVIEW_MID_X) * OVERVIEW_MK,
      z => H * 0.5 + (z - OVERVIEW_MID_Z) * OVERVIEW_MK,
      OVERVIEW_MK,
      W,
      H,
      ['kochi']
    );
    lastDiscKey = 'kochi';
  }

  const MARKER_META = {
    G: { bg: '#ff7a18', border: '#1d1b26', text: '#ffffff', kindLabel: 'Garage' },
    J: { bg: '#0d9488', border: '#ffd23f', text: '#ffffff', kindLabel: 'Jankar Ferry' },
    C: { bg: '#b91c1c', border: '#ffd23f', text: '#ffffff', kindLabel: 'Chaya Kada' },
    D: { bg: '#16a34a', border: '#ffffff', text: '#ffffff', kindLabel: 'Active Delivery' },
  };

  function resolveDecluttered(rawMarkers, toX, toZ, minSep) {
    const out = [];
    for (const m of rawMarkers) {
      const ax = toX(m.x);
      const az = toZ(m.z);
      let dx = ax;
      let dy = az;
      for (let stepIdx = 0; stepIdx < 8; stepIdx++) {
        const hit = out.find(o => Math.hypot(o.drawX - dx, o.drawY - dy) < minSep);
        if (!hit) break;
        const ang = (stepIdx * Math.PI * 0.45) - Math.PI * 0.5;
        dx = ax + Math.cos(ang) * (minSep + 2);
        dy = az + Math.sin(ang) * (minSep + 2);
      }
      out.push({ ...m, anchorX: ax, anchorY: az, drawX: dx, drawY: dy });
    }
    return out;
  }

  function drawLetterBadge(g, m, radius, isLarge) {
    const st = MARKER_META[m.code];
    if (Math.hypot(m.drawX - m.anchorX, m.drawY - m.anchorY) > 1.5) {
      g.save();
      g.strokeStyle = 'rgba(29, 27, 38, 0.72)';
      g.lineWidth = isLarge ? 1.8 : 1.1;
      g.beginPath();
      g.moveTo(m.anchorX, m.anchorY);
      g.lineTo(m.drawX, m.drawY);
      g.stroke();
      g.restore();
    }
    g.save();
    g.translate(m.drawX, m.drawY);
    g.fillStyle = st.bg;
    g.strokeStyle = st.border;
    g.lineWidth = isLarge ? 2.2 : 1.4;
    g.beginPath();
    g.arc(0, 0, radius, 0, Math.PI * 2);
    g.fill();
    g.stroke();
    g.fillStyle = st.text;
    g.font = `900 ${Math.round(radius * 1.32)}px "Trebuchet MS", sans-serif`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(m.code, 0, 0.5);
    g.restore();
  }

  function drawMapSurface(g, cw, ch, state, viewMode, toX, toZ, mk, baseImg) {
    const {
      player,
      target,
      deliveryDest,
      free,
      monty,
      jankar,
      phase,
      clock = 0,
      garages,
      jankars,
      chayas,
      garage,
      chaya,
      collectibles,
      discoveredRegions,
      hoveredMarkerId,
    } = state;
    const isLarge = cw > 350;

    if (baseImg) {
      g.drawImage(baseImg, 0, 0);
    } else {
      renderMapTerrain(g, toX, toZ, mk, cw, ch, discoveredRegions);
    }

    if (Array.isArray(collectibles)) {
      for (const c of collectibles) {
        if (c.collected) continue;
        g.fillStyle = '#38bdf8';
        g.beginPath();
        g.arc(toX(c.x), toZ(c.z), isLarge ? 4.0 : 2.4, 0, Math.PI * 2);
        g.fill();
      }
    }

    // Live moving Jankar boat vessel on the crossing (distinct from fixed 'J' terminals)
    if (jankar) {
      const jx = toX(jankar.x);
      const jz = toZ(jankar.z);
      g.save();
      g.translate(jx, jz);
      g.fillStyle = '#134e4a';
      g.strokeStyle = '#ffd23f';
      g.lineWidth = isLarge ? 1.8 : 1.1;
      const bw = isLarge ? 11 : 6.4;
      const bh = isLarge ? 17 : 9.6;
      g.fillRect(-bw * 0.5, -bh * 0.5, bw, bh);
      g.strokeRect(-bw * 0.5, -bh * 0.5, bw, bh);
      g.restore();
    }

    // Build consistent authoritative marker list (D has priority at exact destination)
    const raw = [];
    const activeD = !free && deliveryDest ? deliveryDest : null;
    if (activeD) {
      raw.push({
        id: 'active_delivery',
        code: 'D',
        name: activeD.name || activeD.n || 'Delivery Destination',
        x: activeD.x,
        z: activeD.z,
        region: activeD.region || 'kochi',
      });
    }

    const gList = Array.isArray(garages) ? garages : (garage ? [{ id: 'kochi_garage', name: 'Twinky Rider Garage', x: garage.x, z: garage.z, region: 'kochi' }] : []);
    for (const item of gList) {
      raw.push({ id: item.id, code: 'G', name: item.name || 'Garage', x: item.x, z: item.z, region: item.region || 'kochi' });
    }

    const jList = Array.isArray(jankars) ? jankars : [];
    for (const item of jList) {
      raw.push({ id: item.id, code: 'J', name: item.name || 'Jankar Terminal', x: item.x, z: item.z, region: item.region || 'kochi' });
    }

    const cList = Array.isArray(chayas) ? chayas : (chaya ? [{ id: 'chaya_kochi', name: 'Chaya Kada', x: chaya.x, z: chaya.z, region: 'kochi' }] : []);
    for (const item of cList) {
      raw.push({ id: item.id, code: 'C', name: item.name || 'Chaya Kada', x: item.x, z: item.z, region: item.region || 'kochi' });
    }

    const badgeR = isLarge ? 10.5 : 6.0;
    const decluttered = resolveDecluttered(raw, toX, toZ, isLarge ? 23 : 12.5);

    // Pickup indicator if order is awaiting collection at restaurant before heading to D
    if (activeD && phase === 'pickup' && target) {
      const px = toX(target.x);
      const pz = toZ(target.z);
      const pPulse = (isLarge ? 7 : 4.2) + Math.sin(clock * 4.5) * (isLarge ? 2.2 : 1.1);
      g.save();
      g.strokeStyle = 'rgba(255, 122, 24, 0.9)';
      g.lineWidth = isLarge ? 2.2 : 1.4;
      g.beginPath();
      g.arc(px, pz, pPulse, 0, Math.PI * 2);
      g.stroke();
      g.fillStyle = '#ff7a18';
      g.beginPath();
      g.arc(px, pz, isLarge ? 4.2 : 2.6, 0, Math.PI * 2);
      g.fill();
      g.restore();
    }

    // Draw G, J, C static badges first, then D (blinking) on top
    for (const m of decluttered) {
      if (m.code === 'D') continue;
      drawLetterBadge(g, m, badgeR, isLarge);
      if (isLarge && (mk > 0.35 || hoveredMarkerId === m.id)) {
        g.save();
        g.fillStyle = 'rgba(29, 27, 38, 0.85)';
        g.font = 'bold 11px "Trebuchet MS", sans-serif';
        const mw = g.measureText?.(m.name)?.width;
        const tw = (typeof mw === 'number' ? mw : m.name.length * 6.5) + 10;
        g.fillRect(m.drawX - tw * 0.5, m.drawY + badgeR + 3, tw, 16);
        g.fillStyle = '#fff8ef';
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        g.fillText(m.name, m.drawX, m.drawY + badgeR + 11);
        g.restore();
      }
    }

    const dMarker = decluttered.find(m => m.code === 'D');
    const blinkWave = 0.5 + 0.5 * Math.sin(clock * 7.2);
    const dVisiblePulse = Math.sin(clock * 7.2) > -0.45;
    if (dMarker) {
      // Noticeable smooth pulsing ring + crisp blinking D badge
      const haloR = badgeR + (isLarge ? 5 : 3) + blinkWave * (isLarge ? 9 : 4.5);
      g.save();
      g.strokeStyle = `rgba(255, 210, 63, ${(0.35 + blinkWave * 0.65).toFixed(2)})`;
      g.lineWidth = isLarge ? 3.2 : 2.0;
      g.beginPath();
      g.arc(dMarker.drawX, dMarker.drawY, haloR, 0, Math.PI * 2);
      g.stroke();

      g.translate(dMarker.drawX, dMarker.drawY);
      g.fillStyle = dVisiblePulse ? '#16a34a' : '#ffd23f';
      g.strokeStyle = dVisiblePulse ? '#ffffff' : '#1d1b26';
      g.lineWidth = isLarge ? 2.6 : 1.7;
      g.beginPath();
      g.arc(0, 0, badgeR + (dVisiblePulse ? 1.2 : 0), 0, Math.PI * 2);
      g.fill();
      g.stroke();
      g.fillStyle = dVisiblePulse ? '#ffffff' : '#1d1b26';
      g.font = `900 ${Math.round(badgeR * 1.4)}px "Trebuchet MS", sans-serif`;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText('D', 0, 0.5);
      g.restore();

      if (isLarge) {
        g.save();
        g.fillStyle = 'rgba(22, 163, 74, 0.92)';
        g.font = 'bold 11px "Trebuchet MS", sans-serif';
        const lbl = `D: ${dMarker.name}`;
        const mw = g.measureText?.(lbl)?.width;
        const tw = (typeof mw === 'number' ? mw : lbl.length * 6.5) + 12;
        g.fillRect(dMarker.drawX - tw * 0.5, dMarker.drawY - badgeR - 20, tw, 17);
        g.fillStyle = '#ffffff';
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        g.fillText(lbl, dMarker.drawX, dMarker.drawY - badgeR - 11.5);
        g.restore();
      }
    }

    if (monty) {
      g.fillStyle = '#8a4a1e';
      g.beginPath();
      g.arc(toX(monty.x), toZ(monty.z), isLarge ? 5.2 : 3.2, 0, Math.PI * 2);
      g.fill();
      g.strokeStyle = '#ffd23f';
      g.lineWidth = isLarge ? 1.5 : 1;
      g.stroke();
    }

    // North compass badge (top-right)
    const compassR = isLarge ? 14 : 8;
    const compassX = cw - (isLarge ? 22 : 12);
    const compassY = isLarge ? 22 : 12;
    g.fillStyle = 'rgba(29, 27, 38, 0.85)';
    g.beginPath();
    g.arc(compassX, compassY, compassR, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = '#ffd23f';
    g.font = `bold ${isLarge ? 13 : 8}px "Trebuchet MS", sans-serif`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText('N', compassX, compassY + 0.5);

    // View mode badge (bottom-left)
    g.fillStyle = 'rgba(29, 27, 38, 0.8)';
    if (isLarge) {
      g.fillRect(10, ch - 28, 128, 20);
      g.fillStyle = '#fff8ef';
      g.font = 'bold 11px "Trebuchet MS", sans-serif';
      g.textAlign = 'left';
      g.textBaseline = 'middle';
      g.fillText(viewMode === 'overview' ? 'WORLD MAP [V]' : 'LOCAL ZOOM [V]', 16, ch - 18);
    } else {
      g.fillRect(5, ch - 17, 54, 12);
      g.fillStyle = '#fff8ef';
      g.font = 'bold 7px "Trebuchet MS", sans-serif';
      g.textAlign = 'left';
      g.textBaseline = 'middle';
      g.fillText(viewMode === 'overview' ? 'WORLD [V]' : 'LOCAL [V]', 8, ch - 11);
    }

    // Bunji player marker
    g.save();
    g.translate(toX(player.x), toZ(player.z));
    g.rotate(headingToMapAngle(player.h));
    const ps = isLarge ? 1.55 : 1.0;
    g.scale(ps, ps);
    g.fillStyle = '#ff7a18';
    g.strokeStyle = '#1d1b26';
    g.lineWidth = 1.5;
    g.beginPath();
    g.moveTo(0, -6.0);
    g.lineTo(4.2, 4.8);
    g.lineTo(0, 2.6);
    g.lineTo(-4.2, 4.8);
    g.closePath();
    g.fill();
    g.stroke();
    g.restore();

    return {
      markers: decluttered.map(m => ({ ...m, blinkVisible: m.code === 'D' ? dVisiblePulse : true, blinkPhase: m.code === 'D' ? blinkWave : 1 })),
    };
  }

  let lastMarkers = [];
  let lastFullMarkers = [];
  let fullBaseOverview = null;
  let lastFullDiscKey = '';

  function draw(state) {
    const discKey = Array.isArray(state.discoveredRegions) ? state.discoveredRegions.join(',') : 'kochi';
    let baseImg = null;
    if (mode === 'local') {
      curMK = 0.42;
      curMidX = state.player.x;
      curMidZ = state.player.z;
    } else {
      curMK = OVERVIEW_MK;
      curMidX = OVERVIEW_MID_X;
      curMidZ = OVERVIEW_MID_Z;
      if (baseOverview && discKey !== lastDiscKey) {
        renderMapTerrain(
          baseOverview.getContext('2d'),
          x => W * 0.5 + (x - OVERVIEW_MID_X) * OVERVIEW_MK,
          z => H * 0.5 + (z - OVERVIEW_MID_Z) * OVERVIEW_MK,
          OVERVIEW_MK,
          W,
          H,
          state.discoveredRegions
        );
        lastDiscKey = discKey;
      }
      baseImg = baseOverview;
    }
    const res = drawMapSurface(ctx, W, H, state, mode, mmx, mmz, curMK, baseImg);
    lastMarkers = res.markers;
  }

  function renderFullMap(fullCanvas, state, fullMode = 'overview') {
    if (!fullCanvas) return [];
    const fCtx = fullCanvas.getContext('2d');
    const fw = fullCanvas.width;
    const fh = fullCanvas.height;
    const fOverviewMk = Math.min((fw - 20) / (WORLD_MAX_X - WORLD_MIN_X), (fh - 20) / (WORLD_MAX_Z - WORLD_MIN_Z));
    const fMk = fullMode === 'local' ? 1.15 : fOverviewMk;
    const fMidX = fullMode === 'local' ? state.player.x : OVERVIEW_MID_X;
    const fMidZ = fullMode === 'local' ? state.player.z : OVERVIEW_MID_Z;
    const fx = x => fw * 0.5 + (x - fMidX) * fMk;
    const fz = z => fh * 0.5 + (z - fMidZ) * fMk;
    const discKey = Array.isArray(state.discoveredRegions) ? state.discoveredRegions.join(',') : 'kochi';

    let baseImg = null;
    if (fullMode === 'overview' && typeof document !== 'undefined') {
      if (!fullBaseOverview || fullBaseOverview.width !== fw || fullBaseOverview.height !== fh) {
        fullBaseOverview = document.createElement('canvas');
        fullBaseOverview.width = fw;
        fullBaseOverview.height = fh;
        lastFullDiscKey = '';
      }
      if (discKey !== lastFullDiscKey) {
        renderMapTerrain(fullBaseOverview.getContext('2d'), fx, fz, fOverviewMk, fw, fh, state.discoveredRegions);
        lastFullDiscKey = discKey;
      }
      baseImg = fullBaseOverview;
    }
    const res = drawMapSurface(fCtx, fw, fh, state, fullMode, fx, fz, fMk, baseImg);
    lastFullMarkers = res.markers;
    return res.markers;
  }

  function hitTest(canvasX, canvasY, isFull = false) {
    const list = isFull ? lastFullMarkers : lastMarkers;
    const hitR = isFull ? 16 : 10;
    return list.find(m => Math.hypot(m.drawX - canvasX, m.drawY - canvasY) <= hitR) || null;
  }

  return {
    draw,
    renderFullMap,
    hitTest,
    getMarkers: (isFull = false) => (isFull ? lastFullMarkers : lastMarkers),
    mmx,
    mmz,
    headingToMapAngle,
    toggleMode,
    getMode: () => mode,
    scale: OVERVIEW_MK,
  };
}
