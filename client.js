// Joker's Gambit (小丑狂牌) — Fluid Renderer, 3D Tilt, Drag-Reorder, Consumables, 3-Zone Shop, Packs & Save
import {
  setup,
  applyAction,
  validateAction,
  evaluatePokerHand,
  cardChipValue,
  rankLabel,
  getBlindTarget,
  getBlindReward,
  getBossForAnte,
  getStakeDef,
  getHandPreview,
  isCardDebuffed,
  getPlayStyle,
  getInterest,
  getUnlockedHandDefs,
  canUseConsumable,
  serializeRunState,
  deserializeRunState,
  HAND_DEFS,
  JOKER_CATALOG,
  SEAL_DEFS,
  VOUCHER_CATALOG,
} from './logic.js';
import { renderVoucherArt } from './shop-art.js';
import { BalatroAudio } from './audio.js';
import { VfxEngine, formatNum } from './vfx.js';
import { initLobby, recordDailyScore } from './lobby.js';
import { DeckViewer, SKIN_FACE_ART } from './deck-viewer.js';

const SAVE_STORAGE_KEY = 'jokers_gambit_save_v2';
const DAILY_STORAGE_KEY = 'jokers_gambit_daily_v1';
const PROFILE_STORAGE_KEY = 'jokers_gambit_profile_v1';
const CARD_SKIN_STORAGE_KEY = 'jokers_gambit_card_skin_v1';

const CARD_SKINS = [
  {
    id: 'court',
    name: '月夜宫廷',
    short: '宫廷',
    sub: '鎏金木刻',
    icon: '♦',
    accent: '#e7ac52',
    glow: 'rgba(231, 172, 82, 0.32)',
    desc: '狐面、渡鸦、白猫与狮王',
    back: './assets/card-back.webp',
    preview: './assets/court-0.webp',
    faceArt: SKIN_FACE_ART.court,
  },
  {
    id: 'classic',
    name: '经典扑克',
    short: '经典',
    sub: '复古象牙金丝',
    icon: '♠',
    accent: '#fbbf24',
    glow: 'rgba(251, 191, 36, 0.38)',
    desc: '经典高对比四色牌面 · 皇家绯红牌背',
    back: './assets/card-back.webp',
    preview: './assets/card-back.webp',
    faceArt: null,
  },
  {
    id: 'dwarf_bunny',
    name: '侏儒兔套组',
    short: '侏儒兔',
    sub: '奶糖田园萌兔',
    icon: '🐰',
    accent: '#f59e0b',
    glow: 'rgba(245, 158, 11, 0.42)',
    desc: '骑士/玫瑰皇后/胡萝卜国王/星光王牌侏儒兔 · 暖金田园牌背',
    back: './assets/skin-bunny-back.webp',
    preview: './assets/skin-bunny-emblem.webp',
    faceArt: SKIN_FACE_ART.dwarf_bunny,
  },
  {
    id: 'ragdoll_cat',
    name: '布偶猫套组',
    short: '布偶猫',
    sub: '星月珍珠蓝眸',
    icon: '🐱',
    accent: '#38bdf8',
    glow: 'rgba(56, 189, 248, 0.42)',
    desc: '剑士王子/月光女皇/皇家国王/星月王牌布偶猫 · 蓝宝石丝绒牌背',
    back: './assets/skin-ragdoll-back.webp',
    preview: './assets/skin-ragdoll-emblem.webp',
    faceArt: SKIN_FACE_ART.ragdoll_cat,
  },
];

const CARD_SKIN_MAP = Object.fromEntries(CARD_SKINS.map(s => [s.id, s]));

function loadSavedCardSkin() {
  try {
    const id = localStorage.getItem(CARD_SKIN_STORAGE_KEY);
    if (Object.hasOwn(CARD_SKIN_MAP, id)) return id;
  } catch {
    // Use the default deck when storage is unavailable.
  }
  return 'court';
}

let activeCardSkin = loadSavedCardSkin();

function getCardSkinDef(id = activeCardSkin) {
  return CARD_SKIN_MAP[id] || CARD_SKINS[0];
}

function renderSkinWatermarkSvg(skinId) {
  if (skinId === 'dwarf_bunny') {
    return `<svg viewBox="0 0 80 80" fill="none">
      <ellipse cx="31" cy="24" rx="6" ry="15" transform="rotate(-10 31 24)" fill="#b45309"/>
      <ellipse cx="49" cy="24" rx="6" ry="15" transform="rotate(10 49 24)" fill="#b45309"/>
      <circle cx="40" cy="48" r="17" fill="#b45309"/>
      <circle cx="24" cy="62" r="3" fill="#d97706"/>
      <circle cx="56" cy="62" r="3" fill="#d97706"/>
    </svg>`;
  }
  if (skinId === 'ragdoll_cat') {
    return `<svg viewBox="0 0 80 80" fill="none">
      <ellipse cx="40" cy="52" rx="14" ry="11" fill="#1d4ed8"/>
      <circle cx="24" cy="36" r="5.5" fill="#1d4ed8"/>
      <circle cx="34" cy="28" r="5.5" fill="#1d4ed8"/>
      <circle cx="46" cy="28" r="5.5" fill="#1d4ed8"/>
      <circle cx="56" cy="36" r="5.5" fill="#1d4ed8"/>
    </svg>`;
  }
  return '';
}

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
  lucky: '幸运',
};

const ENH_GUIDE = [
  { id: 'bonus', name: '奖励牌', badge: '+30筹', color: '#38bdf8', desc: '计分时额外提供 +30 筹码。' },
  { id: 'mult',  name: '倍率牌', badge: '+4倍',  color: '#fb7185', desc: '计分时额外提供 +4 倍率。' },
  { id: 'glass', name: '玻璃牌', badge: '×2倍',  color: '#7dd3fc', desc: '计分时 ×2 倍率，每次计分有 25% 概率碎裂销毁。' },
  { id: 'steel', name: '钢铁牌', badge: '留手×1.5', color: '#cbd5e1', desc: '留在手牌中未打出时，自动触发 ×1.5 倍率。' },
  { id: 'gold',  name: '黄金牌', badge: '留手+$3',  color: '#fbbf24', desc: '通关结算时留在手牌中，每张额外获得 +$3 金币。' },
  { id: 'lucky', name: '幸运牌', badge: '🍀幸运',   color: '#4ade80', desc: '计分时 1/5 概率 +20 倍率、1/15 概率 +$20 金币（独立判定）。' },
];

const SEAL_UI = {
  red:    { icon: '↻', name: '红蜡封', desc: '计分或留手触发时额外重触发 1 次' },
  blue:   { icon: '🪐', name: '蓝蜡封', desc: '回合获胜留在手中时生成 1 张对应牌型的星球牌' },
  gold:   { icon: '$', name: '金蜡封', desc: '计分触发时立即获得 +$3 金币' },
  purple: { icon: '★', name: '紫蜡封', desc: '被弃牌时生成 1 张随机塔罗牌（若有空槽）' },
};

const EDITION_LABEL = {
  foil: '箔片 +50筹',
  holo: '全息 +10倍',
  polychrome: '多彩 ×1.5',
};

const REDUCED_MOTION_MQ =
  typeof window !== 'undefined' && typeof window.matchMedia === 'function'
    ? window.matchMedia('(prefers-reduced-motion: reduce)')
    : null;

function prefersReducedMotion() {
  return !!(REDUCED_MOTION_MQ && REDUCED_MOTION_MQ.matches);
}

// ===== Progressive Non-Blocking Image Loader with Automatic Retry =====
const artCache = new Map();

function getJokerArtUrl(artKey) {
  if (!artKey) return null;
  if (artKey.startsWith('./') || artKey.startsWith('assets/')) return artKey;
  if (artKey.endsWith('.webp') || artKey.endsWith('.png')) return `./assets/${artKey}`;
  return `./assets/joker-${artKey}.webp`;
}

function getPackArtUrl(artKey) {
  if (!artKey) return null;
  if (artKey.startsWith('./') || artKey.startsWith('assets/')) return artKey;
  if (artKey.endsWith('.webp') || artKey.endsWith('.png')) return `./assets/${artKey}`;
  return `./assets/${artKey}.webp`;
}

function createProgressiveImg(src, alt, className, fallbackEl = null) {
  const img = document.createElement('img');
  img.className = className;
  img.alt = alt || '';
  img.decoding = 'async';
  img.draggable = false;

  let retries = 0;
  const maxRetries = 2;

  img.addEventListener('load', () => {
    artCache.set(src, true);
    img.style.opacity = '';
    if (fallbackEl) fallbackEl.style.display = 'none';
  });

  img.addEventListener('error', () => {
    if (retries < maxRetries) {
      retries += 1;
      const delay = retries === 1 ? 350 : 900;
      setTimeout(() => {
        if (!img.isConnected && retries > 1) return;
        const sep = src.includes('?') ? '&' : '?';
        img.src = `${src}${sep}r=${retries}`;
      }, delay);
    } else {
      img.style.display = 'none';
      if (fallbackEl) fallbackEl.style.display = '';
    }
  });

  if (!artCache.has(src)) {
    img.style.opacity = '0.01';
  }
  img.src = src;
  return img;
}

let backdropImg = null;
function loadBackdropProgressive() {
  const urls = ['./assets/backdrop.webp', './assets/backdrop.png'];
  let idx = 0;
  let retries = 0;
  const tryLoad = () => {
    const url = urls[idx];
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => { backdropImg = img; };
    img.onerror = () => {
      if (retries < 1) {
        retries += 1;
        setTimeout(tryLoad, 400);
      } else if (idx + 1 < urls.length) {
        idx += 1;
        retries = 0;
        tryLoad();
      }
    };
    img.src = url;
  };
  tryLoad();
}
loadBackdropProgressive();

// ===== Crisp Vector Emblems (Tarot / Planet / Fallback Joker) =====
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
    const tid = item.tarotId || item.id;
    if (tid === 'hermit') {
      return `<svg viewBox="0 0 80 80" fill="none">
        <path d="M40 10 L58 24 L54 62 L26 62 L22 24 Z" fill="#1e1b4b" stroke="#fbbf24" stroke-width="2.5"/>
        <path d="M40 20 C46 28 46 34 40 40 C34 34 34 28 40 20 Z" fill="#fde047"/>
        <rect x="35" y="42" width="10" height="16" rx="2" fill="#f8fafc" stroke="#94a3b8" stroke-width="1.5"/>
      </svg>`;
    }
    if (tid === 'empress') {
      return `<svg viewBox="0 0 80 80" fill="none">
        <path d="M16 54 L22 24 L34 38 L40 18 L46 38 L58 24 L64 54 Z" fill="#f43f5e" stroke="#fde047" stroke-width="3" stroke-linejoin="round"/>
        <rect x="16" y="54" width="48" height="9" rx="3" fill="#fbbf24" stroke="#78350f" stroke-width="2"/>
      </svg>`;
    }
    if (tid === 'hierophant') {
      return `<svg viewBox="0 0 80 80" fill="none">
        <polygon points="40,12 64,34 40,68 16,34" fill="#38bdf8" stroke="#e0f2fe" stroke-width="3" stroke-linejoin="round"/>
        <polygon points="40,12 52,34 40,68 28,34" fill="#0284c7" opacity="0.55"/>
      </svg>`;
    }
    if (tid === 'justice') {
      return `<svg viewBox="0 0 80 80" fill="none">
        <polygon points="40,10 62,40 40,70 18,40" fill="#bae6fd" fill-opacity="0.35" stroke="#e0f2fe" stroke-width="3"/>
        <polygon points="40,20 53,40 40,60 27,40" fill="#fff" fill-opacity="0.45"/>
        <line x1="25" y1="26" x2="55" y2="54" stroke="#38bdf8" stroke-width="2.5"/>
      </svg>`;
    }
    if (tid === 'death') {
      return `<svg viewBox="0 0 80 80" fill="none">
        <circle cx="40" cy="36" r="20" fill="#1e1b4b" stroke="#fb7185" stroke-width="3"/>
        <circle cx="33" cy="34" r="4" fill="#fef08a"/>
        <circle cx="47" cy="34" r="4" fill="#fef08a"/>
        <path d="M22 60 H58 M48 53 L58 60 L48 67" stroke="#fde047" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round"/>
      </svg>`;
    }
    if (tid === 'hanged_man') {
      return `<svg viewBox="0 0 80 80" fill="none">
        <path d="M22 18 H58 M40 18 V44" stroke="#fdba74" stroke-width="4" stroke-linecap="round"/>
        <circle cx="40" cy="52" r="14" fill="#7c2d12" stroke="#f97316" stroke-width="3"/>
        <path d="M33 45 L47 59 M47 45 L33 59" stroke="#fef08a" stroke-width="3" stroke-linecap="round"/>
      </svg>`;
    }
    if (tid === 'strength') {
      return `<svg viewBox="0 0 80 80" fill="none">
        <circle cx="40" cy="40" r="24" fill="#78350f" stroke="#fde047" stroke-width="3"/>
        <path d="M40 54 V24 M28 36 L40 24 L52 36" stroke="#fef08a" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>
      </svg>`;
    }
    if (tid === 'wheel_of_fortune') {
      return `<svg viewBox="0 0 80 80" fill="none">
        <circle cx="40" cy="40" r="24" fill="#3b0764" stroke="#fde047" stroke-width="3.5"/>
        <path d="M40 16 V64 M16 40 H64 M23 23 L57 57 M57 23 L23 57" stroke="#c084fc" stroke-width="2.5"/>
        <circle cx="40" cy="40" r="7" fill="#fde047"/>
      </svg>`;
    }
    if (item.kind === 'seal' || item.spectral) {
      const sealColor = accent;
      return `<svg viewBox="0 0 80 80" fill="none">
        <circle cx="40" cy="40" r="24" fill="${sealColor}" fill-opacity="0.28" stroke="${sealColor}" stroke-width="3.5"/>
        <circle cx="40" cy="40" r="15" fill="${sealColor}" stroke="#fffbeb" stroke-width="2.5"/>
        <circle cx="40" cy="40" r="5" fill="#fffbeb"/>
      </svg>`;
    }
    if (item.kind === 'suit') {
      const sym = SUIT_SYMBOL[item.targetSuit] || '✦';
      return `<svg viewBox="0 0 80 80" fill="none">
        <circle cx="40" cy="40" r="25" fill="${accent}" fill-opacity="0.24" stroke="${accent}" stroke-width="3"/>
        <text x="40" y="51" text-anchor="middle" fill="#fffbeb" font-size="34" font-weight="900">${sym}</text>
      </svg>`;
    }
    return `<svg viewBox="0 0 80 80" fill="none">
      <path d="M40 12 L62 22 V42 C62 56 51 64 40 70 C29 64 18 56 18 42 V22 Z" fill="#64748b" stroke="#e2e8f0" stroke-width="3"/>
      <path d="M40 20 V61 M26 36 H54" stroke="#fde047" stroke-width="3" stroke-linecap="round"/>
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
  return String(text || '')
    .replace(/(\+\d+\s*筹码)/g, '<span class="kw-chips">$1</span>')
    .replace(/(\+\d+\s*倍率)/g, '<span class="kw-mult">$1</span>')
    .replace(/(×\d+(?:\.\d+)?\s*倍?率?)/g, '<span class="kw-xmult">$1</span>')
    .replace(/(\+\d+(?:\.\d+)?×\s*倍率)/g, '<span class="kw-xmult">$1</span>')
    .replace(/(\+?\$[0-9]+)/g, '<span class="kw-money">$1</span>');
}

// ===== Persistent Profile & Auto-Save (localStorage) =====
function loadProfile() {
  try {
    const raw = localStorage.getItem(PROFILE_STORAGE_KEY);
    if (!raw) throw new Error('empty');
    const p = JSON.parse(raw);
    return {
      discoveredJokers: Array.isArray(p.discoveredJokers) ? p.discoveredJokers : [],
      bestHandScore: Number(p.bestHandScore) || 0,
      totalRuns: Number(p.totalRuns) || 0,
      totalWins: Number(p.totalWins) || 0,
      winsByStake: p.winsByStake && typeof p.winsByStake === 'object' ? p.winsByStake : {},
      unlockedSecrets: Array.isArray(p.unlockedSecrets) ? p.unlockedSecrets : [],
    };
  } catch {
    return {
      discoveredJokers: [],
      bestHandScore: 0,
      totalRuns: 0,
      totalWins: 0,
      winsByStake: {},
      unlockedSecrets: [],
    };
  }
}

let profile = loadProfile();

function saveProfile() {
  try {
    localStorage.setItem(PROFILE_STORAGE_KEY, JSON.stringify(profile));
  } catch {
    // Ignore storage quota errors
  }
}

function recordProfileFromState(st, isRunEnd = false) {
  let changed = false;
  for (const j of st.jokers || []) {
    if (j.id && !profile.discoveredJokers.includes(j.id)) {
      profile.discoveredJokers.push(j.id);
      changed = true;
    }
  }
  for (const it of st.shopItems || []) {
    if (it.itemType === 'joker' && it.defId && !profile.discoveredJokers.includes(it.defId)) {
      profile.discoveredJokers.push(it.defId);
      changed = true;
    }
  }
  if ((st.bestHandScore || 0) > profile.bestHandScore) {
    profile.bestHandScore = st.bestHandScore;
    changed = true;
  }
  for (const sh of st.unlockedSecretHands || []) {
    if (!profile.unlockedSecrets.includes(sh)) {
      profile.unlockedSecrets.push(sh);
      changed = true;
    }
  }
  if (isRunEnd) {
    profile.totalRuns += 1;
    if (st.result === 'win') {
      profile.totalWins += 1;
      profile.winsByStake[st.stake] = (profile.winsByStake[st.stake] || 0) + 1;
    }
    changed = true;
  }
  if (changed) saveProfile();
}

function saveRunToStorage(st) {
  if (!hasStarted || !st || st.result) return;
  try {
    const payload = serializeRunState(st);
    localStorage.setItem(st.dailyDate ? DAILY_STORAGE_KEY : SAVE_STORAGE_KEY, payload);
  } catch {
    // Ignore storage errors
  }
}

function loadSavedRun(daily = false) {
  try {
    const raw = localStorage.getItem(daily ? DAILY_STORAGE_KEY : SAVE_STORAGE_KEY);
    if (!raw) return null;
    const restored = deserializeRunState(raw);
    if (!restored || restored.result) return null;
    return restored;
  } catch {
    return null;
  }
}

function clearSavedRun() {
  try {
    localStorage.removeItem(state.dailyDate ? DAILY_STORAGE_KEY : SAVE_STORAGE_KEY);
  } catch {
    // Ignore
  }
}

// ===== True-Random Run Seed Generator (Keeps logic.js 100% deterministic for simulate) =====
let lastGeneratedSeed = 0;
function generateRandomSeed() {
  let seed = 0;
  for (let tries = 0; tries < 6; tries++) {
    if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
      const buf = new Uint32Array(1);
      crypto.getRandomValues(buf);
      seed = buf[0] >>> 0;
    } else {
      seed = ((Date.now() ^ Math.floor(Math.random() * 0xffffffff)) >>> 0);
    }
    if (seed !== 0 && seed !== lastGeneratedSeed) break;
  }
  if (seed === 0 || seed === lastGeneratedSeed) {
    seed = ((lastGeneratedSeed + 0x9e3779b9) >>> 0) || 1;
  }
  lastGeneratedSeed = seed;
  return seed;
}

function copySeedToClipboard(code, btnEl) {
  if (!code) return;
  const finish = () => {
    if (!btnEl) return;
    const prev = btnEl.textContent;
    btnEl.textContent = `✓ 已复制 ${code}`;
    setTimeout(() => { btnEl.textContent = prev; }, 1200);
  };
  if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
    navigator.clipboard.writeText(code).then(finish).catch(finish);
  } else {
    finish();
  }
}

// ===== Core State & Engine Instances =====
const audio = new BalatroAudio();
let state = setup({ tick: 0, now: 0 }, ['player-1'], { seed: generateRandomSeed() });
let hasStarted = false;
let isAnimating = false;
let skipScoring = false;
let activePopoverKey = null;
const SPEED_STEPS = [1, 2, 4];
const SPEED_STORAGE_KEY = 'jg_score_speed';
let animSpeed = 2;
let speedChosen = false;
try {
  const savedSpeed = Number(localStorage.getItem(SPEED_STORAGE_KEY));
  if (SPEED_STEPS.includes(savedSpeed)) {
    animSpeed = savedSpeed;
    speedChosen = true;
  }
} catch {
  // Use the default speed when storage is blocked.
}
let activeCollectionTab = 'jokers';
let lastProcessedEventId = 0;
let lastCashoutRenderKey = '';

// ===== Independent Celebration Queue (Decoupled from screen transitions) =====
const celebrationQueue = [];
let celebrationRunning = false;
let activeCelebrationDismiss = null;

let tuningConfig = {
  startingHands: 4,
  startingDiscards: 3,
  anteScale: 1.0,
  animSpeed,
};

fetch('./tuning.json')
  .then(r => (r.ok ? r.json() : null))
  .then(data => {
    if (data && data.params) {
      for (const [k, v] of Object.entries(data.params)) {
        if (v && Number.isFinite(v.value)) tuningConfig[k] = v.value;
      }
      if (!speedChosen) animSpeed = tuningConfig.animSpeed || 2;
      tuningConfig.animSpeed = animSpeed;
      syncSpeedButton();
    }
  })
  .catch(() => {});

// ===== DOM References =====
const el = {
  gameRoot: document.getElementById('game'),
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
  moneyCard: document.getElementById('money-card'),
  moneyVal: document.getElementById('money-val'),
  anteVal: document.getElementById('ante-val'),
  jokerCount: document.getElementById('joker-count'),
  jokerMax: document.getElementById('joker-max'),
  jokerRack: document.getElementById('joker-rack'),
  consumableCount: document.getElementById('consumable-count'),
  consumableMax: document.getElementById('consumable-max'),
  consumableHint: document.getElementById('consumable-hint'),
  consumableRack: document.getElementById('consumable-rack'),
  playZone: document.getElementById('play-zone'),
  playedCardsRow: document.getElementById('played-cards-row'),
  skipAnimPill: document.getElementById('skip-anim-pill'),
  floatingPopLayer: document.getElementById('floating-pop-layer'),
  cashoutPanel: document.getElementById('cashout-panel'),
  cashoutChipSeal: document.getElementById('cashout-chip-seal'),
  cashoutEyebrow: document.getElementById('cashout-eyebrow'),
  cashoutTitle: document.getElementById('cashout-title'),
  cashoutScoreStrip: document.getElementById('cashout-score-strip'),
  cashoutRows: document.getElementById('cashout-rows'),
  cashoutCtaAmount: document.getElementById('cashout-cta-amount'),
  btnCashout: document.getElementById('btn-cashout'),
  shopPanel: document.getElementById('shop-panel'),
  shopMobileTitle: document.getElementById('shop-mobile-title'),
  shopMobileMoney: document.getElementById('shop-mobile-money'),
  shopMobileRoster: document.getElementById('shop-mobile-roster'),
  btnShopMobileMute: document.getElementById('btn-shop-mobile-mute'),
  btnShopMobileHands: document.getElementById('btn-shop-mobile-hands'),
  btnShopMobileDeck: document.getElementById('btn-shop-mobile-deck'),
  marketInspector: document.getElementById('market-inspector'),
  shopDiscountPill: document.getElementById('shop-discount-pill'),
  shopGrid: document.getElementById('shop-grid'),
  shopVoucherSlot: document.getElementById('shop-voucher-slot'),
  shopPacksRow: document.getElementById('shop-packs-row'),
  btnReroll: document.getElementById('btn-reroll'),
  packPanel: document.getElementById('pack-panel'),
  packMobileRoster: document.getElementById('pack-mobile-roster'),
  mobileStageBackdrop: document.getElementById('mobile-stage-backdrop'),
  packBadge: document.getElementById('pack-badge'),
  packTitle: document.getElementById('pack-title'),
  packSub: document.getElementById('pack-sub'),
  packPicksBadge: document.getElementById('pack-picks-badge'),
  packChoicesRow: document.getElementById('pack-choices-row'),
  packHandWrap: document.getElementById('pack-hand-wrap'),
  packHandTitle: document.getElementById('pack-hand-title'),
  packReorderGroup: document.getElementById('pack-reorder-group'),
  btnPackSwap: document.getElementById('btn-pack-swap'),
  packHandSel: document.getElementById('pack-hand-sel'),
  packHandRow: document.getElementById('pack-hand-row'),
  btnSkipPack: document.getElementById('btn-skip-pack'),
  blindSelectPanel: document.getElementById('blind-select-panel'),
  blindSelectHeading: document.getElementById('blind-select-heading'),
  blindsRow: document.getElementById('blinds-row'),
  handArea: document.getElementById('hand-area'),
  handReorderBar: document.getElementById('hand-reorder-bar'),
  handDeathPreview: document.getElementById('hand-death-preview'),
  btnHandSwap: document.getElementById('btn-hand-swap'),
  handCardsRow: document.getElementById('hand-cards-row'),
  btnPlay: document.getElementById('btn-play'),
  btnDiscard: document.getElementById('btn-discard'),
  btnSortRank: document.getElementById('btn-sort-rank'),
  btnSortSuit: document.getElementById('btn-sort-suit'),
  btnClearSel: document.getElementById('btn-clear-sel'),
  deckPill: document.getElementById('deck-pill'),
  titleOverlay: document.getElementById('title-overlay'),
  skinSelector: document.getElementById('skin-selector'),
  btnContinueRun: document.getElementById('btn-continue-run'),
  continueMeta: document.getElementById('continue-meta'),
  titleRecordPill: document.getElementById('title-record-pill'),
  endOverlay: document.getElementById('end-overlay'),
  endBadge: document.getElementById('end-badge'),
  endTitle: document.getElementById('end-title'),
  endSubtitle: document.getElementById('end-subtitle'),
  endStats: document.getElementById('end-stats'),
  endSeedPill: document.getElementById('end-seed-pill'),
  btnEndless: document.getElementById('btn-endless'),
  infoOverlay: document.getElementById('info-overlay'),
  infoSeedPill: document.getElementById('info-seed-pill'),
  handTable: document.getElementById('hand-table'),
  handPreviewPanel: document.getElementById('hand-preview-panel'),
  collectionOverlay: document.getElementById('collection-overlay'),
  collectionProgress: document.getElementById('collection-progress'),
  collectionStats: document.getElementById('collection-stats'),
  collectionTabs: document.getElementById('collection-tabs'),
  collectionBody: document.getElementById('collection-body'),
  jokerPopover: document.getElementById('joker-popover'),
  skinPopover: document.getElementById('skin-popover'),
  iosFsOverlay: document.getElementById('ios-fs-overlay'),
  hoverTooltip: document.getElementById('hover-tooltip'),
  celebrationLayer: document.getElementById('celebration-layer'),
  btnMute: document.getElementById('btn-mute'),
  btnMuteTitle: document.getElementById('btn-mute-title'),
  btnSpeed: document.getElementById('btn-speed'),
  btnSkin: document.getElementById('btn-skin'),
  btnFullscreen: document.getElementById('btn-fullscreen'),
  btnFullscreenTitle: document.getElementById('btn-fullscreen-title'),
  btnMobileMenu: document.getElementById('btn-mobile-menu'),
  mobileMenuOverlay: document.getElementById('mobile-menu-overlay'),
  btnCloseMobileMenu: document.getElementById('btn-close-mobile-menu'),
  mmSpeed: document.getElementById('mm-speed'),
  mmMute: document.getElementById('mm-mute'),
  mmCollection: document.getElementById('mm-collection'),
  mmSkin: document.getElementById('mm-skin'),
  mmFullscreen: document.getElementById('mm-fullscreen'),
  mmNewRun: document.getElementById('mm-new-run'),
  dragDropZones: document.getElementById('drag-drop-zones'),
  dragGhost: document.getElementById('drag-ghost'),
};

// ===== Background Canvas, VfxEngine & DeckViewer =====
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
  getCardSkin: () => activeCardSkin,
  onModalToggle: (open) => audio.playModal(open),
});

let viewW = window.innerWidth;
let viewH = window.innerHeight;
const ambientMotes = Array.from({ length: 24 }, (_, i) => ({
  x: ((i * 137) % 100) / 100,
  y: ((i * 73) % 100) / 100,
  r: 1.2 + (i % 3) * 0.85,
  vx: (i % 2 === 0 ? 1 : -1) * (0.0035 + (i % 5) * 0.0014),
  vy: -(0.0045 + (i % 4) * 0.0018),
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
window.addEventListener('resize', resizeBgCanvas, { passive: true });
resizeBgCanvas();

let fpsEstimate = 60;
let lastFrameTs = performance.now();

function renderBgLoop(ts) {
  const dt = Math.min(0.05, Math.max(0.001, (ts - lastFrameTs) / 1000));
  lastFrameTs = ts;
  fpsEstimate = fpsEstimate * 0.92 + (1 / dt) * 0.08;

  if (!hasStarted) {
    requestAnimationFrame(renderBgLoop);
    return;
  }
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
    bgCtx.fillStyle = state.boss ? 'rgba(42, 8, 16, 0.44)' : 'rgba(5, 20, 15, 0.3)';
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

  if (!prefersReducedMotion()) {
    for (const m of ambientMotes) {
      m.x = (m.x + m.vx * dt + 1) % 1;
      m.y = (m.y + m.vy * dt + 1) % 1;
      bgCtx.fillStyle = m.hue;
      bgCtx.globalAlpha = 0.22;
      bgCtx.beginPath();
      bgCtx.arc(m.x * viewW, m.y * viewH, m.r, 0, Math.PI * 2);
      bgCtx.fill();
    }
    bgCtx.globalAlpha = 1;
  }
  requestAnimationFrame(renderBgLoop);
}
requestAnimationFrame(renderBgLoop);

// ===== GPU-Only 3D Card Tilt & Glare (Zero Forced Reflow on Move) =====
function attachTilt(node, maxTilt = 10) {
  if (!node || node.dataset.tiltBound) return;
  node.dataset.tiltBound = '1';
  node.classList.add('tilt-card');

  let cachedRect = null;
  let rafPending = false;
  let latestX = 0;
  let latestY = 0;

  node.addEventListener('pointerenter', (ev) => {
    if (prefersReducedMotion() || ev.pointerType === 'touch') return;
    cachedRect = node.getBoundingClientRect();
  });

  node.addEventListener('pointermove', (ev) => {
    if (prefersReducedMotion() || ev.pointerType === 'touch' || !cachedRect || cachedRect.width <= 0) return;
    latestX = ev.clientX;
    latestY = ev.clientY;
    if (rafPending) return;
    rafPending = true;
    requestAnimationFrame(() => {
      rafPending = false;
      if (!cachedRect) return;
      const px = Math.max(0, Math.min(1, (latestX - cachedRect.left) / cachedRect.width));
      const py = Math.max(0, Math.min(1, (latestY - cachedRect.top) / cachedRect.height));
      const ry = (px - 0.5) * maxTilt * 2;
      const rx = (0.5 - py) * maxTilt * 2;
      node.style.setProperty('--rx', `${rx.toFixed(1)}deg`);
      node.style.setProperty('--ry', `${ry.toFixed(1)}deg`);
      node.style.setProperty('--gx', `${(px * 100).toFixed(0)}%`);
      node.style.setProperty('--gy', `${(py * 100).toFixed(0)}%`);
      node.style.setProperty('--glare', '1');
    });
  });

  node.addEventListener('pointerleave', () => {
    cachedRect = null;
    node.style.setProperty('--rx', '0deg');
    node.style.setProperty('--ry', '0deg');
    node.style.setProperty('--glare', '0');
  });
}

// ===== Safe Viewport-Clamped Non-Occluding Hover Tooltip =====
function showHoverTooltip(anchorEl, html) {
  if (!anchorEl || !html || activePopoverKey !== null) return;
  el.hoverTooltip.innerHTML = html;
  el.hoverTooltip.classList.remove('hidden');

  const margin = 12;
  const ar = anchorEl.getBoundingClientRect();
  const tr = el.hoverTooltip.getBoundingClientRect();
  const vw = window.innerWidth;
  const vh = window.innerHeight;

  let left = ar.left + ar.width * 0.5 - tr.width * 0.5;
  left = Math.max(margin, Math.min(vw - tr.width - margin, left));

  // Prefer placing below top-rack items, above bottom-hand items; never overlap controls bar
  let top = ar.bottom + 8;
  if (top + tr.height > vh - 76) {
    top = ar.top - tr.height - 8;
  }
  top = Math.max(margin, Math.min(vh - tr.height - margin, top));

  el.hoverTooltip.style.left = `${Math.round(left)}px`;
  el.hoverTooltip.style.top = `${Math.round(top)}px`;
}

function hideHoverTooltip() {
  el.hoverTooltip.classList.add('hidden');
}

// ===== Unified Hand & Pack Pointer Controller (Batch Drag-Select + Selected-Card Drag-Reorder) =====
const dragSelect = {
  active: false,
  kind: 'batch_select', // 'batch_select' | 'selected_pending' | 'reorder'
  lastX: 0,
  lastY: 0,
  bounds: [],
  pointerId: null,
  containerEl: null,
  screenScope: 'blind',
  uid: null,
  fromIdx: -1,
  targetIdx: -1,
  startX: 0,
  startY: 0,
  dragEl: null,
};

function getActiveHandList() {
  if (state.screen === 'pack' && state.pack && Array.isArray(state.pack.hand)) {
    return state.pack.hand;
  }
  return state.hand || [];
}

function formatCardShort(card) {
  if (!card) return '';
  return `${SUIT_SYMBOL[card.suit] || ''}${rankLabel(card.rank)}`;
}

function clearHandDropIndicators(container) {
  if (!container) return;
  container.querySelectorAll('.drop-left, .drop-right').forEach(n => n.classList.remove('drop-left', 'drop-right'));
}

function computeReorderDropIndex(container, clientX, clientY, dragUid) {
  const allCards = Array.from(container.querySelectorAll('.playing-card'));
  const others = allCards.filter(n => Number(n.dataset.uid) !== dragUid);
  clearHandDropIndicators(container);
  if (others.length === 0) return 0;

  const rects = others.map(node => ({ node, r: node.getBoundingClientRect() }));
  const minTop = Math.min(...rects.map(x => x.r.top));
  const maxTop = Math.max(...rects.map(x => x.r.top));
  const isMultiRow = (maxTop - minTop) > 40;

  for (let i = 0; i < rects.length; i++) {
    const { node, r } = rects[i];
    const midX = r.left + r.width * 0.5;
    if (isMultiRow) {
      if (clientY < r.top - 6 || (clientY <= r.bottom + 6 && clientX < midX)) {
        node.classList.add('drop-left');
        return i;
      }
    } else if (clientX < midX) {
      node.classList.add('drop-left');
      return i;
    }
  }

  rects[rects.length - 1].node.classList.add('drop-right');
  return others.length;
}

// Sample across the full swipe between events. A quick touch can cross several cards in one frame.
function selectAlongSwipe(x, y) {
  const dx = x - dragSelect.lastX;
  const dy = y - dragSelect.lastY;
  const steps = Math.max(1, Math.ceil(Math.hypot(dx, dy) / 12));
  const selected = new Set(state.selectedUids);
  for (let i = 1; i <= steps && selected.size < 5; i++) {
    const px = dragSelect.lastX + dx * i / steps;
    const py = dragSelect.lastY + dy * i / steps;
    const card = dragSelect.bounds.find(({ rect }) =>
      px >= rect.left && px <= rect.right && py >= rect.top && py <= rect.bottom
    );
    if (card) selected.add(card.uid);
  }
  dragSelect.lastX = x;
  dragSelect.lastY = y;
  if (selected.size === state.selectedUids.length) return;
  dispatch({ type: 'setSelection', uids: [...selected] });
  audio.playSelect(true, selected.size);
}

function startCardPointerSession(ev, containerEl, screenScope) {
  if ((ev.pointerType !== 'touch' && ev.button !== 0) || !ev.isPrimary || isAnimating || state.result) return;
  if (state.screen !== screenScope) return;
  const cardBtn = ev.target.closest('.playing-card');
  const activeHand = getActiveHandList();

  dragSelect.active = true;
  dragSelect.lastX = ev.clientX;
  dragSelect.lastY = ev.clientY;
  dragSelect.pointerId = ev.pointerId;
  if (ev.isTrusted) containerEl.setPointerCapture(ev.pointerId);
  dragSelect.containerEl = containerEl;
  dragSelect.screenScope = screenScope;
  dragSelect.startX = ev.clientX;
  dragSelect.startY = ev.clientY;
  dragSelect.dragEl = null;
  dragSelect.uid = null;
  dragSelect.fromIdx = -1;
  dragSelect.targetIdx = -1;

  if (cardBtn && cardBtn.dataset.uid) {
    const uid = Number(cardBtn.dataset.uid);
    const wasSelected = state.selectedUids.includes(uid);

    // Selected cards in main hand (and ANY card in Arcana pack hand) support drag-to-reorder on move >= 8px, or click-toggle on release!
    if (wasSelected || screenScope === 'pack') {
      dragSelect.kind = 'selected_pending';
      dragSelect.uid = uid;
      dragSelect.fromIdx = activeHand.findIndex(c => c.uid === uid);
      dragSelect.targetIdx = dragSelect.fromIdx;
      dragSelect.dragEl = cardBtn;
      return;
    }
  }

  dragSelect.kind = 'batch_select';
  dragSelect.bounds = Array.from(containerEl.querySelectorAll('.playing-card'), node => ({
    uid: Number(node.dataset.uid),
    rect: node.getBoundingClientRect(),
  }));
  selectAlongSwipe(ev.clientX, ev.clientY);
}

el.handCardsRow.addEventListener('pointerdown', (ev) => startCardPointerSession(ev, el.handCardsRow, 'blind'));
el.packHandRow.addEventListener('pointerdown', (ev) => startCardPointerSession(ev, el.packHandRow, 'pack'));

window.addEventListener('pointermove', (ev) => {
  if (!dragSelect.active || ev.pointerId !== dragSelect.pointerId || isAnimating || state.result) return;
  if (state.screen !== dragSelect.screenScope) {
    endDragSelect(true);
    return;
  }

  if (dragSelect.kind === 'selected_pending') {
    const dx = ev.clientX - dragSelect.startX;
    const dy = ev.clientY - dragSelect.startY;
    if (Math.hypot(dx, dy) >= 8) {
      dragSelect.kind = 'reorder';
      if (dragSelect.dragEl) {
        dragSelect.dragEl.classList.add('is-reordering');
      }
    } else {
      return;
    }
  }

  if (dragSelect.kind === 'reorder') {
    const dx = ev.clientX - dragSelect.startX;
    const dy = Math.max(-44, Math.min(24, ev.clientY - dragSelect.startY));
    if (dragSelect.dragEl) {
      dragSelect.dragEl.style.transform = `translate3d(${dx.toFixed(1)}px, ${(dy - 26).toFixed(1)}px, 0) scale(1.07)`;
    }
    dragSelect.targetIdx = computeReorderDropIndex(dragSelect.containerEl, ev.clientX, ev.clientY, dragSelect.uid);
    return;
  }

  selectAlongSwipe(ev.clientX, ev.clientY);
});

function endDragSelect(cancelled = false) {
  if (!dragSelect.active) return;
  const kind = dragSelect.kind;
  const uid = dragSelect.uid;
  const fromIdx = dragSelect.fromIdx;
  const targetIdx = dragSelect.targetIdx;
  const dragEl = dragSelect.dragEl;
  const containerEl = dragSelect.containerEl;

  dragSelect.active = false;
  dragSelect.bounds = [];
  dragSelect.pointerId = null;
  dragSelect.dragEl = null;
  dragSelect.containerEl = null;
  dragSelect.uid = null;

  if (dragEl) {
    dragEl.classList.remove('is-reordering');
    dragEl.style.transform = '';
  }
  clearHandDropIndicators(containerEl);

  if (cancelled || isAnimating || state.result) return;

  if (kind === 'reorder' && Number.isFinite(uid)) {
    const activeHand = getActiveHandList();
    if (activeHand.length > 1 && targetIdx >= 0 && targetIdx !== fromIdx) {
      const clampedTo = Math.max(0, Math.min(activeHand.length - 1, targetIdx));
      audio.playReorderSnap(clampedTo < fromIdx ? -0.15 : 0.15);
      dispatch({ type: 'reorderHand', uid, toIndex: clampedTo });
    }
  } else if (kind === 'selected_pending' && Number.isFinite(uid)) {
    // Clean click without drag -> toggle selection!
    const wasSelected = state.selectedUids.includes(uid);
    dispatch({ type: 'toggleCard', uid });
    audio.playSelect(!wasSelected, state.selectedUids.length);
  }
}
window.addEventListener('pointerup', ev => {
  if (ev.pointerId === dragSelect.pointerId) endDragSelect();
});
window.addEventListener('pointercancel', ev => {
  if (ev.pointerId === dragSelect.pointerId) endDragSelect(true);
});
window.addEventListener('blur', () => endDragSelect(true));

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

function refreshTitleStatus() {
  el.titleRecordPill.textContent = `最佳单手  ${formatNum(profile.bestHandScore)}`;
  const saved = loadSavedRun();
  if (saved) {
    const sDef = getStakeDef(saved.stake);
    el.continueMeta.textContent = `${getPlayStyle(saved.playStyle).name} · ${sDef.short} · 底注 ${saved.ante}/${saved.maxAnte}`;
    el.btnContinueRun.classList.remove('hidden');
  } else {
    el.btnContinueRun.classList.add('hidden');
  }
}

// ===== Joker Dynamic Badge & Helpers =====
function getDynamicJokerBadge(joker) {
  if (joker.id === 'green_joker') return `+${joker.scaleMult ?? 0}倍`;
  if (joker.id === 'constellation') {
    const val = Number.isFinite(joker.scaleXMult) ? joker.scaleXMult : 1.0;
    return `×${val.toFixed(1)}`;
  }
  if (joker.id === 'yorick_discard') {
    const xm = Number.isFinite(joker.scaleXMult) ? joker.scaleXMult : 1;
    const prog = joker.discardProgress ?? 0;
    return `×${xm % 1 === 0 ? xm : xm.toFixed(1)} (${prog}/23)`;
  }
  if (joker.id === 'golden_bull') return `+${state.money * 2}筹`;
  if (joker.id === 'abstract_joker') return `+${state.jokers.length * 3}倍`;
  if (joker.id === 'cosmic_chips') {
    let ups = 0;
    for (const h of HAND_DEFS) ups += Math.max(0, (state.handLevels[h.id] || 1) - 1);
    return `+${ups * 15}筹`;
  }
  if (joker.id === 'ice_cream') return `+${joker.iceChips ?? 100}筹`;
  if (joker.id === 'popcorn') return `+${joker.popMult ?? 20}倍`;
  if (joker.id === 'banner') return `+${(state.discardsLeft || 0) * 30}筹`;
  if (joker.id === 'egg_joker') return `售价 $${joker.sellValue ?? 2}`;
  return joker.badge;
}

// ===== Card Skin Selector (Title + Hot-Switch In-Game Popover) =====
function applyCardSkin(skinId, { announce = false } = {}) {
  const def = getCardSkinDef(skinId);
  activeCardSkin = def.id;
  try {
    localStorage.setItem(CARD_SKIN_STORAGE_KEY, activeCardSkin);
  } catch {
    // Ignore storage errors
  }

  if (el.gameRoot) el.gameRoot.dataset.cardSkin = activeCardSkin;
  document.documentElement.style.setProperty('--deck-card-back', `url("${def.back}")`);

  if (el.btnSkin) {
    el.btnSkin.textContent = `${def.icon} ${def.short}`;
    el.btnSkin.classList.toggle('skin-themed', activeCardSkin !== 'classic');
  }
  if (el.mmSkin) {
    el.mmSkin.textContent = `${def.icon} 卡面: ${def.short}`;
  }

  renderTitleSkinSelector();
  if (!el.skinPopover.classList.contains('hidden')) {
    renderSkinPopoverContent();
  }
  if (el.infoOverlay && !el.infoOverlay.classList.contains('hidden')) {
    renderHandInfoTable(activeInfoHandId);
  }

  if (announce) {
    audio.playSkinSwitch(activeCardSkin);
    const targetRect = el.handArea && !el.handArea.classList.contains('hidden')
      ? el.handCardsRow.getBoundingClientRect()
      : { left: viewW * 0.5, top: viewH * 0.5, width: 0, height: 0 };
    vfx.burst(
      targetRect.left + targetRect.width * 0.5,
      targetRect.top + targetRect.height * 0.5,
      def.accent,
      24,
      { shapes: ['diamond', 'spark'], palette: [def.accent, '#ffffff', '#fde047'], ring: true, ringRadius: 96 }
    );
    vfx.pop(el.btnSkin || el.handCardsRow, `${def.icon} 已切换：${def.name}`, 'gold');
  }

  renderHand(null, state.screen === 'blind' && state.selectedUids.length ? getHandPreview(state) : null);
  if (state.screen === 'pack') renderPackOverlay();
  deckViewer.update(state);
}

function renderTitleSkinSelector() {
  if (!el.skinSelector) return;
  el.skinSelector.innerHTML = '';
  for (const s of CARD_SKINS) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'skin-chip' + (s.id === activeCardSkin ? ' active' : '');
    btn.dataset.skinId = s.id;
    btn.setAttribute('aria-pressed', String(activeCardSkin === s.id));
    btn.style.setProperty('--skin-accent', s.accent);
    btn.style.setProperty('--skin-glow', s.glow);

    const thumb = document.createElement('div');
    thumb.className = 'skin-chip-thumb';
    const fb = document.createElement('span');
    fb.textContent = s.icon;
    thumb.appendChild(fb);
    thumb.appendChild(createProgressiveImg(s.preview, s.name, '', fb));
    btn.appendChild(thumb);

    const txt = document.createElement('div');
    txt.className = 'skin-chip-text';
    txt.innerHTML = `<span class="skin-chip-name">${s.name}</span><span class="skin-chip-sub">${s.sub}</span>`;
    btn.appendChild(txt);

    btn.addEventListener('click', () => {
      audio.unlock();
      applyCardSkin(s.id, { announce: false });
      audio.playSkinSwitch(s.id);
    });

    el.skinSelector.appendChild(btn);
  }
}

function renderSkinPopoverContent() {
  el.skinPopover.innerHTML = `<div class="skin-pop-head"><span>🎨 切换扑克卡面套组</span><span style="font-size:10px;color:#94a3b8;">实时生效</span></div>`;
  for (const s of CARD_SKINS) {
    const isAct = s.id === activeCardSkin;
    const item = document.createElement('button');
    item.type = 'button';
    item.className = 'skin-pop-item' + (isAct ? ' active' : '');
    item.dataset.skinId = s.id;
    item.style.setProperty('--skin-accent', s.accent);

    const fan = document.createElement('div');
    fan.className = 'skin-pop-fan';

    const backCard = document.createElement('div');
    backCard.className = 'skin-pop-card is-back';
    const bFb = document.createElement('span');
    bFb.textContent = s.icon;
    backCard.appendChild(bFb);
    backCard.appendChild(createProgressiveImg(s.back, '', '', bFb));
    fan.appendChild(backCard);

    const frontCard = document.createElement('div');
    frontCard.className = 'skin-pop-card is-front';
    const fFb = document.createElement('span');
    fFb.textContent = s.icon;
    frontCard.appendChild(fFb);
    frontCard.appendChild(createProgressiveImg(s.preview, s.name, '', fFb));
    fan.appendChild(frontCard);

    item.appendChild(fan);

    const info = document.createElement('div');
    info.style.minWidth = '0';
    info.innerHTML = `
      <div style="font-size:13px;font-weight:900;color:#fffbeb;">${s.icon} ${s.name}</div>
      <div style="font-size:10.5px;color:#94a3b8;line-height:1.3;">${s.sub}</div>
    `;
    item.appendChild(info);

    if (isAct) {
      const badge = document.createElement('span');
      badge.className = 'skin-pop-badge';
      badge.textContent = '使用中';
      item.appendChild(badge);
    }

    item.addEventListener('click', (ev) => {
      ev.stopPropagation();
      applyCardSkin(s.id, { announce: true });
      hideSkinPopover();
    });

    el.skinPopover.appendChild(item);
  }
}

function toggleSkinPopover() {
  if (!el.skinPopover.classList.contains('hidden')) {
    hideSkinPopover();
    return;
  }
  hidePopover();
  hideHoverTooltip();
  renderSkinPopoverContent();
  el.skinPopover.classList.remove('hidden');

  const margin = 12;
  const br = el.btnSkin.getBoundingClientRect();
  const pr = el.skinPopover.getBoundingClientRect();
  const left = Math.max(margin, Math.min(window.innerWidth - pr.width - margin, br.left));
  let top = br.top - pr.height - 10;
  if (top < margin) top = Math.min(window.innerHeight - pr.height - margin, br.bottom + 8);
  el.skinPopover.style.left = `${Math.round(left)}px`;
  el.skinPopover.style.top = `${Math.round(top)}px`;
  audio.playModal(true);
}

function hideSkinPopover() {
  el.skinPopover.classList.add('hidden');
}

function getCardVisualSig(card, keyIndex, isDebuffed) {
  return `${activeCardSkin}|${card.rank}|${card.suit}|${card.enhancement || ''}|${card.seal || ''}|${isDebuffed ? 1 : 0}|${keyIndex}`;
}

// Traditional pip rows. A center pip between the outer rows distinguishes 7/8 and 9/10.
function renderCourtPips(rank, symbol) {
  const positions = [];
  if (rank <= 3) {
    positions.push([50, 22], [50, 78]);
  } else {
    const rows = rank < 6 ? [17, 83] : rank < 9 ? [17, 50, 83] : [14, 38, 62, 86];
    for (const y of rows) positions.push([34, y], [66, y]);
  }
  if ([3, 5, 9].includes(rank)) positions.push([50, 50]);
  if (rank === 7 || rank === 8) positions.push([50, 33]);
  if (rank === 8) positions.push([50, 67]);
  if (rank === 10) positions.push([50, 26], [50, 74]);
  return positions.map(([x, y]) =>
    `<i style="left:${x}%;top:${y}%;rotate:${y > 50 ? 180 : 0}deg">${symbol}</i>`
  ).join('');
}

function populatePlayingCardContent(btn, card, keyIndex = -1) {
  const r = rankLabel(card.rank);
  const sym = SUIT_SYMBOL[card.suit];
  const skinDef = getCardSkinDef();
  const faceArtUrl = skinDef.faceArt && skinDef.faceArt[card.rank] ? skinDef.faceArt[card.rank] : null;
  const enhHtml = card.enhancement ? `<span class="card-enh-tag">${ENH_LABEL[card.enhancement] || card.enhancement}</span>` : '';
  const sealInfo = card.seal && SEAL_UI[card.seal] ? SEAL_UI[card.seal] : null;
  const sealHtml = sealInfo ? `<span class="card-seal seal-${card.seal}" title="${sealInfo.name}：${sealInfo.desc}">${sealInfo.icon}</span>` : '';
  const kbdHtml = keyIndex >= 0 ? `<span class="card-key-hint">${keyIndex + 1}</span>` : '';
  const wmSvg = !faceArtUrl ? renderSkinWatermarkSvg(activeCardSkin) : '';
  const wmHtml = wmSvg ? `<div class="card-skin-watermark" aria-hidden="true">${wmSvg}</div>` : '';

  btn.innerHTML = `
    <div class="card-glare"></div>
    ${wmHtml}
    <div class="card-corner"><span class="card-rank">${r}</span><span class="card-suit-sm">${sym}</span></div>
    <div class="card-center-pip">${sym}</div>
    ${activeCardSkin === 'court' && !faceArtUrl ? `<div class="court-pips" aria-hidden="true">${renderCourtPips(card.rank, sym)}</div>` : ''}
    ${enhHtml}
    ${sealHtml}
    ${kbdHtml}
    <div class="card-corner bottom"><span class="card-rank">${r}</span><span class="card-suit-sm">${sym}</span></div>
  `;

  if (faceArtUrl) {
    const pipEl = btn.querySelector('.card-center-pip');
    const wrap = document.createElement('div');
    wrap.className = 'card-face-art-wrap';
    const img = createProgressiveImg(faceArtUrl, `${skinDef.name} ${r}`, 'card-face-art-img', pipEl);
    wrap.appendChild(img);
    btn.insertBefore(wrap, btn.firstChild);
  }
}

function buildPlayingCardEl(card, keyIndex = -1, interactive = true) {
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.dataset.uid = String(card.uid);

  syncPlayingCardEl(btn, card, keyIndex, interactive);
  attachTilt(btn, interactive ? 9 : 6);

  if (interactive) {
    btn.addEventListener('pointerenter', () => {
      if (!dragSelect.active) audio.playHover();
    });
    btn.addEventListener('click', (ev) => {
      if (ev.detail !== 0 || isAnimating) return;
      const uid = Number(btn.dataset.uid);
      const wasSelected = state.selectedUids.includes(uid);
      dispatch({ type: 'toggleCard', uid });
      audio.playSelect(!wasSelected, state.selectedUids.length);
    });
  }
  return btn;
}

function syncPlayingCardEl(btn, card, keyIndex = -1, interactive = true) {
  const isDebuffed = isCardDebuffed(state, card);
  const selected = interactive && state.selectedUids.includes(card.uid);

  const classes = ['playing-card', 'tilt-card', `suit-${card.suit}`];
  const skinDef = getCardSkinDef();
  if (skinDef.faceArt && skinDef.faceArt[card.rank]) classes.push('has-face-art');
  if (isDebuffed) classes.push('debuffed');
  if (card.enhancement) classes.push(`enh-${card.enhancement}`);
  if (selected) classes.push('selected');
  if (btn.classList.contains('deal-in')) classes.push('deal-in');
  if (btn.classList.contains('tarot-flash')) classes.push('tarot-flash');
  btn.className = classes.join(' ');

  const sig = getCardVisualSig(card, keyIndex, isDebuffed);
  if (btn.dataset.sig !== sig) {
    btn.dataset.sig = sig;
    populatePlayingCardContent(btn, card, keyIndex);
  }
}

// ===== Popover Positioning (Clamped & Never Occludes Action Controls) =====
function positionPopover(anchorEl) {
  const rect = anchorEl.getBoundingClientRect();
  const pw = 256;
  const ph = el.jokerPopover.offsetHeight || 168;
  const margin = 12;
  const left = Math.max(margin, Math.min(window.innerWidth - pw - margin, rect.left + rect.width * 0.5 - pw * 0.5));
  let top = rect.bottom + 8;
  if (top + ph > window.innerHeight - 76) {
    top = Math.max(margin, rect.top - ph - 8);
  }
  el.jokerPopover.style.left = `${Math.round(left)}px`;
  el.jokerPopover.style.top = `${Math.round(top)}px`;
}

function showPopoverForJoker(joker, anchorEl) {
  hideHoverTooltip();
  activePopoverKey = `joker:${joker.uid}`;
  const edText = joker.edition ? `<div style="font-size:11px;color:#fde047;font-weight:800;">版本特效：${EDITION_LABEL[joker.edition]}</div>` : '';
  const extraProgress = joker.id === 'yorick_discard'
    ? `<div style="font-size:11px;color:#d8b4fe;font-weight:800;">当前成长：×${joker.scaleXMult ?? 1} · 弃牌进度 ${joker.discardProgress ?? 0}/23</div>`
    : joker.id === 'ice_cream'
      ? `<div style="font-size:11px;color:#7dd3fc;font-weight:800;">当前剩余：+${joker.iceChips ?? 100} 筹码（每次出牌 -5）</div>`
      : joker.id === 'popcorn'
        ? `<div style="font-size:11px;color:#fdba74;font-weight:800;">当前剩余：+${joker.popMult ?? 20} 倍率（每清盲注 -4）</div>`
        : joker.id === 'egg_joker'
          ? `<div style="font-size:11px;color:#fef08a;font-weight:800;">当前售价：$${joker.sellValue ?? 2}（每清盲注 +$3）</div>`
          : joker.id === 'banner'
            ? `<div style="font-size:11px;color:#93c5fd;font-weight:800;">当前加成：+${(state.discardsLeft || 0) * 30} 筹码</div>`
            : '';
  el.jokerPopover.innerHTML = `
    <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;">
      <strong style="font-size:15px;color:#fde68a;">${joker.name}</strong>
      <span style="font-size:11px;color:#94a3b8;">${joker.rarity}</span>
    </div>
    ${edText}
    ${extraProgress}
    <div style="font-size:12px;color:#e2e8f0;line-height:1.45;">${formatRichDesc(joker.desc)}</div>
    <div class="popover-minimal-footer">
      <span class="popover-drag-hint">左右拖拽换位 · 向下拖出出售</span>
      <button type="button" class="tool-btn danger-btn pop-sell-compact" id="pop-sell">出售 $${joker.sellValue}</button>
    </div>
  `;
  el.jokerPopover.classList.remove('hidden');
  positionPopover(anchorEl);

  document.getElementById('pop-sell')?.addEventListener('click', () => {
    sellJokerWithFeedback(joker, anchorEl);
    hidePopover();
  });
}

function sellJokerWithFeedback(joker, anchorEl) {
  audio.playCoin();
  const isMobileShop = state.screen === 'shop' && el.shopMobileMoney && el.shopMobileMoney.offsetParent !== null;
  const moneyTarget = isMobileShop ? el.shopMobileMoney : el.moneyCard;
  if (anchorEl) vfx.coinFlight(anchorEl, moneyTarget, 5);
  dispatch({ type: 'sellJoker', uid: joker.uid });
}

function sellConsumableWithFeedback(item, anchorEl) {
  audio.playCoin();
  const isMobileShop = state.screen === 'shop' && el.shopMobileMoney && el.shopMobileMoney.offsetParent !== null;
  const moneyTarget = isMobileShop ? el.shopMobileMoney : el.moneyCard;
  if (anchorEl) vfx.coinFlight(anchorEl, moneyTarget, 4);
  dispatch({ type: 'sellConsumable', uid: item.uid });
}

function showPopoverForConsumable(item, anchorEl) {
  hideHoverTooltip();
  activePopoverKey = `cons:${item.uid}`;
  const check = canUseConsumable(state, item.uid);
  const reasonHtml = !check.usable && check.reason
    ? `<div style="font-size:11px;color:#fca5a5;font-weight:800;">提示：${check.reason}</div>`
    : `<div style="font-size:11px;color:#86efac;font-weight:800;">✨ 条件已满足，可立即施放</div>`;

  el.jokerPopover.innerHTML = `
    <div style="display:flex;justify-content:space-between;align-items:center;">
      <strong style="font-size:14.5px;color:#e9d5ff;">${item.name}</strong>
      <span style="font-size:11px;color:#94a3b8;">${item.rarity}</span>
    </div>
    <div style="font-size:12px;color:#e2e8f0;line-height:1.45;">${formatRichDesc(item.desc)}</div>
    ${reasonHtml}
    <div class="popover-actions two-col">
      <button type="button" class="buy-btn" id="pop-use-cons" ${check.usable ? '' : 'disabled'}>✨ 使用</button>
      <button type="button" class="tool-btn danger-btn" id="pop-sell-cons">卖 $${item.sellValue}</button>
    </div>
  `;
  el.jokerPopover.classList.remove('hidden');
  positionPopover(anchorEl);

  document.getElementById('pop-use-cons')?.addEventListener('click', () => {
    triggerConsumableUse(item, anchorEl);
    hidePopover();
  });
  document.getElementById('pop-sell-cons')?.addEventListener('click', () => {
    sellConsumableWithFeedback(item, anchorEl);
    hidePopover();
  });
}

function hidePopover() {
  activePopoverKey = null;
  el.jokerPopover.classList.add('hidden');
}

function triggerConsumableUse(item, anchorEl) {
  if (isAnimating) return;
  const check = canUseConsumable(state, item.uid);
  if (!check.usable) {
    vfx.pop(anchorEl, check.reason || '当前不可使用', 'debuff');
    return;
  }
  const targetCardEls = state.selectedUids
    .map(uid => el.handCardsRow.querySelector(`[data-uid="${uid}"]`))
    .filter(Boolean);

  if (item.itemType !== 'planet') {
    audio.playTarotUse(item.kind === 'destroy' ? 'destroy' : 'enhance');
  }
  if (anchorEl) vfx.cardTransformFlash(anchorEl, item.accent || '#c084fc');
  for (const node of targetCardEls) {
    vfx.cardTransformFlash(node, item.accent || '#fde047');
  }

  const prevSelected = state.selectedUids.slice();
  dispatch({ type: 'useConsumable', uid: item.uid });

  // Pulse transformed cards that survived in hand
  for (const uid of prevSelected) {
    const survived = el.handCardsRow.querySelector(`[data-uid="${uid}"]`);
    if (survived) {
      survived.classList.remove('tarot-flash');
      void survived.offsetWidth;
      survived.classList.add('tarot-flash');
      setTimeout(() => survived.classList.remove('tarot-flash'), 450);
    }
  }
}

// ===== Unified Balatro Spatial Pointer Drag-and-Drop Engine (Mouse & Touch) =====
let inspectedProduct = null;
let inspectorPinned = false;
let lastSpatialDragEndAt = 0;

function closeMarketInspector() {
  if (!inspectedProduct) return;
  inspectedProduct.setAttribute('aria-expanded', 'false');
  inspectedProduct = null;
  inspectorPinned = false;
  el.marketInspector.classList.add('hidden');
  el.marketInspector.replaceChildren();
}

window.addEventListener('resize', closeMarketInspector);
document.addEventListener('pointerdown', ev => {
  if (inspectedProduct && !inspectedProduct.contains(ev.target) && !el.marketInspector.contains(ev.target)) {
    closeMarketInspector();
  }
}, true);

const spatialDrag = {
  active: false,
  promoted: false,
  pointerId: null,
  pointerType: 'mouse',
  isOffer: false,
  startX: 0,
  startY: 0,
  lastX: 0,
  origin: null,
  sourceEl: null,
  spec: null,
  zones: [],
  hoveredZone: null,
  reorderTargetIdx: -1,
};

function clearJokerRackIndicators() {
  el.jokerRack?.querySelectorAll('.drop-left, .drop-right').forEach(n => n.classList.remove('drop-left', 'drop-right'));
}

function renderSpatialDropZones(zones) {
  if (!el.dragDropZones) return;
  el.dragDropZones.innerHTML = '';
  for (const z of zones) {
    const div = document.createElement('div');
    div.className = `drop-zone ${z.cls || ''}${z.disabled ? ' is-disabled' : ''}`;
    div.dataset.zoneId = z.id;
    div.innerHTML = `<span class="dz-icon">${z.icon || ''}</span><span class="dz-label">${z.label}</span>${z.sub ? `<span class="dz-sub">${z.sub}</span>` : ''}`;
    el.dragDropZones.appendChild(div);
    z.el = div;
  }
  el.dragDropZones.classList.remove('hidden');
  el.dragDropZones.classList.add('active');
}

function promoteSpatialDrag() {
  const { sourceEl: src, spec, isOffer } = spatialDrag;
  spatialDrag.promoted = true;
  hidePopover();
  hideHoverTooltip();
  closeMarketInspector();
  spec.onDragStart?.();

  const ghostSrc = spec.ghostEl || src;
  const rect = ghostSrc.getBoundingClientRect();
  spatialDrag.origin = rect;
  el.dragDropZones?.classList.toggle('shop-drag', spec.kind.startsWith('shop_'));

  if (el.dragGhost) {
    el.dragGhost.classList.toggle('shop-drag', isOffer);
    el.dragGhost.innerHTML = '';
    const clone = ghostSrc.cloneNode(true);
    clone.classList.remove('dragging', 'is-drag-source', 'drop-left', 'drop-right');
    clone.style.width = `${Math.round(rect.width)}px`;
    clone.style.height = `${Math.round(rect.height)}px`;
    clone.style.margin = '0';
    clone.style.transform = 'none';
    el.dragGhost.appendChild(clone);
    el.dragGhost.style.width = `${Math.round(rect.width)}px`;
    el.dragGhost.style.height = `${Math.round(rect.height)}px`;
    el.dragGhost.classList.remove('hidden');
  }

  src.classList.add('is-drag-source');
  if (spec.zones?.length) {
    spatialDrag.zones = spec.zones.map(z => ({ ...z }));
    renderSpatialDropZones(spatialDrag.zones);
  }
  audio.playSelect(true);
}

function updateSpatialGhostPos(clientX, clientY, vx = 0) {
  if (!el.dragGhost || !spatialDrag.promoted) return;
  const { origin, isOffer, startX } = spatialDrag;
  const scale = isOffer ? Math.min(0.88, 112 / origin.height, 84 / origin.width) : 1.06;
  let x = clientX;
  let y = clientY;
  if (isOffer) {
    const halfWidth = origin.width * scale / 2;
    const halfHeight = origin.height * scale / 2;
    const target = spatialDrag.hoveredZone?.el;
    const side = startX < window.innerWidth / 2 ? -1 : 1;
    // Follow the finger until it enters a target. Leave that target's price unobscured.
    if (target) {
      const bounds = target.getBoundingClientRect();
      const middle = bounds.left + bounds.width / 2;
      const safeDistance = halfWidth + 48;
      const offset = bounds.width < 160 && bounds.left > window.innerWidth / 2 ? -1 : side;
      x = offset < 0 ? Math.min(x, middle - safeDistance) : Math.max(x, middle + safeDistance);
    }
    x = Math.max(halfWidth, Math.min(window.innerWidth - halfWidth, x));
    y = Math.max(halfHeight, Math.min(window.innerHeight - halfHeight, y - 32));
  }
  const tilt = prefersReducedMotion() ? 0 : Math.max(-12, Math.min(12, vx * 0.4));
  el.dragGhost.style.transform = `translate3d(${x - origin.width / 2}px, ${y - origin.height / 2}px, 0) scale(${scale}) rotate(${tilt}deg)`;
}

function updateSpatialHover(clientX, clientY, distance) {
  const { zones, isOffer, pointerType } = spatialDrag;
  const pad = isOffer ? 0 : 12;
  // An offer can start under a newly revealed target. Lifting it alone cannot buy it.
  const hitZone = isOffer && distance < 18 ? null : zones.find(z => {
    if (!z.el?.isConnected) return false;
    const r = z.el.getBoundingClientRect();
    return r.width > 0 && r.height > 0 && clientX >= r.left - pad && clientX <= r.right + pad
      && clientY >= r.top - pad && clientY <= r.bottom + pad;
  });
  if (hitZone !== spatialDrag.hoveredZone) {
    spatialDrag.hoveredZone?.el.classList.remove('is-over');
    spatialDrag.hoveredZone = hitZone;
    hitZone?.el.classList.add('is-over');
    if (hitZone && !hitZone.disabled) {
      audio.playHover();
      if (pointerType === 'touch' && !prefersReducedMotion()) navigator.vibrate?.(8);
    }
  }

  // Live horizontal reorder indicator when dragging a Joker inside #joker-rack
  if (spatialDrag.spec?.kind === 'joker' && spatialDrag.spec.canReorderInRack) {
    clearJokerRackIndicators();
    spatialDrag.reorderTargetIdx = -1;
    if (!hitZone && el.jokerRack) {
      const rackRect = el.jokerRack.getBoundingClientRect();
      if (clientY >= rackRect.top - 48 && clientY <= rackRect.bottom + 48) {
        const cards = Array.from(el.jokerRack.querySelectorAll('.joker-card')).filter(
          n => Number(n.dataset.jokerUid) !== spatialDrag.spec.uid
        );
        if (cards.length > 0) {
          let insertIdx = cards.length;
          for (let i = 0; i < cards.length; i++) {
            const cr = cards[i].getBoundingClientRect();
            if (clientX < cr.left + cr.width * 0.5) {
              insertIdx = i;
              break;
            }
          }
          spatialDrag.reorderTargetIdx = insertIdx;
          if (insertIdx < cards.length) cards[insertIdx].classList.add('drop-left');
          else cards[cards.length - 1].classList.add('drop-right');
        }
      }
    }
  }
}

function returnOfferGhost(origin) {
  const ghost = el.dragGhost;
  if (prefersReducedMotion() || !ghost?.animate || !ghost.firstElementChild) return;
  // A separate element can finish its return while the next card is picked up.
  const returning = ghost.cloneNode(false);
  returning.removeAttribute('id');
  returning.appendChild(ghost.firstElementChild);
  ghost.after(returning);
  const anim = returning.animate([
    { transform: ghost.style.transform, opacity: 1 },
    { transform: `translate3d(${origin.left}px, ${origin.top}px, 0)`, opacity: 0.2 },
  ], { duration: 160, easing: 'ease-out' });
  anim.onfinish = anim.oncancel = () => returning.remove();
}

function endSpatialDrag(ev, cancelled = false) {
  if (!spatialDrag.active) return;
  const { sourceEl: src, pointerId, spec, promoted, isOffer, origin } = spatialDrag;
  const distance = cancelled ? 0 : Math.hypot(ev.clientX - spatialDrag.startX, ev.clientY - spatialDrag.startY);
  const aborted = cancelled || !src.isConnected || isAnimating;
  // A pointerup can arrive at a new position without a corresponding pointermove.
  if (promoted && !aborted) updateSpatialHover(ev.clientX, ev.clientY, distance);
  const hitZone = aborted ? null : spatialDrag.hoveredZone;
  const reorderIdx = spatialDrag.reorderTargetIdx;

  spatialDrag.active = false;
  spatialDrag.promoted = false;
  spatialDrag.pointerId = null;
  spatialDrag.origin = null;
  spatialDrag.sourceEl = null;
  spatialDrag.spec = null;
  spatialDrag.zones = [];
  spatialDrag.hoveredZone = null;
  spatialDrag.reorderTargetIdx = -1;
  if (src.hasPointerCapture(pointerId)) src.releasePointerCapture(pointerId);

  if (!promoted) {
    if (!aborted && distance < (isOffer ? 9 : 8)) spec.onTap?.(ev);
    return;
  }

  lastSpatialDragEndAt = performance.now();
  if (isOffer && src.isConnected && (!hitZone || hitZone.disabled)) returnOfferGhost(origin);
  src.classList.remove('is-drag-source');
  clearJokerRackIndicators();
  if (el.dragGhost) {
    el.dragGhost.classList.remove('shop-drag');
    el.dragGhost.classList.add('hidden');
    el.dragGhost.innerHTML = '';
    el.dragGhost.style.transform = '';
  }
  if (el.dragDropZones) {
    el.dragDropZones.classList.remove('active', 'shop-drag', 'side-use');
    el.dragDropZones.classList.add('hidden');
    el.dragDropZones.innerHTML = '';
  }
  if (aborted) return;
  if (hitZone && !hitZone.disabled) {
    hitZone.onDrop?.();
  } else if (hitZone?.disabledMsg) {
    vfx.pop(src, hitZone.disabledMsg, 'debuff');
    audio.playModal(false);
  } else if (spec.kind === 'joker' && spec.canReorderInRack && reorderIdx >= 0) {
    const curIdx = state.jokers.findIndex(j => j.uid === spec.uid);
    if (curIdx >= 0 && curIdx !== reorderIdx) {
      audio.playReorderSnap(reorderIdx > curIdx ? 0.15 : -0.15);
      dispatch({ type: 'reorderJoker', uid: spec.uid, toIndex: reorderIdx });
    }
  }
}

window.addEventListener('touchmove', (ev) => {
  if (spatialDrag.promoted && ev.cancelable) ev.preventDefault();
}, { passive: false });

window.addEventListener('pointermove', (ev) => {
  if (!spatialDrag.active || ev.pointerId !== spatialDrag.pointerId) return;
  const dx = ev.clientX - spatialDrag.startX;
  const dy = ev.clientY - spatialDrag.startY;
  const dist = Math.hypot(dx, dy);
  const vx = ev.clientX - spatialDrag.lastX;
  spatialDrag.lastX = ev.clientX;

  if (!spatialDrag.sourceEl.isConnected) return endSpatialDrag(ev, true);
  if (!spatialDrag.promoted && dist >= (spatialDrag.isOffer ? 9 : 8)) promoteSpatialDrag();

  if (spatialDrag.promoted) {
    if (ev.cancelable) ev.preventDefault();
    updateSpatialHover(ev.clientX, ev.clientY, dist);
    updateSpatialGhostPos(ev.clientX, ev.clientY, vx);
  }
}, { passive: false });

window.addEventListener('pointerup', (ev) => {
  if (!spatialDrag.active || ev.pointerId !== spatialDrag.pointerId) return;
  endSpatialDrag(ev, false);
});

window.addEventListener('pointercancel', (ev) => {
  if (!spatialDrag.active || ev.pointerId !== spatialDrag.pointerId) return;
  endSpatialDrag(ev, true);
});

window.addEventListener('lostpointercapture', (ev) => {
  if (ev.pointerId === spatialDrag.pointerId) endSpatialDrag(ev, true);
});
window.addEventListener('blur', (ev) => endSpatialDrag(ev, true));
window.addEventListener('keydown', (ev) => {
  if (ev.key === 'Escape') endSpatialDrag(ev, true);
});

function attachSpatialDrag(sourceEl, getSpec) {
  sourceEl.addEventListener('dragstart', ev => ev.preventDefault());
  // Pointer taps are handled on release. Leave keyboard activation and explicit buttons alone.
  sourceEl.addEventListener('click', (ev) => {
    if (ev.detail === 0 || ev.target.closest('.buy-btn')) return;
    ev.preventDefault();
    ev.stopImmediatePropagation();
  }, true);
  sourceEl.addEventListener('pointerdown', (ev) => {
    if (isAnimating || spatialDrag.active || !ev.isPrimary || ev.button !== 0) return;
    if (ev.target && ev.target.closest('.buy-btn')) return; // let confirm button click directly
    const spec = getSpec();
    if (!spec) return;

    if (ev.isTrusted) sourceEl.setPointerCapture(ev.pointerId);
    spatialDrag.active = true;
    spatialDrag.isOffer = spec.kind.startsWith('shop_') || spec.kind === 'pack_pick';
    spatialDrag.pointerId = ev.pointerId;
    spatialDrag.pointerType = ev.pointerType || 'mouse';
    spatialDrag.startX = ev.clientX;
    spatialDrag.startY = ev.clientY;
    spatialDrag.lastX = ev.clientX;
    spatialDrag.sourceEl = sourceEl;
    spatialDrag.spec = spec;
  });
}

// ===== Joker Rack with DOM Reconciliation + Unified Pointer Drag (Reorder + Drop-to-Sell) =====
const jokerDomMap = new Map();

function buildJokerCardNode(joker) {
  const card = document.createElement('button');
  card.type = 'button';
  card.dataset.jokerUid = String(joker.uid);

  const artUrl = getJokerArtUrl(joker.art);
  const bgFallback = document.createElement('div');
  bgFallback.className = 'joker-art-bg';
  bgFallback.style.background = `radial-gradient(circle at 50% 35%, ${joker.accent}55, #14121d 85%)`;
  card.appendChild(bgFallback);

  const emblem = document.createElement('div');
  emblem.className = 'joker-emblem';
  emblem.innerHTML = renderItemSvg({ itemType: 'joker', id: joker.id, accent: joker.accent });
  card.appendChild(emblem);

  if (artUrl) {
    const img = createProgressiveImg(artUrl, joker.name, 'joker-art-img', emblem);
    card.appendChild(img);
    const scrim = document.createElement('div');
    scrim.className = 'joker-art-scrim';
    card.appendChild(scrim);
  }

  const glare = document.createElement('div');
  glare.className = 'card-glare';
  card.appendChild(glare);

  const badge = document.createElement('span');
  badge.className = 'joker-badge';
  badge.style.borderColor = joker.accent;
  card.appendChild(badge);

  const name = document.createElement('span');
  name.className = 'joker-name';
  name.textContent = joker.name;
  card.appendChild(name);

  attachTilt(card, 11);

  card.addEventListener('pointerenter', (ev) => {
    if (ev.pointerType === 'touch' || spatialDrag.promoted) return;
    audio.playHover();
    const live = state.jokers.find(j => j.uid === joker.uid);
    if (!live) return;
    const edLine = live.edition ? `<div style="color:#fde047;font-weight:800;">✦ ${EDITION_LABEL[live.edition]}</div>` : '';
    showHoverTooltip(card, `<strong>${live.name}</strong> ${edLine}<div>${formatRichDesc(live.desc)}</div><div style="color:#94a3b8;font-size:10.5px;">左右拖拽换位 · 向下拖出出售 $${live.sellValue}</div>`);
  });

  card.addEventListener('pointerleave', hideHoverTooltip);

  attachSpatialDrag(card, () => {
    const live = state.jokers.find(j => j.uid === joker.uid);
    if (!live) return null;
    return {
      kind: 'joker',
      uid: live.uid,
      canReorderInRack: true,
      zones: [
        {
          id: 'sell',
          cls: 'zone-sell',
          icon: '💰',
          label: `拖至此处出售 +$${live.sellValue}`,
          sub: '松手立即变现，拖回上方取消',
          onDrop: () => sellJokerWithFeedback(live, card),
        },
      ],
      onTap: (ev) => {
        if (ev) ev.stopPropagation();
        const cur = state.jokers.find(j => j.uid === joker.uid);
        if (!cur) return;
        if (activePopoverKey === `joker:${cur.uid}`) hidePopover();
        else showPopoverForJoker(cur, card);
      },
    };
  });

  // Keyboard activation fallback
  card.addEventListener('click', (ev) => {
    ev.stopPropagation();
    if (ev.detail !== 0) return; // pointer tap already handled by attachSpatialDrag
    const live = state.jokers.find(j => j.uid === joker.uid);
    if (!live) return;
    if (activePopoverKey === `joker:${live.uid}`) hidePopover();
    else showPopoverForJoker(live, card);
  });

  return card;
}

function renderJokers() {
  const maxJokers = state.maxJokers || 5;
  el.jokerCount.textContent = String(state.jokers.length);
  el.jokerMax.textContent = String(maxJokers);

  const liveUids = new Set(state.jokers.map(j => j.uid));
  for (const [uid, node] of jokerDomMap) {
    if (!liveUids.has(uid)) {
      node.remove();
      jokerDomMap.delete(uid);
    }
  }

  // Remove old empty slots cleanly
  el.jokerRack.querySelectorAll('.joker-slot-empty').forEach(s => s.remove());

  for (const joker of state.jokers) {
    let card = jokerDomMap.get(joker.uid);
    if (!card || card.dataset.artKey !== String(joker.art || '') || card.dataset.jokerId !== String(joker.id || '')) {
      if (card) card.remove();
      card = buildJokerCardNode(joker);
      card.dataset.artKey = String(joker.art || '');
      card.dataset.jokerId = String(joker.id || '');
      jokerDomMap.set(joker.uid, card);
    }
    const edClass = joker.edition ? ` ed-${joker.edition}` : '';
    const trig = card.classList.contains('triggering') ? ' triggering' : '';
    const retrig = card.classList.contains('retriggering') ? ' retriggering' : '';
    card.className = 'joker-card tilt-card' + edClass + (joker.disabled ? ' disabled' : '') + trig + retrig;
    const badgeEl = card.querySelector('.joker-badge');
    if (badgeEl) badgeEl.textContent = getDynamicJokerBadge(joker);
    el.jokerRack.appendChild(card);
  }

  for (let i = state.jokers.length; i < maxJokers; i++) {
    const slot = document.createElement('div');
    slot.className = 'joker-slot-empty';
    slot.setAttribute('aria-hidden', 'true');
    el.jokerRack.appendChild(slot);
  }
}

// ===== Top Right Consumables Rack =====
function renderConsumables() {
  const items = state.consumables || [];
  const maxCons = state.maxConsumables || 2;
  el.consumableCount.textContent = String(items.length);
  el.consumableMax.textContent = String(maxCons);

  let anyUsable = false;
  el.consumableRack.innerHTML = '';

  for (const item of items) {
    const check = canUseConsumable(state, item.uid);
    if (check.usable) anyUsable = true;

    const card = document.createElement('button');
    card.type = 'button';
    const kindCls = item.itemType === 'planet' ? ' kind-planet' : item.spectral ? ' kind-spectral' : '';
    card.className = `consumable-card tilt-card${kindCls}${check.usable ? ' usable-now' : ''}`;
    card.dataset.consUid = String(item.uid);

    const shortName = item.name.split('·')[0].trim();
    card.innerHTML = `
      <div class="card-glare"></div>
      <span class="consumable-use-tag">${check.usable ? '✨ 可用' : item.minTargets > 0 ? `选${item.minTargets}${item.maxTargets > item.minTargets ? `-${item.maxTargets}` : ''}张` : '待用'}</span>
      <div class="joker-emblem">${renderItemSvg(item)}</div>
      <span class="joker-name">${shortName}</span>
    `;

    attachTilt(card, 11);

    card.addEventListener('pointerenter', (ev) => {
      if (ev.pointerType === 'touch' || spatialDrag.promoted) return;
      audio.playHover();
      const statusTxt = check.usable
        ? '<div style="color:#fde047;font-weight:800;">✨ 向下拖至牌桌施放 · 右键/拖右下出售</div>'
        : `<div style="color:#fca5a5;">${check.reason || '当前不可使用'} · 拖至右下出售 $${item.sellValue}</div>`;
      showHoverTooltip(card, `<strong>${item.name}</strong><div>${formatRichDesc(item.desc)}</div>${statusTxt}`);
    });
    card.addEventListener('pointerleave', hideHoverTooltip);

    attachSpatialDrag(card, () => {
      const live = (state.consumables || []).find(c => c.uid === item.uid);
      if (!live) return null;
      const curCheck = canUseConsumable(state, live.uid);
      return {
        kind: 'consumable',
        uid: live.uid,
        zones: [
          {
            id: 'use',
            cls: 'zone-use',
            icon: curCheck.usable ? '✨' : '🚫',
            label: curCheck.usable ? '松手施放' : (curCheck.reason || '暂不可用'),
            sub: curCheck.usable ? live.name.split('·')[0].trim() : '先满足条件再施放',
            disabled: !curCheck.usable,
            disabledMsg: curCheck.reason || '当前不可使用',
            onDrop: () => triggerConsumableUse(live, card),
          },
          {
            id: 'sell',
            cls: 'zone-sell-corner',
            icon: '💰',
            label: `出售 +$${live.sellValue}`,
            onDrop: () => sellConsumableWithFeedback(live, card),
          },
        ],
        onTap: (ev) => {
          if (ev) ev.stopPropagation();
          if (isAnimating) return;
          if (activePopoverKey === `cons:${live.uid}`) hidePopover();
          else showPopoverForConsumable(live, card);
        },
      };
    });

    card.addEventListener('click', (ev) => {
      ev.stopPropagation();
      if (ev.detail !== 0 || isAnimating) return;
      if (activePopoverKey === `cons:${item.uid}`) hidePopover();
      else showPopoverForConsumable(item, card);
    });

    card.addEventListener('contextmenu', (ev) => {
      ev.preventDefault();
      ev.stopPropagation();
      showPopoverForConsumable(item, card);
    });

    el.consumableRack.appendChild(card);
  }

  for (let i = items.length; i < maxCons; i++) {
    const slot = document.createElement('div');
    slot.className = 'consumable-slot-empty';
    slot.setAttribute('aria-hidden', 'true');
    el.consumableRack.appendChild(slot);
  }

  if (el.consumableHint) {
    el.consumableHint.classList.toggle('ready', anyUsable);
    el.consumableHint.classList.toggle('hidden', !anyUsable);
    el.consumableHint.textContent = anyUsable ? '✨ 可施放' : '';
  }
}

// ===== Sidebar Render =====
function renderSidebar(preview) {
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
    const projected = Math.min(100, pct + (preview?.projectedScore || 0) / Math.max(1, state.blindTarget) * 100);
    el.progressFill.parentElement.style.setProperty('--projected', `${projected}%`);
  }

  el.handsLeft.textContent = String(state.handsLeft);
  el.discardsLeft.textContent = String(state.discardsLeft);
  el.moneyVal.textContent = `$${state.money}`;
  el.anteVal.textContent = state.endless ? `${state.ante} ∞` : `${state.ante}/${state.maxAnte}`;

  if (!isAnimating) {
    vfx.setFire(0);
    audio.setFireIntensity(0);
    el.handTotalBanner.classList.remove('warn');
    if (preview) {
      el.previewHandName.textContent = preview.handNameZh;
      el.previewHandLevel.textContent = `Lv.${preview.level}`;
      el.chipsVal.textContent = formatNum(preview.projectedChips);
      el.multVal.textContent = formatNum(preview.projectedMult);
      const scoringCount = state.hand.filter(card => preview.scoringUids.includes(card.uid) && !isCardDebuffed(state, card)).length;
      el.handTotalBanner.classList.toggle('warn', !preview.valid || preview.wipesMoney);
      el.handTotalBanner.textContent = preview.wipesMoney ? '公牛将清空金币'
        : !preview.valid ? '未满 5 张不计分'
        : `已选 ${state.selectedUids.length}/5 · 计分 ${scoringCount} 张`;
      el.handTotalBanner.classList.remove('hidden');
    } else {
      el.previewHandName.textContent =
        state.screen === 'blind' ? '选择手牌'
          : state.screen === 'shop' ? '小丑商店'
            : state.screen === 'pack' ? '补充包'
              : '盲注结算';
      el.previewHandLevel.textContent = 'Lv.-';
      el.chipsVal.textContent = '0';
      el.multVal.textContent = '0';
      el.handTotalBanner.textContent = '';
      el.handTotalBanner.classList.add('hidden');
    }
  }
}

// ===== Hand Render with DOM Reconciliation + Curved Fan Arc =====
const handDomMap = new Map();

function renderHand(customCards = null, preview = null) {
  const inBlind = (state.screen === 'blind' && !state.result) || customCards !== null;
  el.handArea.classList.toggle('hidden', !inBlind);
  if (!inBlind) return;

  const cardsToShow = customCards || state.hand;
  const interactive = customCards === null;
  const liveUids = new Set(cardsToShow.map(c => c.uid));

  for (const [uid, node] of handDomMap) {
    if (!liveUids.has(uid)) {
      node.remove();
      handDomMap.delete(uid);
    }
  }

  const total = cardsToShow.length;
  const mid = (total - 1) / 2;

  cardsToShow.forEach((card, i) => {
    let node = handDomMap.get(card.uid);
    const isNew = !node;
    if (isNew) {
      node = buildPlayingCardEl(card, interactive ? i : -1, interactive);
      if (!prefersReducedMotion()) {
        node.classList.add('deal-in');
        node.style.animationDelay = `${Math.min(i, 8) * 26}ms`;
        setTimeout(() => {
          node.classList.remove('deal-in');
          node.style.animationDelay = '';
        }, 360 + Math.min(i, 8) * 26);
      }
      handDomMap.set(card.uid, node);
    } else {
      syncPlayingCardEl(node, card, interactive ? i : -1, interactive);
    }

    // Subtle natural Balatro hand fan curve
    const offset = i - mid;
    const rot = total > 2 ? offset * 1.15 : 0;
    const arcY = total > 2 ? Math.abs(offset) * Math.abs(offset) * 1.15 : 0;
    node.style.setProperty('--fan-rot', `${rot.toFixed(2)}deg`);
    node.style.setProperty('--fan-y', `${arcY.toFixed(1)}px`);

    const counts = preview?.valid && preview.scoringUids.includes(card.uid) && !isCardDebuffed(state, card);
    node.classList.toggle('will-score', !!counts);
    node.setAttribute('aria-pressed', String(node.classList.contains('selected')));
    node.setAttribute('aria-label', formatCardShort(card) + (counts ? '，计分' : ''));
    el.handCardsRow.appendChild(node);
  });

  const selCount = state.selectedUids.length;
  el.btnPlay.disabled = isAnimating || selCount === 0 || state.handsLeft <= 0;
  el.btnDiscard.disabled = isAnimating || selCount === 0 || state.discardsLeft <= 0;
  el.btnSortRank.classList.toggle('active', state.sortMode === 'rank');
  el.btnSortSuit.classList.toggle('active', state.sortMode === 'suit');
  el.btnClearSel.classList.toggle('hidden', selCount === 0 || isAnimating);

  // Minimalist Hand Area: ONLY show Death left->right preview & swap pill when holding Death + 2 cards selected
  const hasDeathInSlot = (state.consumables || []).some(c => c.tarotId === 'death');
  const selIndices = state.hand
    .map((c, idx) => (state.selectedUids.includes(c.uid) ? idx : -1))
    .filter(idx => idx >= 0);
  const showDeathBar = interactive && !isAnimating && hasDeathInSlot && selCount === 2 && selIndices.length === 2;
  el.handReorderBar.classList.toggle('hidden', !showDeathBar);
  if (showDeathBar) {
    const leftCard = state.hand[selIndices[0]];
    const rightCard = state.hand[selIndices[1]];
    el.handDeathPreview.textContent = `💀 死神：左 [${formatCardShort(leftCard)}] → 变右 [${formatCardShort(rightCard)}]`;
  }
}

// ===== Shop, Pack, Cashout & Blind Select Rendering =====
function rarityClass(rarity, itemType) {
  if (itemType === 'planet') return 'r-planet';
  if (itemType === 'tarot') return 'r-tarot';
  if (rarity === '罕见') return 'r-uncommon';
  if (rarity === '稀有') return 'r-rare';
  return 'r-common';
}

function renderShopCardFace(item) {
  const face = document.createElement('div');
  const edClass = item.edition ? ` ed-${item.edition}` : '';
  const kindClass = ` kind-${item.itemType}`;
  face.className = `shop-card-face tilt-card${kindClass}${edClass}`;

  const cleanName = (item.name || '').replace(/\s*\[[^\]]+\]$/, '');
  const edBadge = item.edition ? `<span class="ed-pill">${EDITION_LABEL[item.edition]}</span>` : '';
  const artUrl = item.itemType === 'joker' ? getJokerArtUrl(item.art) : null;

  const bg = document.createElement('div');
  bg.className = 'shop-card-art';
  bg.style.background = `radial-gradient(circle at 50% 38%, ${item.accent || '#fbbf24'}44, transparent 76%)`;
  face.appendChild(bg);

  const emblem = document.createElement('div');
  emblem.className = 'shop-svg-emblem';
  emblem.innerHTML = renderItemSvg(item);
  face.appendChild(emblem);

  if (artUrl) {
    const img = createProgressiveImg(artUrl, cleanName, 'shop-card-art', emblem);
    face.appendChild(img);
    const scrim = document.createElement('div');
    scrim.className = 'shop-card-scrim';
    face.appendChild(scrim);
  }

  const innerFrame = document.createElement('div');
  innerFrame.className = 'shop-card-inner-frame';
  face.appendChild(innerFrame);

  const glare = document.createElement('div');
  glare.className = 'card-glare';
  face.appendChild(glare);

  const badges = document.createElement('div');
  badges.className = 'shop-card-top-badges';
  badges.innerHTML = `<span class="rarity-pill ${rarityClass(item.rarity, item.itemType)}">${item.rarity}</span>${edBadge}`;
  face.appendChild(badges);

  const titleBar = document.createElement('div');
  titleBar.className = 'shop-card-title-bar';
  titleBar.textContent = cleanName.split('·')[0].trim();
  face.appendChild(titleBar);

  attachTilt(face, 10);
  return face;
}

function renderMobileShopRoster(container, { jokersOnly = false } = {}) {
  if (!container) return;
  const maxJokers = state.maxJokers || 5;
  const maxCons = state.maxConsumables || 2;
  const jokers = state.jokers || [];
  const consumables = jokersOnly ? [] : (state.consumables || []);

  container.innerHTML = '';

  function heldRow(name, count, capacity) {
    const row = document.createElement('div');
    row.className = 'market-held';
    row.setAttribute('role', 'group');
    row.setAttribute('aria-label', name);
    row.dataset.count = count + '/' + capacity;
    row.style.flex = capacity;
    row.style.setProperty('--capacity', capacity);
    container.append(row);
    return row;
  }
  const jokerRow = jokersOnly ? container : heldRow('小丑牌', jokers.length, maxJokers);
  const consRow = jokersOnly ? null : heldRow('消耗品', consumables.length, maxCons);
  if (jokersOnly) {
    container.innerHTML = `<span class="smr-badge${jokers.length >= maxJokers ? ' is-full' : ''}">小丑 ${jokers.length}/${maxJokers}</span>`;
  }

  for (const joker of jokers) {
    const chip = document.createElement('button');
    chip.type = 'button';
    const edCls = joker.edition ? ` ed-${joker.edition}` : '';
    chip.className = `smr-item smr-joker${edCls}`;
    chip.dataset.jokerUid = String(joker.uid);
    chip.title = `${joker.name}（点击换位或出售 $${joker.sellValue}）`;

    const thumb = document.createElement('span');
    thumb.className = 'smr-thumb';
    const fb = document.createElement('span');
    fb.className = 'smr-thumb-fb';
    fb.innerHTML = renderItemSvg({ itemType: 'joker', id: joker.id, accent: joker.accent });
    thumb.appendChild(fb);
    const artUrl = getJokerArtUrl(joker.art);
    if (artUrl) {
      thumb.appendChild(createProgressiveImg(artUrl, joker.name, '', fb));
    }
    chip.appendChild(thumb);

    const text = document.createElement('span');
    text.className = 'smr-text';
    text.innerHTML = `<span class="smr-name">${joker.name}</span><span class="smr-sub">卖 $${joker.sellValue}</span>`;
    chip.appendChild(text);

    chip.addEventListener('click', (ev) => {
      ev.stopPropagation();
      if (ev.detail !== 0 || isAnimating) return;
      if (activePopoverKey === `joker:${joker.uid}`) hidePopover();
      else showPopoverForJoker(joker, chip);
    });

    attachSpatialDrag(chip, () => {
      const live = state.jokers.find(j => j.uid === joker.uid);
      if (!live) return null;
      return {
        kind: 'joker',
        uid: live.uid,
        canReorderInRack: false,
        zones: [
          {
            id: 'sell',
            cls: 'zone-sell',
            icon: '💰',
            label: `拖至此处出售 +$${live.sellValue}`,
            sub: '松手立即腾出小丑槽',
            onDrop: () => sellJokerWithFeedback(live, chip),
          },
        ],
        onTap: (ev) => {
          if (ev) ev.stopPropagation();
          if (isAnimating) return;
          if (activePopoverKey === `joker:${live.uid}`) hidePopover();
          else showPopoverForJoker(live, chip);
        },
      };
    });

    chip.setAttribute('aria-label', chip.title);
    jokerRow.appendChild(chip);
  }

  for (const item of consumables) {
    const check = canUseConsumable(state, item.uid);
    const chip = document.createElement('button');
    chip.type = 'button';
    const kindCls = item.itemType === 'planet' ? ' is-planet' : '';
    chip.className = `smr-item smr-cons-item${kindCls}${check.usable ? ' usable-now' : ''}`;
    chip.dataset.consUid = String(item.uid);
    const shortName = item.name.split('·')[0].trim();

    const thumb = document.createElement('span');
    thumb.className = 'smr-thumb';
    thumb.innerHTML = renderItemSvg(item);
    chip.appendChild(thumb);

    const text = document.createElement('span');
    text.className = 'smr-text';
    text.innerHTML = `<span class="smr-name">${shortName}</span><span class="smr-sub">${check.usable ? '✨ 可用' : `卖 $${item.sellValue}`}</span>`;
    chip.appendChild(text);

    chip.addEventListener('click', (ev) => {
      ev.stopPropagation();
      if (ev.detail !== 0 || isAnimating) return;
      if (activePopoverKey === `cons:${item.uid}`) hidePopover();
      else showPopoverForConsumable(item, chip);
    });

    attachSpatialDrag(chip, () => {
      const live = (state.consumables || []).find(c => c.uid === item.uid);
      if (!live) return null;
      const curCheck = canUseConsumable(state, live.uid);
      return {
        kind: 'consumable',
        uid: live.uid,
        zones: [
          {
            id: 'use',
            cls: 'zone-use',
            icon: curCheck.usable ? '✨' : '🚫',
            label: curCheck.usable ? '松手施放' : (curCheck.reason || '暂不可用'),
            disabled: !curCheck.usable,
            disabledMsg: curCheck.reason || '当前不可使用',
            onDrop: () => triggerConsumableUse(live, chip),
          },
          {
            id: 'sell',
            cls: 'zone-sell-corner',
            icon: '💰',
            label: `出售 +$${live.sellValue}`,
            onDrop: () => sellConsumableWithFeedback(live, chip),
          },
        ],
        onTap: (ev) => {
          if (ev) ev.stopPropagation();
          if (isAnimating) return;
          if (activePopoverKey === `cons:${live.uid}`) hidePopover();
          else showPopoverForConsumable(live, chip);
        },
      };
    });

    chip.setAttribute('aria-label', item.name);
    consRow.appendChild(chip);
  }
  if (!jokersOnly) {
    for (const [row, capacity] of [[jokerRow, maxJokers], [consRow, maxCons]]) {
      while (row.childElementCount < capacity) {
        const empty = document.createElement('i');
        empty.setAttribute('aria-hidden', 'true');
        row.append(empty);
      }
    }
    if (!jokers.length && !consumables.length) jokerRow.classList.add('can-teach');
  }
}

function describeShopCard(item) {
  if (item.itemType === 'planet' && !item.picked && !item.sold) {
    const hand = HAND_DEFS.find(def => def.id === item.handId);
    if (hand) {
      const level = Number(state.handLevels[item.handId]) || 1;
      return formatRichDesc(`${hand.name} Lv.${level} → ${level + 1}<br>+${hand.levelChips} 筹码 / +${hand.levelMult} 倍率`);
    }
  }
  if (item.kind === 'fool' && state.lastUsedConsumable?.name) {
    const lastName = state.lastUsedConsumable.name.split('·')[0].trim().replaceAll('<', '&lt;');
    return `复制上次使用的「${lastName}」`;
  }
  return formatRichDesc(item.desc);
}

// All purchase paths use the same validation, including instant use and storage.
function marketActions(item) {
  const { uid } = item;
  const choices = [];
  function offer(id, verb, action, reason = '暂不可用') {
    const disabled = !validateAction(state, state.selfId, action);
    const message = state.money < item.cost ? '金币不足' : reason;
    choices.push({ id, action, verb, disabled, disabledMsg: disabled ? message : '' });
  }
  if (item.voucherId) {
    offer('buy_voucher', '兑换', { type: 'buyVoucher' });
  } else if (item.packId) {
    offer('open_pack', '打开', { type: 'buyPack', uid });
  } else if (item.itemType === 'joker') {
    offer('buy', '购买', { type: 'buyShop', uid }, '小丑槽已满');
  } else {
    offer('slot', '收纳', { type: 'buyShop', uid, mode: 'slot' }, '消耗槽已满');
    if (!item.minTargets) {
      const reason = item.kind === 'fool'
        ? (state.lastUsedConsumable ? '消耗槽已满' : '暂无可复制的牌')
        : '需要无版本小丑';
      offer('use', '立即使用', { type: 'buyShop', uid, mode: 'use' }, reason);
    }
  }
  return choices;
}

function buyMarketItem(button, item, action) {
  if (!button.isConnected || item.sold || !validateAction(state, state.selfId, action)) return;
  const rect = button.getBoundingClientRect();
  const x = rect.left + rect.width / 2;
  const y = rect.top + rect.height / 2;
  closeMarketInspector();
  if (action.type === 'buyPack') {
    audio.playPackOpen();
    vfx.packRevealBurst(x, y, item.accent || '#38bdf8');
  } else {
    if (action.type === 'buyVoucher') audio.playVoucherBuy();
    else audio.playCoin();
    vfx.burst(x, y, item.accent || '#fbbf24', 20, { ring: true });
  }
  dispatch(action);
}

// Only the selected product shows details and optional tap/keyboard actions.
function inspectProduct(button, item, choices, pinned) {
  if (spatialDrag.promoted || isAnimating) return;
  const wasOpen = inspectedProduct === button && inspectorPinned;
  closeMarketInspector();
  if (wasOpen && pinned) return;
  hidePopover();
  hideHoverTooltip();
  const panel = el.marketInspector;
  inspectedProduct = button;
  inspectorPinned = pinned;
  button.setAttribute('aria-expanded', 'true');
  const desc = item.packId || item.voucherId ? formatRichDesc(item.desc) : describeShopCard(item);
  panel.innerHTML = `<strong></strong><div>${desc}</div>`;
  panel.firstElementChild.textContent = item.name;
  const primary = choices.find(choice => choice.id === 'use' && !choice.disabled) || choices.find(choice => !choice.disabled);
  if (primary) {
    // Include immediate money effects and interest-cap upgrades in the preview.
    const preview = JSON.parse(JSON.stringify(state));
    applyAction(preview, state.selfId, primary.action, { tick: state.tick });
    const note = document.createElement('small');
    const slot = choices.find(choice => choice.id === 'slot' && !choice.disabled);
    const after = state.money - item.cost;
    note.textContent = slot && preview.money !== after
      ? `使用后 ${formatNum(preview.money)} · 收纳后 ${formatNum(after)}`
      : `余额 ${formatNum(preview.money)} · 利息 +${getInterest(preview)}`;
    panel.append(note);
  } else {
    const reason = document.createElement('small');
    reason.className = 'market-error';
    reason.textContent = choices[0].disabledMsg;
    panel.append(reason);
  }

  panel.classList.toggle('pinned', pinned);
  if (pinned) {
    audio.playSelect(true);
    const actions = document.createElement('div');
    actions.className = 'market-actions';
    for (const choice of choices) {
      if (choice.disabled) continue;
      const actionButton = document.createElement('button');
      actionButton.type = 'button';
      actionButton.dataset.action = choice.id;
      actionButton.textContent = `${choice.verb} $${item.cost}`;
      actionButton.onclick = () => buyMarketItem(button, item, choice.action);
      actions.appendChild(actionButton);
    }
    if (actions.childElementCount) panel.append(actions);
  }
  panel.classList.remove('hidden');
  const card = button.getBoundingClientRect();
  const { width, height } = panel.getBoundingClientRect();
  const left = Math.max(8, Math.min(window.innerWidth - width - 8, card.left + (card.width - width) / 2));
  // Landscape leaves room alongside the illustration, portrait leaves room above it.
  const beside = window.innerWidth > window.innerHeight &&
    (card.left > width + 18 || window.innerWidth - card.right > width + 18);
  const above = card.top - height - 10;
  const top = beside ? card.top + (card.height - height) / 2 : above >= 8 ? above : card.bottom + 10;
  const side = card.left > width + 18 ? card.left - width - 10 : card.right + 10;
  panel.style.left = (beside ? side : left) + 'px';
  panel.style.top = Math.max(8, Math.min(window.innerHeight - height - 8, top)) + 'px';
}

// Anchor to the visible inventory. In landscape, leave a separate lane next to the cards.
function positionMarketTargets() {
  const mobile = el.shopMobileRoster.offsetWidth > 0;
  const rack = (mobile ? el.shopMobileRoster : document.querySelector('.top-racks-row')).getBoundingClientRect();
  const shelf = el.shopGrid.getBoundingClientRect();
  const panel = el.shopPanel.getBoundingClientRect();
  const right = Math.min(window.innerWidth - 8, Math.max(rack.right, panel.right - 8));
  const laneWidth = right - shelf.right - 8;
  const zones = el.dragDropZones;
  zones.classList.toggle('side-use', laneWidth >= 77 && window.innerWidth > window.innerHeight);
  zones.style.setProperty('--drop-left', rack.left + 'px');
  zones.style.setProperty('--drop-right', window.innerWidth - right + 'px');
  zones.style.setProperty('--drop-top', rack.top + 'px');
  zones.style.setProperty('--drop-height', (mobile ? rack.height : shelf.top - rack.top - 8) + 'px');
  zones.style.setProperty('--side-top', shelf.top + 'px');
  zones.style.setProperty('--side-width', laneWidth + 'px');
  zones.style.setProperty('--side-height', shelf.height + 'px');
}

function displayProduct(parent, item, className, face) {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'market-product ' + className;
  if (item.packId) button.dataset.packUid = item.uid;
  else button.dataset.shopUid = item.uid;
  if (item.sold) {
    button.classList.add('sold');
    button.disabled = true;
    button.setAttribute('aria-label', item.name + ' 已售出');
    button.innerHTML = '<span class="market-vacancy">已售</span>';
    parent.appendChild(button);
    return;
  }

  const choices = marketActions(item);
  const blocked = choices.every(choice => choice.disabled);
  const reason = blocked ? choices[0].disabledMsg : '';
  button.classList.toggle('unavailable', blocked);
  button.setAttribute('aria-label', `${item.name}，$${item.cost}，${reason || '向上拖动或点按查看'}`);
  button.setAttribute('aria-expanded', 'false');
  button.setAttribute('aria-controls', 'market-inspector');
  button.innerHTML = `<span class="market-price">$${item.cost}</span>`;
  face.setAttribute('aria-hidden', 'true');
  button.append(face);
  parent.append(button);

  button.addEventListener('pointerenter', ev => {
    if (ev.pointerType !== 'mouse' || spatialDrag.active || inspectorPinned) return;
    audio.playHover();
    inspectProduct(button, item, choices, false);
  });
  button.addEventListener('pointerleave', () => {
    if (!inspectorPinned && inspectedProduct === button) closeMarketInspector();
  });
  button.addEventListener('click', ev => {
    if (ev.detail !== 0) return;
    inspectProduct(button, item, choices, true);
    el.marketInspector.querySelector('button')?.focus({ preventScroll: true });
  });
  attachSpatialDrag(button, () => ({
    kind: 'shop_product',
    uid: item.uid,
    ghostEl: face,
    onDragStart: positionMarketTargets,
    zones: (blocked ? choices.slice(0, 1) : choices).map(choice => ({
      id: choice.id,
      cls: 'market-drop ' + (choice.id === 'use' ? 'market-use' : 'market-buy'),
      label: choice.disabled ? choice.disabledMsg : choice.id === 'use' ? '购买并使用' : choice.id === 'slot' ? '购买' : choice.verb,
      sub: '$' + item.cost,
      disabled: choice.disabled,
      disabledMsg: choice.disabledMsg,
      onDrop: () => buyMarketItem(button, item, choice.action),
    })),
    onTap: () => inspectProduct(button, item, choices, true),
  }));
}

function renderShop() {
  closeMarketInspector();
  el.shopDiscountPill.textContent = state.shopDiscount > 0 ? Math.round((1 - state.shopDiscount) * 100) / 10 + ' 折' : '';
  el.shopMobileTitle.textContent = `底注 ${state.ante}`;
  el.shopMobileMoney.textContent = `$${formatNum(state.money)}`;
  el.btnShopMobileDeck.querySelector('.market-deck-art').style.backgroundImage = `url('${getCardSkinDef().back}')`;
  el.btnShopMobileDeck.querySelector('.market-deck-count').textContent = state.masterDeck.length + ' 张';
  renderMobileShopRoster(el.shopMobileRoster);

  const free = state.freeRerolls > 0;
  el.btnReroll.innerHTML = `<span>↻ 刷新</span> <b>${free ? '免费 ×' + state.freeRerolls : '$' + state.rerollCost}</b>`;
  el.btnReroll.disabled = !free && state.money < state.rerollCost;
  el.btnReroll.classList.toggle('is-free-reroll', free);

  el.shopGrid.replaceChildren();
  for (const item of state.shopItems) {
    displayProduct(el.shopGrid, item, 'shop-slot', item.sold ? null : renderShopCardFace(item));
  }

  el.shopVoucherSlot.replaceChildren();
  const voucher = state.shopVoucher;
  if (voucher) {
    const ticket = document.createElement('span');
    ticket.className = 'voucher-art';
    ticket.innerHTML = renderVoucherArt(voucher);
    displayProduct(el.shopVoucherSlot, voucher, 'voucher-card', ticket);
  } else {
    el.shopVoucherSlot.innerHTML = '<span class="market-vacancy">已集齐</span>';
  }

  el.shopPacksRow.replaceChildren();
  for (const pack of state.shopPacks) {
    const wrapper = document.createElement('span');
    wrapper.className = 'booster-art ' + pack.tier;
    const fallback = document.createElement('span');
    fallback.textContent = pack.name;
    wrapper.append(fallback);
    const url = getPackArtUrl(pack.art);
    if (url) wrapper.append(createProgressiveImg(url, pack.name, '', fallback));
    const tag = document.createElement('span');
    tag.className = 'booster-label';
    tag.textContent = `${pack.size}选${pack.choose}`;
    wrapper.append(tag);
    displayProduct(el.shopPacksRow, pack, 'pack-shop-card', wrapper);
  }
}

function renderPackOverlay(freshPack) {
  const pack = state.pack;
  if (!pack) return;

  el.packBadge.textContent = `${pack.icon || '🎴'} 补充包开启`;
  el.packTitle.textContent = pack.name;
  el.packSub.textContent =
    pack.kind === 'arcana'
      ? '需要目标时先选手牌，再拖动牌面或点按钮施放'
      : pack.kind === 'buffoon'
        ? '拖动牌面或点按钮，让小丑加入阵容'
        : pack.kind === 'celestial'
          ? '拖动牌面或点按钮，永久升级牌型'
          : '拖动牌面或点按钮，永久加入牌组';
  el.packPicksBadge.textContent = `还可选 ${pack.remainingPicks} 张`;

  if (el.packMobileRoster) {
    const showPackRoster = pack.kind === 'buffoon' && state.jokers.length > 0;
    el.packMobileRoster.classList.toggle('hidden', !showPackRoster);
    if (showPackRoster) renderMobileShopRoster(el.packMobileRoster, { jokersOnly: true });
  }

  if (freshPack) {
    document.getElementById('pack-scroll-body').scrollTop = 0;
    el.packChoicesRow.scrollTop = 0;
  }
  el.packChoicesRow.innerHTML = '';
  const maxJokers = state.maxJokers || 5;

  (pack.items || []).forEach((item, idx) => {
    const col = document.createElement('div');
    col.className = 'pack-choice-card' + (item.picked ? ' sold' : '');
    if (freshPack) col.style.animationDelay = `${idx * 55}ms`;
    else col.style.animation = 'none';

    let canPick = !item.picked;
    let btnLabel = '选择';

    if (item.itemType === 'joker') {
      const full = state.jokers.length >= maxJokers;
      canPick = canPick && !full;
      btnLabel = item.picked ? '已选择' : full ? '小丑槽已满' : '加入阵容';
      col.appendChild(renderShopCardFace(item));
    } else if (item.itemType === 'planet') {
      btnLabel = item.picked ? '已升级' : '立即升级';
      col.appendChild(renderShopCardFace(item));
    } else if (item.itemType === 'tarot') {
      const selCount = state.selectedUids.length;
      const minT = item.minTargets || 0;
      const maxT = item.maxTargets || 0;
      let okTargets = true;
      let hint = '立即施放';
      if (minT > 0) {
        if (selCount < minT) {
          okTargets = false;
          hint = `先选${minT === maxT ? minT : `${minT}-${maxT}`}张手牌`;
        } else if (selCount > maxT) {
          okTargets = false;
          hint = `最多选 ${maxT} 张`;
        } else if (item.tarotId === 'death' && selCount === 2 && Array.isArray(pack.hand)) {
          const orderedSel = pack.hand.filter(c => state.selectedUids.includes(c.uid));
          hint = orderedSel.length === 2
            ? `左[${formatCardShort(orderedSel[0])}]→右[${formatCardShort(orderedSel[1])}]`
            : `对已选 ${selCount} 张施放`;
        } else {
          hint = `对已选 ${selCount} 张施放`;
        }
      } else if (item.kind === 'wheel' && !state.jokers.some(j => !j.edition)) {
        okTargets = false;
        hint = '无可用无版小丑';
      } else if (item.kind === 'fool') {
        const last = state.lastUsedConsumable;
        const validLast = !!(last && (last.itemType === 'planet' || (last.itemType === 'tarot' && last.tarotId !== 'fool')));
        const maxCons = state.maxConsumables || 2;
        if (!validLast) {
          okTargets = false;
          hint = '尚无历史牌';
        } else if ((state.consumables || []).length >= maxCons) {
          okTargets = false;
          hint = '消耗槽已满';
        } else {
          hint = `复制 ${last.name.split('·')[0].trim()}`;
        }
      } else if (item.kind === 'temperance') {
        const tmpGain = Math.min(30, (state.jokers || []).reduce((s, j) => s + (j.sellValue || 0), 0));
        hint = `变现 +$${tmpGain}`;
      }
      canPick = canPick && okTargets;
      btnLabel = item.picked ? '已施放' : hint;
      col.appendChild(renderShopCardFace(item));
    } else if (item.itemType === 'card') {
      btnLabel = item.picked ? '已入库' : '加入牌组';
      const wrap = document.createElement('div');
      wrap.className = 'pack-std-card-wrap';
      const cardFace = buildPlayingCardEl(item, -1, false);
      cardFace.tabIndex = -1;
      wrap.appendChild(cardFace);
      col.appendChild(wrap);
    }

    const meta = document.createElement('div');
    meta.className = 'shop-card-meta';
    const descTxt = item.itemType === 'card'
      ? `${SUIT_SYMBOL[item.suit]}${rankLabel(item.rank)}${item.enhancement ? ` · ${ENH_LABEL[item.enhancement]}` : ''}${item.seal && SEAL_UI[item.seal] ? ` · ${SEAL_UI[item.seal].name}` : ''}`
      : describeShopCard(item);

    meta.innerHTML = `
      <div class="shop-item-desc">${descTxt}</div>
      <button type="button" class="buy-btn" ${canPick ? '' : 'disabled'}>${btnLabel}</button>
    `;
    col.appendChild(meta);

    const pickAction = { type: 'pickPackItem', uid: item.uid };
    if (item.minTargets > 0) pickAction.targetUids = state.selectedUids.slice();
    const pick = () => {
      // Changing Arcana targets redraws the choices. Ignore a drag from the old row.
      if (!canPick || item.picked || state.pack !== pack || !col.isConnected) return;
      hideHoverTooltip();
      if (item.itemType === 'tarot') audio.playTarotUse(item.kind === 'destroy' ? 'destroy' : 'enhance');
      else if (item.itemType !== 'planet') audio.playCoin();

      const r = col.getBoundingClientRect();
      vfx.cardTransformFlash(r, item.accent || '#fde047');
      dispatch(pickAction);
    };
    const choiceName = item.itemType === 'card' ? descTxt : item.name;
    const pickButton = meta.querySelector('.buy-btn');
    pickButton.setAttribute('aria-label', `${btnLabel} · ${choiceName}`);
    pickButton.addEventListener('click', pick);

    if (canPick) {
      const face = col.querySelector('.shop-card-face, .playing-card');
      face.classList.add('pack-drag-face');
      let dropLabel = `松手${btnLabel}`;
      if (item.itemType === 'tarot') dropLabel = '松手施放';
      if (item.itemType === 'planet') dropLabel = '松手升级';
      attachSpatialDrag(face, () => {
        const rect = face.getBoundingClientRect();
        const useBottom = rect.top + rect.height / 2 < window.innerHeight / 2;
        return {
          kind: 'pack_pick',
          uid: item.uid,
          ghostEl: face,
          zones: [{
            id: 'pack_pick',
            cls: useBottom ? 'zone-pack-pick pack-drop-low' : 'zone-pack-pick',
            label: dropLabel,
            sub: item.minTargets > 0 ? btnLabel : choiceName,
            onDrop: pick,
          }],
        };
      });
    }

    el.packChoicesRow.appendChild(col);
  });

  // Arcana Pack selectable & reorderable hand strip
  const hasPackHand = pack.kind === 'arcana' && Array.isArray(pack.hand) && pack.hand.length > 0;
  el.packPanel.classList.toggle('has-pack-hand', hasPackHand);
  el.packHandWrap.classList.toggle('hidden', !hasPackHand);
  if (hasPackHand) {
    const hasDeath = (pack.items || []).some(it => !it.picked && it.tarotId === 'death');
    const orderedSel = pack.hand.filter(c => state.selectedUids.includes(c.uid));
    if (hasDeath && orderedSel.length === 2) {
      el.packHandTitle.textContent = `死神 · ${formatCardShort(orderedSel[0])} 变为 ${formatCardShort(orderedSel[1])}`;
    } else if (hasDeath) {
      el.packHandTitle.textContent = '死神需选 2 张，左牌变为右牌';
    } else {
      el.packHandTitle.textContent = '选中手牌后，拖动塔罗或点按钮施放';
    }
    el.packHandSel.textContent = `已选 ${state.selectedUids.length} 张`;

    const selIndices = pack.hand
      .map((c, idx) => (state.selectedUids.includes(c.uid) ? idx : -1))
      .filter(idx => idx >= 0);
    const showPackSwap = hasDeath && selIndices.length === 2;
    el.packReorderGroup.classList.toggle('hidden', !showPackSwap);

    el.packHandRow.innerHTML = '';
    pack.hand.forEach((card) => {
      const cEl = buildPlayingCardEl(card, -1, false);
      if (state.selectedUids.includes(card.uid)) cEl.classList.add('selected');
      cEl.style.cursor = 'grab';
      cEl.addEventListener('click', (ev) => {
        if (ev.detail !== 0 || isAnimating) return;
        const was = state.selectedUids.includes(card.uid);
        dispatch({ type: 'toggleCard', uid: card.uid });
        audio.playSelect(!was, state.selectedUids.length);
      });
      el.packHandRow.appendChild(cEl);
    });
  }
}

function renderCoinPips(amount) {
  const n = Math.max(0, Math.round(Number(amount) || 0));
  if (n <= 0) return '';
  const shown = Math.min(6, n);
  let html = '<span class="cashout-pips">';
  for (let i = 0; i < shown; i++) html += '<span class="cashout-pip">$</span>';
  if (n > shown) html += `<span class="cashout-pip-more">+${n - shown}</span>`;
  html += '</span>';
  return html;
}

function renderCashoutPanel() {
  const c = state.cashoutInfo;
  if (!c) return;

  const isBoss = state.blindIndex === 2;
  const isBig = state.blindIndex === 1;
  const stakeDef = getStakeDef(state.stake);
  const maxInt = state.maxInterest || 5;

  el.cashoutPanel.classList.toggle('is-boss', isBoss);
  el.cashoutChipSeal.className = `cashout-chip-seal ${isBoss ? 'chip-boss' : isBig ? 'chip-big' : 'chip-small'}`;
  el.cashoutChipSeal.textContent = isBoss ? '💀' : isBig ? '♦' : '♠';
  el.cashoutEyebrow.textContent = isBoss
    ? `★ BOSS 制霸 · 底注 ${state.ante}/${state.maxAnte} 突破`
    : `底注 ${state.ante}/${state.maxAnte} · ${stakeDef.short}通关结算`;
  el.cashoutTitle.textContent = isBoss ? `${c.blindName} · 斩落!` : `${c.blindName} · 击破!`;

  const scored = state.roundScore || 0;
  const target = Math.max(1, state.blindTarget || 1);
  const overkillPct = Math.round(((scored - target) / target) * 100);
  const overkillPill = overkillPct >= 20
    ? `<span class="cashout-overkill-pill">🔥 超额 +${overkillPct}%</span>`
    : `<span class="cashout-overkill-pill">✓ 达成目标</span>`;
  el.cashoutScoreStrip.innerHTML = `<span>实得 <strong>${formatNum(scored)}</strong> / 目标 ${formatNum(target)}</span>${overkillPill}`;

  const rows = [];
  const blindSub = c.blindReward === 0
    ? `${stakeDef.short}规则：小盲注无基础赏金`
    : isBoss ? 'Boss 盲注基础通关赏金' : '盲注基础通关赏金';
  rows.push({
    icon: isBoss ? '💀' : '♠',
    icCls: 'ic-blind',
    label: '盲注赏金',
    sub: blindSub,
    amount: c.blindReward,
  });

  rows.push({
    icon: '✋',
    icCls: 'ic-hands',
    label: `剩余出牌奖励`,
    sub: `剩余 ${c.handsBonus} 次 × $1`,
    amount: c.handsBonus,
  });

  rows.push({
    icon: '🪙',
    icCls: 'ic-int',
    label: '存款利息',
    sub: `每 $5 获 $1（上限 $${maxInt}）`,
    amount: c.interest,
  });

  if (c.goldBonus > 0) {
    rows.push({
      icon: '✨',
      icCls: 'ic-gold',
      label: '手牌黄金卡',
      sub: '回合结束留在手中触发',
      amount: c.goldBonus,
    });
  }

  if (c.jokerBonus > 0) {
    rows.push({
      icon: '🃏',
      icCls: 'ic-gold',
      label: '黄金小丑分红',
      sub: '经济流小丑结算奖励',
      amount: c.jokerBonus,
    });
  }

  if (c.investmentBonus > 0) {
    rows.push({
      icon: '💰',
      icCls: 'ic-gold',
      label: '投资标签兑现',
      sub: '击败 Boss 延迟赏金一次性发放',
      amount: c.investmentBonus,
    });
  }

  const cashoutKey = `${state.ante}:${state.blindIndex}:${state.blindsCleared}:${c.totalEarn}`;
  const isFreshOpen = lastCashoutRenderKey !== cashoutKey;
  lastCashoutRenderKey = cashoutKey;
  if (isFreshOpen) el.cashoutPanel.querySelector('.cashout-toggle').checked = false;

  let html = '';
  rows.forEach((row, idx) => {
    const zeroCls = row.amount <= 0 ? ' is-zero' : '';
    const valTxt = row.amount > 0 ? `+$${row.amount}` : '$0';
    html += `
      <div class="cashout-line" style="--row-i:${idx}">
        <span class="cashout-row-icon ${row.icCls}">${row.icon}</span>
        <div class="cashout-row-label">
          <span>${row.label}</span>
          <span class="cashout-row-sub">${row.sub}</span>
        </div>
        <span class="cashout-row-dots"></span>
        ${renderCoinPips(row.amount)}
        <span class="cashout-row-val${zeroCls}">${valTxt}</span>
      </div>
    `;
  });

  let extraRowsCount = 0;
  if (Array.isArray(c.blueSealPlanets) && c.blueSealPlanets.length > 0) {
    const pills = c.blueSealPlanets.map(p => `<span class="cashout-planet-pill">🪐 ${p}</span>`).join('');
    html += `
      <div class="cashout-line" style="--row-i:${rows.length + extraRowsCount}">
        <span class="cashout-row-icon ic-planet">🪐</span>
        <div class="cashout-row-label">
          <span>蓝蜡封星辰奖励</span>
          <span class="cashout-row-sub">已存入顶部消耗品槽</span>
        </div>
        <span class="cashout-row-dots"></span>
        <div class="cashout-planet-pills">${pills}</div>
      </div>
    `;
    extraRowsCount += 1;
  }

  if (Array.isArray(c.extinctJokers) && c.extinctJokers.length > 0) {
    const formatExtinctPill = (ex) => {
      if (ex.reason === 'melted') return `<span class="cashout-extinct-pill">🍦 ${ex.name || '冰淇淋'}已融化</span>`;
      if (ex.reason === 'eaten') return `<span class="cashout-extinct-pill">🍿 ${ex.name || '爆米花'}已吃光</span>`;
      return `<span class="cashout-extinct-pill">🍌 ${ex.name || '香蕉'}灭绝${ex.unlockedCavendish ? ' · 解锁卡文迪什' : ''}</span>`;
    };
    const pills = c.extinctJokers.map(formatExtinctPill).join('');
    const firstReason = c.extinctJokers[0]?.reason;
    const rowIcon = firstReason === 'melted' ? '🍦' : firstReason === 'eaten' ? '🍿' : '🍌';
    const rowTitle = firstReason === 'melted' ? '小丑融化退场' : firstReason === 'eaten' ? '小丑消耗退场' : '香蕉灭绝事件';
    html += `
      <div class="cashout-line" style="--row-i:${rows.length + extraRowsCount}">
        <span class="cashout-row-icon ic-gold">${rowIcon}</span>
        <div class="cashout-row-label">
          <span>${rowTitle}</span>
          <span class="cashout-row-sub">已自动移出小丑槽</span>
        </div>
        <span class="cashout-row-dots"></span>
        <div class="cashout-planet-pills">${pills}</div>
      </div>
    `;
    extraRowsCount += 1;
  }

  const totalIdx = rows.length + extraRowsCount;
  html += `
    <div class="cashout-line total" style="--row-i:${totalIdx}">
      <span>本关总计赏金</span>
      <span class="cashout-row-dots"></span>
      <span class="cashout-row-val">+$${c.totalEarn}</span>
    </div>
  `;

  el.cashoutRows.innerHTML = html;
  document.getElementById('cashout-balance').textContent = `余额 $${formatNum(state.money)} → $${formatNum(state.money + c.totalEarn)}`;
  el.cashoutCtaAmount.textContent = `$${c.totalEarn}`;

  if (isFreshOpen && !prefersReducedMotion()) {
    rows.forEach((row, idx) => {
      if (row.amount > 0) {
        setTimeout(() => {
          if (state.screen === 'cashout') audio.playCashoutLineTick(idx);
        }, 80 + idx * 95);
      }
    });
  }
}

function renderForecast(preview) {
  const style = getPlayStyle(state.playStyle);
  const remaining = Math.max(0, state.blindTarget - state.roundScore);
  const mode = state.dailyDate ? '每日挑战 · ' : '';
  let heading = mode + style.name + '流派';
  let label = '还需';
  let value = formatNum(remaining);
  let detail = style.id === 'classic' ? '点选或滑选 1–5 张牌' : style.desc;
  if (preview) {
    heading = preview.handNameZh;
    if (preview.styleLabel) heading += ' · ' + preview.styleLabel;
    label = preview.isEstimate ? '至少得分' : '预计得分';
    value = '+' + formatNum(preview.projectedScore);
    const gap = formatNum(remaining - preview.projectedScore);
    detail = preview.beatsBlind ? '本手可过关' : (preview.isEstimate ? `至多还差 ${gap} 分` : `还差 ${gap} 分`);
    if (!preview.valid) detail = '通灵盲注需要打出 5 张牌';
    if (preview.wipesMoney) detail += ' · 金币清零';
    else if (preview.projectedMoney) detail += ` · +$${preview.projectedMoney}`;
  }
  let forecast = el.playedCardsRow.querySelector('.forecast');
  if (!forecast) {
    forecast = document.createElement('div');
    forecast.className = 'forecast';
    forecast.setAttribute('role', 'status');
    forecast.innerHTML = '<div class="forecast-heading"></div><div class="forecast-main"><span></span><strong></strong></div><div class="forecast-detail"></div>';
    el.playedCardsRow.replaceChildren(forecast);
  }
  forecast.classList.toggle('can-clear', !!preview?.beatsBlind);
  forecast.classList.toggle('warning', !!preview && (!preview.valid || preview.wipesMoney));
  forecast.querySelector('.forecast-heading').textContent = heading;
  forecast.querySelector('span').textContent = label;
  forecast.querySelector('strong').textContent = value;
  forecast.querySelector('.forecast-detail').textContent = detail;
}

function renderCenterStage(preview) {
  const openingPack = el.packPanel.classList.contains('hidden');
  el.playZone.classList.toggle('hidden', state.screen !== 'blind');
  el.cashoutPanel.classList.toggle('hidden', state.screen !== 'cashout');
  el.shopPanel.classList.toggle('hidden', state.screen !== 'shop');
  el.packPanel.classList.toggle('hidden', state.screen !== 'pack');
  el.blindSelectPanel.classList.toggle('hidden', state.screen !== 'blind_select');

  const mobileModalActive = (state.screen === 'shop' || state.screen === 'pack' || state.screen === 'blind_select' || state.screen === 'cashout') && !state.result;
  if (el.mobileStageBackdrop) {
    el.mobileStageBackdrop.classList.toggle('hidden', !mobileModalActive);
  }
  if (el.gameRoot) {
    el.gameRoot.classList.toggle('mobile-modal-open', mobileModalActive);
  }

  if (state.screen !== 'shop') {
    closeMarketInspector();
  }

  if (state.screen !== 'cashout') {
    lastCashoutRenderKey = '';
  }

  if (state.screen === 'blind' && !isAnimating) {
    el.skipAnimPill.classList.add('hidden');
    renderForecast(preview);
  }

  if (state.screen === 'cashout' && state.cashoutInfo) {
    renderCashoutPanel();
  }

  if (state.screen === 'shop') {
    renderShop();
  }

  if (state.screen === 'pack') {
    renderPackOverlay(openingPack);
  }

  if (state.screen === 'blind_select') {
    const stakeDef = getStakeDef(state.stake);
    el.blindSelectHeading.textContent = `底注 ${state.ante}/${state.maxAnte} · ${stakeDef.name}`;
    el.blindsRow.innerHTML = '';
    const boss = getBossForAnte(state.ante, state);
    const defs = [
      { idx: 0, title: '小盲注', target: getBlindTarget(state.ante, 0, null, state.stake, state.anteScale), reward: getBlindReward(0, state.stake), desc: '1 倍底注 · 跳过可换取标签' },
      { idx: 1, title: '大盲注', target: getBlindTarget(state.ante, 1, null, state.stake, state.anteScale), reward: getBlindReward(1, state.stake), desc: '1.5 倍底注 · 跳过可换取标签' },
      { idx: 2, title: boss.name, target: getBlindTarget(state.ante, 2, boss, state.stake, state.anteScale), reward: getBlindReward(2, state.stake), desc: boss.desc },
    ];

    for (const d of defs) {
      const card = document.createElement('div');
      const isCur = d.idx === state.blindIndex;
      const isPast = d.idx < state.blindIndex;
      const isUpcoming = d.idx > state.blindIndex;
      const tag = state.skipTag;
      card.className = 'blind-choice' + (isCur ? ' current' : '') + (isPast ? ' cleared' : '') + (isUpcoming ? ' is-upcoming' : '');
      card.innerHTML = `
        <div class="bc-head">
          <strong class="bc-title" style="color:${d.idx === 2 ? '#fca5a5' : '#fde68a'}">${d.title}</strong>
          <span class="bc-reward">${d.reward > 0 ? `赏金 $${d.reward}` : '无赏金'}</span>
        </div>
        <div class="bc-target"><span>目标</span> ${formatNum(d.target)}</div>
        <div class="bc-desc">${d.desc}</div>
        ${isCur && (state.tempHandSizeBonus || 0) > 0 ? `<div class="skip-tag-preview">🤹 <strong>杂耍生效</strong>：本回合手牌上限临时 <strong>+${state.tempHandSizeBonus}</strong></div>` : ''}
        ${isCur && (state.pendingFreeRerolls || 0) > 0 ? `<div class="skip-tag-preview">🎲 <strong>免费刷新已存</strong>：下次进店免费刷新 <strong>×${state.pendingFreeRerolls}</strong></div>` : ''}
        ${d.idx === 2 && (state.pendingInvestmentBonus || 0) > 0 ? `<div class="skip-tag-preview">💰 <strong>投资标签待兑现</strong>：击败此 Boss 结算额外 <strong>+$${formatNum(state.pendingInvestmentBonus)}</strong></div>` : ''}
        ${isCur && d.idx < 2 && tag ? `<div class="skip-tag-preview">${tag.icon} <strong>${tag.name}</strong>：${tag.desc}</div>` : ''}
        ${isCur ? `<button type="button" class="primary-cta" id="btn-enter-blind">迎战${d.title}</button>` : `<div class="bc-status">${isPast ? '已通过' : '等待解锁'}</div>`}
        ${isCur && d.idx < 2 && tag ? `<button type="button" class="skip-btn" id="btn-skip-blind">跳过 · 获得${tag.name}</button>` : ''}
      `;
      el.blindsRow.appendChild(card);
    }

    document.getElementById('btn-enter-blind')?.addEventListener('click', () => {
      audio.playDeal();
      dispatch({ type: 'enterBlind' });
    });
    document.getElementById('btn-skip-blind')?.addEventListener('click', () => {
      dispatch({ type: 'skipBlind' });
    });
  }
}

// ===== End Overlay, Hand Ranks Table & Collection Modal =====
function renderEndOverlay() {
  if (!state.result) {
    el.endOverlay.classList.add('hidden');
    return;
  }
  const win = state.result === 'win';
  const stakeDef = getStakeDef(state.stake);
  const mode = state.dailyDate ? '每日挑战 · ' : '';
  el.endBadge.textContent = `${mode}${getPlayStyle(state.playStyle).name} · ${stakeDef.short} · 底注 ${state.ante}`;
  el.endTitle.textContent = win ? '八轮制霸' : '出牌次数耗尽';
  const gap = Math.max(0, state.blindTarget - state.roundScore);
  el.endSubtitle.textContent = `${state.blindName}　${formatNum(state.roundScore)} / ${formatNum(state.blindTarget)} 分`;
  el.endStats.innerHTML = `
    <div class="end-stat-box">最高单手<strong>${formatNum(state.bestHandScore)}</strong></div>
    <div class="end-stat-box">通关盲注<strong>${state.blindsCleared}</strong></div>
    <div class="end-stat-box">累计出牌<strong>${state.totalHandsPlayed}</strong></div>
  `;
  const advice = document.getElementById('end-advice');
  if (win) {
    advice.textContent = '选择无尽模式，带着这副牌挑战更高的底注。';
  } else {
    let tip = '试试升级常用牌型，让每手牌的基础倍率更高。';
    if (state.lastBreakdown?.invalidPsychic) tip = '通灵盲注要求每次打出 5 张牌。';
    else if (state.discardsLeft > 0) tip = `本关还剩 ${state.discardsLeft} 次弃牌，可以用来换掉散牌。`;
    else if (state.playStyle === 'chorus') tip = '同花、顺子和葫芦都能触发合奏加成。';
    else if (state.ante === 1) tip = '留住同花色的牌，凑齐 5 张同花再出牌。';
    advice.textContent = `还差 ${formatNum(gap)} 分。${tip}`;
  }
  document.getElementById('btn-replay').classList.toggle('hidden', !!state.dailyDate || win);
  document.getElementById('btn-restart-end').textContent = state.dailyDate ? '重试挑战' : '换牌新局';
  if (el.endSeedPill) {
    el.endSeedPill.textContent = `SEED · ${state.seedCode || '--------'}`;
  }
  el.btnEndless.classList.toggle('hidden', !win);
  el.endOverlay.classList.remove('hidden');
}

// Authentic Balatro Hand Examples (5 physical cards; scores:true lifted, scores:false dimmed)
const HAND_SAMPLES = {
  flush_five: {
    rule: '5 张点数与花色完全相同的牌',
    cards: [
      { rank: 14, suit: 'spades', scores: true },
      { rank: 14, suit: 'spades', scores: true },
      { rank: 14, suit: 'spades', scores: true },
      { rank: 14, suit: 'spades', scores: true },
      { rank: 14, suit: 'spades', scores: true },
    ],
  },
  flush_house: {
    rule: '同花色的 3 张同点 + 2 张同点',
    cards: [
      { rank: 13, suit: 'hearts', scores: true },
      { rank: 13, suit: 'hearts', scores: true },
      { rank: 13, suit: 'hearts', scores: true },
      { rank: 12, suit: 'hearts', scores: true },
      { rank: 12, suit: 'hearts', scores: true },
    ],
  },
  five_kind: {
    rule: '5 张点数完全相同的牌',
    cards: [
      { rank: 14, suit: 'spades', scores: true },
      { rank: 14, suit: 'hearts', scores: true },
      { rank: 14, suit: 'diamonds', scores: true },
      { rank: 14, suit: 'clubs', scores: true },
      { rank: 14, suit: 'spades', scores: true },
    ],
  },
  straight_flush: {
    rule: '5 张同花色且点数连续的牌',
    cards: [
      { rank: 14, suit: 'hearts', scores: true },
      { rank: 13, suit: 'hearts', scores: true },
      { rank: 12, suit: 'hearts', scores: true },
      { rank: 11, suit: 'hearts', scores: true },
      { rank: 10, suit: 'hearts', scores: true },
    ],
  },
  four_kind: {
    rule: '4 张点数相同的牌',
    cards: [
      { rank: 12, suit: 'spades', scores: true },
      { rank: 12, suit: 'hearts', scores: true },
      { rank: 12, suit: 'diamonds', scores: true },
      { rank: 12, suit: 'clubs', scores: true },
      { rank: 7, suit: 'spades', scores: false },
    ],
  },
  full_house: {
    rule: '3 张同点 + 2 张同点',
    cards: [
      { rank: 13, suit: 'spades', scores: true },
      { rank: 13, suit: 'hearts', scores: true },
      { rank: 13, suit: 'diamonds', scores: true },
      { rank: 9, suit: 'clubs', scores: true },
      { rank: 9, suit: 'spades', scores: true },
    ],
  },
  flush: {
    rule: '5 张相同花色的牌',
    cards: [
      { rank: 14, suit: 'diamonds', scores: true },
      { rank: 11, suit: 'diamonds', scores: true },
      { rank: 9, suit: 'diamonds', scores: true },
      { rank: 6, suit: 'diamonds', scores: true },
      { rank: 2, suit: 'diamonds', scores: true },
    ],
  },
  straight: {
    rule: '5 张点数连续的牌',
    cards: [
      { rank: 11, suit: 'spades', scores: true },
      { rank: 10, suit: 'hearts', scores: true },
      { rank: 9, suit: 'diamonds', scores: true },
      { rank: 8, suit: 'clubs', scores: true },
      { rank: 7, suit: 'spades', scores: true },
    ],
  },
  three_kind: {
    rule: '3 张点数相同的牌',
    cards: [
      { rank: 10, suit: 'spades', scores: true },
      { rank: 10, suit: 'hearts', scores: true },
      { rank: 10, suit: 'diamonds', scores: true },
      { rank: 6, suit: 'clubs', scores: false },
      { rank: 3, suit: 'spades', scores: false },
    ],
  },
  two_pair: {
    rule: '2 组不同点数的对子',
    cards: [
      { rank: 11, suit: 'hearts', scores: true },
      { rank: 11, suit: 'clubs', scores: true },
      { rank: 8, suit: 'diamonds', scores: true },
      { rank: 8, suit: 'spades', scores: true },
      { rank: 4, suit: 'hearts', scores: false },
    ],
  },
  pair: {
    rule: '2 张点数相同的牌',
    cards: [
      { rank: 14, suit: 'spades', scores: true },
      { rank: 14, suit: 'diamonds', scores: true },
      { rank: 9, suit: 'clubs', scores: false },
      { rank: 6, suit: 'hearts', scores: false },
      { rank: 3, suit: 'spades', scores: false },
    ],
  },
  high_card: {
    rule: '未组成以上牌型，仅最高点数牌计分',
    cards: [
      { rank: 14, suit: 'spades', scores: true },
      { rank: 11, suit: 'hearts', scores: false },
      { rank: 8, suit: 'diamonds', scores: false },
      { rank: 5, suit: 'clubs', scores: false },
      { rank: 2, suit: 'spades', scores: false },
    ],
  },
};

let activeInfoHandId = null;

function buildSampleMiniCardEl(sample) {
  const card = document.createElement('div');
  const skinDef = getCardSkinDef();
  const faceArtUrl = skinDef.faceArt && skinDef.faceArt[sample.rank] ? skinDef.faceArt[sample.rank] : null;
  const classes = ['playing-card', 'hand-sample-card', `suit-${sample.suit}`];
  if (faceArtUrl) classes.push('has-face-art');
  classes.push(sample.scores ? 'is-scoring' : 'is-kicker');
  card.className = classes.join(' ');
  populatePlayingCardContent(card, sample, -1);
  return card;
}

function renderHandPreviewPanel(handDef) {
  if (!el.handPreviewPanel || !handDef) return;
  const lv = state.handLevels[handDef.id] || 1;
  const chips = handDef.baseChips + (lv - 1) * handDef.levelChips;
  const mult = handDef.baseMult + (lv - 1) * handDef.levelMult;
  const plays = state.handPlays[handDef.id] || 0;
  const sampleDef = HAND_SAMPLES[handDef.id] || HAND_SAMPLES.high_card;
  const planetColor = handDef.planetColor || '#38bdf8';

  el.handPreviewPanel.innerHTML = `
    <div class="hp-head">
      <div class="hp-title-wrap">
        <span class="hand-lv-pill${lv > 1 ? ' is-upgraded' : ''}">Lv.${lv}</span>
        <span class="hp-title">${handDef.name}${handDef.secret ? '<span class="secret-tag">隐藏</span>' : ''}</span>
      </div>
      <span class="hp-plays${plays > 0 ? ' has-plays' : ''}">#${plays}</span>
    </div>
    <div class="hp-equation">
      <span class="hand-chip-pill is-lg">${formatNum(chips)}</span>
      <span class="hand-x-sep is-lg">×</span>
      <span class="hand-mult-pill is-lg">${formatNum(mult)}</span>
    </div>
    <div class="hp-cards-stage">
      <div class="hand-sample-row" id="hand-sample-row"></div>
      <div class="hp-rule">${sampleDef.rule}</div>
    </div>
    <div class="hp-planet-card" style="--hp-planet:${planetColor}">
      <div class="hp-planet-orb">${renderItemSvg({ itemType: 'planet', accent: planetColor })}</div>
      <div class="hp-planet-meta">
        <div class="hp-planet-name">🪐 ${handDef.planet}</div>
        <div class="hp-planet-gain">每级 <span class="hp-gain-chips">+${handDef.levelChips} 筹</span> / <span class="hp-gain-mult">+${handDef.levelMult} 倍</span></div>
      </div>
    </div>
  `;

  const row = el.handPreviewPanel.querySelector('#hand-sample-row');
  if (row) {
    for (const c of sampleDef.cards) {
      row.appendChild(buildSampleMiniCardEl(c));
    }
  }
}

function renderHandInfoTable(preferredHandId = null) {
  if (el.infoSeedPill) {
    el.infoSeedPill.textContent = `SEED · ${state.seedCode || '--------'}`;
  }
  el.handTable.innerHTML = '';
  const visibleHands = getUnlockedHandDefs(state);

  // Pick initial focused hand: explicit arg -> currently selected hand in blind -> first visible hand
  let targetId = preferredHandId;
  if (!targetId && state.screen === 'blind' && state.selectedUids.length > 0) {
    const selected = state.hand.filter(c => state.selectedUids.includes(c.uid));
    if (selected.length > 0) {
      const hasSplash = state.jokers.some(j => j.id === 'splash_joker' && !j.disabled);
      const ev = evaluatePokerHand(selected, state.handLevels, hasSplash);
      if (ev && visibleHands.some(h => h.id === ev.id)) targetId = ev.id;
    }
  }
  if (!targetId || !visibleHands.some(h => h.id === targetId)) {
    targetId = visibleHands[0]?.id || 'straight_flush';
  }
  activeInfoHandId = targetId;

  const setActiveHand = (handDef, playSfx = false) => {
    if (!handDef) return;
    if (activeInfoHandId === handDef.id && el.handPreviewPanel?.childElementCount > 0) return;
    activeInfoHandId = handDef.id;
    el.handTable.querySelectorAll('.hand-row').forEach(r => {
      const isAct = r.dataset.handId === handDef.id;
      r.classList.toggle('active', isAct);
      r.setAttribute('aria-selected', isAct ? 'true' : 'false');
    });
    renderHandPreviewPanel(handDef);
    if (playSfx) audio.playHover();
  };

  for (const h of visibleHands) {
    const lv = state.handLevels[h.id] || 1;
    const chips = h.baseChips + (lv - 1) * h.levelChips;
    const mult = h.baseMult + (lv - 1) * h.levelMult;
    const plays = state.handPlays[h.id] || 0;
    const isAct = h.id === activeInfoHandId;

    const row = document.createElement('button');
    row.type = 'button';
    row.setAttribute('role', 'option');
    row.setAttribute('aria-selected', isAct ? 'true' : 'false');
    row.dataset.handId = h.id;
    row.className = 'hand-row' + (h.secret ? ' secret-hand' : '') + (isAct ? ' active' : '');
    const secretBadge = h.secret ? '<span class="secret-tag">隐</span>' : '';
    row.innerHTML = `
      <span class="hand-lv-pill${lv > 1 ? ' is-upgraded' : ''}">Lv.${lv}</span>
      <span class="hand-row-name">${h.name}${secretBadge}</span>
      <span class="hand-score-pair">
        <span class="hand-chip-pill">${formatNum(chips)}</span>
        <span class="hand-x-sep">×</span>
        <span class="hand-mult-pill">${formatNum(mult)}</span>
      </span>
      <span class="hand-play-count${plays > 0 ? ' has-plays' : ''}">#${plays}</span>
    `;

    row.addEventListener('pointerenter', (ev) => {
      if (ev.pointerType === 'touch') return;
      setActiveHand(h, true);
    });
    row.addEventListener('click', () => {
      setActiveHand(h, false);
      audio.playSelect(true);
    });
    row.addEventListener('focus', () => {
      setActiveHand(h, false);
    });

    el.handTable.appendChild(row);
  }

  const initialDef = visibleHands.find(h => h.id === activeInfoHandId) || visibleHands[0];
  renderHandPreviewPanel(initialDef);
}

function renderCollectionModal() {
  const discovered = new Set(profile.discoveredJokers);
  el.collectionProgress.textContent = `已发现 ${discovered.size}/${JOKER_CATALOG.length} 小丑`;
  el.collectionStats.innerHTML = `
    <div class="col-stat-card"><div class="tiny-label">历史最高单手</div><div class="col-stat-val">${formatNum(profile.bestHandScore)}</div></div>
    <div class="col-stat-card"><div class="tiny-label">累计胜场</div><div class="col-stat-val" style="color:#4ade80;">${profile.totalWins}</div></div>
    <div class="col-stat-card"><div class="tiny-label">隐藏牌型解锁</div><div class="col-stat-val" style="color:#c084fc;">${profile.unlockedSecrets.length}/3</div></div>
    <div class="col-stat-card"><div class="tiny-label">本局优惠券</div><div class="col-stat-val" style="color:#38bdf8;">${(state.vouchersOwned || []).length}/${VOUCHER_CATALOG.length}</div></div>
  `;

  el.collectionTabs.querySelectorAll('[data-col-tab]').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.colTab === activeCollectionTab);
  });

  el.collectionBody.innerHTML = '';

  if (activeCollectionTab === 'jokers') {
    for (const j of JOKER_CATALOG) {
      const seen = discovered.has(j.id);
      const tile = document.createElement('div');
      tile.className = `col-joker-tile ${seen ? 'discovered' : 'undiscovered'}`;

      const thumb = document.createElement('div');
      thumb.className = 'col-joker-thumb';
      const fb = document.createElement('div');
      fb.style.width = '40px';
      fb.style.height = '40px';
      fb.innerHTML = renderItemSvg({ itemType: 'joker', id: j.id, accent: j.accent });
      thumb.appendChild(fb);
      const artUrl = getJokerArtUrl(j.art);
      if (artUrl) {
        thumb.appendChild(createProgressiveImg(artUrl, j.name, '', fb));
      }
      tile.appendChild(thumb);

      const info = document.createElement('div');
      info.innerHTML = `
        <div style="font-size:12px;font-weight:900;color:#fef08a;">${j.name}</div>
        <div style="font-size:10px;color:#94a3b8;margin:2px 0;">${j.rarity} · $${j.cost}</div>
        <div style="font-size:10.5px;color:#cbd5e1;line-height:1.3;">${formatRichDesc(j.desc)}</div>
      `;
      tile.appendChild(info);
      el.collectionBody.appendChild(tile);
    }
  } else if (activeCollectionTab === 'seals') {
    for (const [key, s] of Object.entries(SEAL_DEFS || {})) {
      const ui = SEAL_UI[key] || { icon: '●' };
      const tile = document.createElement('div');
      tile.className = 'col-joker-tile discovered';
      tile.innerHTML = `
        <div class="card-seal seal-${key}" style="position:static;width:36px;height:36px;font-size:16px;">${ui.icon}</div>
        <div style="font-size:12.5px;font-weight:900;color:#fef08a;">${s.name}</div>
        <div style="font-size:11px;color:#cbd5e1;line-height:1.35;">${s.desc}</div>
      `;
      el.collectionBody.appendChild(tile);
    }
    for (const e of ENH_GUIDE) {
      const tile = document.createElement('div');
      tile.className = 'col-joker-tile discovered';
      tile.innerHTML = `
        <span class="rarity-pill" style="background:${e.color};color:#0f172a;font-size:11px;padding:4px 9px;">${e.badge}</span>
        <div style="font-size:12.5px;font-weight:900;color:#fff;">${e.name}</div>
        <div style="font-size:11px;color:#cbd5e1;line-height:1.35;">${e.desc}</div>
      `;
      el.collectionBody.appendChild(tile);
    }
  } else {
    const owned = new Set(state.vouchersOwned || []);
    for (const v of VOUCHER_CATALOG) {
      const has = owned.has(v.id);
      const tile = document.createElement('div');
      tile.className = `col-joker-tile ${has ? 'discovered' : 'undiscovered'}`;
      tile.innerHTML = `
        <div style="font-size:28px;">${v.icon}</div>
        <div style="font-size:12.5px;font-weight:900;color:${has ? '#fde047' : '#94a3b8'};">${v.name} ${has ? '✓' : ''}</div>
        <div style="font-size:11px;color:#cbd5e1;line-height:1.35;">${v.desc}</div>
      `;
      el.collectionBody.appendChild(tile);
    }
  }
}

function syncEventCursor(st) {
  const evs = (st && st.events) || [];
  let maxId = 0;
  for (const ev of evs) {
    if (ev && Number.isFinite(ev.id) && ev.id > maxId) maxId = ev.id;
  }
  lastProcessedEventId = maxId;
}

function clearCelebrations() {
  celebrationQueue.length = 0;
  if (activeCelebrationDismiss) activeCelebrationDismiss(true);
  el.celebrationLayer.innerHTML = '';
  el.celebrationLayer.classList.add('hidden');
  el.celebrationLayer.classList.remove('banner-top');
}

function dismissActiveCelebration() {
  if (activeCelebrationDismiss) {
    activeCelebrationDismiss(false);
    return true;
  }
  return false;
}

function enqueueCelebration(spec) {
  celebrationQueue.push(spec);
  if (!celebrationRunning) runCelebrationLoop();
}

function waitCelMs(ms, cancelSignal) {
  if (cancelSignal.cancelled) return Promise.resolve();
  const dur = prefersReducedMotion()
    ? Math.min(350, Math.round(ms * 0.45))
    : Math.max(40, Math.round(ms / Math.min(animSpeed, 2.5)));
  return new Promise(resolve => {
    const timer = setTimeout(() => {
      cancelSignal.onCancel.delete(onEarly);
      resolve();
    }, dur);
    const onEarly = () => {
      clearTimeout(timer);
      resolve();
    };
    cancelSignal.onCancel.add(onEarly);
  });
}

function renderUpgradeRowHtml(u, rowIdx) {
  return `
    <div class="cel-upgrade-row" data-cel-row="${rowIdx}">
      <div class="cel-upgrade-top">
        <span class="cel-hand-label">
          <span>${u.handName}</span>
          <span class="cel-planet-chip" style="border-color:${u.planetColor || '#38bdf8'}">${u.planetName || '星球'}</span>
        </span>
        <span class="cel-level-jump">
          <span class="cel-lv-from">Lv.${u.fromLevel}</span>
          <span class="cel-lv-arrow">→</span>
          <span class="cel-lv-to" data-cel-lv>Lv.${u.fromLevel}</span>
        </span>
      </div>
      <div class="cel-stats-row">
        <div class="cel-stat-pill is-chips" data-cel-chips>
          <span class="cel-stat-old">${formatNum(u.fromChips)}</span>
          <span class="cel-stat-new" data-cel-chips-val>${formatNum(u.fromChips)}</span>
          <span class="cel-stat-delta">+${formatNum(u.deltaChips)} 筹</span>
        </div>
        <span style="font-size:18px;font-weight:900;color:#fde047;">×</span>
        <div class="cel-stat-pill is-mult" data-cel-mult>
          <span class="cel-stat-old">${formatNum(u.fromMult)}</span>
          <span class="cel-stat-new" data-cel-mult-val>${formatNum(u.fromMult)}</span>
          <span class="cel-stat-delta">+${formatNum(u.deltaMult)} 倍</span>
        </div>
      </div>
    </div>
  `;
}

async function playSingleCelebration(spec) {
  const cancelSignal = { cancelled: false, immediate: false, onCancel: new Set() };
  activeCelebrationDismiss = (immediate = false) => {
    cancelSignal.cancelled = true;
    cancelSignal.immediate = immediate;
    for (const fn of cancelSignal.onCancel) fn();
    cancelSignal.onCancel.clear();
  };

  const cx = viewW * 0.56;
  const cy = viewH * 0.44;
  el.celebrationLayer.innerHTML = '';
  el.celebrationLayer.classList.remove('hidden', 'banner-top');

  const card = document.createElement('div');
  card.className = 'cel-card';
  card.addEventListener('click', (ev) => {
    ev.stopPropagation();
    dismissActiveCelebration();
  });

  if (spec.kind === 'hand_level_up') {
    const u = spec.event;
    const accent = u.planetColor || '#38bdf8';
    card.style.setProperty('--cel-accent', accent);
    card.style.setProperty('--cel-accent-soft', `${accent}44`);
    card.style.setProperty('--cel-accent-glow', `${accent}77`);

    card.innerHTML = `
      <div class="cel-head">
        <div class="cel-planet-orb">${renderItemSvg({ itemType: 'planet', accent })}</div>
        <div style="text-align:left;">
          <span class="cel-eyebrow">🪐 牌型升级 · ${u.planetName}</span>
          <div class="cel-title">${u.handName} 强化!</div>
        </div>
      </div>
      <div class="cel-upgrade-list">${renderUpgradeRowHtml(u, 0)}</div>
      <div class="cel-skip-hint">点击卡片或按 Space 快速跳过</div>
    `;
    el.celebrationLayer.appendChild(card);

    vfx.planetShockwave(cx, cy, accent);
    audio.playPlanetLevelUp(spec.comboIdx || 0);

    await waitCelMs(210, cancelSignal);
    const lvEl = card.querySelector('[data-cel-lv]');
    if (lvEl) {
      lvEl.textContent = `Lv.${u.toLevel}`;
      lvEl.classList.add('pop-step');
    }

    await waitCelMs(190, cancelSignal);
    const chipsBox = card.querySelector('[data-cel-chips]');
    const chipsVal = card.querySelector('[data-cel-chips-val]');
    if (chipsBox && chipsVal) {
      chipsVal.textContent = formatNum(u.toChips);
      chipsBox.classList.add('pop-step');
      if (!cancelSignal.cancelled) audio.playStatStepUp(false);
    }

    await waitCelMs(190, cancelSignal);
    const multBox = card.querySelector('[data-cel-mult]');
    const multVal = card.querySelector('[data-cel-mult-val]');
    if (multBox && multVal) {
      multVal.textContent = formatNum(u.toMult);
      multBox.classList.add('pop-step');
      if (!cancelSignal.cancelled) audio.playStatStepUp(true);
    }

    await waitCelMs(1150, cancelSignal);
  } else if (spec.kind === 'skip_reward') {
    const ev = spec.event;
    const accent = ev.tagColor || '#fbbf24';
    card.style.setProperty('--cel-accent', accent);
    card.style.setProperty('--cel-accent-soft', `${accent}44`);
    card.style.setProperty('--cel-accent-glow', `${accent}77`);

    if (ev.rewardKind === 'pack' && ev.pack) {
      // Non-occluding top golden banner so the opened Booster Pack remains 100% unobstructed
      el.celebrationLayer.classList.add('banner-top');
      card.classList.add('cel-banner');
      card.innerHTML = `
        <span style="font-size:24px;">${ev.tagIcon || '🔮'}</span>
        <div style="text-align:left;">
          <div style="font-size:11px;font-weight:900;color:#fde047;letter-spacing:0.6px;">跳过盲注奖励 · 免费开启</div>
          <div style="font-size:16px;font-weight:900;color:#fffbeb;">${ev.pack.name} (${ev.pack.size}选${ev.pack.choose})</div>
        </div>
      `;
      el.celebrationLayer.appendChild(card);

      vfx.skipTagBurst(cx, viewH * 0.22, accent);
      audio.playSkipTagBurst();
      audio.playPackOpen();
      await waitCelMs(1850, cancelSignal);
    } else if (ev.rewardKind === 'free_reroll') {
      const granted = ev.freeRerollsGranted || 2;
      const totalFree = ev.pendingFreeRerolls ?? state.pendingFreeRerolls ?? granted;
      const diceAccent = ev.tagColor || '#34d399';
      card.style.setProperty('--cel-accent', diceAccent);
      card.style.setProperty('--cel-accent-soft', 'rgba(52, 211, 153, 0.34)');
      card.style.setProperty('--cel-accent-glow', 'rgba(52, 211, 153, 0.72)');
      card.innerHTML = `
        <span class="cel-eyebrow">${ev.tagIcon || '🎲'} 跳过盲注奖励 · ${ev.tagName || '免费刷新标签'}</span>
        <div class="cel-money-hero">免费刷新 ×${granted}</div>
        <div class="cel-subtitle">下次进店可免费刷新 ${totalFree} 次（不消耗金币，离店重置）</div>
        <div class="cel-skip-hint">点击卡片或按 Space 快速跳过</div>
      `;
      el.celebrationLayer.appendChild(card);

      vfx.skipTagBurst(cx, cy, diceAccent);
      audio.playSkipTagBurst();
      audio.playDeal();

      await waitCelMs(1700, cancelSignal);
    } else if (ev.rewardKind === 'juggle') {
      const granted = ev.tempHandSizeGranted || 2;
      const juggleAccent = ev.tagColor || '#38bdf8';
      card.style.setProperty('--cel-accent', juggleAccent);
      card.style.setProperty('--cel-accent-soft', 'rgba(56, 189, 248, 0.34)');
      card.style.setProperty('--cel-accent-glow', 'rgba(56, 189, 248, 0.72)');
      card.innerHTML = `
        <span class="cel-eyebrow">${ev.tagIcon || '🤹'} 跳过盲注奖励 · ${ev.tagName || '杂耍标签'}</span>
        <div class="cel-money-hero">手牌上限 +${granted}</div>
        <div class="cel-subtitle">仅下一回合生效（本回合手牌上限临时 +${state.tempHandSizeBonus || granted}，过盲恢复）</div>
        <div class="cel-skip-hint">点击卡片或按 Space 快速跳过</div>
      `;
      el.celebrationLayer.appendChild(card);

      vfx.skipTagBurst(cx, cy, juggleAccent);
      audio.playSkipTagBurst();
      audio.playDeal();

      await waitCelMs(1700, cancelSignal);
    } else if (ev.rewardKind === 'investment') {
      const deferred = ev.deferredMoney ?? 18;
      const pendingTotal = ev.pendingInvestmentBonus ?? state.pendingInvestmentBonus ?? deferred;
      card.innerHTML = `
        <span class="cel-eyebrow">${ev.tagIcon || '💰'} 跳过盲注奖励 · ${ev.tagName || '投资标签'}</span>
        <div class="cel-money-hero">+$${formatNum(deferred)}</div>
        <div class="cel-subtitle">投资标签已存：击败本轮 Boss 结算时一次性发放（累计待兑现 $${formatNum(pendingTotal)}）</div>
        <div class="cel-skip-hint">点击卡片或按 Space 快速跳过</div>
      `;
      el.celebrationLayer.appendChild(card);

      vfx.skipTagBurst(cx, cy, accent);
      audio.playSkipTagBurst();
      audio.playCoin();

      await waitCelMs(1750, cancelSignal);
    } else if (ev.rewardKind === 'money') {
      const gained = ev.deltaMoney || 0;
      card.innerHTML = `
        <span class="cel-eyebrow">${ev.tagIcon || '💰'} 跳过盲注奖励 · ${ev.tagName}</span>
        <div class="cel-money-hero">+$${formatNum(gained)}</div>
        <div class="cel-subtitle">${ev.tagDesc} · 当前金币 $${formatNum(ev.moneyAfter ?? state.money)}</div>
        <div class="cel-skip-hint">点击卡片或按 Space 快速跳过</div>
      `;
      el.celebrationLayer.appendChild(card);

      vfx.skipTagBurst(cx, cy, accent);
      vfx.moneyFountain({ left: cx, top: cy, width: 0, height: 0 }, el.moneyCard, Math.max(6, gained));
      audio.playSkipTagBurst();
      audio.playSkipMoneyCascade(gained);

      el.moneyCard.classList.remove('money-bump');
      void el.moneyCard.offsetWidth;
      el.moneyCard.classList.add('money-bump');
      setTimeout(() => el.moneyCard.classList.remove('money-bump'), 450);

      await waitCelMs(1600, cancelSignal);
    } else if (ev.rewardKind === 'joker') {
      const j = ev.joker;
      if (j) {
        const edCls = j.edition ? ` ed-${j.edition}` : '';
        const edPill = j.edition ? `<span class="ed-pill">${EDITION_LABEL[j.edition] || j.edition}</span>` : '';
        card.innerHTML = `
          <span class="cel-eyebrow">${ev.tagIcon || '🃏'} 跳过盲注奖励 · ${ev.tagName}</span>
          <div class="cel-joker-showcase">
            <div class="cel-joker-portrait${edCls}" data-cel-portrait></div>
            <div class="cel-joker-meta">
              <div class="cel-joker-badges">
                <span class="rarity-pill ${rarityClass(j.rarity, 'joker')}">${j.rarity}</span>
                ${edPill}
                <span class="joker-badge" style="border-color:${j.accent || '#fbbf24'}">${j.badge || ''}</span>
              </div>
              <div class="cel-joker-name">${j.name}</div>
              <div class="cel-joker-desc">${formatRichDesc(j.desc)}</div>
            </div>
          </div>
          <div class="cel-skip-hint">已加入顶栏小丑槽位 · 点击或按 Space 跳过</div>
        `;
        const portraitEl = card.querySelector('[data-cel-portrait]');
        const fb = document.createElement('div');
        fb.style.width = '54px';
        fb.style.height = '54px';
        fb.innerHTML = renderItemSvg({ itemType: 'joker', id: j.id, accent: j.accent });
        portraitEl.appendChild(fb);
        const artUrl = getJokerArtUrl(j.art);
        if (artUrl) {
          portraitEl.appendChild(createProgressiveImg(artUrl, j.name, '', fb));
        }

        el.celebrationLayer.appendChild(card);
        vfx.skipTagBurst(cx, cy, j.edition === 'holo' ? '#f472b6' : accent);
        audio.playSkipJokerAcquire(j.edition === 'holo');

        const rackNode = el.jokerRack.querySelector(`[data-joker-uid="${j.uid}"]`);
        if (rackNode) {
          rackNode.classList.remove('just-acquired');
          void rackNode.offsetWidth;
          rackNode.classList.add('just-acquired');
          const jr = rackNode.getBoundingClientRect();
          vfx.burst(jr.left + jr.width / 2, jr.top + jr.height / 2, j.edition === 'holo' ? '#f472b6' : '#fde047', 18);
          setTimeout(() => rackNode.classList.remove('just-acquired'), 650);
        }

        await waitCelMs(2050, cancelSignal);
      } else {
        card.innerHTML = `
          <span class="cel-eyebrow">${ev.tagIcon || '🃏'} ${ev.tagName}</span>
          <div class="cel-title">小丑槽位已满</div>
          <div class="cel-subtitle">当前已有 ${state.jokers.length}/${state.maxJokers || 5} 张小丑，未能收入新小丑</div>
        `;
        el.celebrationLayer.appendChild(card);
        audio.playModal(false);
        await waitCelMs(1250, cancelSignal);
      }
    } else if (ev.rewardKind === 'planets') {
      const ups = Array.isArray(ev.upgrades) ? ev.upgrades : [];
      const planetTitle = ups.length === 1
        ? `${ups[0].handName} 轨道跃升 +${ups[0].deltaLevels || Math.max(1, (ups[0].toLevel || 2) - (ups[0].fromLevel || 1))} 级!`
        : '星辰牌型跃升!';
      card.innerHTML = `
        <div class="cel-head">
          <div class="cel-planet-orb">${renderItemSvg({ itemType: 'planet', accent })}</div>
          <div style="text-align:left;">
            <span class="cel-eyebrow">${ev.tagIcon || '🪐'} 跳过盲注奖励 · ${ev.tagName}</span>
            <div class="cel-title">${planetTitle}</div>
          </div>
        </div>
        <div class="cel-upgrade-list">
          ${ups.map((u, idx) => renderUpgradeRowHtml(u, idx)).join('')}
        </div>
        <div class="cel-skip-hint">点击卡片或按 Space 快速跳过</div>
      `;
      el.celebrationLayer.appendChild(card);

      vfx.skipTagBurst(cx, cy, accent);
      audio.playSkipTagBurst();
      audio.playPlanetLevelUp(0);

      await waitCelMs(240, cancelSignal);
      ups.forEach((u, idx) => {
        const row = card.querySelector(`[data-cel-row="${idx}"]`);
        const lvEl = row && row.querySelector('[data-cel-lv]');
        if (lvEl) {
          lvEl.textContent = `Lv.${u.toLevel}`;
          lvEl.classList.add('pop-step');
        }
      });

      await waitCelMs(210, cancelSignal);
      vfx.planetShockwave(cx, cy, ups[0]?.planetColor || accent);
      ups.forEach((u, idx) => {
        const row = card.querySelector(`[data-cel-row="${idx}"]`);
        const chipsBox = row && row.querySelector('[data-cel-chips]');
        const chipsVal = row && row.querySelector('[data-cel-chips-val]');
        if (chipsBox && chipsVal) {
          chipsVal.textContent = formatNum(u.toChips);
          chipsBox.classList.add('pop-step');
        }
      });
      if (!cancelSignal.cancelled) audio.playStatStepUp(false);

      await waitCelMs(210, cancelSignal);
      ups.forEach((u, idx) => {
        const row = card.querySelector(`[data-cel-row="${idx}"]`);
        const multBox = row && row.querySelector('[data-cel-mult]');
        const multVal = row && row.querySelector('[data-cel-mult-val]');
        if (multBox && multVal) {
          multVal.textContent = formatNum(u.toMult);
          multBox.classList.add('pop-step');
        }
      });
      if (!cancelSignal.cancelled) audio.playStatStepUp(true);

      await waitCelMs(1350, cancelSignal);
    }
  } else if (spec.kind === 'joker_extinct') {
    const ev = spec.event;
    const reason = ev.reason || 'extinct';
    const theme = reason === 'melted'
      ? {
          accent: '#38bdf8',
          soft: 'rgba(56, 189, 248, 0.34)',
          glow: 'rgba(56, 189, 248, 0.72)',
          eyebrow: '🍦 融化！MELTED!',
          title: `${ev.name || '冰淇淋'} 已全部融化!`,
          fallbackMsg: '冰淇淋已经完全融化，从小丑槽中消失',
        }
      : reason === 'eaten'
        ? {
            accent: '#fb923c',
            soft: 'rgba(251, 146, 60, 0.34)',
            glow: 'rgba(251, 146, 60, 0.72)',
            eyebrow: '🍿 吃光！EATEN!',
            title: `${ev.name || '爆米花'} 已全部吃光!`,
            fallbackMsg: '爆米花已经全部吃光，从小丑槽中消失',
          }
        : {
            accent: '#facc15',
            soft: 'rgba(250, 204, 21, 0.34)',
            glow: 'rgba(250, 204, 21, 0.72)',
            eyebrow: '🍌 灭绝！EXTINCT!',
            title: `${ev.name || '大麦克'} 已灭绝自毁!`,
            fallbackMsg: '香蕉品种已灭绝，从小丑槽中消失',
          };

    card.style.setProperty('--cel-accent', theme.accent);
    card.style.setProperty('--cel-accent-soft', theme.soft);
    card.style.setProperty('--cel-accent-glow', theme.glow);
    const unlockBanner = ev.unlockedCavendish
      ? `<div class="cel-unlock-pill">✨ 传奇「卡文迪什 (×3 倍)」已解锁进入卡池！</div>`
      : '';
    card.innerHTML = `
      <span class="cel-eyebrow">${theme.eyebrow}</span>
      <div class="cel-title">${theme.title}</div>
      <div class="cel-subtitle">${ev.message || theme.fallbackMsg}</div>
      ${unlockBanner}
      <div class="cel-skip-hint">点击卡片或按 Space 快速跳过</div>
    `;
    el.celebrationLayer.appendChild(card);

    vfx.skipTagBurst(cx, cy, theme.accent);
    if (reason === 'extinct') audio.playGlassShatter();
    else audio.playModal(false);
    if (ev.unlockedCavendish) {
      setTimeout(() => { if (!cancelSignal.cancelled) audio.playSkipTagBurst(); }, 180);
    }
    await waitCelMs(reason === 'extinct' ? 2100 : 1650, cancelSignal);
  }

  activeCelebrationDismiss = null;
  if (!cancelSignal.immediate && !prefersReducedMotion()) {
    card.classList.add('cel-exiting');
    await new Promise(r => setTimeout(r, 180));
  }
  if (card.parentNode) card.remove();
  if (celebrationQueue.length === 0) {
    el.celebrationLayer.classList.add('hidden');
    el.celebrationLayer.classList.remove('banner-top');
  }
}

async function runCelebrationLoop() {
  if (celebrationRunning) return;
  celebrationRunning = true;
  try {
    while (celebrationQueue.length > 0) {
      const next = celebrationQueue.shift();
      await playSingleCelebration(next);
    }
  } finally {
    celebrationRunning = false;
    activeCelebrationDismiss = null;
    el.celebrationLayer.classList.add('hidden');
    el.celebrationLayer.classList.remove('banner-top');
  }
}

// ===== Event Feedback Processor (Level-Ups, Skip Rewards, Seals, Wheel, DNA, Secret Hands) =====
function processNewEvents() {
  const evs = state.events || [];
  if (evs.length === 0) return;

  const fresh = [];
  for (const ev of evs) {
    if (!ev) continue;
    const evId = Number.isFinite(ev.id) ? ev.id : 0;
    if (evId > lastProcessedEventId) {
      fresh.push(ev);
      lastProcessedEventId = evId;
    }
  }
  if (fresh.length === 0) return;

  let levelUpCombo = 0;
  for (const ev of fresh) {
    const kind = ev.type || ev.kind;
    if (kind === 'hand_level_up') {
      // Skip tag 'planet_boost' is orchestrated cohesively inside 'skip_reward' (avoid double display)
      if (ev.source === 'skip_tag') continue;
      enqueueCelebration({ kind: 'hand_level_up', event: ev, comboIdx: levelUpCombo++ });
    } else if (kind === 'skip_reward') {
      enqueueCelebration({ kind: 'skip_reward', event: ev });
    } else if (kind === 'wheel_result') {
      const targetEl = ev.jokerUid ? el.jokerRack.querySelector(`[data-joker-uid="${ev.jokerUid}"]`) : el.jokerRack;
      vfx.pop(targetEl || el.jokerRack, ev.message || (ev.success ? '命运之轮生效!' : '命运之轮未命中'), ev.success ? 'xmult' : 'debuff');
      if (ev.success && targetEl) vfx.cardTransformFlash(targetEl, '#fde047');
    } else if (kind === 'seal_trigger') {
      const label = ev.seal === 'purple' ? `★ 紫封生成 ${ev.createdName}` : `🪐 蓝封生成 ${ev.planetName || ev.createdName}`;
      vfx.pop(el.consumableRack, label, ev.seal === 'purple' ? 'retrigger' : 'chips');
    } else if (kind === 'joker_dna') {
      vfx.pop(el.jokerRack, '🧬 双螺旋复制卡牌!', 'chips');
    } else if (kind === 'secret_hand_unlock') {
      vfx.pop(el.scoreMachine, `🌌 解锁隐藏牌型：${ev.handName || ev.handId}!`, 'xmult');
      vfx.packRevealBurst(viewW * 0.5, viewH * 0.35, '#c084fc');
    } else if (kind === 'joker_extinct') {
      enqueueCelebration({ kind: 'joker_extinct', event: ev });
    } else if (kind === 'joker_safe') {
      const targetEl = ev.jokerUid ? el.jokerRack.querySelector(`[data-joker-uid="${ev.jokerUid}"]`) : el.jokerRack;
      vfx.pop(targetEl || el.jokerRack, `🍌 ${ev.name || '大麦克'} 安全!`, 'gold');
    } else if (kind === 'joker_scale') {
      const targetEl = ev.jokerUid ? el.jokerRack.querySelector(`[data-joker-uid="${ev.jokerUid}"]`) : el.jokerRack;
      const msg = ev.id === 'egg_joker'
        ? `🥚 金蛋增值 +$${ev.deltaSell || 3} (卖 $${ev.sellValue ?? ''})`
        : (ev.message || '小丑成长!');
      vfx.pop(targetEl || el.jokerRack, msg, 'gold');
    }
  }
}

function renderAll() {
  audio.setBossMode(!!state.boss);
  const preview = state.screen === 'blind' && !isAnimating && state.selectedUids.length
    ? getHandPreview(state)
    : null;
  renderSidebar(preview);
  renderJokers();
  renderConsumables();
  renderCenterStage(preview);
  renderHand(null, preview);
  renderEndOverlay();
  deckViewer.update(state);
  recordProfileFromState(state, false);
  saveRunToStorage(state);
  processNewEvents();
}

// ===== Scoring Choreography with Proportional Feedback, Retriggers & Fast-Forward =====
async function sleepStep(ms) {
  if (skipScoring || prefersReducedMotion()) return;
  const dur = Math.max(18, Math.round(ms / animSpeed));
  return new Promise(resolve => {
    const start = performance.now();
    const tick = () => {
      if (skipScoring || performance.now() - start >= dur) resolve();
      else requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });
}

function requestSkipScoring() {
  if (!isAnimating) return;
  skipScoring = true;
  vfx.skipActive();
}

async function playHandAnimated() {
  if (isAnimating || state.screen !== 'blind' || state.selectedUids.length === 0 || state.handsLeft <= 0) return;
  isAnimating = true;
  skipScoring = false;
  endDragSelect();
  hidePopover();
  hideHoverTooltip();

  el.progressFill.parentElement.style.removeProperty('--projected');
  const prevRoundScore = state.roundScore;
  const prevMoney = state.money;
  const playedSnapshot = state.hand.filter(c => state.selectedUids.includes(c.uid));
  const remainingSnapshot = state.hand.filter(c => !state.selectedUids.includes(c.uid));

  state = applyAction(state, state.selfId, { type: 'play' }, { tick: state.tick, now: 0 });
  if (state.dailyDate) recordDailyScore(state);
  const bd = state.lastBreakdown;
  const scoringUidSet = new Set((bd && bd.evalResult && bd.evalResult.scoringCards ? bd.evalResult.scoringCards : []).map(c => c.uid));

  renderHand(remainingSnapshot);
  el.handsLeft.textContent = String(state.handsLeft);
  el.playZone.classList.remove('hidden');
  el.cashoutPanel.classList.add('hidden');
  el.skipAnimPill.classList.remove('hidden');
  el.playedCardsRow.innerHTML = '';

  const cardElMap = new Map();
  playedSnapshot.forEach((c, idx) => {
    const node = buildPlayingCardEl(c, -1, false);
    if (!prefersReducedMotion()) {
      node.classList.add('played-enter');
      node.style.animationDelay = `${idx * 28}ms`;
    }
    if (scoringUidSet.size > 0 && !scoringUidSet.has(c.uid)) {
      node.classList.add('non-scoring');
    }
    el.playedCardsRow.appendChild(node);
    cardElMap.set(c.uid, node);
  });

  audio.playPlayLaunch(playedSnapshot.length);
  await sleepStep(140);

  let stepIdx = 0;
  let runningMoney = prevMoney;

  for (const step of bd.steps) {
    if (step.kind === 'base') {
      el.previewHandName.textContent = step.handName;
      el.previewHandLevel.textContent = `Lv.${step.level}`;
      el.chipsVal.textContent = formatNum(step.chips);
      el.multVal.textContent = formatNum(step.mult);
      el.handTotalBanner.textContent = bd.invalidPsychic ? '通灵盲注：未出满 5 张牌，得分 0！' : `${bd.evalResult.name} 连锁计分中...`;
      el.handTotalBanner.classList.toggle('warn', !!bd.invalidPsychic);
      el.handTotalBanner.classList.remove('hidden');
      await sleepStep(130);
    } else if (step.kind === 'retrigger') {
      const cardNode = step.cardUid ? (cardElMap.get(step.cardUid) || el.handCardsRow.querySelector(`[data-uid="${step.cardUid}"]`)) : null;
      const jokerNode = step.jokerUid ? el.jokerRack.querySelector(`[data-joker-uid="${step.jokerUid}"]`) : null;
      const anchor = cardNode || jokerNode || el.playedCardsRow;

      if (!skipScoring) {
        if (cardNode) cardNode.classList.add('retriggering');
        if (jokerNode) jokerNode.classList.add('retriggering');
        audio.playRetrigger(stepIdx++);
        vfx.retriggerHalo(anchor, step.source === 'red_seal' ? '#f43f5e' : '#c084fc');
        vfx.pop(anchor, step.deltaText || '再次触发!', 'retrigger', { speedMult: animSpeed });
        await sleepStep(155);
        if (cardNode) cardNode.classList.remove('retriggering');
        if (jokerNode) jokerNode.classList.remove('retriggering');
      }
    } else if (step.kind === 'card_gold_seal') {
      const cardNode = cardElMap.get(step.cardUid);
      runningMoney += (step.deltaMoney || 3);
      el.moneyVal.textContent = `$${runningMoney}`;
      if (!skipScoring) {
        if (cardNode) cardNode.classList.add('scoring');
        audio.playSealGold();
        vfx.pop(cardNode || el.moneyCard, step.deltaText || '+$3 金封', 'gold', { speedMult: animSpeed });
        if (cardNode) vfx.coinFlight(cardNode, el.moneyCard, 5);
        await sleepStep(150);
        if (cardNode) cardNode.classList.remove('scoring');
      }
    } else if (step.kind === 'card_chips' || step.kind === 'card_enhance' || step.kind === 'card_debuff') {
      const cardNode = cardElMap.get(step.cardUid);
      el.chipsVal.textContent = formatNum(step.chips);
      el.multVal.textContent = formatNum(step.mult);

      if (!skipScoring) {
        if (cardNode) cardNode.classList.add('scoring');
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
          await vfx.hitstop(Math.round(45 / animSpeed));
        } else if (step.tone === 'money' || (step.deltaMoney || 0) > 0) {
          runningMoney += (step.deltaMoney || 20);
          el.moneyVal.textContent = `$${runningMoney}`;
          audio.playSealGold();
          vfx.pop(cardNode || el.moneyCard, step.deltaText || `幸运 +$${step.deltaMoney || 20}!`, 'gold', { speedMult: animSpeed });
          if (cardNode) vfx.coinFlight(cardNode, el.moneyCard, 7);
          vfx.shake('light');
        } else {
          vfx.pop(cardNode, step.deltaText, 'debuff', { speedMult: animSpeed });
        }
        await sleepStep(165);
        if (cardNode) cardNode.classList.remove('scoring');
      }
    } else if (step.kind === 'joker' || step.kind === 'style') {
      const jokerNode = step.kind === 'style' ? el.playedCardsRow : el.jokerRack.querySelector(`[data-joker-uid="${step.jokerUid}"]`);
      el.chipsVal.textContent = formatNum(step.chips);
      el.multVal.textContent = formatNum(step.mult);

      if (!skipScoring) {
        if (jokerNode) jokerNode.classList.add('triggering');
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
          await vfx.hitstop(Math.round(55 / animSpeed));
        }
        if (jokerNode) {
          const jr = jokerNode.getBoundingClientRect();
          vfx.burst(jr.left + jr.width / 2, jr.top + jr.height / 2, step.tone === 'chips' ? '#38bdf8' : '#fbbf24', 12);
        }
        await sleepStep(190);
        if (jokerNode) jokerNode.classList.remove('triggering');
      }
    } else if (step.kind === 'hand_steel') {
      const heldNode = step.cardUid ? el.handCardsRow.querySelector(`[data-uid="${step.cardUid}"]`) : null;
      el.multVal.textContent = formatNum(step.mult);
      if (!skipScoring) {
        if (heldNode) heldNode.classList.add('scoring');
        audio.playXMult(stepIdx++, 1.5);
        vfx.pulseBox(el.multBox, 'xmult');
        vfx.pop(heldNode || el.multBox, step.deltaText, 'xmult', { speedMult: animSpeed });
        await sleepStep(165);
        if (heldNode) heldNode.classList.remove('scoring');
      }
    } else if (step.kind === 'total') {
      if (bd.brokenCardUids && bd.brokenCardUids.length > 0 && !skipScoring) {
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
      el.handTotalBanner.classList.remove('warn');
      el.handTotalBanner.classList.remove('hidden');
      const newRoundScore = prevRoundScore + step.handScore;
      const pct = Math.min(100, (newRoundScore / Math.max(1, state.blindTarget)) * 100);
      el.progressFill.style.width = `${pct.toFixed(1)}%`;

      audio.playScoreSlam(big, overkill);
      if (!skipScoring) {
        vfx.shake(overkill ? 'heavy' : big ? 'medium' : 'light');
        vfx.scoreImpact(el.playedCardsRow, step.handScore, state.blindTarget, newRoundScore >= state.blindTarget, animSpeed);
        await vfx.rollNumber(el.roundScore, prevRoundScore, newRoundScore, Math.round(340 / animSpeed), (p) => audio.playOdometerTick(p));
        await sleepStep(160);
      } else {
        el.roundScore.textContent = formatNum(newRoundScore);
      }
    }
  }

  vfx.setFire(0);
  audio.setFireIntensity(0);
  el.skipAnimPill.classList.add('hidden');

  if (state.result === 'win') {
    audio.playWin();
    vfx.burst(viewW * 0.5, viewH * 0.45, '#fde047', 46, { ring: true });
    recordProfileFromState(state, true);
    clearSavedRun();
  } else if (state.result === 'loss') {
    audio.playLoss();
    recordProfileFromState(state, true);
    clearSavedRun();
  } else if (state.screen === 'cashout') {
    audio.playBlindBeat();
  }

  isAnimating = false;
  skipScoring = false;
  renderAll();
}

function dispatch(action) {
  const prevResult = state.result;
  state = applyAction(state, state.selfId, action, { tick: state.tick, now: 0 });
  if (state.dailyDate && action.type === 'play') recordDailyScore(state);
  if (!prevResult && state.result) {
    recordProfileFromState(state, true);
    clearSavedRun();
  }
  renderAll();
}

function syncSpeedButton() {
  el.btnSpeed.textContent = `倍速 ${animSpeed}×`;
  el.btnSpeed.classList.toggle('active-fast', animSpeed > 1);
  if (el.mmSpeed) {
    el.mmSpeed.textContent = `⚡ 倍速 ${animSpeed}×`;
    el.mmSpeed.classList.toggle('is-active', animSpeed > 1);
  }
}

// ===== Event Wiring =====
function resetDomPools() {
  handDomMap.clear();
  jokerDomMap.clear();
  el.handCardsRow.innerHTML = '';
  el.jokerRack.innerHTML = '';
}

function startRun(options, saved = null) {
  audio.unlock();
  audio.playDeal();
  clearCelebrations();
  resetDomPools();
  if (saved) {
    state = saved;
  } else {
    const seed = options.seed ?? generateRandomSeed();
    state = setup({ tick: 0, now: 0 }, ['player-1'], { ...options, seed });
    if (options.dailyDate) state.dailyDate = options.dailyDate;
  }
  syncEventCursor(state);
  hasStarted = true;
  el.appShell.inert = false;
  el.titleOverlay.classList.add('hidden');
  renderAll();
}

// After a fast swipe Chromium can suppress the next synthesized click.
// Handle one stationary touch on a hand control and cancel the synthetic click.
for (const button of [el.btnPlay, el.btnDiscard, el.btnClearSel, el.btnSortRank, el.btnSortSuit]) {
  let tap = null;
  button.addEventListener('touchstart', ev => {
    tap = ev.touches.length === 1 && !button.disabled && !isAnimating ? ev.touches[0] : null;
  }, { passive: true });
  button.addEventListener('touchmove', ev => {
    if (!tap) return;
    const point = ev.touches[0];
    if (ev.touches.length !== 1 || Math.hypot(point.clientX - tap.clientX, point.clientY - tap.clientY) > 12) tap = null;
  }, { passive: true });
  button.addEventListener('touchend', ev => {
    const start = tap;
    tap = null;
    if (!start || !ev.cancelable || ev.touches.length || ev.defaultPrevented) return;
    const point = ev.changedTouches[0];
    if (point.identifier !== start.identifier || !button.contains(document.elementFromPoint(point.clientX, point.clientY))) return;
    ev.preventDefault();
    if (!isAnimating) button.click();
  }, { passive: false });
}

el.btnPlay.addEventListener('click', () => {
  audio.unlock();
  playHandAnimated();
});

el.skipAnimPill.addEventListener('click', requestSkipScoring);
el.playZone.addEventListener('click', () => {
  if (isAnimating) requestSkipScoring();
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

function handleShiftSelected(dir) {
  if (isAnimating || state.selectedUids.length === 0) return;
  audio.playReorderSnap(dir < 0 ? -0.15 : 0.15);
  dispatch({ type: 'shiftSelectedHand', dir });
}

function handleSwapSelected() {
  if (isAnimating || state.selectedUids.length !== 2) return;
  audio.playReorderSnap(0);
  dispatch({ type: 'swapHandCards' });
}

el.btnHandSwap?.addEventListener('click', handleSwapSelected);
el.btnPackSwap?.addEventListener('click', handleSwapSelected);

document.getElementById('btn-cashout').addEventListener('click', () => {
  const earn = (state.cashoutInfo && state.cashoutInfo.totalEarn) || 5;
  audio.playCashRegister();
  vfx.moneyFountain(el.btnCashout || el.cashoutPanel, el.moneyCard, Math.max(6, earn));
  el.moneyCard.classList.remove('money-bump');
  void el.moneyCard.offsetWidth;
  el.moneyCard.classList.add('money-bump');
  setTimeout(() => el.moneyCard.classList.remove('money-bump'), 450);
  dispatch({ type: 'cashOut' });
});

el.btnReroll.addEventListener('click', () => {
  closeMarketInspector();
  audio.playDeal();
  dispatch({ type: 'reroll' });
});

document.getElementById('btn-next-round').addEventListener('click', () => {
  closeMarketInspector();
  audio.playSelect(true);
  dispatch({ type: 'leaveShop' });
});

el.btnSkipPack.addEventListener('click', () => {
  audio.playModal(false);
  dispatch({ type: 'skipPack' });
});

document.getElementById('btn-run-info').addEventListener('click', () => {
  renderHandInfoTable();
  audio.playModal(true);
  el.infoOverlay.classList.remove('hidden');
});

el.btnShopMobileHands?.addEventListener('click', () => {
  hidePopover();
  renderHandInfoTable();
  audio.playModal(true);
  el.infoOverlay.classList.remove('hidden');
});

el.btnShopMobileDeck?.addEventListener('click', () => {
  hidePopover();
  deckViewer.open();
});

document.getElementById('btn-close-info').addEventListener('click', () => {
  audio.playModal(false);
  el.infoOverlay.classList.add('hidden');
});

function openCollection() {
  renderCollectionModal();
  audio.playModal(true);
  el.collectionOverlay.classList.remove('hidden');
}

document.getElementById('btn-open-collection').addEventListener('click', openCollection);
document.getElementById('btn-collection-hud').addEventListener('click', openCollection);
document.getElementById('btn-close-collection').addEventListener('click', () => {
  audio.playModal(false);
  el.collectionOverlay.classList.add('hidden');
});

el.collectionTabs.addEventListener('click', (ev) => {
  const btn = ev.target.closest('[data-col-tab]');
  if (!btn) return;
  activeCollectionTab = btn.dataset.colTab;
  audio.playSelect(true);
  renderCollectionModal();
});

function toggleSpeedStep() {
  animSpeed = SPEED_STEPS.find(speed => speed > animSpeed) ?? SPEED_STEPS[0];
  speedChosen = true;
  try {
    localStorage.setItem(SPEED_STORAGE_KEY, String(animSpeed));
  } catch {
    // The selected speed still applies for this session.
  }
  tuningConfig.animSpeed = animSpeed;
  syncSpeedButton();
  audio.playSpeedToggle(animSpeed);
}

const MUTE_STORAGE_KEY = 'jg_muted';

function loadSavedMuted() {
  try {
    return localStorage.getItem(MUTE_STORAGE_KEY) === '1';
  } catch {
    return false;
  }
}

function saveMutedPref(flag) {
  try {
    localStorage.setItem(MUTE_STORAGE_KEY, flag ? '1' : '0');
  } catch {
    // Ignore storage errors
  }
}

function syncMuteButtons() {
  const m = audio.isMuted();
  const icon = m ? '🔇' : '🔊';
  if (el.btnMute) {
    const ic = el.btnMute.querySelector('.mute-icon');
    const lb = el.btnMute.querySelector('.mute-label');
    if (ic) ic.textContent = icon;
    if (lb) lb.textContent = m ? ' 音效: 关' : ' 音效: 开';
    el.btnMute.classList.toggle('is-muted', m);
    el.btnMute.setAttribute('aria-pressed', m ? 'true' : 'false');
  }
  if (el.btnMuteTitle) {
    el.btnMuteTitle.classList.toggle('is-muted', m);
    el.btnMuteTitle.setAttribute('aria-pressed', m ? 'true' : 'false');
  }
  if (el.btnShopMobileMute) {
    el.btnShopMobileMute.classList.toggle('is-muted', m);
    el.btnShopMobileMute.setAttribute('aria-pressed', m ? 'true' : 'false');
  }
  if (el.mmMute) {
    el.mmMute.textContent = m ? '🔇 音效: 关' : '🔊 音效: 开';
    el.mmMute.classList.toggle('is-muted', m);
    el.mmMute.setAttribute('aria-pressed', m ? 'true' : 'false');
  }
}

function toggleMuteAudio() {
  audio.unlock();
  const m = audio.toggleMute();
  saveMutedPref(m);
  syncMuteButtons();
}

// Restore saved mute preference immediately on boot
audio.setMuted(loadSavedMuted());
syncMuteButtons();

// Global capture-phase gesture unlock: any first touch/click/key anywhere unlocks WebAudio + iOS speaker bridge
const handleGlobalAudioUnlock = () => {
  if (!audio.started || !audio.ctx || audio.ctx.state !== 'running') {
    audio.unlock();
  }
};
window.addEventListener('touchend', handleGlobalAudioUnlock, { capture: true, passive: true });
window.addEventListener('pointerup', handleGlobalAudioUnlock, { capture: true, passive: true });
window.addEventListener('click', handleGlobalAudioUnlock, { capture: true, passive: true });
window.addEventListener('keydown', handleGlobalAudioUnlock, { capture: true, passive: true });

function returnToTitleMenu() {
  if (isAnimating) return;
  closeMobileMenu();
  audio.playDeal();
  hasStarted = false;
  hidePopover();
  hideSkinPopover();
  hideHoverTooltip();
  el.appShell.inert = true;
  el.endOverlay.classList.add('hidden');
  refreshTitleStatus();
  el.titleOverlay.classList.remove('hidden');
}

function openMobileMenu() {
  if (!el.mobileMenuOverlay) return;
  hidePopover();
  hideSkinPopover();
  audio.playModal(true);
  el.mobileMenuOverlay.classList.remove('hidden');
}

function closeMobileMenu() {
  if (!el.mobileMenuOverlay || el.mobileMenuOverlay.classList.contains('hidden')) return;
  el.mobileMenuOverlay.classList.add('hidden');
}

el.btnSpeed.addEventListener('click', toggleSpeedStep);
el.btnMute.addEventListener('click', toggleMuteAudio);
el.btnMuteTitle?.addEventListener('click', (ev) => {
  ev.stopPropagation();
  toggleMuteAudio();
});
el.btnShopMobileMute?.addEventListener('click', (ev) => {
  ev.stopPropagation();
  toggleMuteAudio();
});

el.btnMobileMenu?.addEventListener('click', (ev) => {
  ev.stopPropagation();
  openMobileMenu();
});
el.btnCloseMobileMenu?.addEventListener('click', () => {
  audio.playModal(false);
  closeMobileMenu();
});
el.mobileMenuOverlay?.addEventListener('click', (ev) => {
  if (ev.target === el.mobileMenuOverlay) {
    audio.playModal(false);
    closeMobileMenu();
  }
});
el.mmSpeed?.addEventListener('click', toggleSpeedStep);
el.mmMute?.addEventListener('click', toggleMuteAudio);
el.mmCollection?.addEventListener('click', () => {
  closeMobileMenu();
  openCollection();
});
el.mmSkin?.addEventListener('click', (ev) => {
  ev.stopPropagation();
  closeMobileMenu();
  audio.unlock();
  toggleSkinPopover();
});
el.mmFullscreen?.addEventListener('click', (ev) => {
  ev.stopPropagation();
  closeMobileMenu();
  handleFullscreenToggle();
});
el.mmNewRun?.addEventListener('click', returnToTitleMenu);

// ===== Smart Fullscreen Controller & iOS PWA True-Fullscreen Guide =====
function isStandalonePwa() {
  if (typeof window === 'undefined') return false;
  if (window.navigator && window.navigator.standalone === true) return true;
  if (typeof window.matchMedia === 'function') {
    if (window.matchMedia('(display-mode: standalone)').matches) return true;
    if (window.matchMedia('(display-mode: fullscreen)').matches) return true;
  }
  return false;
}

function isIosDevice() {
  if (typeof navigator === 'undefined') return false;
  const ua = navigator.userAgent || '';
  return /iPad|iPhone|iPod/i.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
}

function getFullscreenEl() {
  return document.fullscreenElement || document.webkitFullscreenElement || null;
}

function supportsNativeFullscreen() {
  if (isIosDevice()) return false;
  const root = document.documentElement;
  return !!(root && (typeof root.requestFullscreen === 'function' || typeof root.webkitRequestFullscreen === 'function'));
}

function syncFullscreenButtons() {
  const standalone = isStandalonePwa();
  const inFs = !!getFullscreenEl();
  const triggers = [el.btnFullscreen, el.btnFullscreenTitle, el.mmFullscreen].filter(Boolean);
  for (const btn of triggers) {
    btn.classList.toggle('hidden', standalone);
    btn.classList.toggle('is-fs', inFs);
    const lbl = btn.querySelector('.fs-btn-label');
    if (lbl) lbl.textContent = inFs ? '退出全屏' : (btn === el.mmFullscreen ? '全屏游玩' : '全屏');
    btn.setAttribute('aria-pressed', inFs ? 'true' : 'false');
  }
}

function openIosFsGuide() {
  if (!el.iosFsOverlay) return;
  audio.playModal(true);
  el.iosFsOverlay.classList.remove('hidden');
}

function closeIosFsGuide() {
  if (!el.iosFsOverlay || el.iosFsOverlay.classList.contains('hidden')) return;
  audio.playModal(false);
  el.iosFsOverlay.classList.add('hidden');
}

async function handleFullscreenToggle() {
  audio.unlock();
  if (isStandalonePwa()) return;

  if (!supportsNativeFullscreen()) {
    openIosFsGuide();
    return;
  }

  try {
    if (getFullscreenEl()) {
      const exitFn = document.exitFullscreen || document.webkitExitFullscreen;
      if (exitFn) await exitFn.call(document);
    } else {
      const root = document.documentElement;
      const reqFn = root.requestFullscreen || root.webkitRequestFullscreen;
      if (reqFn) await reqFn.call(root);
      else openIosFsGuide();
    }
    audio.playSelect(true);
  } catch {
    openIosFsGuide();
  }
  syncFullscreenButtons();
}

el.btnFullscreen?.addEventListener('click', (ev) => {
  ev.stopPropagation();
  handleFullscreenToggle();
});

el.btnFullscreenTitle?.addEventListener('click', (ev) => {
  ev.stopPropagation();
  handleFullscreenToggle();
});

document.getElementById('btn-close-ios-fs')?.addEventListener('click', closeIosFsGuide);
document.getElementById('btn-ok-ios-fs')?.addEventListener('click', closeIosFsGuide);
el.iosFsOverlay?.addEventListener('click', (ev) => {
  if (ev.target === el.iosFsOverlay) closeIosFsGuide();
});

document.addEventListener('fullscreenchange', syncFullscreenButtons);
document.addEventListener('webkitfullscreenchange', syncFullscreenButtons);

el.btnSkin.addEventListener('click', (ev) => {
  ev.stopPropagation();
  audio.unlock();
  toggleSkinPopover();
});

document.getElementById('btn-new-run').addEventListener('click', returnToTitleMenu);

document.getElementById('btn-end-menu').addEventListener('click', returnToTitleMenu);
document.getElementById('btn-replay').addEventListener('click', () => {
  startRun({ stake: state.stake, playStyle: state.playStyle, seed: state.initialSeed });
});
document.getElementById('btn-restart-end').addEventListener('click', () => {
  const options = { stake: state.stake, playStyle: state.playStyle };
  if (state.dailyDate) {
    options.seed = state.seedCode;
    options.dailyDate = state.dailyDate;
  }
  startRun(options);
});

el.endSeedPill?.addEventListener('click', () => {
  audio.playSelect(true);
  copySeedToClipboard(state.seedCode, el.endSeedPill);
});

el.infoSeedPill?.addEventListener('click', () => {
  audio.playSelect(true);
  copySeedToClipboard(state.seedCode, el.infoSeedPill);
});

el.btnEndless.addEventListener('click', () => {
  audio.playWin();
  dispatch({ type: 'continueEndless' });
});

document.addEventListener('click', (ev) => {
  if (performance.now() - lastSpatialDragEndAt < 260) return;
  if (activePopoverKey !== null && !el.jokerPopover.contains(ev.target)) {
    hidePopover();
  }
  if (!el.skinPopover.classList.contains('hidden') && !el.skinPopover.contains(ev.target) && ev.target !== el.btnSkin && ev.target !== el.mmSkin) {
    hideSkinPopover();
  }
});

window.addEventListener('keydown', (ev) => {
  if (!hasStarted) {
    if (document.getElementById('lobby-dialog').open) return;
    if (ev.key === 'Escape') {
      el.collectionOverlay.classList.add('hidden');
      closeIosFsGuide();
      return;
    }
    if (ev.key === 'm' || ev.key === 'M') toggleMuteAudio();
    if (ev.target.closest?.('button')) return;
    if ((ev.key === 'Enter' || ev.key === ' ') && el.collectionOverlay.classList.contains('hidden') && (!el.iosFsOverlay || el.iosFsOverlay.classList.contains('hidden'))) {
      ev.preventDefault();
      document.getElementById('start').click();
    }
    return;
  }
  if (ev.key === 'Escape') {
    if (dismissActiveCelebration()) return;
    closeMobileMenu();
    closeIosFsGuide();
    if (el.marketInspector.contains(document.activeElement)) inspectedProduct?.focus({ preventScroll: true });
    closeMarketInspector();
    el.infoOverlay.classList.add('hidden');
    el.collectionOverlay.classList.add('hidden');
    hidePopover();
    hideSkinPopover();
    hideHoverTooltip();
    return;
  }
  if ((ev.key === ' ' || ev.key === 'Enter') && activeCelebrationDismiss) {
    ev.preventDefault();
    dismissActiveCelebration();
    return;
  }
  if (deckViewer.isOpen() || (state.result && !isAnimating)) return;
  if (!el.mobileMenuOverlay.classList.contains('hidden') ||
      !el.collectionOverlay.classList.contains('hidden') ||
      !el.iosFsOverlay.classList.contains('hidden')) return;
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
  if (!el.infoOverlay.classList.contains('hidden')) return;
  if (ev.key === 'm' || ev.key === 'M') {
    el.btnMute.click();
    return;
  }
  if (ev.key === 'f' || ev.key === 'F') {
    el.btnSpeed.click();
    return;
  }
  if (ev.key === 'k' || ev.key === 'K') {
    toggleSkinPopover();
    return;
  }
  if (isAnimating) {
    if (ev.key === ' ' || ev.key === 'Enter') {
      ev.preventDefault();
      requestSkipScoring();
    }
    return;
  }
  if (state.screen !== 'blind') return;

  if (ev.key >= '1' && ev.key <= '9') {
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
      playStyle: state.playStyle,
      dailyDate: state.dailyDate || null,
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
      consumableCount: (state.consumables || []).length,
      maxConsumables: state.maxConsumables || 2,
      vouchersOwned: (state.vouchersOwned || []).length,
      packKind: state.pack ? state.pack.kind : null,
      unlockedSecretHands: (state.unlockedSecretHands || []).length,
      celebrationActive: celebrationRunning,
      cardSkin: activeCardSkin,
      seedCode: state.seedCode || null,
      initialSeed: state.initialSeed || null,
      selectedUids: state.selectedUids.slice(),
      handCards: state.hand.map(c => `${c.rank}-${c.suit}`),
      packHandCards: state.pack && Array.isArray(state.pack.hand) ? state.pack.hand.map(c => `${c.rank}-${c.suit}`) : [],
    };
  },
  getAudioState() {
    return audio.getDiagnostics();
  },
  getStats() {
    return {
      fps: Math.round(fpsEstimate),
      drawCalls: 2,
      triangles: 0,
      entities: state.hand.length + state.jokers.length + (state.consumables || []).length,
      tick: state.tick,
    };
  },
  sendAction(action) {
    if (!action || typeof action !== 'object') return;
    if (action.type === 'start') {
      hasStarted = true;
      el.appShell.inert = false;
      el.titleOverlay.classList.add('hidden');
      renderAll();
      return;
    }
    if (action.type === 'openShopPreview') {
      state.roundScore = state.blindTarget;
      state.cashoutInfo = { blindName: state.blindName, blindReward: 3, handsBonus: 2, interest: 0, goldBonus: 0, jokerBonus: 0, blueSealPlanets: [], totalEarn: 5 };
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
    if (action.type === 'setCardSkin') {
      applyCardSkin(action.skin || 'classic', { announce: !!action.announce });
      return;
    }
    if (action.type === 'openIosFsGuide') {
      openIosFsGuide();
      return;
    }
    if (action.type === 'closeIosFsGuide') {
      closeIosFsGuide();
      return;
    }
    if (action.type === 'newRun' || action.type === 'restart') {
      const nextAction = { ...action };
      if (nextAction.seed === undefined) nextAction.seed = generateRandomSeed();
      clearCelebrations();
      resetDomPools();
      lastProcessedEventId = 0;
      dispatch(nextAction);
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
      if (Number.isFinite(tuningConfig.animSpeed)) {
        speedChosen = true;
        animSpeed = tuningConfig.animSpeed;
        syncSpeedButton();
      }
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
    const mk = (r, s, uid) => ({ rank: r, suit: s, uid, enhancement: null, seal: null });

    const sf = evaluatePokerHand([mk(10, 'hearts', 1), mk(11, 'hearts', 2), mk(12, 'hearts', 3), mk(13, 'hearts', 4), mk(14, 'hearts', 5)], lv);
    const wheel = evaluatePokerHand([mk(14, 'spades', 1), mk(2, 'hearts', 2), mk(3, 'clubs', 3), mk(4, 'diamonds', 4), mk(5, 'spades', 5)], lv);
    const fh = evaluatePokerHand([mk(9, 'spades', 1), mk(9, 'hearts', 2), mk(9, 'clubs', 3), mk(4, 'diamonds', 4), mk(4, 'spades', 5)], lv);
    const pair = evaluatePokerHand([mk(14, 'spades', 1), mk(14, 'hearts', 2), mk(7, 'clubs', 3), mk(3, 'diamonds', 4)], lv, false);
    const fiveKind = evaluatePokerHand([mk(14, 'spades', 1), mk(14, 'hearts', 2), mk(14, 'clubs', 3), mk(14, 'diamonds', 4), mk(14, 'spades', 5)], lv);
    const s1 = setup({ tick: 0 }, ['player-1'], { stake: 'white' });
    const sGold = setup({ tick: 0 }, ['player-1'], { stake: 'gold' });
    const roundtrip = deserializeRunState(serializeRunState(s1));

    const pokerHands = sf.id === 'straight_flush' && wheel.id === 'straight' && fh.id === 'full_house' && pair.scoringCards.length === 2 && fiveKind.id === 'five_kind';
    const authenticOpening = s1.jokers.length === 0 && s1.money === 4 && s1.maxAnte === 8 && sGold.discardsLeft === 2 && sGold.blindReward === 0;
    const stakeScaling = getBlindTarget(8, 2, null, 'white') === 100000
      && getBlindTarget(8, 2, null, 'green') === 200000
      && getBlindTarget(8, 2, null, 'gold') === 400000
      && getBlindTarget(5, 2, getBossForAnte(5), 'white') === 44000;
    const saveRoundtrip = !!(roundtrip && roundtrip.ante === s1.ante && roundtrip.money === s1.money);

    return {
      ok: pokerHands && authenticOpening && stakeScaling && saveRoundtrip && cardChipValue(14) === 11,
      pokerHands,
      authenticOpening,
      stakeScaling,
      saveRoundtrip,
    };
  },
};

syncEventCursor(state);
initLobby({ loadSavedRun, startRun, audio });
applyCardSkin(activeCardSkin, { announce: false });
refreshTitleStatus();
syncSpeedButton();
syncFullscreenButtons();
renderAll();
