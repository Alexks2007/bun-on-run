export const CHAYA_MENU = [
  {
    id: 'chai',
    name: 'Nadan Meter Chai',
    ml: 'നല്ല നാടൻ ചായ',
    icon: '☕',
    kind: 'drink',
    price: 12,
    desc: 'Frothy cardamom milk chai pulled high in a gleaming steel tumbler.',
    reaction: 'Ahh! Hot cardamom chai — Bunji feels wide awake!',
  },
  {
    id: 'pazhampori',
    name: 'Golden Pazhampori',
    ml: 'പഴംപൊരി',
    icon: '🍌',
    kind: 'snack',
    price: 18,
    desc: 'Crispy batter-fried ripe Nendran banana slices fresh from the oil.',
    reaction: 'Crunch! Sweet golden pazhampori melts right away!',
  },
  {
    id: 'parippuvada',
    name: 'Crispy Parippuvada',
    ml: 'പരിപ്പുവട',
    icon: '🫓',
    kind: 'snack',
    price: 15,
    desc: 'Spiced lentil fritters studded with curry leaves, ginger, and dried chilli.',
    reaction: 'Crunchy, spicy, and full of curry-leaf aroma!',
  },
  {
    id: 'unniyappam',
    name: 'Ghee Unniyappam',
    ml: 'ഉണ്ണിയപ്പം',
    icon: '🟤',
    kind: 'snack',
    price: 20,
    desc: 'Caramelised jaggery, roasted coconut bits, and banana fried in pure ghee.',
    reaction: 'Soft, sweet jaggery unniyappam — pure Kerala comfort!',
  },
  {
    id: 'banana_chips',
    name: 'Kerala Banana Chips',
    ml: 'കായ വറുത്തത്',
    icon: '🥣',
    kind: 'snack',
    price: 25,
    desc: 'Paper-thin raw banana chips crisped in pure coconut oil & turmeric.',
    reaction: 'Snap! Salted coconut-oil chips — impossible to stop at one!',
  },
];

export const SECRET_MISSIONS = [
  {
    id: 'secret_fisherman_parcel',
    title: "Antony's Harbour Parcel",
    giverId: 'fisherman',
    giverName: 'Antony',
    shop: { n: 'Chaya Kada (Antony)', x: -205, z: -154.2, region: 'kochi' },
    dest: { n: 'Fort Kochi Nets', x: -175, z: 148, region: 'kochi' },
    item: 'Ice-Packed Harbour Parcel',
    reward: 120,
    timeLimit: 85,
    condition: 'Urgent harbour delivery — keep food condition >= 60%',
  },
  {
    id: 'secret_bakery_hotbox',
    title: 'Hot Snack Box Express',
    giverId: 'locals',
    giverName: 'Rajan & Babu',
    shop: { n: 'Cochin Bakery', x: -257, z: 75, region: 'kochi' },
    dest: { n: 'Marine Drive', x: -20, z: 154, region: 'kochi' },
    item: 'Piping Hot Pazhampori & Puff Crate',
    reward: 135,
    timeLimit: 72,
    condition: 'Deliver before snacks go cold on Marine Drive!',
  },
  {
    id: 'secret_shortcut_express',
    title: 'Back-Lane Spice Shortcut',
    giverId: 'elder',
    giverName: 'Sreedharan Nair',
    shop: { n: 'Chaya Kada (Sreedharan)', x: -205, z: -154.2, region: 'kochi' },
    dest: { n: 'Jew Town', x: -78, z: 40, region: 'kochi' },
    item: 'Brass Spice & Dry Ginger Ledger',
    reward: 110,
    timeLimit: 64,
    condition: 'Slip past Broadway alleyways ahead of evening rush.',
  },
  {
    id: 'secret_surprise_chai',
    title: "Kuttappan's Surprise Samovar",
    giverId: 'owner',
    giverName: 'Kuttappan Chettan',
    shop: { n: 'Chaya Kada (Kuttappan)', x: -205, z: -154.2, region: 'kochi' },
    dest: { n: 'Lulu Mall', x: 200, z: 4, region: 'kochi' },
    item: 'Insulated Surprise Tiffin & Flask',
    reward: 155,
    timeLimit: 98,
    condition: 'Cross-city surprise run — handle turns gently!',
  },
];

export const CHAYA_NPCS = [
  {
    id: 'owner',
    name: 'Kuttappan Chettan',
    role: 'Tea Shop Owner',
    avatar: '🫖',
    secretMissionId: 'secret_surprise_chai',
    startNode: 'greet',
    nodes: {
      greet: {
        speaker: 'Kuttappan Chettan',
        text: 'ഒരു ചായ എടുക്കട്ടേ, Bunji? Fresh batch of pazhampori just hit the glass tray!',
        choices: [
          { label: 'Any gossip around Kochi today?', next: 'gossip' },
          { label: 'Got any special secret deliveries?', next: 'surprise_check' },
          { label: 'Just grabbing snacks, Chetta!', next: 'snacks_tip' },
        ],
      },
      gossip: {
        speaker: 'Kuttappan Chettan',
        text: 'ഇന്ന് evening നല്ല breeze ഉണ്ട്! Careful leaving pazhampori unattended though — that cheeky monkey Monty hovers around my counter every time I pour chai!',
        choices: [
          { label: 'Wait — a secret delivery?', next: 'surprise_check' },
          { label: 'Back', next: 'greet' },
        ],
      },
      surprise_check: {
        speaker: 'Kuttappan Chettan',
        text: 'Shh… keep this between us! My cousin at Lulu Mall craves proper samovar chai & appam before evening shift. Carry this insulated flask across town for a ₹155 surprise reward?',
        unlockMissionId: 'secret_surprise_chai',
        alreadyUnlockedText: 'എടാ Bunji, you already heard about that Lulu Mall surprise run — check your Secret Orders tab!',
        choices: [
          { label: 'Back to counter', next: 'greet' },
        ],
      },
      snacks_tip: {
        speaker: 'Kuttappan Chettan',
        text: 'നന്നായി കഴിക്കൂ! Order whatever you fancy in the Chai & Snacks tab — nothing beats hot parippuvada between deliveries.',
        choices: [
          { label: 'Back', next: 'greet' },
        ],
      },
    },
  },
  {
    id: 'elder',
    name: 'Sreedharan Nair',
    role: 'Elderly Regular (Newspaper)',
    avatar: '📰',
    secretMissionId: 'secret_shortcut_express',
    startNode: 'greet',
    nodes: {
      greet: {
        speaker: 'Sreedharan Nair',
        text: '*rustles Malayalam daily* ഇന്നത്തെ പത്രം കണ്ടോ, മോനേ? Same tea price here for ten years — best bench in Kochi!',
        choices: [
          { label: 'Any news about fast routes?', next: 'shortcut_hint' },
          { label: 'Who else is here today?', next: 'people' },
        ],
      },
      shortcut_hint: {
        speaker: 'Sreedharan Nair',
        text: 'Listen closely, rider. The Jew Town spice merchant asked for an express ledger before 6 PM. Cut south straight from A-B lane and dodge the Broadway crowd — I logged a secret ₹110 mission for you!',
        unlockMissionId: 'secret_shortcut_express',
        alreadyUnlockedText: 'Remember that Jew Town lane shortcut I gave you? The Secret Orders tab still has the details!',
        choices: [
          { label: 'Thanks, Uncle!', next: 'greet' },
        ],
      },
      people: {
        speaker: 'Sreedharan Nair',
        text: 'Antony came up from Fort Kochi harbour this morning, and Rajan & Babu haven’t stopped arguing about yesterday’s bridge traffic!',
        choices: [
          { label: 'Back', next: 'greet' },
        ],
      },
    },
  },
  {
    id: 'locals',
    name: 'Rajan & Babu',
    role: 'Chatting Regulars',
    avatar: '🗣️',
    secretMissionId: 'secret_bakery_hotbox',
    startNode: 'greet',
    nodes: {
      greet: {
        speaker: 'Rajan',
        text: 'ഇന്നലെ പാലത്തിലൂടെ പോയപ്പോൾ വലിയ ട്രാഫിക് ആയിരുന്നു! Two KSRTC buses side by side near Broadway!',
        choices: [
          { label: 'Hear Babu’s reply', next: 'babu_reply' },
          { label: 'Ask about new orders', next: 'babu_reply' },
        ],
      },
      babu_reply: {
        speaker: 'Babu',
        text: 'അല്ലേ, പക്ഷേ ഇന്ന് ഒരു പുതിയ delivery വന്നിട്ടുണ്ട് കേട്ടോ! Cochin Bakery needs a hot snack crate rushed straight to Marine Drive before sunset — ₹135 tip if it stays piping hot!',
        unlockMissionId: 'secret_bakery_hotbox',
        alreadyUnlockedText: 'Rajan: "We already spilled the Cochin Bakery secret to you, bro! Grab it in Secret Orders!"',
        choices: [
          { label: 'Anything else trending?', next: 'banter' },
          { label: 'Back', next: 'greet' },
        ],
      },
      banter: {
        speaker: 'Rajan & Babu',
        text: 'If you ride through Fort Kochi, take the Kerala Jankar across to Vypin once — nothing beats harbour chai after!',
        choices: [
          { label: 'Back', next: 'greet' },
        ],
      },
    },
  },
  {
    id: 'fisherman',
    name: 'Antony',
    role: 'Fort Kochi Fisherman',
    avatar: '🎣',
    secretMissionId: 'secret_fisherman_parcel',
    startNode: 'greet',
    nodes: {
      greet: {
        speaker: 'Antony',
        text: 'കടലിൽ നല്ല കാറ്റുണ്ട് ഇന്ന്! Stopped on my way back from the Chinese nets for Kuttappan’s black chai.',
        choices: [
          { label: 'What is in that ice box?', next: 'parcel' },
          { label: 'How are the Vypin ferries?', next: 'ferry_chat' },
        ],
      },
      parcel: {
        speaker: 'Antony',
        text: 'A friend by Fort Kochi Nets urgently needs these fresh-dried prawns & coiled rig rope. Could a fast scooter rider take it there for ₹120?',
        unlockMissionId: 'secret_fisherman_parcel',
        alreadyUnlockedText: 'That harbour parcel is already unlocked on your Secret Orders list — safe riding by the sea!',
        choices: [
          { label: 'Count me in!', next: 'greet' },
        ],
      },
      ferry_chat: {
        speaker: 'Antony',
        text: 'The green-and-cream Jankar keeps busy all day! Roll right onto the yellow bay whenever you head toward Vypin.',
        choices: [
          { label: 'Back', next: 'greet' },
        ],
      },
    },
  },
  {
    id: 'office',
    name: 'Meera',
    role: 'Infopark Office Commuter',
    avatar: '💼',
    secretMissionId: null,
    startNode: 'greet',
    nodes: {
      greet: {
        speaker: 'Meera',
        text: 'Whew… ഇന്നത്തെ traffic കഴിഞ്ഞു ഒരു parippuvada & chai! I always stop here before driving back toward Infopark.',
        choices: [
          { label: 'Any riding advice for night shifts?', next: 'night_tip' },
          { label: 'Which snack is best here?', next: 'snack_rec' },
        ],
      },
      night_tip: {
        speaker: 'Meera',
        text: 'Upgrade Thermal Insulation and Monsoon Tyres at the Twinky Rider Garage — saves your food rating whenever potholes splash after sunset!',
        choices: [
          { label: 'Back', next: 'greet' },
        ],
      },
      snack_rec: {
        speaker: 'Meera',
        text: 'Ghee Unniyappam hands down! Also keep an eye out for Monty near the banana rack — he loves sneaking pazhampori.',
        choices: [
          { label: 'Back', next: 'greet' },
        ],
      },
    },
  },
];
