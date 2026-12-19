export function createGameMenuUi(hooks) {
  const elPause = document.getElementById('pause');
  const elPauseMain = document.getElementById('pauseMain');
  const elPauseMode = document.getElementById('pauseModeView');
  const elPauseSettings = document.getElementById('pauseSettingsView');
  const elModePill = document.getElementById('pauseModePill');
  const elPauseSub = document.getElementById('pauseSub');

  const elGuide = document.getElementById('guideModal');
  const elGuideClose = document.getElementById('guideCloseBtn');

  const elFullMap = document.getElementById('fullMap');
  const elFullCanvas = document.getElementById('fullMapCanvas');
  const elFmHover = document.getElementById('fmHoverBar');
  const elFmModePill = document.getElementById('fmModePill');
  const elFmZoom = document.getElementById('fmZoomBtn');
  const elFmClose = document.getElementById('fmCloseBtn');

  const elMiniCanvas = document.getElementById('map');
  const elMiniTip = document.getElementById('mapTip');
  const elFullBtnHud = document.getElementById('fullMapBtnHud');

  let pauseSub = 'main'; // 'main' | 'mode' | 'settings'
  let fullMapMode = 'overview'; // 'overview' | 'local'
  let hoveredMarkerId = null;
  let guideReturnToPause = false;
  let pendingConfirmFree = false;
  let offeredOrder = null;

  function syncPauseHeader() {
    const S = hooks.getState();
    const isFree = Boolean(S.free);
    elModePill.textContent = isFree ? 'FREE ROAM MODE' : 'DELIVERY MODE';
    elModePill.className = 'm-pill' + (isFree ? ' free' : '');
    if (S.suspendedOrder) {
      const f = Math.round(S.suspendedOrder.food);
      elPauseSub.textContent = `Suspended Order #T-${S.suspendedOrder.order.id} saved (${f}% food).`;
    } else {
      elPauseSub.textContent = isFree
        ? 'Exploring freely — switch to Delivery Mode anytime.'
        : S.order
          ? `Active Order #T-${S.order.id}: ${S.order.shop.n} → ${S.order.dest.n}`
          : 'Ready for next delivery order.';
    }
  }

  function showPauseView(view) {
    pauseSub = view;
    pendingConfirmFree = false;
    elPauseMain.classList.toggle('hidden', view !== 'main');
    elPauseMode.classList.toggle('hidden', view !== 'mode');
    elPauseSettings.classList.toggle('hidden', view !== 'settings');
    syncPauseHeader();
    if (view === 'mode') renderModeView();
    if (view === 'settings') renderSettingsView();
  }

  function renderModeView() {
    const S = hooks.getState();
    const isFree = Boolean(S.free);
    const hasActiveOrder = Boolean(!isFree && S.order && S.orderState !== 'DELIVERED');
    const susp = S.suspendedOrder;

    if (isFree && !offeredOrder && !susp) {
      offeredOrder = hooks.previewNextOrder();
    }

    elPauseMode.innerHTML = `
      <div class="m-top"><span class="m-pill ${isFree ? 'free' : ''}">ACTIVE: ${isFree ? 'FREE ROAM MODE' : 'DELIVERY MODE'}</span></div>
      <h2>Switch Game Mode</h2>
      <div class="m-mode-card ${!isFree ? 'active' : ''}">
        <div class="m-mode-head"><b>🛵 DELIVERY MODE</b><span class="g-lvl ${!isFree ? 'max' : ''}">${!isFree ? 'ACTIVE' : 'SELECT'}</span></div>
        <ul>
          <li>Accept delivery orders across Kochi &amp; Munnar.</li>
          <li>Follow blinking <b>D</b> destinations &amp; customers.</li>
          <li>Earn delivery salary, fast bonuses &amp; tips.</li>
        </ul>
        ${!isFree ? '' : susp ? `
          <div class="m-warn">
            <b>Suspended Mission Available:</b> #T-${susp.order.id} (${susp.order.shop.n} → ${susp.order.dest.n}, Food ${Math.round(susp.food)}%, ${Math.ceil(susp.timeLeft)}s left)
            <div class="m-warn-acts">
              <button id="mResumeSuspBtn" class="g-btn eq" type="button">▶ Resume Suspended Order</button>
              <button id="mAcceptFreshBtn" class="g-btn" type="button">📦 Start Fresh Order Instead</button>
            </div>
          </div>
        ` : offeredOrder ? `
          <div class="m-warn">
            <b>Available Delivery Order #T-${offeredOrder.id}:</b> ${offeredOrder.item}<br>
            🏪 ${offeredOrder.shop.n} → 📍 <b>${offeredOrder.dest.n}</b> · ⏱️ ${Math.round(offeredOrder.timeLimit)}s · 💰 ₹${offeredOrder.estPay}+
            <div class="m-warn-acts">
              <button id="mAcceptOfferBtn" class="g-btn" type="button">✔ Accept Order &amp; Start Delivery Mode</button>
            </div>
          </div>
        ` : `<button id="mAcceptOfferBtn" class="g-btn" type="button">Switch to Delivery Mode</button>`}
      </div>

      <div class="m-mode-card ${isFree ? 'active' : ''}">
        <div class="m-mode-head"><b>🧭 FREE ROAM MODE</b><span class="g-lvl ${isFree ? 'max' : ''}">${isFree ? 'ACTIVE' : 'SELECT'}</span></div>
        <ul>
          <li>Explore the open world with no active timer or penalties.</li>
          <li>Visit Twinky Garage (G), Jankar Ferries (J) &amp; Chaya Kada (C).</li>
          <li>No stale delivery marker <b>D</b> shown on maps.</li>
        </ul>
        ${isFree ? '' : (!hasActiveOrder ? `
          <button id="mGoFreeBtn" class="g-btn sec" type="button">Switch to Free Roam</button>
        ` : pendingConfirmFree ? `
          <div class="m-warn">
            <b>Active Order #T-${S.order.id}</b> (${S.order.shop.n} → ${S.order.dest.n}, Food ${Math.round(S.food)}%) is in progress. Choose how to enter Free Roam:
            <div class="m-warn-acts">
              <button id="mSuspendFreeBtn" class="g-btn eq" type="button">⏸️ Suspend Order &amp; Switch (Keep Progress)</button>
              <button id="mAbandonFreeBtn" class="g-btn sec" type="button">✕ Abandon Order &amp; Switch</button>
            </div>
          </div>
        ` : `
          <button id="mAskFreeBtn" class="g-btn sec" type="button">Switch to Free Roam…</button>
        `)}
      </div>
      <div class="m-stack">
        <button id="mBackPauseBtn" class="m-dark" type="button">← Back to Pause Menu</button>
      </div>
    `;

    elPauseMode.querySelector('#mBackPauseBtn')?.addEventListener('click', () => showPauseView('main'));
    elPauseMode.querySelector('#mGoFreeBtn')?.addEventListener('click', () => {
      hooks.switchToFreeRoam({ mode: 'clean' });
      offeredOrder = null;
      hooks.closePause();
    });
    elPauseMode.querySelector('#mAskFreeBtn')?.addEventListener('click', () => {
      pendingConfirmFree = true;
      renderModeView();
    });
    elPauseMode.querySelector('#mSuspendFreeBtn')?.addEventListener('click', () => {
      hooks.switchToFreeRoam({ mode: 'suspend' });
      offeredOrder = null;
      hooks.closePause();
    });
    elPauseMode.querySelector('#mAbandonFreeBtn')?.addEventListener('click', () => {
      hooks.switchToFreeRoam({ mode: 'abandon' });
      offeredOrder = null;
      hooks.closePause();
    });
    elPauseMode.querySelector('#mResumeSuspBtn')?.addEventListener('click', () => {
      hooks.switchToDelivery({ resumeSuspended: true });
      offeredOrder = null;
      hooks.closePause();
    });
    elPauseMode.querySelector('#mAcceptFreshBtn')?.addEventListener('click', () => {
      hooks.switchToDelivery({ resumeSuspended: false, discardSuspended: true });
      offeredOrder = null;
      hooks.closePause();
    });
    elPauseMode.querySelector('#mAcceptOfferBtn')?.addEventListener('click', () => {
      hooks.switchToDelivery({ offeredOrder });
      offeredOrder = null;
      hooks.closePause();
    });
  }

  function renderSettingsView() {
    const S = hooks.getState();
    elPauseSettings.innerHTML = `
      <div class="m-top"><span class="m-pill alt">GAME SETTINGS</span></div>
      <h2>Settings</h2>
      <div class="m-stack" style="margin-bottom:12px;">
        <button id="sMuteBtn" class="m-sec" type="button">🔊 Sound: ${S.muted ? 'Muted (Off)' : 'On'}</button>
        <button id="sTimeAutoBtn" class="m-sec" type="button">⏱ Day-Night Cycle: ${S.timeAuto ? 'Automatic' : 'Manual (' + S.timePeriod.toUpperCase() + ')'}</button>
        <button id="sMapViewBtn" class="m-sec" type="button">🗺️ Minimap Zoom: ${hooks.getMinimapMode() === 'overview' ? 'World View' : 'Local Follow'}</button>
        <button id="sGuideAgainBtn" class="m-sec" type="button">📖 View Map &amp; Controls Guide</button>
      </div>
      <div class="m-stack">
        <button id="sBackBtn" class="m-dark" type="button">← Back to Pause Menu</button>
      </div>
    `;
    elPauseSettings.querySelector('#sMuteBtn').addEventListener('click', () => {
      hooks.toggleMute();
      renderSettingsView();
    });
    elPauseSettings.querySelector('#sTimeAutoBtn').addEventListener('click', () => {
      hooks.toggleTimeAuto();
      renderSettingsView();
    });
    elPauseSettings.querySelector('#sMapViewBtn').addEventListener('click', () => {
      hooks.toggleMinimapZoom();
      renderSettingsView();
    });
    elPauseSettings.querySelector('#sGuideAgainBtn').addEventListener('click', () => openGuide({ fromPause: true }));
    elPauseSettings.querySelector('#sBackBtn').addEventListener('click', () => showPauseView('main'));
  }

  function openPause(view = 'main') {
    elPause.classList.remove('hidden');
    showPauseView(view);
  }

  function closePause() {
    pauseSub = 'main';
    pendingConfirmFree = false;
    offeredOrder = null;
    elPause.classList.add('hidden');
  }

  function openGuide({ fromPause = false } = {}) {
    guideReturnToPause = Boolean(fromPause);
    if (fromPause) elPause.classList.add('hidden');
    elGuide.classList.remove('hidden');
    hooks.setGuideOpen(true);
  }

  function closeGuide() {
    elGuide.classList.add('hidden');
    hooks.setGuideOpen(false);
    hooks.markGuideCompleted();
    if (guideReturnToPause) {
      guideReturnToPause = false;
      openPause('main');
    } else {
      hooks.setPaused(false);
    }
  }

  function openFullMap() {
    const S = hooks.getState();
    fullMapMode = hooks.getMinimapMode();
    elFmModePill.textContent = S.free ? 'FREE ROAM MODE' : 'DELIVERY MODE';
    elFmModePill.className = 'm-pill' + (S.free ? ' free' : '');
    elFullMap.classList.remove('hidden');
    hooks.setFullMapOpen(true);
    renderFullMapFrame();
  }

  function closeFullMap() {
    elFullMap.classList.add('hidden');
    hooks.setFullMapOpen(false);
  }

  function renderFullMapFrame() {
    if (elFullMap.classList.contains('hidden')) return;
    const S = hooks.getState();
    elFmModePill.textContent = S.free ? 'FREE ROAM MODE' : 'DELIVERY MODE';
    elFmModePill.className = 'm-pill' + (S.free ? ' free' : '');
    hooks.renderFullMap(elFullCanvas, fullMapMode, hoveredMarkerId);
  }

  function formatMarkerDesc(m) {
    const P = hooks.getPlayer();
    const d = Math.round(Math.hypot(m.x - P.x, m.z - P.z));
    const names = { G: 'Garage', J: 'Jankar Ferry', C: 'Chaya Kada', D: 'Active Delivery' };
    return `${m.code} • ${names[m.code] || 'Marker'} — ${m.name} (${d} m away)`;
  }

  function bindCanvasHover(canvas, isFull, targetLabel, hideWhenNull) {
    const getPos = ev => {
      const r = canvas.getBoundingClientRect();
      return [(ev.clientX - r.left) * (canvas.width / r.width), (ev.clientY - r.top) * (canvas.height / r.height)];
    };
    const updateHover = ev => {
      const [cx, cy] = getPos(ev);
      const hit = hooks.hitTestMap(cx, cy, isFull);
      hoveredMarkerId = hit ? hit.id : null;
      if (hit) {
        targetLabel.textContent = formatMarkerDesc(hit);
        targetLabel.classList.remove('hidden');
      } else if (hideWhenNull) {
        targetLabel.classList.add('hidden');
      } else {
        targetLabel.textContent = 'Hover or click any G, J, C, or D marker to inspect location details.';
      }
    };
    canvas.addEventListener('mousemove', updateHover);
    canvas.addEventListener('click', updateHover);
    canvas.addEventListener('mouseleave', () => {
      hoveredMarkerId = null;
      if (hideWhenNull) targetLabel.classList.add('hidden');
    });
  }

  bindCanvasHover(elMiniCanvas, false, elMiniTip, true);
  bindCanvasHover(elFullCanvas, true, elFmHover, false);

  document.getElementById('switchModeBtn').addEventListener('click', () => showPauseView('mode'));
  document.getElementById('guideBtn').addEventListener('click', () => openGuide({ fromPause: true }));
  document.getElementById('openFullMapBtn').addEventListener('click', () => {
    hooks.setPaused(false);
    closePause();
    openFullMap();
  });
  document.getElementById('settingsBtn').addEventListener('click', () => showPauseView('settings'));
  elGuideClose.addEventListener('click', () => closeGuide());
  elFullBtnHud.addEventListener('click', () => openFullMap());
  elFmZoom.addEventListener('click', () => {
    fullMapMode = fullMapMode === 'overview' ? 'local' : 'overview';
    renderFullMapFrame();
  });
  elFmClose.addEventListener('click', () => closeFullMap());

  function handlePauseEscape() {
    if (pauseSub !== 'main') {
      showPauseView('main');
      return true;
    }
    return false;
  }

  return {
    openPause,
    closePause,
    showPauseView,
    handlePauseEscape,
    openGuide,
    closeGuide,
    openFullMap,
    closeFullMap,
    renderFullMapFrame,
    getPauseSub: () => pauseSub,
    getHoveredMarkerId: () => hoveredMarkerId,
  };
}
