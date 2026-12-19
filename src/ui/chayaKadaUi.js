import { CHAYA_MENU, CHAYA_NPCS, SECRET_MISSIONS } from '../game/chayaData.js';

export function createChayaKadaUi(hooks) {
  const root = document.getElementById('chaya');
  const elWallet = document.getElementById('cWallet');
  const elMsg = document.getElementById('cMsg');
  const elBody = document.getElementById('cBody');
  const tabChat = document.getElementById('cTabChat');
  const tabMenu = document.getElementById('cTabMenu');
  const tabSecret = document.getElementById('cTabSecret');
  const exitBtn = document.getElementById('cExitBtn');

  let tab = 'chat';
  let activeNpcId = CHAYA_NPCS[0].id;
  let activeNodeId = CHAYA_NPCS[0].startNode;

  function setMsg(text, kind = '') {
    elMsg.textContent = text;
    elMsg.className = 'c-msg ' + kind;
  }

  function getNpc() {
    return CHAYA_NPCS.find(n => n.id === activeNpcId) || CHAYA_NPCS[0];
  }

  function selectNpc(npcId) {
    const npc = CHAYA_NPCS.find(n => n.id === npcId) || CHAYA_NPCS[0];
    activeNpcId = npc.id;
    activeNodeId = npc.startNode;
    render();
  }

  function chooseDialogue(choiceIdx) {
    const npc = getNpc();
    const node = npc.nodes[activeNodeId] || npc.nodes[npc.startNode];
    const ch = (node.choices || [])[choiceIdx];
    if (!ch) return;
    activeNodeId = ch.next;
    const nextNode = npc.nodes[activeNodeId];
    if (nextNode && nextNode.unlockMissionId) {
      const unlockRes = hooks.unlockSecretOrder(nextNode.unlockMissionId);
      if (unlockRes.ok) {
        setMsg(`🔍 Secret Mission Unlocked: ${unlockRes.mission.title} (+₹${unlockRes.mission.reward})!`, 'ok');
      } else if (unlockRes.reason === 'already_unlocked') {
        setMsg(`Heard this tip before — check the Secret Orders tab!`, '');
      }
    }
    render();
  }

  function renderChat(state) {
    const npcWrap = document.createElement('div');
    npcWrap.className = 'c-npc-bar';
    for (const n of CHAYA_NPCS) {
      const hasSecret = n.secretMissionId && !state.discoveredSecretOrders.includes(n.secretMissionId);
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'c-npc-pill' + (n.id === activeNpcId ? ' active' : '') + (hasSecret ? ' has-tip' : '');
      b.innerHTML = `<span>${n.avatar}</span><b>${n.name.split(' ')[0]}</b>`;
      b.title = `${n.name} (${n.role})`;
      b.addEventListener('click', () => {
        setMsg(`Chatting with ${n.name} — ${n.role}`, '');
        selectNpc(n.id);
      });
      npcWrap.appendChild(b);
    }
    elBody.appendChild(npcWrap);

    const npc = getNpc();
    const node = npc.nodes[activeNodeId] || npc.nodes[npc.startNode];
    const alreadyUnlocked = node.unlockMissionId && state.discoveredSecretOrders.includes(node.unlockMissionId);
    const displayText = alreadyUnlocked && node.alreadyUnlockedText ? node.alreadyUnlockedText : node.text;

    const card = document.createElement('div');
    card.className = 'c-dialog-card';
    card.innerHTML = `
      <div class="c-speaker">${npc.avatar} <b>${node.speaker || npc.name}</b> <small>${npc.role}</small></div>
      <div class="c-line">${displayText}</div>
    `;
    const choicesBox = document.createElement('div');
    choicesBox.className = 'c-choices';
    (node.choices || []).forEach((ch, idx) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'c-choice-btn';
      btn.innerHTML = `<span class="c-num">${idx + 1}</span> ${ch.label}`;
      btn.addEventListener('click', () => chooseDialogue(idx));
      choicesBox.appendChild(btn);
    });
    card.appendChild(choicesBox);
    elBody.appendChild(card);

    if (node.unlockMissionId) {
      const m = SECRET_MISSIONS.find(x => x.id === node.unlockMissionId);
      if (m) {
        const banner = document.createElement('div');
        banner.className = 'c-secret-callout';
        banner.innerHTML = `
          <div><b>📜 ${m.title}</b> · ${m.shop.n} → ${m.dest.n} (<b>₹${m.reward}</b>)</div>
          <button type="button" class="g-btn c-accept-inline">Accept Mission</button>
        `;
        banner.querySelector('button').addEventListener('click', () => {
          const res = hooks.acceptSecretOrder(m.id);
          setMsg(res.msg, res.ok ? 'ok' : 'bad');
          render();
        });
        elBody.appendChild(banner);
      }
    }
  }

  function renderMenu(state) {
    for (const item of CHAYA_MENU) {
      const canAfford = state.wallet >= item.price;
      const card = document.createElement('div');
      card.className = 'g-item c-menu-item';
      card.innerHTML = `
        <div class="g-item-top">
          <span class="g-item-title">${item.icon} ${item.name} <small class="c-ml">${item.ml}</small></span>
          <span class="g-lvl">₹${item.price}</span>
        </div>
        <div class="g-desc">${item.desc}</div>
        <div class="g-act">
          <small>${canAfford ? 'Ready hot at the counter' : `Need ₹${item.price - state.wallet} more`}</small>
          <button type="button" class="g-btn">${canAfford ? `Order ₹${item.price}` : `Need ₹${item.price}`}</button>
        </div>
      `;
      const btn = card.querySelector('button');
      if (!canAfford) btn.classList.add('sec');
      btn.addEventListener('click', () => {
        const res = hooks.buySnack(item.id);
        setMsg(res.msg, res.ok ? 'ok' : 'bad');
        render();
      });
      elBody.appendChild(card);
    }
  }

  function renderSecrets(state) {
    const discovered = SECRET_MISSIONS.filter(m => state.discoveredSecretOrders.includes(m.id));
    if (!discovered.length) {
      const empty = document.createElement('div');
      empty.className = 'c-dialog-card';
      empty.innerHTML = `
        <div class="c-speaker">🤫 <b>No Secret Missions Yet</b></div>
        <div class="c-line">Talk to Kuttappan Chettan, Sreedharan Nair, Rajan &amp; Babu, and Antony in the Hangout &amp; Chat tab to uncover hidden Kochi deliveries!</div>
      `;
      elBody.appendChild(empty);
      return;
    }

    for (const m of discovered) {
      const done = state.completedSecretOrders.includes(m.id);
      const isActive = state.order && state.order.secretId === m.id && state.orderState !== 'DELIVERED';
      const card = document.createElement('div');
      card.className = 'g-item';
      card.innerHTML = `
        <div class="g-item-top">
          <span class="g-item-title">📜 ${m.title}</span>
          <span class="g-lvl ${done ? 'max' : ''}">${isActive ? 'ACTIVE' : done ? 'COMPLETED' : 'READY'}</span>
        </div>
        <div class="g-desc">From <b>${m.shop.n}</b> → <b>${m.dest.n}</b> · ${m.item}</div>
        <div class="g-eff">Reward: ₹${m.reward} · Time Limit: ${m.timeLimit}s · ${m.condition}</div>
        <div class="g-act">
          <small>Tip from ${m.giverName}</small>
          <button type="button" class="g-btn ${done ? 'eq' : ''}" ${isActive ? 'disabled' : ''}>${
            isActive ? 'In Progress' : done ? 'Replay Mission' : 'Start Mission'
          }</button>
        </div>
      `;
      card.querySelector('button').addEventListener('click', () => {
        const res = hooks.acceptSecretOrder(m.id);
        setMsg(res.msg, res.ok ? 'ok' : 'bad');
        render();
      });
      elBody.appendChild(card);
    }
  }

  function render() {
    const state = hooks.getState();
    elWallet.textContent = '₹' + state.wallet;
    const discCount = (state.discoveredSecretOrders || []).length;
    tabSecret.textContent = `📜 Secrets (${discCount}/${SECRET_MISSIONS.length})`;
    tabChat.classList.toggle('active', tab === 'chat');
    tabMenu.classList.toggle('active', tab === 'menu');
    tabSecret.classList.toggle('active', tab === 'secret');
    elBody.innerHTML = '';

    if (tab === 'chat') renderChat(state);
    else if (tab === 'menu') renderMenu(state);
    else renderSecrets(state);
  }

  function open(initialTab = 'chat') {
    tab = initialTab;
    setMsg('Welcome to Kuttappan Chettan’s Chaya Kada! Grab chai or chat with locals.', '');
    root.classList.remove('hidden');
    render();
  }

  function close() {
    root.classList.add('hidden');
  }

  function setTab(nextTab) {
    tab = nextTab;
    if (nextTab === 'chat') setMsg('Tap a regular to hear Kochi gossip & secret delivery clues.', '');
    else if (nextTab === 'menu') setMsg('Fresh hot Kerala chai & snacks — served straight to Bunji!', '');
    else setMsg('Secret Kochi deliveries unlocked from Chaya Kada conversations.', '');
    render();
  }

  function handleKey(code) {
    if (code === 'Escape' || code === 'KeyE') {
      hooks.exitChayaKada();
      return true;
    }
    if (code === 'Tab') {
      const order = ['chat', 'menu', 'secret'];
      tab = order[(order.indexOf(tab) + 1) % order.length];
      render();
      return true;
    }
    if (tab === 'chat' && (code === 'Digit1' || code === 'Digit2' || code === 'Digit3')) {
      chooseDialogue(Number(code.replace('Digit', '')) - 1);
      return true;
    }
    return false;
  }

  tabChat.addEventListener('click', () => setTab('chat'));
  tabMenu.addEventListener('click', () => setTab('menu'));
  tabSecret.addEventListener('click', () => setTab('secret'));
  exitBtn.addEventListener('click', () => hooks.exitChayaKada());

  return {
    open,
    close,
    render,
    setTab,
    selectNpc,
    chooseDialogue,
    handleKey,
    setMsg,
  };
}
