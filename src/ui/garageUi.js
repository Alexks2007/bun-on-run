import { UPGRADES, COSMETICS } from '../game/economy.js';

const COS_CATEGORIES = [
  { key: 'paint', label: 'Scooter Paint' },
  { key: 'helmet', label: 'Helmet Design' },
  { key: 'backpack', label: 'Delivery Backpack' },
  { key: 'decal', label: 'Scooter Decals' },
  { key: 'outfit', label: 'Bunny Outfit' },
  { key: 'accessory', label: 'Scooter Accessories' },
];

export function createGarageUi(hooks) {
  const root = document.getElementById('garage');
  const elWallet = document.getElementById('gWallet');
  const elMsg = document.getElementById('gMsg');
  const elList = document.getElementById('gList');
  const tabUp = document.getElementById('gTabUpgrades');
  const tabCos = document.getElementById('gTabCosmetics');
  const exitBtn = document.getElementById('gExitBtn');

  let tab = 'upgrades';
  let selIndex = 0;

  function setMsg(text, kind = '') {
    elMsg.textContent = text;
    elMsg.className = 'g-msg ' + kind;
  }

  function flatCosmetics() {
    const out = [];
    for (const cat of COS_CATEGORIES) {
      for (const item of COSMETICS[cat.key]) {
        out.push({ cat: cat.key, catLabel: cat.label, item });
      }
    }
    return out;
  }

  function render() {
    const state = hooks.getState();
    elWallet.textContent = '₹' + state.wallet;
    tabUp.classList.toggle('active', tab === 'upgrades');
    tabCos.classList.toggle('active', tab === 'cosmetics');
    elList.innerHTML = '';

    if (tab === 'upgrades') {
      selIndex = Math.max(0, Math.min(selIndex, UPGRADES.length - 1));
      UPGRADES.forEach((up, idx) => {
        const curLv = state.upgrades[up.id] || 0;
        const maxed = curLv >= 3;
        const nextPrice = maxed ? 0 : up.prices[curLv];
        const nextInfo = maxed ? up.levels[2] : up.levels[curLv];
        const canAfford = state.wallet >= nextPrice;

        const card = document.createElement('div');
        card.className = 'g-item' + (idx === selIndex ? ' sel' : '');
        card.innerHTML = `
          <div class="g-item-top">
            <span class="g-item-title">${up.icon} ${up.name}</span>
            <span class="g-lvl ${maxed ? 'max' : ''}">${maxed ? 'MAX LV 3' : `LV ${curLv} / 3`}</span>
          </div>
          <div class="g-desc">${up.desc}</div>
          <div class="g-eff">${maxed ? 'Active: ' + up.levels[2].effect : 'Next (' + nextInfo.title + '): ' + nextInfo.effect}</div>
          <div class="g-act">
            <small>${curLv > 0 ? 'Current Lv ' + curLv : 'Stock'}</small>
            <button class="g-btn" type="button" ${maxed ? 'disabled' : ''}>${maxed ? 'Unlocked' : `Upgrade ₹${nextPrice}`}</button>
          </div>
        `;
        const btn = card.querySelector('button');
        btn.addEventListener('click', () => {
          selIndex = idx;
          const res = hooks.buyUpgrade(up.id);
          setMsg(res.msg, res.ok ? 'ok' : 'bad');
          render();
        });
        card.addEventListener('click', e => {
          if (e.target !== btn) {
            selIndex = idx;
            render();
          }
        });
        if (!maxed && !canAfford) {
          btn.title = `Need ₹${nextPrice}`;
        }
        elList.appendChild(card);
      });
    } else {
      const flat = flatCosmetics();
      selIndex = Math.max(0, Math.min(selIndex, flat.length - 1));
      let runningIdx = 0;
      for (const cat of COS_CATEGORIES) {
        const header = document.createElement('div');
        header.className = 'g-cat';
        header.textContent = cat.label;
        elList.appendChild(header);

        const wrap = document.createElement('div');
        wrap.className = 'g-swatches';
        for (const item of COSMETICS[cat.key]) {
          const idx = runningIdx++;
          const unlocked = (state.unlockedCosmetics[cat.key] || []).includes(item.id);
          const equipped = state.equippedCosmetics[cat.key] === item.id;

          const btn = document.createElement('button');
          btn.type = 'button';
          btn.className = 'g-cos' + (idx === selIndex ? ' sel' : '');
          btn.innerHTML = `
            <span class="g-dot" style="background:${item.swatch}"></span>
            <span class="g-cos-info">
              <b>${item.name}</b>
              <span>${equipped ? 'Equipped' : unlocked ? 'Unlocked • Equip' : `🔒 ₹${item.price}`}</span>
            </span>
          `;
          btn.addEventListener('mouseenter', () => hooks.previewCosmetic(cat.key, item.id));
          btn.addEventListener('click', () => {
            selIndex = idx;
            hooks.previewCosmetic(cat.key, item.id);
            const res = unlocked ? hooks.equipCosmetic(cat.key, item.id) : hooks.buyCosmetic(cat.key, item.id);
            setMsg(res.msg, res.ok ? 'ok' : 'bad');
            render();
          });
          wrap.appendChild(btn);
        }
        elList.appendChild(wrap);
      }
    }
  }

  function open() {
    root.classList.remove('hidden');
    setMsg('Welcome! Upgrade parts or preview custom styles on Bunji\'s scooter.', '');
    render();
  }

  function close() {
    root.classList.add('hidden');
    hooks.clearPreview();
  }

  function handleKey(code) {
    if (code === 'Escape' || code === 'KeyE') {
      hooks.exitGarage();
      return true;
    }
    if (code === 'Tab' || code === 'Digit1' || code === 'Digit2') {
      tab = code === 'Digit1' ? 'upgrades' : code === 'Digit2' ? 'cosmetics' : (tab === 'upgrades' ? 'cosmetics' : 'upgrades');
      selIndex = 0;
      hooks.clearPreview();
      render();
      return true;
    }
    const maxLen = tab === 'upgrades' ? UPGRADES.length : flatCosmetics().length;
    if (code === 'ArrowDown' || code === 'KeyS') {
      selIndex = (selIndex + 1) % maxLen;
      if (tab === 'cosmetics') {
        const entry = flatCosmetics()[selIndex];
        hooks.previewCosmetic(entry.cat, entry.item.id);
      }
      render();
      return true;
    }
    if (code === 'ArrowUp' || code === 'KeyW') {
      selIndex = (selIndex - 1 + maxLen) % maxLen;
      if (tab === 'cosmetics') {
        const entry = flatCosmetics()[selIndex];
        hooks.previewCosmetic(entry.cat, entry.item.id);
      }
      render();
      return true;
    }
    if (code === 'Enter' || code === 'Space') {
      if (tab === 'upgrades') {
        const res = hooks.buyUpgrade(UPGRADES[selIndex].id);
        setMsg(res.msg, res.ok ? 'ok' : 'bad');
      } else {
        const entry = flatCosmetics()[selIndex];
        const st = hooks.getState();
        const unlocked = (st.unlockedCosmetics[entry.cat] || []).includes(entry.item.id);
        const res = unlocked
          ? hooks.equipCosmetic(entry.cat, entry.item.id)
          : hooks.buyCosmetic(entry.cat, entry.item.id);
        setMsg(res.msg, res.ok ? 'ok' : 'bad');
      }
      render();
      return true;
    }
    return false;
  }

  tabUp.addEventListener('click', () => { tab = 'upgrades'; selIndex = 0; hooks.clearPreview(); render(); });
  tabCos.addEventListener('click', () => { tab = 'cosmetics'; selIndex = 0; render(); });
  exitBtn.addEventListener('click', () => hooks.exitGarage());

  return { open, close, render, handleKey, setMsg };
}
