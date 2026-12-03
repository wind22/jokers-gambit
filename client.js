// Joker's Gambit (小丑狂牌) — Client Renderer, Drag-Select, Shop Counter, DeckViewer & VfxEngine
import {
  setup,
  applyAction,
  evaluatePokerHand,
  cardChipValue,
  rankLabel,
  getBlindTarget,
  getBlindReward,
  getBossForAnte,
  getStakeDef,
  HAND_DEFS,
} from './logic.js';
import { BalatroAudio } from './audio.js';
import { VfxEngine, formatNum } from './vfx.js';
import { DeckViewer } from './deck-viewer.js';

// Local relative asset paths for standalone & GitHub Pages deployment
const ASSETS = {
  backdrop: './assets/backdrop.png',
  jokerClassic: './assets/joker-classic.png',
  jokerFlame: './assets/joker-flame.png',
  jokerCosmic: './assets/joker-cosmic.png',
};

const SUIT_SYMBOL = {
  spades: '♠',
  hearts: '♥',
  clubs: '♣',
  diamonds: '♦',
};

const ENH_LABEL = {
  bonus: '+30筹',
  mult: '+4倍',
  glass: '玻璃×2',
  steel: '钢铁',
  gold: '黄金',
};

const EDITION_LABEL = {
  foil: '箔片 +50筹',
  holo: '全息 +10倍',
  polychrome: '多彩 ×1.5',
};

function renderItemSvg(item) {
  const accent = item.accent || '#fbbf24';

  if (item.itemType === 'planet') {
    return `<svg viewBox="0 0 80 80" fill="none">
      <circle cx="14" cy="18" r="2" fill="#fde68a" opacity="0.85"/>
      <circle cx="66" cy="16" r="1.8" fill="#bae6fd" opacity="0.9"/>
      <circle cx="62" cy="64" r="2.2" fill="#fde68a" opacity="0.8"/>
      <ellipse cx="40" cy="42" rx="32" ry="11" transform="rotate(-18 40 42)" stroke="#fef08a" stroke-width="3.5" opacity="0.85"/>
      <circle cx="40" cy="40" r="19" fill="${accent}" stroke="#0f172a" stroke-width="3"/>
      <path d="M25 36c6-6 18-7 27-2" stroke="#fff" stroke-width="3" stroke-linecap="round" opacity="0.5"/>
      <path d="M12 48c14 7 42 1 56-12" stroke="#fef08a" stroke-width="3.5" stroke-linecap="round"/>
    </svg>`;
  }

  if (item.itemType === 'tarot') {
    const tid = item.tarotId;
    if (tid === 'hermit') {
      return `<svg viewBox="0 0 80 80" fill="none">
        <path d="M40 10 L58 24 L54 62 L26 62 L22 24 Z" fill="#1e1b4b" stroke="#fbbf24" stroke-width="2.5"/>
        <path d="M40 20 C46 28 46 34 40 40 C34 34 34 28 40 20 Z" fill="#fde047"/>
        <rect x="35" y="42" width="10" height="16" rx="2" fill="#f8fafc" stroke="#94a3b8" stroke-width="1.5"/>
        <circle cx="40" cy="30" r="14" stroke="#fde047" stroke-width="1.5" stroke-dasharray="3 3" opacity="0.7"/>
      </svg>`;
    }
    if (tid === 'empress') {
      return `<svg viewBox="0 0 80 80" fill="none">
        <path d="M16 54 L22 24 L34 38 L40 18 L46 38 L58 24 L64 54 Z" fill="#f43f5e" stroke="#fde047" stroke-width="3" stroke-linejoin="round"/>
        <rect x="16" y="54" width="48" height="9" rx="3" fill="#fbbf24" stroke="#78350f" stroke-width="2"/>
        <circle cx="40" cy="18" r="3.5" fill="#fef08a"/>
      </svg>`;
    }
    if (tid === 'hierophant') {
      return `<svg viewBox="0 0 80 80" fill="none">
        <polygon points="40,12 64,34 40,68 16,34" fill="#38bdf8" stroke="#e0f2fe" stroke-width="3" stroke-linejoin="round"/>
        <polygon points="40,12 52,34 40,68 28,34" fill="#0284c7" opacity="0.55"/>
        <line x1="16" y1="34" x2="64" y2="34" stroke="#e0f2fe" stroke-width="2"/>
      </svg>`;
    }
    if (tid === 'justice') {
      return `<svg viewBox="0 0 80 80" fill="none">
        <polygon points="40,10 62,40 40,70 18,40" fill="#bae6fd" fill-opacity="0.35" stroke="#e0f2fe" stroke-width="3"/>
        <polygon points="40,20 53,40 40,60 27,40" fill="#fff" fill-opacity="0.45"/>
        <line x1="25" y1="26" x2="55" y2="54" stroke="#38bdf8" stroke-width="2.5"/>
      </svg>`;
    }
    return `<svg viewBox="0 0 80 80" fill="none">
      <path d="M40 12 L62 22 V42 C62 56 51 64 40 70 C29 64 18 56 18 42 V22 Z" fill="#64748b" stroke="#e2e8f0" stroke-width="3"/>
      <path d="M40 20 V61 M26 36 H54" stroke="#fde047" stroke-width="3" stroke-linecap="round"/>
    </svg>`;
  }

  const jid = item.defId || item.id;
  if (jid === 'lusty_hearts') {
    return `<svg viewBox="0 0 80 80" fill="none"><path d="M40 66 C18 50 14 34 22 24 C30 15 40 24 40 28 C40 24 50 15 58 24 C66 34 62 50 40 66 Z" fill="#f43f5e" stroke="#fecdd3" stroke-width="3"/></svg>`;
  }
  if (jid === 'wrath_spades') {
    return `<svg viewBox="0 0 80 80" fill="none"><path d="M40 12 C62 32 66 48 56 56 C48 62 43 56 42 53 L47 68 H33 L38 53 C37 56 32 62 24 56 C14 48 18 32 40 12 Z" fill="#334155" stroke="#e2e8f0" stroke-width="3"/></svg>`;
  }
  if (jid === 'greedy_diamonds') {
    return `<svg viewBox="0 0 80 80" fill="none"><polygon points="40,10 64,40 40,70 16,40" fill="#f59e0b" stroke="#fef08a" stroke-width="3"/></svg>`;
  }
  if (jid === 'glutton_clubs') {
    return `<svg viewBox="0 0 80 80" fill="none"><circle cx="40" cy="26" r="13" fill="#10b981" stroke="#d1fae5" stroke-width="2.5"/><circle cx="26" cy="44" r="13" fill="#10b981" stroke="#d1fae5" stroke-width="2.5"/><circle cx="54" cy="44" r="13" fill="#10b981" stroke="#d1fae5" stroke-width="2.5"/><path d="M36 46 L31 68 H49 L44 46 Z" fill="#10b981" stroke="#d1fae5" stroke-width="2"/></svg>`;
  }
  if (jid === 'photograph') {
    return `<svg viewBox="0 0 80 80" fill="none">
      <rect x="14" y="12" width="52" height="56" rx="6" fill="#f8fafc" stroke="#cbd5e1" stroke-width="2.5"/>
      <rect x="20" y="18" width="40" height="34" rx="3" fill="#0f172a"/>
      <circle cx="40" cy="35" r="11" fill="#38bdf8" stroke="#fde047" stroke-width="2.5"/>
      <text x="40" y="62" text-anchor="middle" fill="#dc2626" font-size="11" font-weight="900">×2 MULT</text>
    </svg>`;
  }
  if (jid === 'blueprint') {
    return `<svg viewBox="0 0 80 80" fill="none">
      <rect x="14" y="12" width="52" height="56" rx="6" fill="#1d4ed8" stroke="#93c5fd" stroke-width="3"/>
      <path d="M14 28 H66 M14 44 H66 M30 12 V68 M50 12 V68" stroke="#60a5fa" stroke-width="1.2" opacity="0.55"/>
      <path d="M28 40 H52 M44 32 L54 40 L44 48" stroke="#fff" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>
    </svg>`;
  }
  if (jid === 'half_joker') {
    return `<svg viewBox="0 0 80 80" fill="none">
      <path d="M16 14 H64 V40 L56 34 L48 44 L40 34 L32 44 L24 34 L16 40 Z" fill="#ec4899" stroke="#fbcfe8" stroke-width="2.5"/>
      <text x="40" y="30" text-anchor="middle" fill="#fff" font-size="14" font-weight="900">+20</text>
    </svg>`;
  }
  if (jid === 'green_joker') {
    return `<svg viewBox="0 0 80 80" fill="none">
      <circle cx="40" cy="40" r="24" fill="#16a34a" stroke="#bbf7d0" stroke-width="3"/>
      <path d="M40 24 V56 M28 36 L40 24 L52 36" stroke="#fef08a" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>
    </svg>`;
  }
  if (jid === 'stuntman') {
    return `<svg viewBox="0 0 80 80" fill="none">
      <polygon points="40,10 49,30 70,32 54,46 59,68 40,56 21,68 26,46 10,32 31,30" fill="#2563eb" stroke="#fde047" stroke-width="3" stroke-linejoin="round"/>
      <text x="40" y="45" text-anchor="middle" fill="#fff" font-size="11" font-weight="900">+250</text>
    </svg>`;
  }
  if (jid === 'baron_king' || jid === 'scary_face') {
    return `<svg viewBox="0 0 80 80" fill="none">
      <path d="M16 56 L22 24 L34 38 L40 18 L46 38 L58 24 L64 56 Z" fill="${accent}" stroke="#fde047" stroke-width="3" stroke-linejoin="round"/>
      <text x="40" y="51" text-anchor="middle" fill="#fff" font-size="14" font-weight="900">K</text>
    </svg>`;
  }
  return `<svg viewBox="0 0 80 80" fill="none">
    <circle cx="40" cy="40" r="25" fill="${accent}" fill-opacity="0.28" stroke="${accent}" stroke-width="3"/>
    <path d="M22 44 C26 24 34 22 40 30 C46 22 54 24 58 44 Z" fill="${accent}" stroke="#fef08a" stroke-width="2.5"/>
    <circle cx="22" cy="44" r="4" fill="#fde047"/>
    <circle cx="58" cy="44" r="4" fill="#fde047"/>
    <circle cx="40" cy="24" r="4" fill="#fde047"/>
    <path d="M28 53 Q40 62 52 53" stroke="#fffbeb" stroke-width="3" stroke-linecap="round"/>
  </svg>`;
}

function formatRichDesc(text) {
  return text
    .replace(/(\+\d+\s*筹码)/g, '<span class="kw-chips">$1</span>')
    .replace(/(\+\d+\s*倍率)/g, '<span class="kw-mult">$1</span>')
    .replace(/(×\d+(?:\.\d+)?\s*倍?率?)/g, '<span class="kw-xmult">$1</span>')
    .replace(/(\+\d+(?:\.\d+)?×\s*倍率)/g, '<span class="kw-xmult">$1</span>')
    .replace(/(\+?\$[0-9]+)/g, '<span class="kw-money">$1</span>');
}

const audio = new BalatroAudio();
let selectedStake = 'white';
let state = setup({ tick: 0, now: 0 }, ['player-1'], { stake: selectedStake });
let hasStarted = false;
let isAnimating = false;
let activePopoverJokerUid = null;
let animSpeed = 1.0;
let tuningConfig = {
  startingHands: 4,
  startingDiscards: 3,
  anteScale: 1.0,
  animSpeed: 1.0,
};

let backdropImg = null;
if (ASSETS.backdrop) {
  const img = new Image();
  img.onload = () => { backdropImg = img; };
  img.src = ASSETS.backdrop;
}

const jokerArtMap = {
  classic: ASSETS.jokerClassic,
  flame: ASSETS.jokerFlame,
  cosmic: ASSETS.jokerCosmic,
};
for (const url of Object.values(jokerArtMap)) {
  if (url) {
    const img = new Image();
    img.src = url;
  }
}

fetch('./tuning.json')
  .then(r => (r.ok ? r.json() : null))
  .then(data => {
    if (data && data.params) {
      for (const [k, v] of Object.entries(data.params)) {
        if (v && Number.isFinite(v.value)) tuningConfig[k] = v.value;
      }
      animSpeed = tuningConfig.animSpeed || 1.0;
    }
  })
  .catch(() => {});

// ===== DOM References =====
const el = {
  appShell: document.getElementById('app-shell'),
  blindTag: document.getElementById('blind-tag'),
  blindReward: document.getElementById('blind-reward'),
  blindEmblem: document.getElementById('blind-emblem'),
  stakePillHud: document.getElementById('stake-pill-hud'),
  targetScore: document.getElementById('target-score'),
  bossBanner: document.getElementById('boss-banner'),
  roundScore: document.getElementById('round-score'),
  progressFill: document.getElementById('progress-fill'),
  scoreMachine: document.getElementById('score-machine'),
  previewHandName: document.getElementById('preview-hand-name'),
  previewHandLevel: document.getElementById('preview-hand-level'),
  chipsBox: document.getElementById('chips-box'),
  multBox: document.getElementById('mult-box'),
  chipsVal: document.getElementById('chips-val'),
  multVal: document.getElementById('mult-val'),
  handTotalBanner: document.getElementById('hand-total-banner'),
  handsLeft: document.getElementById('hands-left'),
  discardsLeft: document.getElementById('discards-left'),
  moneyVal: document.getElementById('money-val'),
  anteVal: document.getElementById('ante-val'),
  jokerCount: document.getElementById('joker-count'),
  jokerRack: document.getElementById('joker-rack'),
  playZone: document.getElementById('play-zone'),
  playedCardsRow: document.getElementById('played-cards-row'),
  floatingPopLayer: document.getElementById('floating-pop-layer'),
  cashoutPanel: document.getElementById('cashout-panel'),
  cashoutTitle: document.getElementById('cashout-title'),
  cashoutRows: document.getElementById('cashout-rows'),
  shopPanel: document.getElementById('shop-panel'),
  shopGrid: document.getElementById('shop-grid'),
  btnReroll: document.getElementById('btn-reroll'),
  blindSelectPanel: document.getElementById('blind-select-panel'),
  blindSelectHeading: document.getElementById('blind-select-heading'),
  blindsRow: document.getElementById('blinds-row'),
  handArea: document.getElementById('hand-area'),
  handCardsRow: document.getElementById('hand-cards-row'),
  btnPlay: document.getElementById('btn-play'),
  btnDiscard: document.getElementById('btn-discard'),
  btnSortRank: document.getElementById('btn-sort-rank'),
  btnSortSuit: document.getElementById('btn-sort-suit'),
  btnClearSel: document.getElementById('btn-clear-sel'),
  deckPill: document.getElementById('deck-pill'),
  titleOverlay: document.getElementById('title-overlay'),
  titleJokerFan: document.getElementById('title-joker-fan'),
  stakeSelector: document.getElementById('stake-selector'),
  stakeDesc: document.getElementById('stake-desc'),
  endOverlay: document.getElementById('end-overlay'),
  endBadge: document.getElementById('end-badge'),
  endTitle: document.getElementById('end-title'),
  endSubtitle: document.getElementById('end-subtitle'),
  endStats: document.getElementById('end-stats'),
  btnEndless: document.getElementById('btn-endless'),
  infoOverlay: document.getElementById('info-overlay'),
  handTable: document.getElementById('hand-table'),
  jokerPopover: document.getElementById('joker-popover'),
  btnMute: document.getElementById('btn-mute'),
};

// ===== Background Canvas & Integrated VfxEngine + DeckViewer =====
const bgCanvas = document.getElementById('bg-canvas');
const bgCtx = bgCanvas.getContext('2d');
const fxCanvas = document.getElementById('fx-canvas');

const vfx = new VfxEngine({
  fxCanvas,
  shakeTargetEl: el.appShell,
  scoreMachineEl: el.scoreMachine,
  chipsBoxEl: el.chipsBox,
  multBoxEl: el.multBox,
});

const deckViewer = new DeckViewer({
  pillEl: el.deckPill,
  getState: () => state,
  onModalToggle: (open) => audio.playModal(open),
});

let viewW = window.innerWidth;
let viewH = window.innerHeight;
const ambientMotes = Array.from({ length: 28 }, (_, i) => ({
  x: ((i * 137) % 100) / 100,
  y: ((i * 73) % 100) / 100,
  r: 1.2 + (i % 3) * 0.9,
  vx: (i % 2 === 0 ? 1 : -1) * (0.004 + (i % 5) * 0.0015),
  vy: -(0.005 + (i % 4) * 0.002),
  hue: i % 3 === 0 ? '#fde047' : i % 3 === 1 ? '#38bdf8' : '#fb7185',
}));

function resizeBgCanvas() {
  viewW = window.innerWidth;
  viewH = window.innerHeight;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  bgCanvas.width = Math.floor(viewW * dpr);
  bgCanvas.height = Math.floor(viewH * dpr);
  bgCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
}
window.addEventListener('resize', resizeBgCanvas);
resizeBgCanvas();

let fpsEstimate = 60;
let lastFrameTs = performance.now();

function renderBgLoop(ts) {
  const dt = Math.min(0.05, (ts - lastFrameTs) / 1000);
  lastFrameTs = ts;
  if (dt > 0) fpsEstimate = fpsEstimate * 0.92 + (1 / dt) * 0.08;

  bgCtx.clearRect(0, 0, viewW, viewH);
  if (backdropImg && backdropImg.complete && backdropImg.naturalWidth > 0) {
    const imgRatio = backdropImg.naturalWidth / backdropImg.naturalHeight;
    const viewRatio = viewW / viewH;
    let dw = viewW;
    let dh = viewH;
    let dx = 0;
    let dy = 0;
    if (viewRatio > imgRatio) {
      dh = viewW / imgRatio;
      dy = (viewH - dh) / 2;
    } else {
      dw = viewH * imgRatio;
      dx = (viewW - dw) / 2;
    }
    bgCtx.drawImage(backdropImg, dx, dy, dw, dh);
    bgCtx.fillStyle = state.boss ? 'rgba(42, 8, 16, 0.42)' : 'rgba(6, 22, 17, 0.28)';
    bgCtx.fillRect(0, 0, viewW, viewH);
  } else {
    const grad = bgCtx.createRadialGradient(viewW * 0.56, viewH * 0.48, 30, viewW * 0.56, viewH * 0.48, Math.max(viewW, viewH) * 0.72);
    if (state.boss) {
      grad.addColorStop(0, '#3b1224');
      grad.addColorStop(0.55, '#1e0b16');
      grad.addColorStop(1, '#0b060a');
    } else {
      grad.addColorStop(0, '#1b5e49');
      grad.addColorStop(0.55, '#0f362a');
      grad.addColorStop(1, '#071913');
    }
    bgCtx.fillStyle = grad;
    bgCtx.fillRect(0, 0, viewW, viewH);
  }

  for (const m of ambientMotes) {
    m.x = (m.x + m.vx * dt + 1) % 1;
    m.y = (m.y + m.vy * dt + 1) % 1;
    bgCtx.fillStyle = m.hue;
    bgCtx.globalAlpha = 0.24;
    bgCtx.beginPath();
    bgCtx.arc(m.x * viewW, m.y * viewH, m.r, 0, Math.PI * 2);
    bgCtx.fill();
  }
  bgCtx.globalAlpha = 1;
  requestAnimationFrame(renderBgLoop);
}
requestAnimationFrame(renderBgLoop);

// ===== Mouse & Touch Drag Batch-Selection for Hand Cards =====
const dragSelect = {
  active: false,
  mode: 'select', // 'select' | 'deselect'
  visited: new Set(),
  pointerId: null,
};

function applyCardDragTarget(uid) {
  if (!Number.isFinite(uid) || dragSelect.visited.has(uid)) return;
  dragSelect.visited.add(uid);
  const isSelected = state.selectedUids.includes(uid);

  if (dragSelect.mode === 'select' && !isSelected && state.selectedUids.length < 5) {
    dispatch({ type: 'toggleCard', uid });
    audio.playSelect(true, state.selectedUids.length);
  } else if (dragSelect.mode === 'deselect' && isSelected) {
    dispatch({ type: 'toggleCard', uid });
    audio.playSelect(false, state.selectedUids.length);
  }
}

el.handCardsRow.addEventListener('pointerdown', (ev) => {
  if (ev.button !== 0 || isAnimating || state.screen !== 'blind' || state.result) return;
  const cardBtn = ev.target.closest('.playing-card');
  dragSelect.active = true;
  dragSelect.visited.clear();
  dragSelect.pointerId = ev.pointerId;

  if (cardBtn && cardBtn.dataset.uid) {
    const uid = Number(cardBtn.dataset.uid);
    const wasSelected = state.selectedUids.includes(uid);
    dragSelect.mode = wasSelected ? 'deselect' : 'select';
    applyCardDragTarget(uid);
  } else {
    dragSelect.mode = 'select';
  }
});

window.addEventListener('pointermove', (ev) => {
  if (!dragSelect.active || isAnimating || state.screen !== 'blind' || state.result) return;
  const hit = document.elementFromPoint(ev.clientX, ev.clientY);
  const cardBtn = hit && hit.closest ? hit.closest('.playing-card') : null;
  if (cardBtn && el.handCardsRow.contains(cardBtn) && cardBtn.dataset.uid) {
    applyCardDragTarget(Number(cardBtn.dataset.uid));
  }
});

function endDragSelect() {
  if (!dragSelect.active) return;
  dragSelect.active = false;
  dragSelect.visited.clear();
  dragSelect.pointerId = null;
}
window.addEventListener('pointerup', endDragSelect);
window.addEventListener('pointercancel', endDragSelect);

// Right-click anywhere in hand/play area to quickly deselect all cards (classic Balatro QoL!)
el.handArea.addEventListener('contextmenu', (ev) => {
  if (state.screen === 'blind' && !isAnimating && state.selectedUids.length > 0) {
    ev.preventDefault();
    const prev = state.selectedUids.length;
    dispatch({ type: 'clearSelection' });
    audio.playClearWave(prev);
  }
});

el.playZone.addEventListener('contextmenu', (ev) => {
  if (state.screen === 'blind' && !isAnimating && state.selectedUids.length > 0) {
    ev.preventDefault();
    const prev = state.selectedUids.length;
    dispatch({ type: 'clearSelection' });
    audio.playClearWave(prev);
  }
});

function renderTitleFan() {
  const arts = [
    { url: ASSETS.jokerCosmic, fallback: '🪐' },
    { url: ASSETS.jokerClassic, fallback: '🃏' },
    { url: ASSETS.jokerFlame, fallback: '🔥' },
  ];
  el.titleJokerFan.innerHTML = '';
  for (const a of arts) {
    const div = document.createElement('div');
    div.className = 'fan-card';
    if (a.url) div.style.backgroundImage = `url("${a.url}")`;
    else div.textContent = a.fallback;
    el.titleJokerFan.appendChild(div);
  }
}

function getDynamicJokerBadge(joker) {
  if (joker.id === 'green_joker') return `+${joker.scaleMult || 0}倍`;
  if (joker.id === 'constellation') return `×${(joker.scaleXMult || 1.3).toFixed(1)}`;
  if (joker.id === 'golden_bull') return `+${state.money * 4}筹`;
  if (joker.id === 'abstract_joker') return `+${state.jokers.length * 3}倍`;
  if (joker.id === 'cosmic_chips') {
    let ups = 0;
    for (const h of HAND_DEFS) ups += Math.max(0, (state.handLevels[h.id] || 1) - 1);
    return `+${40 + ups * 35}筹`;
  }
  return joker.badge;
}

function buildPlayingCardEl(card, keyIndex = -1, interactive = true) {
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = `playing-card suit-${card.suit}`;
  btn.dataset.uid = String(card.uid);

  const isFace = card.rank === 11 || card.rank === 12 || card.rank === 13;
  const isDebuffed = state.boss && (
    (state.boss.id === 'the_club' && card.suit === 'clubs') ||
    (state.boss.id === 'the_plant' && isFace)
  );
  if (isDebuffed) btn.classList.add('debuffed');
  if (card.enhancement) btn.classList.add(`enh-${card.enhancement}`);
  if (interactive && state.selectedUids.includes(card.uid)) btn.classList.add('selected');

  const r = rankLabel(card.rank);
  const sym = SUIT_SYMBOL[card.suit];
  const enhHtml = card.enhancement ? `<span class="card-enh-tag">${ENH_LABEL[card.enhancement]}</span>` : '';
  const kbdHtml = keyIndex >= 0 ? `<span class="card-key-hint">${keyIndex + 1}</span>` : '';

  btn.innerHTML = `
    <div class="card-corner"><span class="card-rank">${r}</span><span class="card-suit-sm">${sym}</span></div>
    <div class="card-center-pip">${sym}</div>
    ${enhHtml}
    ${kbdHtml}
    <div class="card-corner bottom"><span class="card-rank">${r}</span><span class="card-suit-sm">${sym}</span></div>
  `;

  if (interactive) {
    btn.addEventListener('pointerenter', () => {
      if (!dragSelect.active) audio.playHover();
    });
    // Keyboard accessibility (Enter/Space on focused card); mouse selection is handled via pointerdown/move drag
    btn.addEventListener('click', (ev) => {
      if (ev.detail !== 0 || isAnimating) return;
      const wasSelected = state.selectedUids.includes(card.uid);
      dispatch({ type: 'toggleCard', uid: card.uid });
      audio.playSelect(!wasSelected, state.selectedUids.length);
    });
  }
  return btn;
}

function showPopoverForJoker(joker, anchorEl) {
  activePopoverJokerUid = joker.uid;
  const idx = state.jokers.findIndex(j => j.uid === joker.uid);
  const edText = joker.edition ? `<div style="font-size:11px;color:#fde047;font-weight:800;">版本特效：${EDITION_LABEL[joker.edition]}</div>` : '';
  el.jokerPopover.innerHTML = `
    <div style="display:flex;justify-content:space-between;align-items:center;">
      <strong style="font-size:15px;color:#fde68a;">${joker.name}</strong>
      <span style="font-size:11px;color:#94a3b8;">${joker.rarity}</span>
    </div>
    ${edText}
    <div style="font-size:12px;color:#e2e8f0;line-height:1.45;">${formatRichDesc(joker.desc)}</div>
    <div class="popover-actions">
      <button type="button" class="tool-btn" id="pop-left" ${idx <= 0 ? 'disabled' : ''}>← 左移</button>
      <button type="button" class="tool-btn" id="pop-right" ${idx >= state.jokers.length - 1 ? 'disabled' : ''}>右移 →</button>
      <button type="button" class="tool-btn danger-btn" id="pop-sell">卖 $${joker.sellValue}</button>
    </div>
  `;
  const rect = anchorEl.getBoundingClientRect();
  el.jokerPopover.style.left = `${Math.min(window.innerWidth - 260, Math.max(12, rect.left))}px`;
  el.jokerPopover.style.top = `${Math.min(window.innerHeight - 180, rect.bottom + 8)}px`;
  el.jokerPopover.classList.remove('hidden');

  document.getElementById('pop-left')?.addEventListener('click', () => {
    audio.playReorderSnap(-0.15);
    dispatch({ type: 'moveJoker', uid: joker.uid, dir: -1 });
    hidePopover();
  });
  document.getElementById('pop-right')?.addEventListener('click', () => {
    audio.playReorderSnap(0.15);
    dispatch({ type: 'moveJoker', uid: joker.uid, dir: 1 });
    hidePopover();
  });
  document.getElementById('pop-sell')?.addEventListener('click', () => {
    audio.playCoin();
    dispatch({ type: 'sellJoker', uid: joker.uid });
    hidePopover();
  });
}

function hidePopover() {
  activePopoverJokerUid = null;
  el.jokerPopover.classList.add('hidden');
}

function renderJokers() {
  el.jokerCount.textContent = String(state.jokers.length);
  el.jokerRack.innerHTML = '';

  for (const joker of state.jokers) {
    const card = document.createElement('button');
    card.type = 'button';
    const edClass = joker.edition ? ` ed-${joker.edition}` : '';
    card.className = 'joker-card' + edClass + (joker.disabled ? ' disabled' : '');
    card.dataset.jokerUid = String(joker.uid);
    card.title = `${joker.name}：${joker.desc}`;

    const artUrl = joker.art ? jokerArtMap[joker.art] : '';
    const artHtml = artUrl
      ? `<div class="joker-art-bg" style="background-image:url('${artUrl}')"></div><div class="joker-art-scrim"></div>`
      : `<div class="joker-art-bg" style="background:radial-gradient(circle at 50% 35%, ${joker.accent}55, #14121d 85%)"></div><div class="joker-emblem">${renderItemSvg({ itemType: 'joker', id: joker.id, accent: joker.accent })}</div>`;

    card.innerHTML = `
      ${artHtml}
      <span class="joker-badge" style="border-color:${joker.accent}">${getDynamicJokerBadge(joker)}</span>
      <span class="joker-name">${joker.name}</span>
    `;

    card.addEventListener('click', (ev) => {
      ev.stopPropagation();
      if (activePopoverJokerUid === joker.uid) hidePopover();
      else showPopoverForJoker(joker, card);
    });

    el.jokerRack.appendChild(card);
  }

  for (let i = state.jokers.length; i < 5; i++) {
    const slot = document.createElement('div');
    slot.className = 'joker-slot-empty';
    slot.textContent = '空槽';
    el.jokerRack.appendChild(slot);
  }
}

function renderSidebar() {
  const isBoss = state.blindIndex === 2;
  const stakeDef = getStakeDef(state.stake);
  el.blindTag.textContent = `底注 ${state.ante} · ${state.blindName}`;
  el.blindTag.classList.toggle('boss', isBoss);
  el.blindEmblem.classList.toggle('boss', isBoss);
  el.blindEmblem.textContent = isBoss ? '💀' : state.blindIndex === 1 ? '♦' : '♠';
  el.stakePillHud.textContent = stakeDef.short;
  el.stakePillHud.style.color = stakeDef.color;
  el.blindReward.textContent = state.blindReward > 0 ? `奖励 $${state.blindReward}` : '无基础赏金';
  el.targetScore.textContent = formatNum(state.blindTarget);

  if (state.boss) {
    el.bossBanner.textContent = `Boss 效果：${state.boss.desc}`;
    el.bossBanner.classList.remove('hidden');
  } else {
    el.bossBanner.classList.add('hidden');
  }

  if (!isAnimating) {
    el.roundScore.textContent = formatNum(state.roundScore);
    const pct = Math.min(100, (state.roundScore / Math.max(1, state.blindTarget)) * 100);
    el.progressFill.style.width = `${pct.toFixed(1)}%`;
  }

  el.handsLeft.textContent = String(state.handsLeft);
  el.discardsLeft.textContent = String(state.discardsLeft);
  el.moneyVal.textContent = `$${state.money}`;
  el.anteVal.textContent = state.endless ? `${state.ante} ∞` : `${state.ante}/${state.maxAnte}`;

  if (!isAnimating) {
    vfx.setFire(0);
    audio.setFireIntensity(0);
    el.handTotalBanner.classList.remove('warn');
    const selected = state.hand.filter(c => state.selectedUids.includes(c.uid));
    if (selected.length > 0 && state.screen === 'blind') {
      const hasSplash = state.jokers.some(j => j.id === 'splash_joker' && !j.disabled);
      const ev = evaluatePokerHand(selected, state.handLevels, hasSplash);
      const isFlint = state.boss && state.boss.id === 'the_flint';
      const showChips = isFlint ? Math.max(1, Math.floor(ev.baseChips / 2)) : ev.baseChips;
      const showMult = isFlint ? Math.max(1, Math.floor(ev.baseMult / 2)) : ev.baseMult;
      el.previewHandName.textContent = ev.name;
      el.previewHandLevel.textContent = `Lv.${ev.level}`;
      el.chipsVal.textContent = formatNum(showChips);
      el.multVal.textContent = formatNum(showMult);
      if (state.boss && state.boss.id === 'the_psychic' && selected.length !== 5) {
        el.handTotalBanner.textContent = `通灵盲注警告：必须选满 5 张牌 (当前 ${selected.length}/5)`;
        el.handTotalBanner.classList.add('warn');
      } else {
        el.handTotalBanner.textContent = `已选 ${selected.length}/5 张 · 基础 ${formatNum(showChips * showMult)} + 加成`;
      }
    } else {
      el.previewHandName.textContent = state.screen === 'blind' ? '选择 1–5 张牌' : state.screen === 'shop' ? '小丑商店' : '回合结算';
      el.previewHandLevel.textContent = 'Lv.-';
      el.chipsVal.textContent = '0';
      el.multVal.textContent = '0';
      el.handTotalBanner.textContent = state.screen === 'blind' ? '点击或拖动滑选 1–5 张牌实时预览' : '平衡筹码、+倍率与 ×倍率连携';
    }
  }
}

function renderHand(customCards = null) {
  const inBlind = (state.screen === 'blind' && !state.result) || customCards !== null;
  el.handArea.classList.toggle('hidden', !inBlind);
  if (!inBlind) return;

  const cardsToShow = customCards || state.hand;
  el.handCardsRow.innerHTML = '';
  cardsToShow.forEach((card, i) => {
    el.handCardsRow.appendChild(buildPlayingCardEl(card, i, customCards === null));
  });

  const selCount = state.selectedUids.length;
  el.btnPlay.disabled = isAnimating || selCount === 0 || state.handsLeft <= 0;
  el.btnDiscard.disabled = isAnimating || selCount === 0 || state.discardsLeft <= 0;
  el.btnSortRank.classList.toggle('active', state.sortMode === 'rank');
  el.btnSortSuit.classList.toggle('active', state.sortMode === 'suit');
  el.btnClearSel.classList.toggle('hidden', selCount === 0 || isAnimating);
}

function rarityClass(rarity, itemType) {
  if (itemType === 'planet') return 'r-planet';
  if (itemType === 'tarot') return 'r-tarot';
  if (rarity === '罕见') return 'r-uncommon';
  if (rarity === '稀有') return 'r-rare';
  return 'r-common';
}

function renderCenterStage() {
  el.playZone.classList.toggle('hidden', state.screen !== 'blind');
  el.cashoutPanel.classList.toggle('hidden', state.screen !== 'cashout');
  el.shopPanel.classList.toggle('hidden', state.screen !== 'shop');
  el.blindSelectPanel.classList.toggle('hidden', state.screen !== 'blind_select');

  if (state.screen === 'blind' && !isAnimating) {
    el.playedCardsRow.innerHTML = `<div class="play-hint-pill" id="play-hint-pill">点击或按住左键滑动批量选牌（最多 5 张），右键一键取消</div>`;
  }

  if (state.screen === 'cashout' && state.cashoutInfo) {
    const c = state.cashoutInfo;
    el.cashoutTitle.textContent = `${c.blindName} 已击败！`;
    el.cashoutRows.innerHTML = `
      <div class="cashout-line"><span>盲注赏金</span><span>+$${c.blindReward}</span></div>
      <div class="cashout-line"><span>剩余出牌奖励 (${c.handsBonus} 次)</span><span>+$${c.handsBonus}</span></div>
      <div class="cashout-line"><span>存款利息 (每 $5 获 $1，上限 $5)</span><span>+$${c.interest}</span></div>
      ${c.goldBonus > 0 ? `<div class="cashout-line"><span>手牌黄金卡奖励</span><span>+$${c.goldBonus}</span></div>` : ''}
      <div class="cashout-line total"><span>本关总计收入</span><span>+$${c.totalEarn}</span></div>
    `;
  }

  if (state.screen === 'shop') {
    el.btnReroll.textContent = `↻ 刷新 $${state.rerollCost}`;
    el.btnReroll.disabled = state.money < state.rerollCost;
    el.shopGrid.innerHTML = '';

    for (const item of state.shopItems) {
      const slot = document.createElement('div');
      slot.className = 'shop-slot' + (item.sold ? ' sold' : '');
      const artUrl = item.art ? jokerArtMap[item.art] : '';
      const cleanName = item.name.replace(/\s*\[[^\]]+\]$/, '');
      const edClass = item.edition ? ` ed-${item.edition}` : '';
      const kindClass = ` kind-${item.itemType}`;
      const edBadge = item.edition ? `<span class="ed-pill">${EDITION_LABEL[item.edition]}</span>` : '';
      const fullSlots = item.itemType === 'joker' && state.jokers.length >= 5;
      const canAfford = state.money >= item.cost && !item.sold && !fullSlots;

      const visualHtml = artUrl
        ? `<div class="shop-card-art" style="background-image:url('${artUrl}')"></div><div class="shop-card-scrim"></div>`
        : `<div class="shop-card-art" style="background:radial-gradient(circle at 50% 38%, ${item.accent}44, transparent 76%)"></div><div class="shop-svg-emblem">${renderItemSvg(item)}</div>`;

      slot.innerHTML = `
        <div class="shop-price-tag">$${item.cost}</div>
        <div class="shop-card-face${kindClass}${edClass}">
          ${visualHtml}
          <div class="shop-card-inner-frame"></div>
          <div class="shop-card-top-badges">
            <span class="rarity-pill ${rarityClass(item.rarity, item.itemType)}">${item.rarity}</span>
            ${edBadge}
          </div>
          <div class="shop-card-title-bar">${cleanName}</div>
        </div>
        <div class="shop-card-meta">
          <div class="shop-item-desc">${formatRichDesc(item.desc)}</div>
          <button type="button" class="buy-btn" ${canAfford ? '' : 'disabled'}>
            ${item.sold ? '已售出' : fullSlots ? '槽位已满' : `购买 $${item.cost}`}
          </button>
        </div>
      `;

      slot.querySelector('.buy-btn')?.addEventListener('click', () => {
        if (!canAfford) return;
        audio.playCoin();
        const r = slot.getBoundingClientRect();
        vfx.burst(r.left + r.width / 2, r.top + r.height / 2, '#fbbf24', 20);
        dispatch({ type: 'buyShop', uid: item.uid });
      });

      el.shopGrid.appendChild(slot);
    }
  }

  if (state.screen === 'blind_select') {
    const stakeDef = getStakeDef(state.stake);
    el.blindSelectHeading.textContent = `底注 ${state.ante}/${state.maxAnte} · ${stakeDef.name}`;
    el.blindsRow.innerHTML = '';
    const boss = getBossForAnte(state.ante);
    const defs = [
      { idx: 0, title: '小盲注', target: getBlindTarget(state.ante, 0, null, state.stake, state.anteScale), reward: getBlindReward(0, state.stake), desc: '1× 底注基数 · 可跳过换取标签奖励' },
      { idx: 1, title: '大盲注', target: getBlindTarget(state.ante, 1, null, state.stake, state.anteScale), reward: getBlindReward(1, state.stake), desc: '1.5× 底注基数 · 检验小丑成型速度' },
      { idx: 2, title: boss.name, target: getBlindTarget(state.ante, 2, boss, state.stake, state.anteScale), reward: getBlindReward(2, state.stake), desc: `Boss 限制：${boss.desc}` },
    ];

    for (const d of defs) {
      const card = document.createElement('div');
      const isCur = d.idx === state.blindIndex;
      const isPast = d.idx < state.blindIndex;
      card.className = 'blind-choice' + (isCur ? ' current' : '') + (isPast ? ' cleared' : '');
      card.innerHTML = `
        <div style="display:flex;justify-content:space-between;align-items:center;">
          <strong style="font-size:17px;color:${d.idx === 2 ? '#fca5a5' : '#fde68a'}">${d.title}</strong>
          <span style="font-size:12px;color:#fbbf24;font-weight:800;">${d.reward > 0 ? `赏金 $${d.reward}` : '无赏金'}</span>
        </div>
        <div style="font-size:24px;font-weight:900;color:#fff;">目标 ${formatNum(d.target)}</div>
        <div style="font-size:12px;color:#cbd5e1;line-height:1.4;flex:1;">${d.desc}</div>
        ${isCur ? `<button type="button" class="primary-cta" id="btn-enter-blind">迎战此盲注</button>` : `<div style="font-size:12px;color:#94a3b8;font-weight:800;">${isPast ? '已通过' : '等待解锁'}</div>`}
        ${isCur && d.idx < 2 ? `<button type="button" class="skip-btn" id="btn-skip-blind">跳过获取 ${state.skipTag.icon} ${state.skipTag.name}</button>` : ''}
      `;
      el.blindsRow.appendChild(card);
    }

    document.getElementById('btn-enter-blind')?.addEventListener('click', () => {
      audio.playDeal();
      dispatch({ type: 'enterBlind' });
    });
    document.getElementById('btn-skip-blind')?.addEventListener('click', () => {
      audio.playCoin();
      dispatch({ type: 'skipBlind' });
    });
  }
}

function renderEndOverlay() {
  if (!state.result) {
    el.endOverlay.classList.add('hidden');
    return;
  }
  const win = state.result === 'win';
  const stakeDef = getStakeDef(state.stake);
  el.endBadge.textContent = win ? `${stakeDef.short}制霸!` : '牌局终结';
  el.endTitle.textContent = win ? '小丑之王!' : '筹码耗尽';
  el.endSubtitle.textContent = win
    ? `你在【${stakeDef.name}】攻克全部 8 轮底注 Boss，以极致连携统治牌桌！`
    : `止步于【${stakeDef.short}】底注 ${state.ante}/${state.maxAnte} · ${state.blindName}（目标 ${formatNum(state.blindTarget)} 分）`;
  el.endStats.innerHTML = `
    <div class="end-stat-box"><div class="tiny-label">最高单手</div><div style="font-size:20px;font-weight:900;color:#fde047;">${formatNum(state.bestHandScore)}</div></div>
    <div class="end-stat-box"><div class="tiny-label">通关盲注</div><div style="font-size:20px;font-weight:900;color:#38bdf8;">${state.blindsCleared}</div></div>
    <div class="end-stat-box"><div class="tiny-label">累计出牌</div><div style="font-size:20px;font-weight:900;color:#fb7185;">${state.totalHandsPlayed}</div></div>
  `;
  el.btnEndless.classList.toggle('hidden', !win);
  el.endOverlay.classList.remove('hidden');
}

function renderHandInfoTable() {
  el.handTable.innerHTML = '';
  for (const h of HAND_DEFS) {
    const lv = state.handLevels[h.id] || 1;
    const chips = h.baseChips + (lv - 1) * h.levelChips;
    const mult = h.baseMult + (lv - 1) * h.levelMult;
    const plays = state.handPlays[h.id] || 0;
    const row = document.createElement('div');
    row.className = 'hand-row';
    row.innerHTML = `
      <div>${h.name} <span style="color:#94a3b8;font-size:11px;">Lv.${lv} (${plays}次)</span></div>
      <div style="color:#60a5fa;">${chips} 筹码</div>
      <div style="color:#fb7185;">× ${mult} 倍率</div>
    `;
    el.handTable.appendChild(row);
  }
}

function renderAll() {
  audio.setBossMode(!!state.boss);
  renderSidebar();
  renderJokers();
  renderCenterStage();
  renderHand();
  renderEndOverlay();
  deckViewer.update(state);
}

async function sleep(ms) {
  return new Promise(resolve => setTimeout(resolve, Math.max(20, Math.round(ms / animSpeed))));
}

async function playHandAnimated() {
  if (isAnimating || state.screen !== 'blind' || state.selectedUids.length === 0 || state.handsLeft <= 0) return;
  isAnimating = true;
  endDragSelect();
  hidePopover();

  const prevRoundScore = state.roundScore;
  const playedSnapshot = state.hand.filter(c => state.selectedUids.includes(c.uid));
  const remainingSnapshot = state.hand.filter(c => !state.selectedUids.includes(c.uid));

  state = applyAction(state, state.selfId, { type: 'play' }, { tick: state.tick, now: 0 });
  const bd = state.lastBreakdown;

  renderHand(remainingSnapshot);
  el.handsLeft.textContent = String(state.handsLeft);
  el.playZone.classList.remove('hidden');
  el.cashoutPanel.classList.add('hidden');
  el.playedCardsRow.innerHTML = '';
  const cardElMap = new Map();
  for (const c of playedSnapshot) {
    const node = buildPlayingCardEl(c, -1, false);
    el.playedCardsRow.appendChild(node);
    cardElMap.set(c.uid, node);
  }

  audio.playPlayLaunch(playedSnapshot.length);
  await sleep(150);

  let stepIdx = 0;
  for (const step of bd.steps) {
    if (step.kind === 'base') {
      el.previewHandName.textContent = step.handName;
      el.previewHandLevel.textContent = `Lv.${step.level}`;
      el.chipsVal.textContent = formatNum(step.chips);
      el.multVal.textContent = formatNum(step.mult);
      el.handTotalBanner.textContent = bd.invalidPsychic ? '通灵盲注：未出满 5 张牌，得分 0！' : `${bd.evalResult.name} 连锁计分中...`;
      await sleep(150);
    } else if (step.kind === 'card_chips' || step.kind === 'card_enhance' || step.kind === 'card_debuff') {
      const cardNode = cardElMap.get(step.cardUid);
      if (cardNode) cardNode.classList.add('scoring');
      el.chipsVal.textContent = formatNum(step.chips);
      el.multVal.textContent = formatNum(step.mult);
      const fireLv = Math.min(1, (step.chips * step.mult) / Math.max(1, state.blindTarget));
      if (fireLv >= 0.45) {
        vfx.setFire(fireLv);
        audio.setFireIntensity(fireLv);
      }

      if (step.tone === 'chips') {
        audio.playChipStep(stepIdx++);
        vfx.pulseBox(el.chipsBox, 'chips');
        vfx.pop(cardNode, step.deltaText, 'chips', { speedMult: animSpeed });
      } else if (step.tone === 'mult') {
        audio.playMultStep(stepIdx++);
        vfx.pulseBox(el.multBox, 'mult');
        vfx.pop(cardNode, step.deltaText, 'mult', { speedMult: animSpeed });
      } else if (step.tone === 'xmult') {
        audio.playXMult(stepIdx++, step.xMult || 2);
        vfx.pulseBox(el.multBox, 'xmult');
        vfx.pop(cardNode, step.deltaText, 'xmult', { speedMult: animSpeed });
        vfx.shake('medium');
      } else {
        vfx.pop(cardNode, step.deltaText, 'debuff', { speedMult: animSpeed });
      }
      await sleep(190);
      if (cardNode) cardNode.classList.remove('scoring');
    } else if (step.kind === 'joker') {
      const jokerNode = el.jokerRack.querySelector(`[data-joker-uid="${step.jokerUid}"]`);
      if (jokerNode) jokerNode.classList.add('triggering');
      el.chipsVal.textContent = formatNum(step.chips);
      el.multVal.textContent = formatNum(step.mult);
      const fireLv = Math.min(1, (step.chips * step.mult) / Math.max(1, state.blindTarget));
      if (fireLv >= 0.45) {
        vfx.setFire(fireLv);
        audio.setFireIntensity(fireLv);
      }

      if (step.tone === 'chips') {
        audio.playChipStep(stepIdx++);
        vfx.pulseBox(el.chipsBox, 'chips');
        vfx.pop(jokerNode, step.deltaText, 'chips', { speedMult: animSpeed });
      } else if (step.tone === 'mult') {
        audio.playMultStep(stepIdx++);
        vfx.pulseBox(el.multBox, 'mult');
        vfx.pop(jokerNode, step.deltaText, 'mult', { speedMult: animSpeed });
      } else {
        audio.playXMult(stepIdx++, step.xMult || 2);
        vfx.pulseBox(el.multBox, 'xmult');
        vfx.pop(jokerNode, step.deltaText, 'xmult', { speedMult: animSpeed });
        vfx.shake('medium');
      }
      if (jokerNode) {
        const jr = jokerNode.getBoundingClientRect();
        vfx.burst(jr.left + jr.width / 2, jr.top + jr.height / 2, step.tone === 'chips' ? '#38bdf8' : '#fbbf24', 14);
      }
      await sleep(220);
      if (jokerNode) jokerNode.classList.remove('triggering');
    } else if (step.kind === 'hand_steel') {
      el.multVal.textContent = formatNum(step.mult);
      audio.playXMult(stepIdx++, 1.5);
      vfx.pulseBox(el.multBox, 'xmult');
      vfx.pop(el.multBox, step.deltaText, 'xmult', { speedMult: animSpeed });
      await sleep(190);
    } else if (step.kind === 'total') {
      // Glass shatter FX if any glass card broke
      if (bd.brokenCardUids && bd.brokenCardUids.length > 0) {
        for (const buid of bd.brokenCardUids) {
          const bNode = cardElMap.get(buid);
          if (bNode) {
            vfx.shatterCard(bNode);
            vfx.pop(bNode, '玻璃碎裂!', 'shatter');
          }
        }
        audio.playGlassShatter();
      }

      const overkill = step.handScore >= state.blindTarget;
      const big = step.handScore >= state.blindTarget * 0.55;
      el.handTotalBanner.textContent = `本手得分 +${formatNum(step.handScore)}！`;
      const newRoundScore = prevRoundScore + step.handScore;
      const pct = Math.min(100, (newRoundScore / Math.max(1, state.blindTarget)) * 100);
      el.progressFill.style.width = `${pct.toFixed(1)}%`;

      audio.playScoreSlam(big, overkill);
      vfx.shake(overkill ? 'heavy' : big ? 'medium' : 'light');
      const pr = el.playedCardsRow.getBoundingClientRect();
      vfx.burst(pr.left + pr.width / 2, pr.top + pr.height / 2, overkill ? '#38bdf8' : big ? '#fde047' : '#60a5fa', overkill ? 40 : big ? 28 : 16, { ring: big });
      await vfx.rollNumber(el.roundScore, prevRoundScore, newRoundScore, Math.round(380 / animSpeed), (p) => audio.playOdometerTick(p));
      await sleep(200);
    }
  }

  vfx.setFire(0);
  audio.setFireIntensity(0);

  if (state.result === 'win') {
    audio.playWin();
    vfx.burst(viewW * 0.5, viewH * 0.45, '#fde047', 48, { ring: true });
  } else if (state.result === 'loss') {
    audio.playLoss();
  } else if (state.screen === 'cashout') {
    audio.playBlindBeat();
  }

  isAnimating = false;
  renderAll();
}

function dispatch(action) {
  state = applyAction(state, state.selfId, action, { tick: state.tick, now: 0 });
  renderAll();
}

// ===== Event Wiring =====
el.stakeSelector.querySelectorAll('.stake-chip').forEach(btn => {
  btn.addEventListener('click', () => {
    selectedStake = btn.dataset.stake || 'white';
    el.stakeSelector.querySelectorAll('.stake-chip').forEach(b => b.classList.toggle('active', b === btn));
    const def = getStakeDef(selectedStake);
    el.stakeDesc.textContent = def.desc;
    state = setup({ tick: 0, now: 0 }, ['player-1'], { stake: selectedStake });
    audio.playSelect(true);
    renderAll();
  });
});

document.getElementById('start').addEventListener('click', () => {
  audio.unlock();
  audio.playDeal();
  hasStarted = true;
  el.titleOverlay.classList.add('hidden');
  renderAll();
});

el.btnPlay.addEventListener('click', () => {
  audio.unlock();
  playHandAnimated();
});

el.btnDiscard.addEventListener('click', () => {
  if (isAnimating) return;
  audio.playDiscard(state.selectedUids.length);
  dispatch({ type: 'discard' });
});

el.btnSortRank.addEventListener('click', () => {
  audio.playSelect(true);
  dispatch({ type: 'sort', mode: 'rank' });
});

el.btnSortSuit.addEventListener('click', () => {
  audio.playSelect(true);
  dispatch({ type: 'sort', mode: 'suit' });
});

el.btnClearSel.addEventListener('click', () => {
  if (isAnimating || state.selectedUids.length === 0) return;
  const prev = state.selectedUids.length;
  dispatch({ type: 'clearSelection' });
  audio.playClearWave(prev);
});

document.getElementById('btn-cashout').addEventListener('click', () => {
  audio.playCoin();
  dispatch({ type: 'cashOut' });
});

el.btnReroll.addEventListener('click', () => {
  audio.playDeal();
  dispatch({ type: 'reroll' });
});

document.getElementById('btn-next-round').addEventListener('click', () => {
  audio.playSelect(true);
  dispatch({ type: 'leaveShop' });
});

document.getElementById('btn-run-info').addEventListener('click', () => {
  renderHandInfoTable();
  audio.playModal(true);
  el.infoOverlay.classList.remove('hidden');
});

document.getElementById('btn-close-info').addEventListener('click', () => {
  audio.playModal(false);
  el.infoOverlay.classList.add('hidden');
});

el.btnMute.addEventListener('click', () => {
  audio.unlock();
  const m = audio.toggleMute();
  el.btnMute.textContent = m ? '音效: 关' : '音效: 开';
});

document.getElementById('btn-new-run').addEventListener('click', () => {
  if (isAnimating) return;
  audio.playDeal();
  hasStarted = false;
  state = setup({ tick: 0, now: 0 }, ['player-1'], { stake: selectedStake });
  el.titleOverlay.classList.remove('hidden');
  renderAll();
});

document.getElementById('btn-restart-end').addEventListener('click', () => {
  audio.playDeal();
  dispatch({ type: 'restart', stake: selectedStake });
});

el.btnEndless.addEventListener('click', () => {
  audio.playWin();
  dispatch({ type: 'continueEndless' });
});

document.addEventListener('click', (ev) => {
  if (activePopoverJokerUid !== null && !el.jokerPopover.contains(ev.target)) {
    hidePopover();
  }
});

window.addEventListener('keydown', (ev) => {
  if (!hasStarted) {
    if (ev.key === 'Enter' || ev.key === ' ') {
      ev.preventDefault();
      document.getElementById('start').click();
    }
    return;
  }
  if (ev.key === 'Escape') {
    el.infoOverlay.classList.add('hidden');
    hidePopover();
    return;
  }
  if (deckViewer.isOpen()) return;
  if (ev.key === 'h' || ev.key === 'H') {
    if (el.infoOverlay.classList.contains('hidden')) {
      renderHandInfoTable();
      audio.playModal(true);
      el.infoOverlay.classList.remove('hidden');
    } else {
      audio.playModal(false);
      el.infoOverlay.classList.add('hidden');
    }
    return;
  }
  if (ev.key === 'm' || ev.key === 'M') {
    el.btnMute.click();
    return;
  }
  if (isAnimating || state.result || state.screen !== 'blind') return;

  if (ev.key >= '1' && ev.key <= '8') {
    const idx = Number(ev.key) - 1;
    if (state.hand[idx]) {
      const uid = state.hand[idx].uid;
      const was = state.selectedUids.includes(uid);
      dispatch({ type: 'toggleCard', uid });
      audio.playSelect(!was, state.selectedUids.length);
    }
  } else if (ev.key === ' ' || ev.key === 'Enter') {
    ev.preventDefault();
    if (state.selectedUids.length > 0 && state.handsLeft > 0) playHandAnimated();
  } else if (ev.key === 'd' || ev.key === 'D') {
    if (state.selectedUids.length > 0 && state.discardsLeft > 0) {
      audio.playDiscard(state.selectedUids.length);
      dispatch({ type: 'discard' });
    }
  } else if (ev.key === 'r' || ev.key === 'R') {
    dispatch({ type: 'sort', mode: 'rank' });
  } else if (ev.key === 's' || ev.key === 'S') {
    dispatch({ type: 'sort', mode: 'suit' });
  }
});

// ===== Mandatory OpenGame Harness (window.__omGame) =====
window.__omGame = {
  getState() {
    return {
      selfId: state.selfId,
      players: state.players,
      phase: !hasStarted ? 'lobby' : (state.result || 'playing'),
      result: state.result,
      stake: state.stake,
      screen: state.screen,
      ante: state.ante,
      maxAnte: state.maxAnte,
      blindIndex: state.blindIndex,
      roundScore: state.roundScore,
      blindTarget: state.blindTarget,
      handsLeft: state.handsLeft,
      discardsLeft: state.discardsLeft,
      money: state.money,
      handCount: state.hand.length,
      selectedCount: state.selectedUids.length,
      jokerCount: state.jokers.length,
    };
  },
  getStats() {
    return {
      fps: Math.round(fpsEstimate),
      drawCalls: 2,
      triangles: 0,
      entities: state.hand.length + state.jokers.length,
      tick: state.tick,
    };
  },
  sendAction(action) {
    if (!action || typeof action !== 'object') return;
    if (action.type === 'start') {
      hasStarted = true;
      el.titleOverlay.classList.add('hidden');
      renderAll();
      return;
    }
    if (action.type === 'openShopPreview') {
      state.roundScore = state.blindTarget;
      state.cashoutInfo = { blindName: state.blindName, blindReward: 3, handsBonus: 2, interest: 0, goldBonus: 0, totalEarn: 5 };
      state.screen = 'cashout';
      dispatch({ type: 'cashOut' });
      return;
    }
    if (action.type === 'playInstant') {
      dispatch({ type: 'play' });
      return;
    }
    if (action.type === 'selectTop') {
      const uids = state.hand.slice(0, Math.min(action.count || 5, state.hand.length)).map(c => c.uid);
      dispatch({ type: 'setSelection', uids });
      return;
    }
    dispatch(action);
  },
  tuning: {
    get() {
      return { ...tuningConfig };
    },
    set(next) {
      if (!next || typeof next !== 'object') return;
      Object.assign(tuningConfig, next);
      if (Number.isFinite(tuningConfig.animSpeed)) animSpeed = tuningConfig.animSpeed;
      dispatch({
        type: 'applyTuning',
        startingHands: tuningConfig.startingHands,
        startingDiscards: tuningConfig.startingDiscards,
        anteScale: tuningConfig.anteScale,
      });
    },
  },
  runSelfTests() {
    const lv = {};
    for (const h of HAND_DEFS) lv[h.id] = 1;
    const mk = (r, s, uid) => ({ rank: r, suit: s, uid, enhancement: null });

    const sf = evaluatePokerHand([mk(10, 'hearts', 1), mk(11, 'hearts', 2), mk(12, 'hearts', 3), mk(13, 'hearts', 4), mk(14, 'hearts', 5)], lv);
    const wheel = evaluatePokerHand([mk(14, 'spades', 1), mk(2, 'hearts', 2), mk(3, 'clubs', 3), mk(4, 'diamonds', 4), mk(5, 'spades', 5)], lv);
    const fh = evaluatePokerHand([mk(9, 'spades', 1), mk(9, 'hearts', 2), mk(9, 'clubs', 3), mk(4, 'diamonds', 4), mk(4, 'spades', 5)], lv);
    const pair = evaluatePokerHand([mk(14, 'spades', 1), mk(14, 'hearts', 2), mk(7, 'clubs', 3), mk(3, 'diamonds', 4)], lv, false);
    const s1 = setup({ tick: 0 }, ['player-1'], { stake: 'white' });
    const sGold = setup({ tick: 0 }, ['player-1'], { stake: 'gold' });

    const pokerHands = sf.id === 'straight_flush' && wheel.id === 'straight' && fh.id === 'full_house' && pair.scoringCards.length === 2;
    const authenticOpening = s1.jokers.length === 0 && s1.money === 4 && s1.maxAnte === 8 && sGold.discardsLeft === 2 && sGold.blindReward === 0;
    const stakeScaling = getBlindTarget(8, 2, null, 'white') === 100000
      && getBlindTarget(8, 2, null, 'green') === 200000
      && getBlindTarget(8, 2, null, 'gold') === 400000
      && getBlindTarget(5, 2, getBossForAnte(5), 'white') === 44000;

    return {
      ok: pokerHands && authenticOpening && stakeScaling && cardChipValue(14) === 11,
      pokerHands,
      authenticOpening,
      stakeScaling,
    };
  },
};

renderTitleFan();
renderAll();
