// Joker's Gambit (小丑狂牌) — Authentic 8-Ante Balatro Mathematical Model & Core Logic
// Pure deterministic ESM: no imports, no Math.random, no Date.now.
// Runs identically in browser client.js and headless openmotion_game_simulate.

export const meta = { minPlayers: 1, maxPlayers: 1, tickRate: 30, serverTick: true };

// Authentic Balatro Stake Curves (Patch 1.0.1f Base Chips for Antes 1..8)
// Small Blind = 1x Base, Big Blind = 1.5x Base, Boss Blind = 2x Base (The Wall = 4x Base)
export const STAKES = {
  white: {
    id: 'white',
    name: '白注 · 标准',
    short: '白注',
    color: '#e2e8f0',
    desc: '经典 8 轮底注 (300 → 100,000)，0 小丑 / $4 起步',
    bases: [300, 800, 2000, 5000, 11000, 20000, 35000, 50000],
    smallBlindReward: 3,
    startingDiscards: 3,
  },
  green: {
    id: 'green',
    name: '绿注 · 进阶',
    short: '绿注',
    color: '#4ade80',
    desc: '目标指数加速 (最高 200,000)，小盲注无基础赏金',
    bases: [300, 900, 2600, 8000, 20000, 36000, 60000, 100000],
    smallBlindReward: 0,
    startingDiscards: 3,
  },
  purple: {
    id: 'purple',
    name: '紫注 · 大师',
    short: '紫注',
    color: '#c084fc',
    desc: '高压曲线 (最高 400,000)，小盲注无基础赏金',
    bases: [300, 1000, 3200, 9000, 25000, 60000, 110000, 200000],
    smallBlindReward: 0,
    startingDiscards: 3,
  },
  gold: {
    id: 'gold',
    name: '金注 · 地狱',
    short: '金注',
    color: '#fbbf24',
    desc: '紫注目标 (最高 400,000) + 每关弃牌 -1 (仅 2 次) + 小盲注无赏金',
    bases: [300, 1000, 3200, 9000, 25000, 60000, 110000, 200000],
    smallBlindReward: 0,
    startingDiscards: 2,
  },
};

export const config = {
  W: 16,
  H: 9,
  handSize: 8,
  maxSelect: 5,
  maxJokers: 5,
  maxAnte: 8,
  startingHands: 4,
  startingDiscards: 3,
  startingMoney: 4,      // Authentic Balatro: $4 starting cash, 0 starting Jokers!
  maxInterest: 5,        // $1 per $5 held, capped at $5 ($25 threshold)
  rerollBaseCost: 5,     // Authentic Balatro: $5 base shop reroll (+1 per reroll)
  anteScale: 1.0,
  stake: 'white',
  idleTimeoutTicks: 1800,
};

export const SUITS = ['spades', 'hearts', 'clubs', 'diamonds'];
export const RANKS = [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14]; // 11=J, 12=Q, 13=K, 14=A

// Authentic Balatro Poker Hand Base Chips/Mult & Planet Level Scaling
export const HAND_DEFS = [
  { id: 'straight_flush', name: '同花顺', en: 'Straight Flush',  baseChips: 100, baseMult: 8, levelChips: 40, levelMult: 4, planet: '海王星', planetColor: '#38bdf8' },
  { id: 'four_kind',      name: '四条',   en: 'Four of a Kind',  baseChips: 60,  baseMult: 7, levelChips: 30, levelMult: 3, planet: '火星',   planetColor: '#f87171' },
  { id: 'full_house',     name: '葫芦',   en: 'Full House',      baseChips: 40,  baseMult: 4, levelChips: 25, levelMult: 2, planet: '地球',   planetColor: '#4ade80' },
  { id: 'flush',          name: '同花',   en: 'Flush',           baseChips: 35,  baseMult: 4, levelChips: 15, levelMult: 2, planet: '木星',   planetColor: '#fb923c' },
  { id: 'straight',       name: '顺子',   en: 'Straight',        baseChips: 30,  baseMult: 4, levelChips: 30, levelMult: 3, planet: '土星',   planetColor: '#facc15' },
  { id: 'three_kind',     name: '三条',   en: 'Three of a Kind', baseChips: 30,  baseMult: 3, levelChips: 20, levelMult: 2, planet: '金星',   planetColor: '#fbbf24' },
  { id: 'two_pair',       name: '两对',   en: 'Two Pair',        baseChips: 20,  baseMult: 2, levelChips: 20, levelMult: 1, planet: '天王星', planetColor: '#22d3ee' },
  { id: 'pair',           name: '一对',   en: 'Pair',            baseChips: 10,  baseMult: 2, levelChips: 15, levelMult: 1, planet: '水星',   planetColor: '#94a3b8' },
  { id: 'high_card',      name: '高牌',   en: 'High Card',       baseChips: 5,   baseMult: 1, levelChips: 10, levelMult: 1, planet: '冥王星', planetColor: '#c084fc' },
];

// 8 Authentic Boss Blinds — one per Ante, culminating in Showdown Boss at Ante 8
export const BOSS_DEFS = [
  { id: 'the_hook',      name: '铁钩盲注', mult: 2, desc: '每次出牌后随机弃掉 2 张手牌', badge: '弃牌钩爪' },
  { id: 'the_club',      name: '梅花禁令', mult: 2, desc: '所有 ♣ 梅花牌本回合失效', badge: '♣ 禁用' },
  { id: 'the_psychic',   name: '通灵盲注', mult: 2, desc: '必须恰好打出 5 张牌，否则不计分', badge: '必出5张' },
  { id: 'the_plant',     name: '食人植物', mult: 2, desc: '所有人头牌 (J/Q/K) 本回合失效', badge: 'JQK 禁用' },
  { id: 'the_wall',      name: '铜墙铁壁', mult: 4, desc: '超巨型盲注：目标分数 ×4 倍基数', badge: '高墙 ×4' },
  { id: 'the_flint',     name: '燧石盲注', mult: 2, desc: '牌型基础筹码与基础倍率减半', badge: '基础减半' },
  { id: 'the_ox',        name: '公牛盲注', mult: 2, desc: '打出本局最常打的牌型会将金币归零', badge: '最常清零' },
  { id: 'crimson_heart', name: '猩红钟声', mult: 2, desc: '终极 Boss：每次出牌随机封禁 1 张小丑牌', badge: '终极封丑' },
];

export const SKIP_TAGS = [
  { id: 'investment',   name: '投资标签', desc: '跳过盲注立即获得 +$12', icon: '💰' },
  { id: 'free_joker',   name: '稀有礼盒', desc: '跳过盲注立即获得 1 张罕见/稀有小丑', icon: '🃏' },
  { id: 'planet_boost', name: '天体暴击', desc: '跳过盲注随机升级 2 个牌型', icon: '🪐' },
];

export const JOKER_CATALOG = [
  // Common
  { id: 'classic_joker',  name: '经典小丑', rarity: '普通', tier: 'mult',  cost: 2, art: 'classic', badge: '+4 倍',   accent: '#ef4444', desc: '固定 +4 倍率' },
  { id: 'lusty_hearts',   name: '红桃狂热', rarity: '普通', tier: 'card',  cost: 5, art: null,      badge: '♥+3倍',  accent: '#f43f5e', desc: '打出的每张 ♥ 红桃计分牌 +3 倍率' },
  { id: 'wrath_spades',   name: '黑桃刺客', rarity: '普通', tier: 'card',  cost: 5, art: null,      badge: '♠+3倍',  accent: '#64748b', desc: '打出的每张 ♠ 黑桃计分牌 +3 倍率' },
  { id: 'greedy_diamonds',name: '钻石大亨', rarity: '普通', tier: 'card',  cost: 5, art: null,      badge: '♦+3倍',  accent: '#f59e0b', desc: '打出的每张 ♦ 方块计分牌 +3 倍率' },
  { id: 'glutton_clubs',  name: '梅花魔师', rarity: '普通', tier: 'card',  cost: 5, art: null,      badge: '♣+3倍',  accent: '#10b981', desc: '打出的每张 ♣ 梅花计分牌 +3 倍率' },
  { id: 'half_joker',     name: '半张小丑', rarity: '普通', tier: 'mult',  cost: 5, art: null,      badge: '≤3 +20', accent: '#ec4899', desc: '出牌张数 ≤ 3 张时，+20 倍率' },
  { id: 'jolly_pair',     name: '成双成对', rarity: '普通', tier: 'mult',  cost: 3, art: null,      badge: '对+8倍', accent: '#eab308', desc: '打出牌型包含「一对」时，+8 倍率' },
  { id: 'droll_flush',    name: '霓虹同花', rarity: '普通', tier: 'mult',  cost: 4, art: null,      badge: '花+10倍',accent: '#06b6d4', desc: '打出牌型包含「同花」时，+10 倍率' },
  { id: 'scary_face',     name: '人头盛宴', rarity: '普通', tier: 'chips', cost: 4, art: null,      badge: 'JQK+30', accent: '#a855f7', desc: '打出的每张 J/Q/K 计分牌 +30 筹码' },
  { id: 'green_joker',    name: '绿色小丑', rarity: '普通', tier: 'mult',  cost: 4, art: null,      badge: '成长倍', accent: '#22c55e', desc: '每次出牌永久 +2 倍率，每次弃牌 -1 倍率' },
  { id: 'photograph',     name: '复古照片', rarity: '普通', tier: 'card',  cost: 5, art: null,      badge: '首人头×2',accent: '#38bdf8', desc: '本手打出的第一张 J/Q/K 计分牌 ×2 倍率' },
  { id: 'abstract_joker', name: '抽象小丑', rarity: '普通', tier: 'mult',  cost: 4, art: null,      badge: '每丑+3', accent: '#f472b6', desc: '每拥有 1 张小丑牌 +3 倍率' },

  // Uncommon
  { id: 'cosmic_chips',   name: '星界学者', rarity: '罕见', tier: 'chips', cost: 6, art: 'cosmic',  badge: '星筹码', accent: '#38bdf8', desc: '每拥有 1 次牌型升级提供 +35 筹码（基础 +40）' },
  { id: 'constellation',  name: '星座矩阵', rarity: '罕见', tier: 'xmult', cost: 6, art: 'cosmic',  badge: '成长×倍',accent: '#818cf8', desc: '每使用 1 张星球牌永久 +0.3× 倍率（初始 ×1.3）' },
  { id: 'card_sharp',     name: '牌桌老千', rarity: '罕见', tier: 'xmult', cost: 6, art: 'flame',   badge: '复打×3', accent: '#f97316', desc: '若本回合之前已打过相同牌型，最终 ×3 倍率' },
  { id: 'flame_mult',     name: '烈焰狂徒', rarity: '罕见', tier: 'xmult', cost: 6, art: 'flame',   badge: '0弃×2.5',accent: '#ea580c', desc: '剩余弃牌为 0 时，最终 ×2.5 倍率' },
  { id: 'golden_bull',    name: '黄金金牛', rarity: '罕见', tier: 'chips', cost: 6, art: null,      badge: '$→筹码', accent: '#fbbf24', desc: '每拥有 $1 金币，提供 +4 筹码' },
  { id: 'blackboard',     name: '黑板决胜', rarity: '罕见', tier: 'xmult', cost: 6, art: null,      badge: '黑×3',   accent: '#334155', desc: '手牌剩余牌全为黑桃/梅花时，×3 倍率' },
  { id: 'splash_joker',   name: '溅射水花', rarity: '罕见', tier: 'util',  cost: 5, art: null,      badge: '全计分', accent: '#0ea5e9', desc: '所有打出的牌全部参与计分' },

  // Rare
  { id: 'stuntman',       name: '特技演员', rarity: '稀有', tier: 'chips', cost: 7, art: null,      badge: '+250筹', accent: '#2563eb', desc: '+250 筹码，但手牌上限 -1' },
  { id: 'baron_king',     name: '钢铁男爵', rarity: '稀有', tier: 'xmult', cost: 8, art: null,      badge: '留K×1.5',accent: '#94a3b8', desc: '留在手牌中的每张 K 触发 ×1.5 倍率' },
  { id: 'cavendish',      name: '卡文迪什', rarity: '稀有', tier: 'xmult', cost: 8, art: 'flame',   badge: '×3 倍',  accent: '#dc2626', desc: '无条件最终 ×3 倍率（传奇香蕉乘区！）' },
  { id: 'blueprint',      name: '蓝图镜像', rarity: '稀有', tier: 'copy',  cost: 9, art: 'classic', badge: '复制右侧',accent: '#1d4ed8', desc: '复制右侧相邻小丑牌的独立计分效果！' },
];

export const TAROT_CATALOG = [
  { id: 'empress',    name: '皇后 · 倍率附魔', cost: 3, kind: 'enhance', enhancement: 'mult',  count: 2, desc: '将卡组中 2 张牌强化为倍率牌 (+4 倍率)', icon: '👑', color: '#f43f5e' },
  { id: 'hierophant', name: '教皇 · 奖励附魔', cost: 3, kind: 'enhance', enhancement: 'bonus', count: 2, desc: '将卡组中 2 张牌强化为奖励牌 (+30 筹码)', icon: '💎', color: '#38bdf8' },
  { id: 'justice',    name: '正义 · 玻璃附魔', cost: 4, kind: 'enhance', enhancement: 'glass', count: 1, desc: '将卡组中 1 张高牌强化为玻璃牌 (×2 倍率，25% 碎裂)', icon: '🔮', color: '#e2e8f0' },
  { id: 'chariot',    name: '战车 · 钢铁附魔', cost: 4, kind: 'enhance', enhancement: 'steel', count: 1, desc: '将卡组中 1 张高牌强化为钢铁牌 (留在手中 ×1.5 倍)', icon: '🛡️', color: '#94a3b8' },
  { id: 'hermit',     name: '隐士 · 资金翻倍', cost: 4, kind: 'money',   desc: '当前金币翻倍（最高获得 +$20）', icon: '🕯️', color: '#fbbf24' },
];

function rand(state) {
  let t = (state.seed = (state.seed + 0x6d2b79f5) >>> 0);
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

function randInt(state, max) {
  return Math.floor(rand(state) * max);
}

function shuffle(state, arr) {
  const out = arr.slice();
  for (let i = out.length - 1; i > 0; i--) {
    const j = randInt(state, i + 1);
    const tmp = out[i];
    out[i] = out[j];
    out[j] = tmp;
  }
  return out;
}

export function cardChipValue(rank) {
  if (rank === 14) return 11;
  if (rank >= 10) return 10;
  return rank;
}

export function rankLabel(rank) {
  if (rank === 14) return 'A';
  if (rank === 13) return 'K';
  if (rank === 12) return 'Q';
  if (rank === 11) return 'J';
  return String(rank);
}

function createStandardDeck(state) {
  const deck = [];
  for (const suit of SUITS) {
    for (const rank of RANKS) {
      deck.push({ uid: ++state.serial, suit, rank, enhancement: null });
    }
  }
  return deck;
}

export function getStakeDef(stakeId) {
  return STAKES[stakeId] || STAKES.white;
}

export function getAnteBase(ante, stakeId = 'white') {
  const stake = getStakeDef(stakeId);
  if (ante <= stake.bases.length) return stake.bases[ante - 1];
  const last = stake.bases[stake.bases.length - 1];
  return Math.round(last * Math.pow(2.4, ante - stake.bases.length));
}

export function getBlindTarget(ante, blindIndex, boss, stakeId = 'white', scale = 1.0) {
  const base = getAnteBase(ante, stakeId);
  let mult = 1.0;
  if (blindIndex === 1) mult = 1.5;
  else if (blindIndex === 2) mult = (boss && boss.mult) ? boss.mult : 2.0;
  return Math.max(100, Math.round(base * mult * scale));
}

export function getBlindReward(blindIndex, stakeId = 'white') {
  const stake = getStakeDef(stakeId);
  if (blindIndex === 0) return stake.smallBlindReward;
  if (blindIndex === 1) return 4;
  return 5;
}

export function getBossForAnte(ante) {
  return BOSS_DEFS[(ante - 1) % BOSS_DEFS.length];
}

export function evaluatePokerHand(cards, handLevels, hasSplash = false) {
  if (!cards || cards.length === 0) return null;
  const n = cards.length;
  const rankCounts = {};
  const suitCounts = {};
  for (const c of cards) {
    rankCounts[c.rank] = (rankCounts[c.rank] || 0) + 1;
    suitCounts[c.suit] = (suitCounts[c.suit] || 0) + 1;
  }

  const groups = Object.entries(rankCounts)
    .map(([r, cnt]) => ({ rank: Number(r), count: cnt }))
    .sort((a, b) => b.count - a.count || b.rank - a.rank);

  const isFlush = n === 5 && Object.keys(suitCounts).length === 1;
  let isStraight = false;
  if (n === 5 && groups.length === 5) {
    const sorted = cards.map(c => c.rank).sort((a, b) => a - b);
    const normalStraight = sorted[4] - sorted[0] === 4;
    const wheelStraight = sorted[0] === 2 && sorted[1] === 3 && sorted[2] === 4 && sorted[3] === 5 && sorted[4] === 14;
    isStraight = normalStraight || wheelStraight;
  }

  let handId = 'high_card';
  const scoringIds = new Set();

  if (isFlush && isStraight) {
    handId = 'straight_flush';
    cards.forEach(c => scoringIds.add(c.uid));
  } else if (groups[0].count === 4) {
    handId = 'four_kind';
    cards.filter(c => c.rank === groups[0].rank).forEach(c => scoringIds.add(c.uid));
  } else if (groups[0].count === 3 && groups[1]?.count === 2) {
    handId = 'full_house';
    cards.forEach(c => scoringIds.add(c.uid));
  } else if (isFlush) {
    handId = 'flush';
    cards.forEach(c => scoringIds.add(c.uid));
  } else if (isStraight) {
    handId = 'straight';
    cards.forEach(c => scoringIds.add(c.uid));
  } else if (groups[0].count === 3) {
    handId = 'three_kind';
    cards.filter(c => c.rank === groups[0].rank).forEach(c => scoringIds.add(c.uid));
  } else if (groups[0].count === 2 && groups[1]?.count === 2) {
    handId = 'two_pair';
    cards.filter(c => c.rank === groups[0].rank || c.rank === groups[1].rank).forEach(c => scoringIds.add(c.uid));
  } else if (groups[0].count === 2) {
    handId = 'pair';
    cards.filter(c => c.rank === groups[0].rank).forEach(c => scoringIds.add(c.uid));
  } else {
    handId = 'high_card';
    const highest = cards.slice().sort((a, b) => b.rank - a.rank)[0];
    if (highest) scoringIds.add(highest.uid);
  }

  if (hasSplash) cards.forEach(c => scoringIds.add(c.uid));

  const def = HAND_DEFS.find(h => h.id === handId) || HAND_DEFS[HAND_DEFS.length - 1];
  const level = (handLevels && handLevels[handId]) ? handLevels[handId] : 1;
  const baseChips = def.baseChips + (level - 1) * def.levelChips;
  const baseMult = def.baseMult + (level - 1) * def.levelMult;

  const scoringCards = cards.filter(c => scoringIds.has(c.uid));

  return {
    id: handId,
    name: def.name,
    en: def.en,
    level,
    baseChips,
    baseMult,
    scoringCards,
    scoringUids: scoringCards.map(c => c.uid),
    containsPair: groups[0].count >= 2,
    containsFlush: isFlush,
    containsStraight: isStraight,
  };
}

function getTotalLevelUps(handLevels) {
  let sum = 0;
  for (const h of HAND_DEFS) sum += Math.max(0, (handLevels[h.id] || 1) - 1);
  return sum;
}

function getMostPlayedHandId(handPlays) {
  let bestId = null;
  let bestCnt = 0;
  for (const h of HAND_DEFS) {
    const c = handPlays[h.id] || 0;
    if (c > bestCnt) {
      bestCnt = c;
      bestId = h.id;
    }
  }
  return bestId;
}

function getCurrentHandSize(state) {
  const stuntCount = state.jokers.filter(j => j.id === 'stuntman' && !j.disabled).length;
  return Math.max(5, config.handSize - stuntCount);
}

function rollEdition(state) {
  const r = rand(state);
  if (r < 0.04) return 'polychrome';
  if (r < 0.10) return 'holo';
  if (r < 0.18) return 'foil';
  return null;
}

function makeJokerInstance(state, defId, forcedEdition = undefined) {
  const def = JOKER_CATALOG.find(j => j.id === defId) || JOKER_CATALOG[0];
  const edition = forcedEdition !== undefined ? forcedEdition : null;
  const extraCost = edition === 'polychrome' ? 3 : edition === 'holo' ? 2 : edition === 'foil' ? 1 : 0;
  const totalCost = def.cost + extraCost;
  return {
    uid: ++state.serial,
    id: def.id,
    name: def.name,
    rarity: def.rarity,
    tier: def.tier,
    cost: totalCost,
    sellValue: Math.max(1, Math.floor(totalCost / 2)),
    art: def.art,
    badge: def.badge,
    accent: def.accent,
    desc: def.desc,
    edition,
    scaleMult: def.id === 'green_joker' ? 2 : 0,
    scaleXMult: def.id === 'constellation' ? 1.3 : 1,
    disabled: false,
  };
}

function sortCards(cards, mode) {
  if (mode === 'custom') return cards.slice();
  const suitOrder = { spades: 0, hearts: 1, clubs: 2, diamonds: 3 };
  return cards.slice().sort((a, b) => {
    if (mode === 'suit') return suitOrder[a.suit] - suitOrder[b.suit] || b.rank - a.rank;
    return b.rank - a.rank || suitOrder[a.suit] - suitOrder[b.suit];
  });
}

function drawUpToHandSize(state) {
  const limit = getCurrentHandSize(state);
  while (state.hand.length < limit && state.drawPile.length > 0) {
    state.hand.push(state.drawPile.pop());
  }
  state.hand = sortCards(state.hand, state.sortMode);
}

function startBlind(state, ante, blindIndex) {
  state.ante = ante;
  state.blindIndex = blindIndex;
  const boss = getBossForAnte(ante);
  state.boss = blindIndex === 2 ? boss : null;
  state.blindName = blindIndex === 0 ? '小盲注' : blindIndex === 1 ? '大盲注' : boss.name;
  state.blindTarget = getBlindTarget(ante, blindIndex, state.boss, state.stake, state.anteScale);
  state.blindReward = getBlindReward(blindIndex, state.stake);
  state.roundScore = 0;
  state.handsLeft = state.startingHands;
  state.discardsLeft = state.startingDiscards;
  state.selectedUids = [];
  state.roundHandPlays = {};
  state.drawPile = shuffle(state, state.masterDeck.map(c => ({ ...c })));
  state.hand = [];
  state.discardPile = [];
  state.lastBreakdown = null;
  state.screen = 'blind';
  for (const j of state.jokers) j.disabled = false;
  if (state.boss && state.boss.id === 'crimson_heart' && state.jokers.length > 0) {
    state.jokers[randInt(state, state.jokers.length)].disabled = true;
  }
  drawUpToHandSize(state);
}

function pickWeightedJokerDef(state, ownedIds, forceHighRarity = false) {
  const r = rand(state);
  let targetRarity = '普通';
  if (forceHighRarity) {
    targetRarity = r < 0.35 ? '稀有' : '罕见';
  } else {
    const rareChance = state.ante >= 3 ? 0.14 : 0.06;
    const uncommonChance = state.ante >= 2 ? 0.36 : 0.25;
    if (r < rareChance) targetRarity = '稀有';
    else if (r < rareChance + uncommonChance) targetRarity = '罕见';
  }
  let pool = JOKER_CATALOG.filter(j => j.rarity === targetRarity && !ownedIds.has(j.id));
  if (pool.length === 0) pool = JOKER_CATALOG.filter(j => !ownedIds.has(j.id));
  if (pool.length === 0) pool = JOKER_CATALOG;
  return pool[randInt(state, pool.length)];
}

function buildShopItems(state) {
  const ownedIds = new Set(state.jokers.map(j => j.id));
  const items = [];
  const chosenJokerIds = new Set();

  for (let i = 0; i < 2; i++) {
    const exclude = new Set([...ownedIds, ...chosenJokerIds]);
    const def = pickWeightedJokerDef(state, exclude, false);
    chosenJokerIds.add(def.id);
    const edition = rollEdition(state);
    const extraCost = edition === 'polychrome' ? 3 : edition === 'holo' ? 2 : edition === 'foil' ? 1 : 0;
    const edTag = edition === 'polychrome' ? ' [多彩×1.5]' : edition === 'holo' ? ' [全息+10倍]' : edition === 'foil' ? ' [箔片+50筹]' : '';
    items.push({
      uid: ++state.serial,
      itemType: 'joker',
      defId: def.id,
      edition,
      name: `${def.name}${edTag}`,
      rarity: def.rarity,
      art: def.art,
      badge: def.badge,
      accent: def.accent,
      cost: def.cost + extraCost,
      desc: def.desc,
      sold: false,
    });
  }

  let planetDef = HAND_DEFS[randInt(state, HAND_DEFS.length)];
  const mostPlayed = getMostPlayedHandId(state.handPlays);
  if (mostPlayed && rand(state) < 0.45) {
    planetDef = HAND_DEFS.find(h => h.id === mostPlayed) || planetDef;
  }
  items.push({
    uid: ++state.serial,
    itemType: 'planet',
    handId: planetDef.id,
    name: `${planetDef.planet} · 升级${planetDef.name}`,
    rarity: '星球',
    cost: 3,
    accent: planetDef.planetColor,
    badge: 'Lv+1',
    desc: `提升「${planetDef.name}」等级 (+${planetDef.levelChips} 筹码 / +${planetDef.levelMult} 倍率)`,
    sold: false,
  });

  const tarotDef = TAROT_CATALOG[randInt(state, TAROT_CATALOG.length)];
  items.push({
    uid: ++state.serial,
    itemType: 'tarot',
    tarotId: tarotDef.id,
    name: tarotDef.name,
    rarity: '塔罗',
    cost: tarotDef.cost,
    accent: tarotDef.color,
    badge: tarotDef.icon,
    desc: tarotDef.desc,
    sold: false,
  });

  state.shopItems = items;
}

function prepareBlindSelect(state) {
  state.screen = 'blind_select';
  state.skipTag = SKIP_TAGS[randInt(state, SKIP_TAGS.length)];
  state.selectedUids = [];
}

function pushEvent(state, kind, extra = {}) {
  state.events.push({ id: ++state.serial, kind, tick: state.tick, ...extra });
  if (state.events.length > 48) state.events.shift();
}

export function setup(ctx, players, opts = {}) {
  const id = (players && players[0]) || 'player-1';
  const stakeId = (opts && STAKES[opts.stake]) ? opts.stake : config.stake;
  const stake = getStakeDef(stakeId);

  const handLevels = {};
  const handPlays = {};
  for (const h of HAND_DEFS) {
    handLevels[h.id] = 1;
    handPlays[h.id] = 0;
  }

  const state = {
    selfId: id,
    players: { [id]: { id, x: 8, y: 0, z: 4.5, connected: true } },
    phase: 'playing',
    result: null,
    screen: 'blind',
    tick: ctx ? ctx.tick : 0,
    idleTicks: 0,
    serial: 0,
    seed: 20260421,
    stake: stake.id,
    ante: 1,
    maxAnte: config.maxAnte,
    endless: false,
    blindIndex: 0,
    blindName: '小盲注',
    blindTarget: 300,
    blindReward: stake.smallBlindReward,
    boss: null,
    roundScore: 0,
    bestHandScore: 0,
    totalHandsPlayed: 0,
    blindsCleared: 0,
    startingHands: config.startingHands,
    startingDiscards: stake.startingDiscards,
    anteScale: config.anteScale,
    handsLeft: config.startingHands,
    discardsLeft: stake.startingDiscards,
    money: config.startingMoney,
    rerollCost: config.rerollBaseCost,
    sortMode: 'rank',
    masterDeck: [],
    drawPile: [],
    hand: [],
    discardPile: [],
    selectedUids: [],
    jokers: [],
    handLevels,
    handPlays,
    roundHandPlays: {},
    shopItems: [],
    skipTag: SKIP_TAGS[0],
    cashoutInfo: null,
    lastBreakdown: null,
    events: [],
  };

  state.masterDeck = createStandardDeck(state);
  startBlind(state, 1, 0);
  return state;
}

export function validateAction(state, playerId, action) {
  if (!action || typeof action !== 'object' || !state.players[playerId]) return false;
  if (action.type === 'restart') return true;
  if (action.type === 'setStake') return !!STAKES[action.stake];
  if (action.type === 'applyTuning') return true;
  if (action.type === 'continueEndless') return state.result === 'win';
  if (action.type === 'debugEnd') return action.result === 'win' || action.result === 'loss';
  if (state.result) return false;

  switch (action.type) {
    case 'toggleCard':
      return state.screen === 'blind' && typeof action.uid === 'number';
    case 'setSelection':
      return state.screen === 'blind' && Array.isArray(action.uids) && action.uids.length <= config.maxSelect;
    case 'clearSelection':
      return state.screen === 'blind';
    case 'sort':
      return state.screen === 'blind' && (action.mode === 'rank' || action.mode === 'suit');
    case 'reorderHand':
      return state.screen === 'blind' && typeof action.uid === 'number' && Number.isFinite(action.toIndex);
    case 'play':
      return state.screen === 'blind' && state.handsLeft > 0 && state.selectedUids.length >= 1 && state.selectedUids.length <= config.maxSelect;
    case 'discard':
      return state.screen === 'blind' && state.discardsLeft > 0 && state.selectedUids.length >= 1 && state.selectedUids.length <= config.maxSelect;
    case 'cashOut':
      return state.screen === 'cashout';
    case 'buyShop':
      return state.screen === 'shop' && typeof action.uid === 'number';
    case 'reroll':
      return state.screen === 'shop' && state.money >= state.rerollCost;
    case 'leaveShop':
      return state.screen === 'shop';
    case 'enterBlind':
      return state.screen === 'blind_select';
    case 'skipBlind':
      return state.screen === 'blind_select' && state.blindIndex < 2;
    case 'sellJoker':
      return typeof action.uid === 'number';
    case 'moveJoker':
      return typeof action.uid === 'number' && (action.dir === -1 || action.dir === 1);
    case 'reorderJoker':
      return typeof action.uid === 'number' && Number.isFinite(action.toIndex);
    default:
      return false;
  }
}

function applySingleIndependentJoker(state, joker, sourceUid, evalResult, playedCards, remainingHand, ctxVal, steps) {
  let { chips, mult } = ctxVal;

  if (joker.id === 'classic_joker') {
    mult += 4;
    steps.push({ kind: 'joker', jokerUid: sourceUid, chips, mult, deltaMult: 4, deltaText: '+4 倍', tone: 'mult' });
  } else if (joker.id === 'green_joker') {
    const add = Math.max(0, joker.scaleMult || 0);
    if (add > 0) {
      mult += add;
      steps.push({ kind: 'joker', jokerUid: sourceUid, chips, mult, deltaMult: add, deltaText: `+${add} 倍`, tone: 'mult' });
    }
  } else if (joker.id === 'abstract_joker') {
    const add = state.jokers.length * 3;
    mult += add;
    steps.push({ kind: 'joker', jokerUid: sourceUid, chips, mult, deltaMult: add, deltaText: `+${add} 倍`, tone: 'mult' });
  } else if (joker.id === 'cosmic_chips') {
    const add = 40 + getTotalLevelUps(state.handLevels) * 35;
    chips += add;
    steps.push({ kind: 'joker', jokerUid: sourceUid, chips, mult, deltaChips: add, deltaText: `+${add} 筹`, tone: 'chips' });
  } else if (joker.id === 'stuntman') {
    chips += 250;
    steps.push({ kind: 'joker', jokerUid: sourceUid, chips, mult, deltaChips: 250, deltaText: '+250 筹', tone: 'chips' });
  } else if (joker.id === 'half_joker' && playedCards.length <= 3) {
    mult += 20;
    steps.push({ kind: 'joker', jokerUid: sourceUid, chips, mult, deltaMult: 20, deltaText: '+20 倍', tone: 'mult' });
  } else if (joker.id === 'jolly_pair' && evalResult.containsPair) {
    mult += 8;
    steps.push({ kind: 'joker', jokerUid: sourceUid, chips, mult, deltaMult: 8, deltaText: '+8 倍', tone: 'mult' });
  } else if (joker.id === 'droll_flush' && evalResult.containsFlush) {
    mult += 10;
    steps.push({ kind: 'joker', jokerUid: sourceUid, chips, mult, deltaMult: 10, deltaText: '+10 倍', tone: 'mult' });
  } else if (joker.id === 'golden_bull' && state.money > 0) {
    const add = state.money * 4;
    chips += add;
    steps.push({ kind: 'joker', jokerUid: sourceUid, chips, mult, deltaChips: add, deltaText: `+${add} 筹`, tone: 'chips' });
  } else if (joker.id === 'constellation') {
    const xm = Math.round((joker.scaleXMult || 1.3) * 100) / 100;
    mult = Math.round(mult * xm * 10) / 10;
    steps.push({ kind: 'joker', jokerUid: sourceUid, chips, mult, xMult: xm, deltaText: `×${xm} 倍!`, tone: 'xmult' });
  } else if (joker.id === 'card_sharp' && (state.roundHandPlays[evalResult.id] || 0) >= 1) {
    mult = Math.round(mult * 3 * 10) / 10;
    steps.push({ kind: 'joker', jokerUid: sourceUid, chips, mult, xMult: 3, deltaText: '×3 老千!', tone: 'xmult' });
  } else if (joker.id === 'flame_mult' && state.discardsLeft === 0) {
    mult = Math.round(mult * 2.5 * 10) / 10;
    steps.push({ kind: 'joker', jokerUid: sourceUid, chips, mult, xMult: 2.5, deltaText: '×2.5 倍!', tone: 'xmult' });
  } else if (joker.id === 'blackboard') {
    const allBlack = remainingHand.length > 0 && remainingHand.every(c => c.suit === 'spades' || c.suit === 'clubs');
    if (allBlack) {
      mult = Math.round(mult * 3 * 10) / 10;
      steps.push({ kind: 'joker', jokerUid: sourceUid, chips, mult, xMult: 3, deltaText: '×3 倍!', tone: 'xmult' });
    }
  } else if (joker.id === 'cavendish') {
    mult = Math.round(mult * 3 * 10) / 10;
    steps.push({ kind: 'joker', jokerUid: sourceUid, chips, mult, xMult: 3, deltaText: '×3 倍!', tone: 'xmult' });
  }

  return { chips, mult };
}

function resolveHandScoring(state, playedCards) {
  const hasSplash = state.jokers.some(j => j.id === 'splash_joker' && !j.disabled);
  const evalResult = evaluatePokerHand(playedCards, state.handLevels, hasSplash);
  const steps = [];

  if (state.boss && state.boss.id === 'the_psychic' && playedCards.length !== 5) {
    steps.push({ kind: 'base', handName: '未出满5张（无效）', level: evalResult.level, chips: 0, mult: 0, label: '通灵盲注：必须出5张！' });
    steps.push({ kind: 'total', chips: 0, mult: 0, handScore: 0 });
    return { evalResult, playedCards, chips: 0, mult: 0, handScore: 0, steps, brokenCardUids: [], invalidPsychic: true };
  }

  const isFlint = state.boss && state.boss.id === 'the_flint';
  let chips = isFlint ? Math.max(1, Math.floor(evalResult.baseChips / 2)) : evalResult.baseChips;
  let mult = isFlint ? Math.max(1, Math.floor(evalResult.baseMult / 2)) : evalResult.baseMult;

  if (state.boss && state.boss.id === 'the_ox') {
    const mostId = getMostPlayedHandId(state.handPlays);
    if (mostId && evalResult.id === mostId && state.money > 0) {
      state.money = 0;
      pushEvent(state, 'ox_wipe');
    }
  }

  for (const j of state.jokers) {
    if (!j.disabled && j.id === 'green_joker') {
      j.scaleMult = (j.scaleMult || 2) + 2;
    }
  }

  steps.push({
    kind: 'base',
    handName: evalResult.name,
    level: evalResult.level,
    chips,
    mult,
    label: `${evalResult.name} Lv.${evalResult.level}`,
  });

  const isClubBoss = state.boss && state.boss.id === 'the_club';
  const isPlantBoss = state.boss && state.boss.id === 'the_plant';
  const brokenCardUids = [];
  let photoTriggered = false;

  for (const card of evalResult.scoringCards) {
    const isFace = card.rank === 11 || card.rank === 12 || card.rank === 13;
    const debuffed = (isClubBoss && card.suit === 'clubs') || (isPlantBoss && isFace);
    if (debuffed) {
      steps.push({ kind: 'card_debuff', cardUid: card.uid, chips, mult, deltaText: '禁用!', tone: 'muted' });
      continue;
    }

    const baseVal = cardChipValue(card.rank);
    chips += baseVal;
    steps.push({ kind: 'card_chips', cardUid: card.uid, chips, mult, deltaChips: baseVal, deltaText: `+${baseVal}`, tone: 'chips' });

    if (card.enhancement === 'bonus') {
      chips += 30;
      steps.push({ kind: 'card_enhance', cardUid: card.uid, chips, mult, deltaChips: 30, deltaText: '+30 筹', tone: 'chips' });
    } else if (card.enhancement === 'mult') {
      mult += 4;
      steps.push({ kind: 'card_enhance', cardUid: card.uid, chips, mult, deltaMult: 4, deltaText: '+4 倍', tone: 'mult' });
    } else if (card.enhancement === 'glass') {
      mult = Math.round(mult * 2 * 10) / 10;
      steps.push({ kind: 'card_enhance', cardUid: card.uid, chips, mult, xMult: 2, deltaText: '×2 倍!', tone: 'xmult' });
      if (rand(state) < 0.25) brokenCardUids.push(card.uid);
    }

    for (const joker of state.jokers) {
      if (joker.disabled) continue;
      if (joker.id === 'lusty_hearts' && card.suit === 'hearts') {
        mult += 3;
        steps.push({ kind: 'joker', jokerUid: joker.uid, cardUid: card.uid, chips, mult, deltaMult: 3, deltaText: '+3 倍', tone: 'mult' });
      } else if (joker.id === 'wrath_spades' && card.suit === 'spades') {
        mult += 3;
        steps.push({ kind: 'joker', jokerUid: joker.uid, cardUid: card.uid, chips, mult, deltaMult: 3, deltaText: '+3 倍', tone: 'mult' });
      } else if (joker.id === 'greedy_diamonds' && card.suit === 'diamonds') {
        mult += 3;
        steps.push({ kind: 'joker', jokerUid: joker.uid, cardUid: card.uid, chips, mult, deltaMult: 3, deltaText: '+3 倍', tone: 'mult' });
      } else if (joker.id === 'glutton_clubs' && card.suit === 'clubs') {
        mult += 3;
        steps.push({ kind: 'joker', jokerUid: joker.uid, cardUid: card.uid, chips, mult, deltaMult: 3, deltaText: '+3 倍', tone: 'mult' });
      } else if (joker.id === 'scary_face' && isFace) {
        chips += 30;
        steps.push({ kind: 'joker', jokerUid: joker.uid, cardUid: card.uid, chips, mult, deltaChips: 30, deltaText: '+30 筹', tone: 'chips' });
      } else if (joker.id === 'photograph' && isFace && !photoTriggered) {
        photoTriggered = true;
        mult = Math.round(mult * 2 * 10) / 10;
        steps.push({ kind: 'joker', jokerUid: joker.uid, cardUid: card.uid, chips, mult, xMult: 2, deltaText: '照片 ×2!', tone: 'xmult' });
      }
    }
  }

  const remainingHand = state.hand.filter(c => !playedCards.some(p => p.uid === c.uid));
  const baronJokers = state.jokers.filter(j => j.id === 'baron_king' && !j.disabled);
  for (const hc of remainingHand) {
    const isFace = hc.rank === 11 || hc.rank === 12 || hc.rank === 13;
    const debuffed = (isClubBoss && hc.suit === 'clubs') || (isPlantBoss && isFace);
    if (debuffed) continue;

    if (hc.enhancement === 'steel') {
      mult = Math.round(mult * 1.5 * 10) / 10;
      steps.push({ kind: 'hand_steel', cardUid: hc.uid, chips, mult, xMult: 1.5, deltaText: '钢铁 ×1.5', tone: 'xmult' });
    }
    if (hc.rank === 13 && baronJokers.length > 0) {
      for (const bj of baronJokers) {
        mult = Math.round(mult * 1.5 * 10) / 10;
        steps.push({ kind: 'joker', jokerUid: bj.uid, cardUid: hc.uid, chips, mult, xMult: 1.5, deltaText: 'K男爵 ×1.5', tone: 'xmult' });
      }
    }
  }

  for (let i = 0; i < state.jokers.length; i++) {
    const joker = state.jokers[i];
    if (joker.disabled) continue;

    if (joker.edition === 'foil') {
      chips += 50;
      steps.push({ kind: 'joker', jokerUid: joker.uid, chips, mult, deltaChips: 50, deltaText: '箔片 +50筹', tone: 'chips' });
    } else if (joker.edition === 'holo') {
      mult += 10;
      steps.push({ kind: 'joker', jokerUid: joker.uid, chips, mult, deltaMult: 10, deltaText: '全息 +10倍', tone: 'mult' });
    }

    if (joker.id === 'blueprint') {
      const target = state.jokers[i + 1];
      if (target && !target.disabled && target.id !== 'blueprint') {
        const res = applySingleIndependentJoker(state, target, joker.uid, evalResult, playedCards, remainingHand, { chips, mult }, steps);
        chips = res.chips;
        mult = res.mult;
      }
    } else {
      const res = applySingleIndependentJoker(state, joker, joker.uid, evalResult, playedCards, remainingHand, { chips, mult }, steps);
      chips = res.chips;
      mult = res.mult;
    }

    if (joker.edition === 'polychrome') {
      mult = Math.round(mult * 1.5 * 10) / 10;
      steps.push({ kind: 'joker', jokerUid: joker.uid, chips, mult, xMult: 1.5, deltaText: '多彩 ×1.5!', tone: 'xmult' });
    }
  }

  for (const uid of brokenCardUids) {
    steps.push({ kind: 'card_shatter', cardUid: uid, chips, mult, text: '玻璃碎裂!', deltaText: '玻璃碎裂!', tone: 'muted' });
  }

  const handScore = Math.round(chips * mult);
  steps.push({ kind: 'total', chips, mult, handScore });

  return { evalResult, playedCards, chips, mult, handScore, steps, brokenCardUids };
}

export function applyAction(state, playerId, action, ctx) {
  if (playerId === null && action.type === 'membership') {
    const p = state.players[action.player];
    if (p) p.connected = action.connected;
    return state;
  }

  if (playerId !== null) {
    if (!validateAction(state, playerId, action)) return state;
    state.idleTicks = 0;
    const p = state.players[playerId];

    if (action.type === 'setStake') {
      const fresh = setup(ctx || { tick: 0 }, [playerId], { stake: action.stake });
      fresh.anteScale = state.anteScale;
      fresh.blindTarget = getBlindTarget(1, 0, null, fresh.stake, fresh.anteScale);
      return fresh;
    }

    if (action.type === 'restart') {
      const fresh = setup(ctx || { tick: 0 }, [playerId], { stake: action.stake || state.stake });
      fresh.startingHands = state.startingHands;
      fresh.anteScale = state.anteScale;
      fresh.handsLeft = fresh.startingHands;
      fresh.blindTarget = getBlindTarget(1, 0, null, fresh.stake, fresh.anteScale);
      return fresh;
    }

    if (action.type === 'applyTuning') {
      if (action.stake && STAKES[action.stake] && action.stake !== state.stake) {
        const stakeDef = getStakeDef(action.stake);
        state.stake = stakeDef.id;
        state.startingDiscards = stakeDef.startingDiscards;
        state.discardsLeft = Math.min(state.discardsLeft, stakeDef.startingDiscards);
        state.blindReward = getBlindReward(state.blindIndex, state.stake);
      }
      if (Number.isFinite(action.startingHands)) state.startingHands = Math.max(2, Math.min(8, Math.round(action.startingHands)));
      if (Number.isFinite(action.startingDiscards)) state.startingDiscards = Math.max(1, Math.min(6, Math.round(action.startingDiscards)));
      if (Number.isFinite(action.anteScale)) state.anteScale = Math.max(0.5, Math.min(2.0, Number(action.anteScale)));
      state.blindTarget = getBlindTarget(state.ante, state.blindIndex, state.boss, state.stake, state.anteScale);
      return state;
    }

    if (action.type === 'continueEndless') {
      state.result = null;
      state.phase = 'playing';
      state.endless = true;
      state.rerollCost = config.rerollBaseCost;
      buildShopItems(state);
      state.screen = 'shop';
      return state;
    }

    if (action.type === 'debugEnd') {
      state.result = action.result;
      state.phase = action.result;
      pushEvent(state, action.result);
      return state;
    }

    if (action.type === 'toggleCard') {
      const idx = state.selectedUids.indexOf(action.uid);
      if (idx >= 0) {
        state.selectedUids.splice(idx, 1);
      } else if (state.selectedUids.length < config.maxSelect && state.hand.some(c => c.uid === action.uid)) {
        state.selectedUids.push(action.uid);
      }
      p.x = 4 + (state.selectedUids.length / config.maxSelect) * 8;
      pushEvent(state, 'select', { count: state.selectedUids.length });
      return state;
    }

    if (action.type === 'setSelection') {
      const validSet = new Set(state.hand.map(c => c.uid));
      state.selectedUids = action.uids.filter(uid => validSet.has(uid)).slice(0, config.maxSelect);
      p.x = 4 + (state.selectedUids.length / config.maxSelect) * 8;
      return state;
    }

    if (action.type === 'clearSelection') {
      state.selectedUids = [];
      return state;
    }

    if (action.type === 'sort') {
      state.sortMode = action.mode;
      state.hand = sortCards(state.hand, state.sortMode);
      pushEvent(state, 'sort', { mode: action.mode });
      return state;
    }

    if (action.type === 'reorderHand') {
      const fromIdx = state.hand.findIndex(c => c.uid === action.uid);
      if (fromIdx >= 0 && state.hand.length > 0) {
        const toIdx = Math.max(0, Math.min(state.hand.length - 1, Math.round(action.toIndex)));
        state.sortMode = 'custom';
        if (fromIdx !== toIdx) {
          const [card] = state.hand.splice(fromIdx, 1);
          state.hand.splice(toIdx, 0, card);
          pushEvent(state, 'reorder_hand', { uid: action.uid, fromIndex: fromIdx, toIndex: toIdx });
        }
      }
      return state;
    }

    if (action.type === 'play') {
      const playedCards = state.hand.filter(c => state.selectedUids.includes(c.uid));
      if (playedCards.length === 0) return state;

      const breakdown = resolveHandScoring(state, playedCards);
      state.handsLeft -= 1;
      state.totalHandsPlayed += 1;
      if (!breakdown.invalidPsychic) {
        state.handPlays[breakdown.evalResult.id] = (state.handPlays[breakdown.evalResult.id] || 0) + 1;
        state.roundHandPlays[breakdown.evalResult.id] = (state.roundHandPlays[breakdown.evalResult.id] || 0) + 1;
      }
      state.roundScore += breakdown.handScore;
      state.bestHandScore = Math.max(state.bestHandScore, breakdown.handScore);
      state.lastBreakdown = breakdown;
      p.x = Math.min(15, 2 + (state.totalHandsPlayed % 12));

      const playedSet = new Set(playedCards.map(c => c.uid));
      state.hand = state.hand.filter(c => !playedSet.has(c.uid));
      for (const c of playedCards) {
        if (breakdown.brokenCardUids.includes(c.uid)) {
          state.masterDeck = state.masterDeck.filter(m => m.uid !== c.uid);
        } else {
          state.discardPile.push(c);
        }
      }
      state.selectedUids = [];

      if (state.boss && state.boss.id === 'the_hook' && state.roundScore < state.blindTarget) {
        for (let k = 0; k < 2 && state.hand.length > 0; k++) {
          const dropIdx = randInt(state, state.hand.length);
          const [dropped] = state.hand.splice(dropIdx, 1);
          state.discardPile.push(dropped);
        }
      }

      if (state.boss && state.boss.id === 'crimson_heart' && state.jokers.length > 0) {
        for (const j of state.jokers) j.disabled = false;
        state.jokers[randInt(state, state.jokers.length)].disabled = true;
      }

      pushEvent(state, 'play', {
        handName: breakdown.evalResult.name,
        handScore: breakdown.handScore,
        chips: breakdown.chips,
        mult: breakdown.mult,
      });

      if (state.roundScore >= state.blindTarget) {
        state.blindsCleared += 1;
        const interest = Math.min(config.maxInterest, Math.floor(state.money / 5));
        const handsBonus = state.handsLeft;
        const goldBonus = state.hand.filter(c => c.enhancement === 'gold').length * 3;
        const totalEarn = state.blindReward + handsBonus + interest + goldBonus;
        state.cashoutInfo = {
          blindName: state.blindName,
          blindReward: state.blindReward,
          handsBonus,
          interest,
          goldBonus,
          totalEarn,
        };
        if (!state.endless && state.ante >= state.maxAnte && state.blindIndex === 2) {
          state.money += totalEarn;
          state.result = 'win';
          state.phase = 'win';
          pushEvent(state, 'win', { totalEarn });
        } else {
          state.screen = 'cashout';
          pushEvent(state, 'blind_clear', { totalEarn });
        }
      } else if (state.handsLeft <= 0) {
        state.result = 'loss';
        state.phase = 'loss';
        pushEvent(state, 'loss');
      } else {
        drawUpToHandSize(state);
      }
      return state;
    }

    if (action.type === 'discard') {
      const discSet = new Set(state.selectedUids);
      const discarded = state.hand.filter(c => discSet.has(c.uid));
      if (discarded.length === 0) return state;
      state.discardsLeft -= 1;
      for (const j of state.jokers) {
        if (!j.disabled && j.id === 'green_joker') {
          j.scaleMult = Math.max(0, (j.scaleMult || 0) - 1);
        }
      }
      state.hand = state.hand.filter(c => !discSet.has(c.uid));
      state.discardPile.push(...discarded);
      state.selectedUids = [];
      drawUpToHandSize(state);
      pushEvent(state, 'discard', { count: discarded.length });
      return state;
    }

    if (action.type === 'cashOut') {
      if (state.cashoutInfo) {
        state.money += state.cashoutInfo.totalEarn;
        state.cashoutInfo = null;
      }
      state.rerollCost = config.rerollBaseCost;
      buildShopItems(state);
      state.screen = 'shop';
      pushEvent(state, 'cashout', { money: state.money });
      return state;
    }

    if (action.type === 'buyShop') {
      const item = state.shopItems.find(it => it.uid === action.uid && !it.sold);
      if (!item || state.money < item.cost) return state;

      if (item.itemType === 'joker') {
        if (state.jokers.length >= config.maxJokers) return state;
        state.money -= item.cost;
        item.sold = true;
        state.jokers.push(makeJokerInstance(state, item.defId, item.edition || null));
        pushEvent(state, 'buy', { itemType: 'joker', name: item.name });
      } else if (item.itemType === 'planet') {
        state.money -= item.cost;
        item.sold = true;
        state.handLevels[item.handId] = (state.handLevels[item.handId] || 1) + 1;
        for (const j of state.jokers) {
          if (j.id === 'constellation') {
            j.scaleXMult = Math.round(((j.scaleXMult || 1.3) + 0.3) * 100) / 100;
          }
        }
        pushEvent(state, 'buy', { itemType: 'planet', name: item.name, handId: item.handId });
      } else if (item.itemType === 'tarot') {
        state.money -= item.cost;
        item.sold = true;
        const tarot = TAROT_CATALOG.find(t => t.id === item.tarotId);
        if (tarot && tarot.kind === 'money') {
          state.money += Math.min(20, state.money);
        } else if (tarot && tarot.kind === 'enhance') {
          const candidates = state.masterDeck.filter(c => !c.enhancement);
          const pool = candidates.length > 0 ? candidates : state.masterDeck;
          const ordered = (tarot.enhancement === 'glass' || tarot.enhancement === 'steel')
            ? pool.slice().sort((a, b) => b.rank - a.rank)
            : shuffle(state, pool);
          for (let i = 0; i < tarot.count && i < ordered.length; i++) {
            ordered[i].enhancement = tarot.enhancement;
          }
        }
        pushEvent(state, 'buy', { itemType: 'tarot', name: item.name });
      }
      return state;
    }

    if (action.type === 'reroll') {
      if (state.money < state.rerollCost) return state;
      state.money -= state.rerollCost;
      state.rerollCost += 1;
      buildShopItems(state);
      pushEvent(state, 'reroll', { cost: state.rerollCost });
      return state;
    }

    if (action.type === 'leaveShop') {
      let nextAnte = state.ante;
      let nextBlind = state.blindIndex + 1;
      if (nextBlind > 2) {
        nextBlind = 0;
        nextAnte += 1;
      }
      state.ante = nextAnte;
      state.blindIndex = nextBlind;
      prepareBlindSelect(state);
      return state;
    }

    if (action.type === 'enterBlind') {
      startBlind(state, state.ante, state.blindIndex);
      pushEvent(state, 'enter_blind', { ante: state.ante, blindIndex: state.blindIndex });
      return state;
    }

    if (action.type === 'skipBlind') {
      const tag = state.skipTag;
      if (tag.id === 'investment') {
        state.money += 12;
      } else if (tag.id === 'free_joker' && state.jokers.length < config.maxJokers) {
        const owned = new Set(state.jokers.map(j => j.id));
        const chosen = pickWeightedJokerDef(state, owned, true);
        state.jokers.push(makeJokerInstance(state, chosen.id, rollEdition(state)));
      } else if (tag.id === 'planet_boost') {
        for (let k = 0; k < 2; k++) {
          const h = HAND_DEFS[randInt(state, HAND_DEFS.length)];
          state.handLevels[h.id] = (state.handLevels[h.id] || 1) + 1;
          for (const j of state.jokers) {
            if (j.id === 'constellation') {
              j.scaleXMult = Math.round(((j.scaleXMult || 1.3) + 0.3) * 100) / 100;
            }
          }
        }
      }
      state.blindIndex += 1;
      prepareBlindSelect(state);
      pushEvent(state, 'skip_blind', { tag: tag.name });
      return state;
    }

    if (action.type === 'sellJoker') {
      const idx = state.jokers.findIndex(j => j.uid === action.uid);
      if (idx >= 0) {
        const [removed] = state.jokers.splice(idx, 1);
        state.money += removed.sellValue;
        pushEvent(state, 'sell', { name: removed.name, money: removed.sellValue });
      }
      return state;
    }

    if (action.type === 'moveJoker') {
      const idx = state.jokers.findIndex(j => j.uid === action.uid);
      const next = idx + action.dir;
      if (idx >= 0 && next >= 0 && next < state.jokers.length) {
        const tmp = state.jokers[idx];
        state.jokers[idx] = state.jokers[next];
        state.jokers[next] = tmp;
        pushEvent(state, 'reorder');
      }
      return state;
    }

    if (action.type === 'reorderJoker') {
      const fromIdx = state.jokers.findIndex(j => j.uid === action.uid);
      if (fromIdx >= 0 && state.jokers.length > 0) {
        const toIdx = Math.max(0, Math.min(state.jokers.length - 1, Math.round(action.toIndex)));
        if (fromIdx !== toIdx) {
          const [joker] = state.jokers.splice(fromIdx, 1);
          state.jokers.splice(toIdx, 0, joker);
          pushEvent(state, 'reorder');
        }
      }
      return state;
    }

    return state;
  }

  if (action.type !== 'tick' || state.result) return state;
  state.tick = ctx ? ctx.tick : state.tick + 1;
  state.idleTicks += 1;
  if (state.idleTicks >= config.idleTimeoutTicks) {
    state.result = 'loss';
    state.phase = 'loss';
    pushEvent(state, 'timeout');
  }
  return state;
}

export function isGameOver(state) {
  return { over: !!state.result, winners: state.result === 'win' ? [state.selfId] : [] };
}

export function viewFor(state) {
  return { ...state, rules: config, tickRate: meta.tickRate };
}

// Fast O(N) candidate generator for Strategic Balatro Pilot (runs < 4ms across all 8 Antes!)
function scoreSubsetExact(state, subset) {
  if (state.boss && state.boss.id === 'the_psychic' && subset.length !== 5) return -1;
  const hasSplash = state.jokers.some(j => j.id === 'splash_joker' && !j.disabled);
  const ev = evaluatePokerHand(subset, state.handLevels, hasSplash);
  const isFlint = state.boss && state.boss.id === 'the_flint';
  const isClubBoss = state.boss && state.boss.id === 'the_club';
  const isPlantBoss = state.boss && state.boss.id === 'the_plant';

  let chips = isFlint ? Math.max(1, Math.floor(ev.baseChips / 2)) : ev.baseChips;
  let mult = isFlint ? Math.max(1, Math.floor(ev.baseMult / 2)) : ev.baseMult;
  let photoUsed = false;

  for (const c of ev.scoringCards) {
    const isFace = c.rank >= 11 && c.rank <= 13;
    if ((isClubBoss && c.suit === 'clubs') || (isPlantBoss && isFace)) continue;
    chips += cardChipValue(c.rank);
    if (c.enhancement === 'bonus') chips += 30;
    if (c.enhancement === 'mult') mult += 4;
    if (c.enhancement === 'glass') mult *= 2;
    for (const j of state.jokers) {
      if (j.disabled) continue;
      if (j.id === 'lusty_hearts' && c.suit === 'hearts') mult += 3;
      if (j.id === 'wrath_spades' && c.suit === 'spades') mult += 3;
      if (j.id === 'greedy_diamonds' && c.suit === 'diamonds') mult += 3;
      if (j.id === 'glutton_clubs' && c.suit === 'clubs') mult += 3;
      if (j.id === 'scary_face' && isFace) chips += 30;
      if (j.id === 'photograph' && isFace && !photoUsed) { photoUsed = true; mult *= 2; }
    }
  }

  const subIds = new Set(subset.map(s => s.uid));
  const rem = state.hand.filter(c => !subIds.has(c.uid));
  const baronCount = state.jokers.filter(j => j.id === 'baron_king' && !j.disabled).length;
  for (const hc of rem) {
    const isFace = hc.rank >= 11 && hc.rank <= 13;
    if ((isClubBoss && hc.suit === 'clubs') || (isPlantBoss && isFace)) continue;
    if (hc.enhancement === 'steel') mult *= 1.5;
    if (hc.rank === 13 && baronCount > 0) mult *= Math.pow(1.5, baronCount);
  }

  const evalSingle = (j) => {
    if (j.id === 'classic_joker') mult += 4;
    else if (j.id === 'green_joker') mult += (j.scaleMult || 2) + 2;
    else if (j.id === 'abstract_joker') mult += state.jokers.length * 3;
    else if (j.id === 'cosmic_chips') chips += 40 + getTotalLevelUps(state.handLevels) * 35;
    else if (j.id === 'stuntman') chips += 250;
    else if (j.id === 'half_joker' && subset.length <= 3) mult += 20;
    else if (j.id === 'jolly_pair' && ev.containsPair) mult += 8;
    else if (j.id === 'droll_flush' && ev.containsFlush) mult += 10;
    else if (j.id === 'golden_bull') chips += state.money * 4;
    else if (j.id === 'constellation') mult *= (j.scaleXMult || 1.3);
    else if (j.id === 'card_sharp' && (state.roundHandPlays[ev.id] || 0) >= 1) mult *= 3;
    else if (j.id === 'flame_mult' && state.discardsLeft === 0) mult *= 2.5;
    else if (j.id === 'blackboard' && rem.length > 0 && rem.every(c => c.suit === 'spades' || c.suit === 'clubs')) mult *= 3;
    else if (j.id === 'cavendish') mult *= 3;
  };

  for (let i = 0; i < state.jokers.length; i++) {
    const j = state.jokers[i];
    if (j.disabled) continue;
    if (j.edition === 'foil') chips += 50;
    if (j.edition === 'holo') mult += 10;
    if (j.id === 'blueprint') {
      const t = state.jokers[i + 1];
      if (t && !t.disabled && t.id !== 'blueprint') evalSingle(t);
    } else {
      evalSingle(j);
    }
    if (j.edition === 'polychrome') mult *= 1.5;
  }

  return chips * mult;
}

function chooseBestSubset(state) {
  const hand = state.hand.slice().sort((a, b) => b.rank - a.rank);
  const mustFive = state.boss && state.boss.id === 'the_psychic' && hand.length >= 5;
  const candidates = [];

  const padToFive = (base) => {
    const set = new Set(base.map(c => c.uid));
    const res = base.slice();
    for (const c of hand) {
      if (res.length >= 5) break;
      if (!set.has(c.uid)) { res.push(c); set.add(c.uid); }
    }
    return res;
  };

  // 1. By-suit flushes
  const bySuit = { spades: [], hearts: [], clubs: [], diamonds: [] };
  for (const c of hand) bySuit[c.suit].push(c);
  for (const s of SUITS) {
    if (bySuit[s].length >= 5) candidates.push(bySuit[s].slice(0, 5));
  }

  // 2. Straights (deduplicated ranks descending)
  const uniqByRank = [];
  const seenR = new Set();
  for (const c of hand) {
    if (!seenR.has(c.rank)) { seenR.add(c.rank); uniqByRank.push(c); }
  }
  for (let i = 0; i + 4 < uniqByRank.length; i++) {
    if (uniqByRank[i].rank - uniqByRank[i + 4].rank === 4) {
      candidates.push(uniqByRank.slice(i, i + 5));
    }
  }

  // 3. Rank groups (4-kind, Full House, 3-kind, Two Pair, Pair)
  const byRank = {};
  for (const c of hand) (byRank[c.rank] = byRank[c.rank] || []).push(c);
  const groups = Object.values(byRank).sort((a, b) => b.length - a.length || b[0].rank - a[0].rank);

  if (groups[0] && groups[0].length >= 4) candidates.push(groups[0].slice(0, 4));
  if (groups[0] && groups[0].length >= 3 && groups[1] && groups[1].length >= 2) {
    candidates.push([...groups[0].slice(0, 3), ...groups[1].slice(0, 2)]);
  }
  if (groups[0] && groups[0].length >= 3) candidates.push(groups[0].slice(0, 3));
  if (groups[0] && groups[0].length >= 2 && groups[1] && groups[1].length >= 2) {
    candidates.push([...groups[0].slice(0, 2), ...groups[1].slice(0, 2)]);
  }
  if (groups[0] && groups[0].length >= 2) candidates.push(groups[0].slice(0, 2));
  if (hand.length >= 1) candidates.push([hand[0]]);
  if (hand.length >= 3) candidates.push(hand.slice(0, 3));
  if (hand.length >= 5) candidates.push(hand.slice(0, 5));

  // If Blackboard is owned, also try discarding red cards in play so remaining hand is all-black!
  if (state.jokers.some(j => j.id === 'blackboard' && !j.disabled)) {
    const reds = hand.filter(c => c.suit === 'hearts' || c.suit === 'diamonds');
    if (reds.length > 0 && reds.length <= 5) candidates.push(reds);
  }

  let bestScore = -1;
  let bestUids = hand.slice(0, mustFive ? 5 : 1).map(c => c.uid);

  for (const raw of candidates) {
    const sub = mustFive ? padToFive(raw) : raw;
    if (mustFive && sub.length !== 5) continue;
    const sc = scoreSubsetExact(state, sub);
    if (sc > bestScore) {
      bestScore = sc;
      bestUids = sub.map(c => c.uid);
    }
    // Also test padded 5-card version if Splash is owned
    if (!mustFive && sub.length < 5 && state.jokers.some(j => j.id === 'splash_joker' && !j.disabled)) {
      const padded = padToFive(sub);
      const psc = scoreSubsetExact(state, padded);
      if (psc > bestScore) {
        bestScore = psc;
        bestUids = padded.map(c => c.uid);
      }
    }
  }

  return { bestUids, bestScore };
}

function jokerOrderWeight(j) {
  if (j.id === 'blueprint') return 35;
  if (j.tier === 'xmult') return 40;
  if (j.tier === 'mult') return 20;
  return 10;
}

function jokerPowerScore(defId) {
  const scores = {
    blueprint: 98, cavendish: 96, constellation: 92, card_sharp: 88,
    stuntman: 85, cosmic_chips: 82, flame_mult: 80, blackboard: 78,
    photograph: 74, golden_bull: 72, green_joker: 70, half_joker: 66,
    baron_king: 65, abstract_joker: 60, droll_flush: 56, scary_face: 54,
    jolly_pair: 52, lusty_hearts: 48, wrath_spades: 48, greedy_diamonds: 48,
    glutton_clubs: 48, splash_joker: 46, classic_joker: 42,
  };
  return scores[defId] || 40;
}

export function pilot(state) {
  if (state.result) return null;
  if (state.screen === 'cashout') return { type: 'cashOut' };

  if (state.screen === 'blind_select') {
    if (state.blindIndex < 2 && state.skipTag.id === 'free_joker' && state.jokers.length < config.maxJokers && state.ante >= 2 && state.ante <= 5) {
      return { type: 'skipBlind' };
    }
    return { type: 'enterBlind' };
  }

  if (state.screen === 'shop') {
    for (let i = 0; i < state.jokers.length - 1; i++) {
      if (jokerOrderWeight(state.jokers[i]) > jokerOrderWeight(state.jokers[i + 1])) {
        return { type: 'moveJoker', uid: state.jokers[i].uid, dir: 1 };
      }
    }

    const availJokers = state.shopItems
      .filter(i => !i.sold && i.itemType === 'joker')
      .sort((a, b) => jokerPowerScore(b.defId) - jokerPowerScore(a.defId));

    for (const jItem of availJokers) {
      const pwr = jokerPowerScore(jItem.defId) + (jItem.edition ? 18 : 0);
      if (state.jokers.length < config.maxJokers) {
        if (state.money >= jItem.cost && (state.jokers.length < 3 || pwr >= 54)) {
          return { type: 'buyShop', uid: jItem.uid };
        }
      } else {
        const weakest = state.jokers.slice().sort((a, b) => (jokerPowerScore(a.id) + (a.edition ? 15 : 0)) - (jokerPowerScore(b.id) + (b.edition ? 15 : 0)))[0];
        if (weakest && pwr >= jokerPowerScore(weakest.id) + (weakest.edition ? 15 : 0) + 16 && state.money + weakest.sellValue >= jItem.cost) {
          return { type: 'sellJoker', uid: weakest.uid };
        }
      }
    }

    const reserve = state.ante >= 2 && state.ante <= 6 && state.money >= 25 ? 25 : 0;
    const planet = state.shopItems.find(i => !i.sold && i.itemType === 'planet' && state.money - i.cost >= reserve);
    if (planet) return { type: 'buyShop', uid: planet.uid };

    const tarot = state.shopItems.find(i => !i.sold && i.itemType === 'tarot' && state.money >= i.cost && (i.tarotId === 'hermit' ? state.money >= 8 : state.money - i.cost >= reserve));
    if (tarot) return { type: 'buyShop', uid: tarot.uid };

    const xMultCount = state.jokers.filter(j => j.tier === 'xmult' || j.id === 'blueprint').length;
    if ((state.money - state.rerollCost >= 25 && state.rerollCost <= 7) || (state.ante >= 4 && xMultCount < 2 && state.money >= state.rerollCost + 6 && state.rerollCost <= 8)) {
      return { type: 'reroll' };
    }

    return { type: 'leaveShop' };
  }

  if (state.hand.length === 0) return null;
  const { bestUids, bestScore } = chooseBestSubset(state);
  const remainingTarget = state.blindTarget - state.roundScore;

  const hasFlame = state.jokers.some(j => j.id === 'flame_mult' && !j.disabled);
  const hasGreen = state.jokers.some(j => j.id === 'green_joker' && !j.disabled);
  const perHandNeed = remainingTarget / Math.max(1, state.handsLeft);

  const shouldDiscard = state.discardsLeft > 0 && !hasGreen && (
    (hasFlame && bestScore < remainingTarget) ||
    (bestScore < perHandNeed * 0.78)
  );

  if (shouldDiscard) {
    const keep = new Set(bestUids);
    const junk = state.hand.filter(c => !keep.has(c.uid)).slice(0, 5).map(c => c.uid);
    const toDiscard = junk.length > 0 ? junk : [state.hand[state.hand.length - 1].uid];
    const sameSel = state.selectedUids.length === toDiscard.length && toDiscard.every(u => state.selectedUids.includes(u));
    if (!sameSel) return { type: 'setSelection', uids: toDiscard };
    return { type: 'discard' };
  }

  const sameSel = state.selectedUids.length === bestUids.length && bestUids.every(u => state.selectedUids.includes(u));
  if (!sameSel) return { type: 'setSelection', uids: bestUids };
  return { type: 'play' };
}

export function referenceRoute() {
  const ctx = { tick: 0, now: 0 };
  let s = setup(ctx, ['player-1'], { stake: 'white' });
  const route = [];
  for (let tick = 1; tick <= 2200 && !s.result; tick++) {
    ctx.tick = tick;
    const a = pilot(s);
    if (a) {
      route.push({ fromTick: tick, toTick: tick, action: a });
      s = applyAction(s, s.selfId, a, ctx);
    }
    s = applyAction(s, null, { type: 'tick' }, ctx);
  }
  return route.slice(0, 1000);
}

export function summarize(state) {
  return {
    phase: state.result ?? state.phase,
    stake: state.stake,
    screen: state.screen,
    ante: state.ante,
    blindIndex: state.blindIndex,
    roundScore: state.roundScore,
    blindTarget: state.blindTarget,
    money: state.money,
    jokers: state.jokers.length,
    blindsCleared: state.blindsCleared,
    tick: state.tick,
  };
}

const SUIT_TO_KEY = { spades: 'S', hearts: 'H', diamonds: 'D', clubs: 'C' };
const SUIT_KEYS = ['S', 'H', 'D', 'C'];
const DESC_RANKS = [14, 13, 12, 11, 10, 9, 8, 7, 6, 5, 4, 3, 2];

export function isCardDebuffed(state, card) {
  if (!state || !card || !state.boss) return false;
  if (state.screen && state.screen !== 'blind') return false;
  const isFace = card.rank === 11 || card.rank === 12 || card.rank === 13;
  if (state.boss.id === 'the_club' && card.suit === 'clubs') return true;
  if (state.boss.id === 'the_plant' && isFace) return true;
  return false;
}

export function getBossDebuffHint(state) {
  if (!state || !state.boss || (state.screen && state.screen !== 'blind')) return null;
  if (state.boss.id === 'the_club') return '梅花禁令：所有 ♣ 梅花牌本回合失效';
  if (state.boss.id === 'the_plant') return '食人植物：所有人头牌 (J/Q/K) 本回合失效';
  return null;
}

export function getDeckSnapshot(state) {
  const inBlind = Boolean(state && state.screen === 'blind');
  const drawMap = new Map();
  const handMap = new Map();
  const discardMap = new Map();

  if (inBlind) {
    for (const c of (state.drawPile || [])) drawMap.set(c.uid, c);
    for (const c of (state.hand || [])) handMap.set(c.uid, c);
    for (const c of (state.discardPile || [])) discardMap.set(c.uid, c);
  }

  const suits = { S: 0, H: 0, D: 0, C: 0 };
  const suitRemaining = { S: 0, H: 0, D: 0, C: 0 };
  const rankRemaining = {};
  for (const r of DESC_RANKS) rankRemaining[r] = 0;

  const matrix = {};
  for (const sk of SUIT_KEYS) {
    matrix[sk] = {};
    for (const r of DESC_RANKS) matrix[sk][r] = [];
  }

  const enhancementsTotal = { bonus: 0, mult: 0, glass: 0, steel: 0, gold: 0 };
  const enhancementsRemaining = { bonus: 0, mult: 0, glass: 0, steel: 0, gold: 0 };

  let remaining = 0;
  let inHand = 0;
  let discarded = 0;
  let enhancedTotal = 0;
  let enhancedRemaining = 0;
  let debuffedRemaining = 0;

  const cards = [];
  const seen = new Set();

  const pushCardEntry = (rawCard, forcedZone = null) => {
    if (!rawCard || seen.has(rawCard.uid)) return;
    seen.add(rawCard.uid);

    let zone = 'draw';
    let liveCard = rawCard;
    if (forcedZone) {
      zone = forcedZone;
    } else if (inBlind) {
      if (drawMap.has(rawCard.uid)) {
        zone = 'draw';
        liveCard = drawMap.get(rawCard.uid);
      } else if (handMap.has(rawCard.uid)) {
        zone = 'hand';
        liveCard = handMap.get(rawCard.uid);
      } else {
        zone = 'discard';
        if (discardMap.has(rawCard.uid)) liveCard = discardMap.get(rawCard.uid);
      }
    }

    const suit = liveCard.suit;
    const suitKey = SUIT_TO_KEY[suit] || 'S';
    const rank = liveCard.rank;
    const enhancement = liveCard.enhancement || null;
    const debuffed = inBlind ? isCardDebuffed(state, liveCard) : false;

    const entry = {
      uid: liveCard.uid,
      suit,
      suitKey,
      rank,
      enhancement,
      zone,
      debuffed,
    };

    cards.push(entry);
    if (suits[suitKey] !== undefined) suits[suitKey] += 1;

    if (enhancement) {
      enhancedTotal += 1;
      if (enhancementsTotal[enhancement] !== undefined) enhancementsTotal[enhancement] += 1;
    }

    if (zone === 'draw') {
      remaining += 1;
      if (suitRemaining[suitKey] !== undefined) suitRemaining[suitKey] += 1;
      if (rankRemaining[rank] !== undefined) rankRemaining[rank] += 1;
      if (enhancement) {
        enhancedRemaining += 1;
        if (enhancementsRemaining[enhancement] !== undefined) enhancementsRemaining[enhancement] += 1;
      }
      if (debuffed) debuffedRemaining += 1;
    } else if (zone === 'hand') {
      inHand += 1;
    } else {
      discarded += 1;
    }

    if (matrix[suitKey] && matrix[suitKey][rank]) {
      matrix[suitKey][rank].push(entry);
    }
  };

  for (const c of (state?.masterDeck || [])) pushCardEntry(c);
  if (inBlind) {
    for (const c of (state.drawPile || [])) pushCardEntry(c, 'draw');
    for (const c of (state.hand || [])) pushCardEntry(c, 'hand');
    for (const c of (state.discardPile || [])) pushCardEntry(c, 'discard');
  }

  const zonePriority = { draw: 0, hand: 1, discard: 2 };
  for (const sk of SUIT_KEYS) {
    for (const r of DESC_RANKS) {
      const cell = matrix[sk][r];
      if (cell.length > 1) {
        cell.sort((a, b) =>
          (zonePriority[a.zone] - zonePriority[b.zone])
          || ((b.enhancement ? 1 : 0) - (a.enhancement ? 1 : 0))
          || (a.uid - b.uid));
      }
    }
  }

  return {
    total: cards.length,
    remaining,
    inHand,
    discarded,
    suits,
    suitRemaining,
    rankRemaining,
    faceRemaining: {
      A: rankRemaining[14] || 0,
      K: rankRemaining[13] || 0,
      Q: rankRemaining[12] || 0,
      J: rankRemaining[11] || 0,
    },
    enhancedTotal,
    enhancedRemaining,
    enhancementsTotal,
    enhancementsRemaining,
    debuffedRemaining,
    bossDebuffHint: getBossDebuffHint(state),
    cards,
    matrix,
  };
}

export function getHandPreview(state, selectedUids) {
  const remainingTarget = Math.max(0, (state?.blindTarget || 0) - (state?.roundScore || 0));
  const emptyPreview = (invalidReason) => ({
    valid: false,
    handKey: null,
    handName: null,
    handNameZh: null,
    level: 1,
    baseChips: 0,
    baseMult: 0,
    projectedChips: 0,
    projectedMult: 0,
    projectedScore: 0,
    remainingTarget,
    beatsBlind: false,
    overkillRatio: 0,
    scoringUids: [],
    invalidReason,
  });

  if (!state || !Array.isArray(state.hand)) return emptyPreview('无可用手牌');
  const rawUids = Array.isArray(selectedUids) ? selectedUids : (state.selectedUids || []);
  if (rawUids.length === 0) return emptyPreview('未选择手牌');

  const selSet = new Set(rawUids);
  const playedCards = state.hand.filter(c => selSet.has(c.uid));
  if (playedCards.length === 0) return emptyPreview('未选择有效手牌');
  if (playedCards.length > config.maxSelect) return emptyPreview(`最多选择 ${config.maxSelect} 张牌`);

  const hasSplash = (state.jokers || []).some(j => j.id === 'splash_joker' && !j.disabled);
  const evalResult = evaluatePokerHand(playedCards, state.handLevels, hasSplash);
  if (!evalResult) return emptyPreview('无效牌型');

  if (state.boss && state.boss.id === 'the_psychic' && playedCards.length !== 5) {
    return {
      valid: false,
      handKey: evalResult.id,
      handName: evalResult.en,
      handNameZh: evalResult.name,
      level: evalResult.level,
      baseChips: 0,
      baseMult: 0,
      projectedChips: 0,
      projectedMult: 0,
      projectedScore: 0,
      remainingTarget,
      beatsBlind: false,
      overkillRatio: 0,
      scoringUids: evalResult.scoringUids,
      invalidReason: '通灵盲注：必须恰好打出 5 张牌！',
    };
  }

  const isFlint = Boolean(state.boss && state.boss.id === 'the_flint');
  const baseChips = isFlint ? Math.max(1, Math.floor(evalResult.baseChips / 2)) : evalResult.baseChips;
  const baseMult = isFlint ? Math.max(1, Math.floor(evalResult.baseMult / 2)) : evalResult.baseMult;

  let chips = baseChips;
  let mult = baseMult;
  let photoTriggered = false;

  const isClubBoss = Boolean(state.boss && state.boss.id === 'the_club');
  const isPlantBoss = Boolean(state.boss && state.boss.id === 'the_plant');
  const jokers = state.jokers || [];

  for (const card of evalResult.scoringCards) {
    const isFace = card.rank === 11 || card.rank === 12 || card.rank === 13;
    const debuffed = (isClubBoss && card.suit === 'clubs') || (isPlantBoss && isFace);
    if (debuffed) continue;

    chips += cardChipValue(card.rank);
    if (card.enhancement === 'bonus') chips += 30;
    else if (card.enhancement === 'mult') mult += 4;
    else if (card.enhancement === 'glass') mult = Math.round(mult * 2 * 10) / 10;

    for (const joker of jokers) {
      if (joker.disabled) continue;
      if (joker.id === 'lusty_hearts' && card.suit === 'hearts') mult += 3;
      else if (joker.id === 'wrath_spades' && card.suit === 'spades') mult += 3;
      else if (joker.id === 'greedy_diamonds' && card.suit === 'diamonds') mult += 3;
      else if (joker.id === 'glutton_clubs' && card.suit === 'clubs') mult += 3;
      else if (joker.id === 'scary_face' && isFace) chips += 30;
      else if (joker.id === 'photograph' && isFace && !photoTriggered) {
        photoTriggered = true;
        mult = Math.round(mult * 2 * 10) / 10;
      }
    }
  }

  const playedSet = new Set(playedCards.map(p => p.uid));
  const remainingHand = state.hand.filter(c => !playedSet.has(c.uid));
  const baronJokers = jokers.filter(j => j.id === 'baron_king' && !j.disabled);

  for (const hc of remainingHand) {
    const isFace = hc.rank === 11 || hc.rank === 12 || hc.rank === 13;
    const debuffed = (isClubBoss && hc.suit === 'clubs') || (isPlantBoss && isFace);
    if (debuffed) continue;

    if (hc.enhancement === 'steel') {
      mult = Math.round(mult * 1.5 * 10) / 10;
    }
    if (hc.rank === 13 && baronJokers.length > 0) {
      for (let k = 0; k < baronJokers.length; k++) {
        mult = Math.round(mult * 1.5 * 10) / 10;
      }
    }
  }

  const applyPreviewIndependent = (joker) => {
    if (joker.id === 'classic_joker') {
      mult += 4;
    } else if (joker.id === 'green_joker') {
      const add = Math.max(0, (joker.scaleMult || 2) + 2);
      mult += add;
    } else if (joker.id === 'abstract_joker') {
      mult += jokers.length * 3;
    } else if (joker.id === 'cosmic_chips') {
      chips += 40 + getTotalLevelUps(state.handLevels) * 35;
    } else if (joker.id === 'stuntman') {
      chips += 250;
    } else if (joker.id === 'half_joker' && playedCards.length <= 3) {
      mult += 20;
    } else if (joker.id === 'jolly_pair' && evalResult.containsPair) {
      mult += 8;
    } else if (joker.id === 'droll_flush' && evalResult.containsFlush) {
      mult += 10;
    } else if (joker.id === 'golden_bull' && state.money > 0) {
      chips += state.money * 4;
    } else if (joker.id === 'constellation') {
      const xm = Math.round((joker.scaleXMult || 1.3) * 100) / 100;
      mult = Math.round(mult * xm * 10) / 10;
    } else if (joker.id === 'card_sharp' && ((state.roundHandPlays && state.roundHandPlays[evalResult.id]) || 0) >= 1) {
      mult = Math.round(mult * 3 * 10) / 10;
    } else if (joker.id === 'flame_mult' && state.discardsLeft === 0) {
      mult = Math.round(mult * 2.5 * 10) / 10;
    } else if (joker.id === 'blackboard') {
      const allBlack = remainingHand.length > 0 && remainingHand.every(c => c.suit === 'spades' || c.suit === 'clubs');
      if (allBlack) mult = Math.round(mult * 3 * 10) / 10;
    } else if (joker.id === 'cavendish') {
      mult = Math.round(mult * 3 * 10) / 10;
    }
  };

  for (let i = 0; i < jokers.length; i++) {
    const joker = jokers[i];
    if (joker.disabled) continue;

    if (joker.edition === 'foil') chips += 50;
    else if (joker.edition === 'holo') mult += 10;

    if (joker.id === 'blueprint') {
      const target = jokers[i + 1];
      if (target && !target.disabled && target.id !== 'blueprint') {
        applyPreviewIndependent(target);
      }
    } else {
      applyPreviewIndependent(joker);
    }

    if (joker.edition === 'polychrome') {
      mult = Math.round(mult * 1.5 * 10) / 10;
    }
  }

  const projectedScore = Math.round(chips * mult);
  const beatsBlind = remainingTarget > 0 ? projectedScore >= remainingTarget : projectedScore > 0;
  const overkillRatio = remainingTarget > 0
    ? Number((projectedScore / remainingTarget).toFixed(3))
    : (projectedScore > 0 ? 1 : 0);

  return {
    valid: true,
    handKey: evalResult.id,
    handName: evalResult.en,
    handNameZh: evalResult.name,
    level: evalResult.level,
    baseChips,
    baseMult,
    projectedChips: chips,
    projectedMult: mult,
    projectedScore,
    remainingTarget,
    beatsBlind,
    overkillRatio,
    scoringUids: evalResult.scoringUids,
    invalidReason: null,
  };
}

export function runSelfTests() {
  const lv = {};
  for (const h of HAND_DEFS) lv[h.id] = 1;
  const mk = (r, s, uid, enhancement = null) => ({ rank: r, suit: s, uid, enhancement });

  // 1. Core Poker Hand Evaluation & Scoring Uids
  const sf = evaluatePokerHand([mk(10, 'hearts', 1), mk(11, 'hearts', 2), mk(12, 'hearts', 3), mk(13, 'hearts', 4), mk(14, 'hearts', 5)], lv);
  const wheel = evaluatePokerHand([mk(14, 'spades', 1), mk(2, 'hearts', 2), mk(3, 'clubs', 3), mk(4, 'diamonds', 4), mk(5, 'spades', 5)], lv);
  const fh = evaluatePokerHand([mk(9, 'spades', 1), mk(9, 'hearts', 2), mk(9, 'clubs', 3), mk(4, 'diamonds', 4), mk(4, 'spades', 5)], lv);
  const pair = evaluatePokerHand([mk(14, 'spades', 1), mk(14, 'hearts', 2), mk(7, 'clubs', 3), mk(3, 'diamonds', 4)], lv, false);
  const pokerHands = sf.id === 'straight_flush'
    && wheel.id === 'straight'
    && fh.id === 'full_house'
    && pair.scoringCards.length === 2
    && pair.scoringUids.length === 2
    && pair.scoringUids[0] === 1
    && cardChipValue(14) === 11;

  // 2. Authentic Opening & Stake Scaling
  const s1 = setup({ tick: 0 }, ['player-1'], { stake: 'white' });
  const sGold = setup({ tick: 0 }, ['player-1'], { stake: 'gold' });
  const authenticOpening = s1.jokers.length === 0
    && s1.money === 4
    && s1.maxAnte === 8
    && sGold.discardsLeft === 2
    && sGold.blindReward === 0;
  const stakeScaling = getBlindTarget(8, 2, null, 'white') === 100000
    && getBlindTarget(8, 2, null, 'green') === 200000
    && getBlindTarget(8, 2, null, 'gold') === 400000
    && getBlindTarget(5, 2, getBossForAnte(5), 'white') === 44000;

  // 3. getDeckSnapshot
  const snap0 = getDeckSnapshot(s1);
  const suitRemSum = snap0.suitRemaining.S + snap0.suitRemaining.H + snap0.suitRemaining.D + snap0.suitRemaining.C;
  const rankRemSum = DESC_RANKS.reduce((acc, r) => acc + snap0.rankRemaining[r], 0);
  const faceSum = snap0.faceRemaining.A + snap0.faceRemaining.K + snap0.faceRemaining.Q + snap0.faceRemaining.J;
  const expectedFaceRem = snap0.rankRemaining[14] + snap0.rankRemaining[13] + snap0.rankRemaining[12] + snap0.rankRemaining[11];

  const sDisc = setup({ tick: 0 }, ['player-1'], { stake: 'white' });
  applyAction(sDisc, 'player-1', { type: 'setSelection', uids: [sDisc.hand[0].uid, sDisc.hand[1].uid] }, { tick: 1 });
  applyAction(sDisc, 'player-1', { type: 'discard' }, { tick: 2 });
  const snapDisc = getDeckSnapshot(sDisc);

  const sClub = setup({ tick: 0 }, ['player-1'], { stake: 'white' });
  sClub.boss = BOSS_DEFS.find(b => b.id === 'the_club');
  const snapClub = getDeckSnapshot(sClub);
  const clubDebuffOk = Boolean(snapClub.bossDebuffHint)
    && snapClub.cards.filter(c => c.suit === 'clubs').every(c => c.debuffed)
    && snapClub.cards.filter(c => c.suit !== 'clubs').every(c => !c.debuffed)
    && snapClub.debuffedRemaining === snapClub.suitRemaining.C;

  const sShop = setup({ tick: 0 }, ['player-1'], { stake: 'white' });
  sShop.screen = 'shop';
  sShop.boss = BOSS_DEFS.find(b => b.id === 'the_club');
  const snapShop = getDeckSnapshot(sShop);
  const shopSnapOk = snapShop.total === 52 && snapShop.remaining === 52 && snapShop.inHand === 0 && snapShop.discarded === 0 && snapShop.bossDebuffHint === null;

  const deckSnapshot = snap0.total === 52
    && snap0.remaining === 44
    && snap0.inHand === 8
    && snap0.discarded === 0
    && suitRemSum === 44
    && rankRemSum === 44
    && faceSum === expectedFaceRem
    && snap0.matrix.S[14].length === 1
    && snap0.bossDebuffHint === null
    && snapDisc.discarded === 2
    && snapDisc.remaining === 42
    && snapDisc.inHand === 8
    && clubDebuffOk
    && shopSnapOk;

  // 4. getHandPreview (exact parity + side-effect-free + boss psychic + beatsBlind)
  const sPrev = setup({ tick: 0 }, ['player-1'], { stake: 'white' });
  sPrev.jokers.push(
    makeJokerInstance(sPrev, 'green_joker', 'foil'),
    makeJokerInstance(sPrev, 'baron_king', null),
    makeJokerInstance(sPrev, 'blueprint', null),
    makeJokerInstance(sPrev, 'cavendish', 'polychrome')
  );
  // Guarantee a King stays in hand so baron_king triggers
  sPrev.hand = [
    mk(14, 'spades', 901, 'bonus'),
    mk(14, 'hearts', 902, 'glass'),
    mk(13, 'diamonds', 903, 'steel'),
    mk(7, 'clubs', 904, null),
  ];
  const emptyPrev = getHandPreview(sPrev, []);
  const seedBefore = sPrev.seed;
  const greenBefore = sPrev.jokers[0].scaleMult;
  const prev = getHandPreview(sPrev, [901, 902]);
  const noSideEffects = sPrev.seed === seedBefore && sPrev.jokers[0].scaleMult === greenBefore;

  // Compare against actual play resolution
  applyAction(sPrev, 'player-1', { type: 'setSelection', uids: [901, 902] }, { tick: 1 });
  applyAction(sPrev, 'player-1', { type: 'play' }, { tick: 2 });
  const bd = sPrev.lastBreakdown;
  const baronStepHasCardUid = bd.steps.some(st => st.deltaText === 'K男爵 ×1.5' && st.cardUid === 903);

  // Psychic boss invalidation preview
  const sPsy = setup({ tick: 0 }, ['player-1'], { stake: 'white' });
  sPsy.boss = BOSS_DEFS.find(b => b.id === 'the_psychic');
  const psyPrev = getHandPreview(sPsy, [sPsy.hand[0].uid, sPsy.hand[1].uid]);

  const handPreview = !emptyPrev.valid
    && prev.valid
    && prev.handKey === 'pair'
    && prev.handNameZh === '一对'
    && prev.projectedChips === bd.chips
    && prev.projectedMult === bd.mult
    && prev.projectedScore === bd.handScore
    && prev.beatsBlind === (bd.handScore >= 300)
    && prev.scoringUids.length === 2
    && noSideEffects
    && !psyPrev.valid
    && Boolean(psyPrev.invalidReason);

  // 5. Glass shatter step emission
  let sawShatterStep = false;
  for (let attempt = 0; attempt < 25 && !sawShatterStep; attempt++) {
    const sg = setup({ tick: 0 }, ['player-1'], { stake: 'white' });
    sg.seed = (20260421 + attempt * 9973) >>> 0;
    sg.hand = [mk(14, 'spades', 8001, 'glass'), mk(14, 'hearts', 8002, 'glass'), mk(14, 'clubs', 8003, 'glass'), mk(14, 'diamonds', 8004, 'glass')];
    applyAction(sg, 'player-1', { type: 'setSelection', uids: [8001, 8002, 8003, 8004] }, { tick: 1 });
    applyAction(sg, 'player-1', { type: 'play' }, { tick: 2 });
    if (sg.lastBreakdown.brokenCardUids.length > 0) {
      sawShatterStep = sg.lastBreakdown.brokenCardUids.every(uid =>
        sg.lastBreakdown.steps.some(st => st.kind === 'card_shatter' && st.cardUid === uid && st.text === '玻璃碎裂!')
      );
    }
  }
  const scoringPolish = baronStepHasCardUid && sawShatterStep;

  // 6. reorderHand & custom sortMode persistence
  const sRe = setup({ tick: 0 }, ['player-1'], { stake: 'white' });
  const u0 = sRe.hand[0].uid;
  const u1 = sRe.hand[1].uid;
  const u2 = sRe.hand[2].uid;
  const u3 = sRe.hand[3].uid;
  applyAction(sRe, 'player-1', { type: 'reorderHand', uid: u0, toIndex: 3 }, { tick: 1 });
  const afterMove = sRe.sortMode === 'custom'
    && sRe.hand[0].uid === u1
    && sRe.hand[1].uid === u2
    && sRe.hand[2].uid === u3
    && sRe.hand[3].uid === u0;
  // Discard last card: custom order of first 4 cards must remain intact
  const lastUid = sRe.hand[sRe.hand.length - 1].uid;
  applyAction(sRe, 'player-1', { type: 'setSelection', uids: [lastUid] }, { tick: 2 });
  applyAction(sRe, 'player-1', { type: 'discard' }, { tick: 3 });
  const customKeptAfterDraw = sRe.sortMode === 'custom'
    && sRe.hand[0].uid === u1
    && sRe.hand[3].uid === u0;
  // Sort by rank resets sortMode and re-sorts
  applyAction(sRe, 'player-1', { type: 'sort', mode: 'rank' }, { tick: 4 });
  const resortRestored = sRe.sortMode === 'rank'
    && sRe.hand.every((c, i) => i === 0 || sRe.hand[i - 1].rank >= c.rank);
  const reorderHand = afterMove && customKeptAfterDraw && resortRestored;

  // 7. reorderJoker + clamping
  const sJk = setup({ tick: 0 }, ['player-1'], { stake: 'white' });
  const jA = makeJokerInstance(sJk, 'classic_joker', null);
  const jB = makeJokerInstance(sJk, 'cavendish', null);
  const jC = makeJokerInstance(sJk, 'blueprint', null);
  sJk.jokers.push(jA, jB, jC);
  applyAction(sJk, 'player-1', { type: 'reorderJoker', uid: jA.uid, toIndex: 99 }, { tick: 1 });
  const movedEnd = sJk.jokers[0].uid === jB.uid && sJk.jokers[1].uid === jC.uid && sJk.jokers[2].uid === jA.uid;
  applyAction(sJk, 'player-1', { type: 'reorderJoker', uid: jA.uid, toIndex: -5 }, { tick: 2 });
  const movedStart = sJk.jokers[0].uid === jA.uid && sJk.jokers[1].uid === jB.uid && sJk.jokers[2].uid === jC.uid;
  const reorderJoker = movedEnd && movedStart;

  const ok = pokerHands && authenticOpening && stakeScaling && deckSnapshot && handPreview && scoringPolish && reorderHand && reorderJoker;
  return {
    ok,
    pokerHands,
    authenticOpening,
    stakeScaling,
    deckSnapshot,
    handPreview,
    scoringPolish,
    reorderHand,
    reorderJoker,
  };
}
