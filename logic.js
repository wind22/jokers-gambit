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
  maxConsumables: 2,
  shopCardSlots: 2,
  maxAnte: 8,
  startingHands: 4,
  startingDiscards: 3,
  startingMoney: 4,      // Authentic Balatro: $4 starting cash, 0 starting Jokers!
  maxInterest: 5,        // $1 per $5 held, capped at $5 ($25 threshold; Seed Money raises to $10)
  rerollBaseCost: 5,     // Authentic Balatro: $5 base shop reroll (+1 per reroll)
  anteScale: 1.0,
  stake: 'white',
  idleTimeoutTicks: 1800,
};

// A style changes the run's rules without consuming RNG or occupying a Joker slot.
export const PLAY_STYLES = {
  classic: {
    id: 'classic', name: '经典', color: '#ffcf70',
    desc: '起手 $4，按注码规则挑战 8 轮底注',
  },
  finesse: {
    id: 'finesse', name: '巧手', color: '#67d7ff',
    desc: '出 1–3 张加 10 筹码，每轮底注再加 3。每关少弃 1 次',
    discardPenalty: 1, chips: 10, chipsPerAnte: 3,
  },
  chorus: {
    id: 'chorus', name: '合奏', color: '#ff95d9',
    desc: '5 张牌全部计分时，最终倍率 ×1.5。起手 $2',
    startingMoney: 2, xMult: 1.5,
  },
  venture: {
    id: 'venture', name: '风投', color: '#82e6ab',
    desc: '起手 $8，刷新省 $1。目标分提高 12%',
    startingMoney: 8, rerollDiscount: 1, targetScale: 1.12,
  },
};

export function getPlayStyle(id) {
  return typeof id === 'string' && Object.hasOwn(PLAY_STYLES, id) ? PLAY_STYLES[id] : PLAY_STYLES.classic;
}

export const SUITS = ['spades', 'hearts', 'clubs', 'diamonds'];
export const RANKS = [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14]; // 11=J, 12=Q, 13=K, 14=A

// Playing Card Wax Seals
export const SEAL_DEFS = {
  red:    { id: 'red',    name: '红蜡封', short: '红封', color: '#ef4444', desc: '计分或留手触发时额外重触发 1 次' },
  blue:   { id: 'blue',   name: '蓝蜡封', short: '蓝封', color: '#38bdf8', desc: '回合获胜留手时，生成 1 张本回合最后打出牌型的星球牌' },
  gold:   { id: 'gold',   name: '金蜡封', short: '金封', color: '#fbbf24', desc: '计分触发时立即获得 +$3 金币' },
  purple: { id: 'purple', name: '紫蜡封', short: '紫封', color: '#a855f7', desc: '被弃牌时生成 1 张随机塔罗牌（需有空余消耗品槽位）' },
};

// Authentic Balatro Poker Hand Base Chips/Mult & Planet Level Scaling (including 3 Secret Hands)
export const HAND_DEFS = [
  { id: 'flush_five',     name: '同花五条', en: 'Flush Five',      baseChips: 160, baseMult: 16, levelChips: 50, levelMult: 3, planet: '阋神星', planetColor: '#f43f5e', secret: true },
  { id: 'flush_house',    name: '同花葫芦', en: 'Flush House',     baseChips: 140, baseMult: 14, levelChips: 40, levelMult: 4, planet: '谷神星', planetColor: '#ec4899', secret: true },
  { id: 'five_kind',      name: '五条',     en: 'Five of a Kind',  baseChips: 120, baseMult: 12, levelChips: 35, levelMult: 3, planet: '行星X',  planetColor: '#a855f7', secret: true },
  { id: 'straight_flush', name: '同花顺',   en: 'Straight Flush',  baseChips: 100, baseMult: 8,  levelChips: 40, levelMult: 4, planet: '海王星', planetColor: '#38bdf8', secret: false },
  { id: 'four_kind',      name: '四条',     en: 'Four of a Kind',  baseChips: 60,  baseMult: 7,  levelChips: 30, levelMult: 3, planet: '火星',   planetColor: '#f87171', secret: false },
  { id: 'full_house',     name: '葫芦',     en: 'Full House',      baseChips: 40,  baseMult: 4,  levelChips: 25, levelMult: 2, planet: '地球',   planetColor: '#4ade80', secret: false },
  { id: 'flush',          name: '同花',     en: 'Flush',           baseChips: 35,  baseMult: 4,  levelChips: 15, levelMult: 2, planet: '木星',   planetColor: '#fb923c', secret: false },
  { id: 'straight',       name: '顺子',     en: 'Straight',        baseChips: 30,  baseMult: 4,  levelChips: 30, levelMult: 3, planet: '土星',   planetColor: '#facc15', secret: false },
  { id: 'three_kind',     name: '三条',     en: 'Three of a Kind', baseChips: 30,  baseMult: 3,  levelChips: 20, levelMult: 2, planet: '金星',   planetColor: '#fbbf24', secret: false },
  { id: 'two_pair',       name: '两对',     en: 'Two Pair',        baseChips: 20,  baseMult: 2,  levelChips: 20, levelMult: 1, planet: '天王星', planetColor: '#22d3ee', secret: false },
  { id: 'pair',           name: '一对',     en: 'Pair',            baseChips: 10,  baseMult: 2,  levelChips: 15, levelMult: 1, planet: '水星',   planetColor: '#94a3b8', secret: false },
  { id: 'high_card',      name: '高牌',     en: 'High Card',       baseChips: 5,   baseMult: 1,  levelChips: 10, levelMult: 1, planet: '冥王星', planetColor: '#c084fc', secret: false },
];

// 8 Authentic Boss Blinds — one per Ante, culminating in Showdown Boss at Ante 8
export const BOSS_DEFS = [
  { id: 'the_hook',      name: '铁钩盲注', mult: 2, minAnte: 1, desc: '每次出牌后随机弃掉 2 张手牌', badge: '弃牌钩爪' },
  { id: 'the_club',      name: '梅花禁令', mult: 2, minAnte: 1, desc: '所有 ♣ 梅花牌本回合失效', badge: '♣ 禁用' },
  { id: 'the_psychic',   name: '通灵盲注', mult: 2, minAnte: 1, desc: '必须恰好打出 5 张牌，否则不计分', badge: '必出5张' },
  { id: 'the_plant',     name: '食人植物', mult: 2, minAnte: 1, desc: '所有人头牌 (J/Q/K) 本回合失效', badge: 'JQK 禁用' },
  { id: 'the_wall',      name: '铜墙铁壁', mult: 4, minAnte: 2, desc: '超巨型盲注：目标分数 ×4 倍基数', badge: '高墙 ×4' },
  { id: 'the_flint',     name: '燧石盲注', mult: 2, minAnte: 2, desc: '牌型基础筹码与基础倍率减半', badge: '基础减半' },
  { id: 'the_ox',        name: '公牛盲注', mult: 2, minAnte: 4, desc: '打出本局最常打的牌型会将金币归零', badge: '最常清零' },
  { id: 'crimson_heart', name: '猩红钟声', mult: 2, minAnte: 8, desc: '终极 Boss：每次出牌随机封禁 1 张小丑牌', badge: '终极封丑' },
];

export const SKIP_TAGS = [
  { id: 'orbital_hand',   name: '轨道标签',   weight: 1.2,  desc: '跳过使指定牌型升 +2 级',                       icon: '🪐', color: '#38bdf8' },
  { id: 'arcana_pack',    name: '奥秘标签',   weight: 1.0,  desc: '跳过免费开启 1 个常规奥秘包 (3选1)',           icon: '🔮', color: '#a855f7' },
  { id: 'celestial_pack', name: '流星标签',   weight: 1.0,  desc: '跳过免费开启 1 个常规天体包 (3选1)',           icon: '☄️', color: '#0ea5e9' },
  { id: 'free_reroll',    name: 'D6 刷新',    weight: 1.1,  desc: '下次进店获得 2 次免费刷新商店机会',             icon: '🎲', color: '#22d3ee' },
  { id: 'speed_money',    name: '疾速标签',   weight: 1.1,  desc: '跳过立即获得 $4（每次跳过递增 +$3）',           icon: '⚡', color: '#4ade80' },
  { id: 'juggle_tag',     name: '杂耍标签',   weight: 1.0,  desc: '仅下一回合手牌上限临时 +2',                     icon: '🤹', color: '#f59e0b' },
  { id: 'investment',     name: '投资标签',   weight: 0.45, desc: '击败本轮 Boss 盲注后结算额外获得 +$18',         icon: '💰', color: '#fbbf24' },
  { id: 'uncommon_joker', name: '礼盒标签',   weight: 0.45, desc: '跳过立即获得 1 张普通/罕见小丑（4% 带版本）',   icon: '🃏', color: '#c084fc' },
];

// 37 Authentic Balatro Patch 1.0.1f Jokers (Full Transition Ecosystem + 150-Card-Equivalent Density Weights)
export const JOKER_CATALOG = [
  // Common (23)
  { id: 'classic_joker',   name: '经典小丑', rarity: '普通', tier: 'mult',      cost: 2, shopWeight: 1.0,  art: 'classic',         badge: '+4 倍',    accent: '#ef4444', desc: '固定 +4 倍率' },
  { id: 'lusty_hearts',    name: '红桃狂热', rarity: '普通', tier: 'card',      cost: 5, shopWeight: 1.0,  art: 'lusty_hearts',    badge: '♥+4倍',   accent: '#f43f5e', desc: '打出的每张 ♥ 红桃计分牌 +4 倍率' },
  { id: 'wrath_spades',    name: '黑桃刺客', rarity: '普通', tier: 'card',      cost: 5, shopWeight: 1.0,  art: 'wrath_spades',    badge: '♠+4倍',   accent: '#64748b', desc: '打出的每张 ♠ 黑桃计分牌 +4 倍率' },
  { id: 'greedy_diamonds', name: '钻石大亨', rarity: '普通', tier: 'card',      cost: 5, shopWeight: 1.0,  art: 'greedy_diamonds', badge: '♦+4倍',   accent: '#f59e0b', desc: '打出的每张 ♦ 方块计分牌 +4 倍率' },
  { id: 'glutton_clubs',   name: '梅花魔师', rarity: '普通', tier: 'card',      cost: 5, shopWeight: 1.0,  art: 'glutton_clubs',   badge: '♣+4倍',   accent: '#10b981', desc: '打出的每张 ♣ 梅花计分牌 +4 倍率' },
  { id: 'half_joker',      name: '半张小丑', rarity: '普通', tier: 'mult',      cost: 5, shopWeight: 1.0,  art: 'half_joker',      badge: '≤3 +20',  accent: '#ec4899', desc: '出牌张数 ≤ 3 张时，+20 倍率' },
  { id: 'jolly_pair',      name: '成双成对', rarity: '普通', tier: 'mult',      cost: 3, shopWeight: 1.0,  art: 'jolly_pair',      badge: '对+8倍',  accent: '#eab308', desc: '打出牌型包含「一对」时，+8 倍率' },
  { id: 'droll_flush',     name: '霓虹同花', rarity: '普通', tier: 'mult',      cost: 4, shopWeight: 1.0,  art: 'droll_flush',     badge: '花+10倍', accent: '#06b6d4', desc: '打出牌型包含「同花」时，+10 倍率' },
  { id: 'scary_face',      name: '人头盛宴', rarity: '普通', tier: 'chips',     cost: 4, shopWeight: 1.0,  art: 'scary_face',      badge: 'JQK+30',  accent: '#a855f7', desc: '打出的每张 J/Q/K 计分牌 +30 筹码' },
  { id: 'green_joker',     name: '绿色小丑', rarity: '普通', tier: 'mult',      cost: 4, shopWeight: 1.0,  art: 'green_joker',     badge: '成长倍',  accent: '#22c55e', desc: '每次出牌永久 +1 倍率，每次弃牌 -1 倍率（初始 +0）' },
  { id: 'photograph',      name: '复古照片', rarity: '普通', tier: 'card',      cost: 5, shopWeight: 0.35, art: 'photograph',      badge: '首人头×2',accent: '#38bdf8', desc: '本手打出的第一张 J/Q/K 计分牌 ×2 倍率' },
  { id: 'abstract_joker',  name: '抽象小丑', rarity: '普通', tier: 'mult',      cost: 4, shopWeight: 1.0,  art: 'abstract_joker',  badge: '每丑+3',  accent: '#f472b6', desc: '每拥有 1 张小丑牌 +3 倍率' },
  { id: 'hanging_chad',    name: '悬而未决', rarity: '普通', tier: 'retrigger', cost: 4, shopWeight: 0.35, art: 'hanging_chad',    badge: '首牌×3',  accent: '#fb7185', desc: '本手打出的第一张计分牌额外重触发 2 次' },
  { id: 'golden_joker',    name: '黄金小丑', rarity: '普通', tier: 'econ',      cost: 6, shopWeight: 1.0,  art: 'golden_joker',    badge: '清盲+$4', accent: '#facc15', desc: '每清完 1 个盲注结算额外获得 +$4 金币' },
  { id: 'splash_joker',    name: '溅射水花', rarity: '普通', tier: 'util',      cost: 3, shopWeight: 1.0,  art: 'splash_joker',    badge: '全计分',  accent: '#0ea5e9', desc: '所有打出的牌全部参与计分' },
  { id: 'gros_michel',     name: '大麦克',   rarity: '普通', tier: 'mult',      cost: 5, shopWeight: 1.0,  art: 'gros_michel',     badge: '+15 倍',  accent: '#eab308', desc: '固定 +15 倍率；每击败 1 个盲注有 1/6 概率灭绝（灭绝后解锁卡文迪什）' },
  { id: 'cavendish',       name: '卡文迪什', rarity: '普通', tier: 'xmult',     cost: 4, shopWeight: 1.0,  art: 'cavendish',       badge: '×3 倍',   accent: '#dc2626', requiresGrosMichelExtinct: true, desc: '无条件最终 ×3 倍率；每击败 1 个盲注有 1/1000 概率灭绝（需大麦克灭绝解锁）' },
  { id: 'ice_cream',       name: '冰淇淋',   rarity: '普通', tier: 'chips',     cost: 5, shopWeight: 1.15, art: 'ice_cream',       badge: '+100筹',  accent: '#f9a8d4', desc: '初始 +100 筹码，每次出牌后 -5 筹码，归零时融化自毁' },
  { id: 'popcorn',         name: '爆米花',   rarity: '普通', tier: 'mult',      cost: 5, shopWeight: 1.15, art: 'popcorn',         badge: '+20 倍',  accent: '#fb923c', desc: '初始 +20 倍率，每击败 1 个盲注后 -4 倍率，归零时吃光自毁' },
  { id: 'banner',          name: '旗帜',     rarity: '普通', tier: 'chips',     cost: 5, shopWeight: 1.15, art: 'banner',          badge: '弃→+30筹',accent: '#38bdf8', desc: '每剩余 1 次弃牌提供 +30 筹码' },
  { id: 'odd_todd',        name: '奇数托德', rarity: '普通', tier: 'card',      cost: 4, shopWeight: 1.15, art: 'odd_todd',        badge: '奇+31筹', accent: '#60a5fa', desc: '打出的每张奇数计分牌 (A/9/7/5/3) 提供 +31 筹码' },
  { id: 'even_steven',     name: '偶数史蒂文',rarity: '普通', tier: 'card',     cost: 4, shopWeight: 1.15, art: 'even_steven',     badge: '偶+4倍',  accent: '#f43f5e', desc: '打出的每张偶数计分牌 (10/8/6/4/2) 提供 +4 倍率' },
  { id: 'egg_joker',       name: '金蛋',     rarity: '普通', tier: 'econ',      cost: 4, shopWeight: 1.15, art: 'egg_joker',       badge: '清盲+$3值',accent: '#fde047', desc: '每击败 1 个盲注自身售价永久 +$3（长线理财！）' },

  // Uncommon (9)
  { id: 'cosmic_chips',    name: '星界学者', rarity: '罕见', tier: 'chips',     cost: 5, shopWeight: 1.0,  art: 'cosmic',          badge: '星筹码',  accent: '#38bdf8', desc: '每拥有 1 次牌型升级提供 +15 筹码（基础 +0）' },
  { id: 'constellation',   name: '星座矩阵', rarity: '罕见', tier: 'xmult',     cost: 6, shopWeight: 0.45, art: 'constellation',   badge: '成长×倍', accent: '#818cf8', desc: '每使用 1 张星球牌永久 +0.1× 倍率（初始 ×1.0）' },
  { id: 'card_sharp',      name: '牌桌老千', rarity: '罕见', tier: 'xmult',     cost: 6, shopWeight: 0.40, art: 'card_sharp',      badge: '复打×3',  accent: '#f97316', desc: '若本回合之前已打过相同牌型，最终 ×3 倍率' },
  { id: 'flame_mult',      name: '烈焰狂徒', rarity: '罕见', tier: 'xmult',     cost: 6, shopWeight: 0.45, art: 'flame',           badge: '末手×3',  accent: '#ea580c', desc: '本回合最后一次出牌时，最终 ×3 倍率' },
  { id: 'golden_bull',     name: '黄金金牛', rarity: '罕见', tier: 'chips',     cost: 6, shopWeight: 1.0,  art: 'golden_bull',     badge: '$→筹码',  accent: '#fbbf24', desc: '每拥有 $1 金币，提供 +2 筹码' },
  { id: 'blackboard',      name: '黑板决胜', rarity: '罕见', tier: 'xmult',     cost: 8, shopWeight: 0.40, art: 'blackboard',      badge: '黑×3',    accent: '#334155', desc: '留手牌全为黑桃/梅花（含空手牌）时，×3 倍率' },
  { id: 'sock_and_buskin', name: '笑剧面具', rarity: '罕见', tier: 'retrigger', cost: 6, shopWeight: 0.45, art: 'sock_and_buskin', badge: '人头重触',accent: '#f472b6', desc: '打出的所有人头牌 (J/Q/K) 计分时额外重触发 1 次' },
  { id: 'mime_joker',      name: '默剧大师', rarity: '罕见', tier: 'retrigger', cost: 5, shopWeight: 0.45, art: 'mime_joker',      badge: '留手重触',accent: '#60a5fa', desc: '重新触发所有留在手牌中卡牌的能力 1 次（钢铁/男爵/黄金/蓝封）' },
  { id: 'hack_joker',      name: '喜剧演员', rarity: '罕见', tier: 'retrigger', cost: 6, shopWeight: 0.45, art: 'hack_joker',      badge: '2-5重触', accent: '#fb923c', desc: '打出的每张 2/3/4/5 计分牌额外重触发 1 次' },

  // Rare (5)
  { id: 'stuntman',        name: '特技演员', rarity: '稀有', tier: 'chips',     cost: 7,  shopWeight: 1.0,  art: 'stuntman',       badge: '+250筹',  accent: '#2563eb', desc: '+250 筹码，但手牌上限 -2' },
  { id: 'baron_king',      name: '钢铁男爵', rarity: '稀有', tier: 'xmult',     cost: 8,  shopWeight: 0.50, art: 'baron_king',     badge: '留K×1.5', accent: '#94a3b8', desc: '留在手牌中的每张 K 触发 ×1.5 倍率' },
  { id: 'blueprint',       name: '蓝图镜像', rarity: '稀有', tier: 'copy',      cost: 10, shopWeight: 0.35, art: 'blueprint',      badge: '复制右侧',accent: '#1d4ed8', desc: '复制右侧相邻小丑牌的核心计分/重触发效果！' },
  { id: 'yorick_discard',  name: '尤里卡',   rarity: '稀有', tier: 'xmult',     cost: 10, shopWeight: 0.15, art: 'yorick_discard', badge: '弃牌×倍', accent: '#c084fc', desc: '每累计弃掉 23 张牌永久 +1× 倍率（初始 ×1.0）' },
  { id: 'dna_joker',       name: '双螺旋',   rarity: '稀有', tier: 'util',      cost: 8,  shopWeight: 1.0,  art: 'dna_joker',      badge: '首手复制',accent: '#34d399', desc: '回合第 1 次出牌若仅出 1 张牌，永久复制 1 张相同牌加入牌组与手牌' },
];

// Full Deck-Manipulation Tarots + Seal Spectrals
export const TAROT_CATALOG = [
  // Enhancements
  { id: 'empress',          name: '皇后 · 倍率附魔', cost: 3, kind: 'enhance', enhancement: 'mult',  minTargets: 1, maxTargets: 2, count: 2, desc: '选中最多 2 张手牌强化为倍率牌 (+4 倍率)',             icon: '👑', color: '#f43f5e', spectral: false },
  { id: 'hierophant',       name: '教皇 · 奖励附魔', cost: 3, kind: 'enhance', enhancement: 'bonus', minTargets: 1, maxTargets: 2, count: 2, desc: '选中最多 2 张手牌强化为奖励牌 (+30 筹码)',            icon: '💎', color: '#38bdf8', spectral: false },
  { id: 'justice',          name: '正义 · 玻璃附魔', cost: 4, kind: 'enhance', enhancement: 'glass', minTargets: 1, maxTargets: 1, count: 1, desc: '选中 1 张手牌强化为玻璃牌 (×2 倍率，25% 碎裂)',       icon: '🔮', color: '#e2e8f0', spectral: false },
  { id: 'chariot',          name: '战车 · 钢铁附魔', cost: 4, kind: 'enhance', enhancement: 'steel', minTargets: 1, maxTargets: 1, count: 1, desc: '选中 1 张手牌强化为钢铁牌 (留在手中 ×1.5 倍)',        icon: '🛡️', color: '#94a3b8', spectral: false },
  { id: 'devil',            name: '恶魔 · 黄金附魔', cost: 3, kind: 'enhance', enhancement: 'gold',  minTargets: 1, maxTargets: 1, count: 1, desc: '选中 1 张手牌强化为黄金牌 (获胜留手 +$3 金币)',       icon: '🪙', color: '#eab308', spectral: false },
  { id: 'magician',         name: '魔术师 · 幸运附魔', cost: 3, kind: 'enhance', enhancement: 'lucky', minTargets: 1, maxTargets: 2, count: 2, desc: '选中最多 2 张手牌强化为幸运牌 (1/5 +20倍、1/15 +$20)', icon: '🎩', color: '#f59e0b', spectral: false },
  // Economy / Edition / Utility
  { id: 'hermit',           name: '隐士 · 资金翻倍', cost: 4, kind: 'money',      minTargets: 0, maxTargets: 0, count: 0, desc: '当前金币翻倍（最高获得 +$20）',                                    icon: '🕯️', color: '#fbbf24', spectral: false },
  { id: 'temperance',       name: '节制 · 小丑变现', cost: 3, kind: 'temperance', minTargets: 0, maxTargets: 0, count: 0, desc: '立即获得所有持有小丑总售价的金币（最高 +$30）',                    icon: '⚖️', color: '#34d399', spectral: false },
  { id: 'fool',             name: '愚者 · 回响重现', cost: 3, kind: 'fool',       minTargets: 0, maxTargets: 0, count: 0, desc: '在消耗品槽生成 1 张本局上一张使用过的塔罗牌或星球牌',              icon: '🃏', color: '#f472b6', spectral: false },
  { id: 'wheel_of_fortune', name: '命运之轮 · 幻彩', cost: 4, kind: 'wheel',      minTargets: 0, maxTargets: 0, count: 0, desc: '25% 概率给 1 张随机无版本小丑赋予箔片/全息/多彩',                  icon: '🎡', color: '#c084fc', spectral: false },
  // Deck Fixing
  { id: 'hanged_man',       name: '倒吊人 · 精简牌组', cost: 3, kind: 'destroy',  minTargets: 1, maxTargets: 2, count: 2, desc: '永久摧毁最多 2 张选中手牌（压缩牌库）',                         icon: '🪢', color: '#f97316', spectral: false },
  { id: 'death',            name: '死神 · 镜像复制',   cost: 4, kind: 'death',    minTargets: 2, maxTargets: 2, count: 2, desc: '选中 2 张手牌，将左侧牌完全变成右侧牌（含点数/花色/强化/蜡封）', icon: '💀', color: '#e11d48', spectral: false },
  { id: 'strength',         name: '力量 · 点数升阶',   cost: 3, kind: 'strength', minTargets: 1, maxTargets: 2, count: 2, desc: '最多 2 张选中手牌点数 +1（K→A，A→2）',                          icon: '🦁', color: '#f59e0b', spectral: false },
  // Suit Converters
  { id: 'the_sun',          name: '太阳 · 红桃转化',   cost: 3, kind: 'suit', targetSuit: 'hearts',   minTargets: 1, maxTargets: 3, count: 3, desc: '将最多 3 张选中手牌转为 ♥ 红桃', icon: '☀️', color: '#f43f5e', spectral: false },
  { id: 'the_moon',         name: '月亮 · 梅花转化',   cost: 3, kind: 'suit', targetSuit: 'clubs',    minTargets: 1, maxTargets: 3, count: 3, desc: '将最多 3 张选中手牌转为 ♣ 梅花', icon: '🌙', color: '#10b981', spectral: false },
  { id: 'the_star',         name: '星星 · 方块转化',   cost: 3, kind: 'suit', targetSuit: 'diamonds', minTargets: 1, maxTargets: 3, count: 3, desc: '将最多 3 张选中手牌转为 ♦ 方块', icon: '⭐', color: '#f59e0b', spectral: false },
  { id: 'the_world',        name: '世界 · 黑桃转化',   cost: 3, kind: 'suit', targetSuit: 'spades',   minTargets: 1, maxTargets: 3, count: 3, desc: '将最多 3 张选中手牌转为 ♠ 黑桃', icon: '🌍', color: '#64748b', spectral: false },
  // Seal-Granting Spectrals
  { id: 'deja_vu',          name: '既视感 · 红蜡封',   cost: 5, kind: 'seal', seal: 'red',    minTargets: 1, maxTargets: 1, count: 1, desc: '为 1 张选中手牌盖上红蜡封（计分/留手额外重触发 1 次）', icon: '🔴', color: '#ef4444', spectral: true },
  { id: 'trance',           name: '恍惚 · 蓝蜡封',     cost: 4, kind: 'seal', seal: 'blue',   minTargets: 1, maxTargets: 1, count: 1, desc: '为 1 张选中手牌盖上蓝蜡封（获胜留手生成对应星球牌）',   icon: '🔵', color: '#38bdf8', spectral: true },
  { id: 'talisman',         name: '护符 · 金蜡封',     cost: 4, kind: 'seal', seal: 'gold',   minTargets: 1, maxTargets: 1, count: 1, desc: '为 1 张选中手牌盖上金蜡封（计分触发立即 +$3）',         icon: '🟡', color: '#fbbf24', spectral: true },
  { id: 'medium',           name: '通灵 · 紫蜡封',     cost: 4, kind: 'seal', seal: 'purple', minTargets: 1, maxTargets: 1, count: 1, desc: '为 1 张选中手牌盖上紫蜡封（被弃牌时生成随机塔罗牌）',   icon: '🟣', color: '#a855f7', spectral: true },
];

// Persistent Ante Vouchers
export const VOUCHER_CATALOG = [
  { id: 'overstock',      name: '过度储备', cost: 10, icon: '🛒', accent: '#38bdf8', desc: '商店单卡货架槽位永久 +1' },
  { id: 'grabber',        name: '抓取者',   cost: 10, icon: '✋', accent: '#60a5fa', desc: '每回合出牌次数永久 +1' },
  { id: 'wasteful',       name: '浪费者',   cost: 10, icon: '🗑️', accent: '#f43f5e', desc: '每回合弃牌次数永久 +1' },
  { id: 'paint_brush',    name: '画笔',     cost: 10, icon: '🖌️', accent: '#a855f7', desc: '手牌上限永久 +1' },
  { id: 'clearance_sale', name: '清仓特卖', cost: 10, icon: '🏷️', accent: '#4ade80', desc: '商店商品、补充包与优惠券永久 75 折' },
  { id: 'seed_money',     name: '种子资金', cost: 10, icon: '🌱', accent: '#fbbf24', desc: '每关结算利息上限升至 $10（$50 满息）' },
  { id: 'crystal_ball',   name: '水晶球',   cost: 10, icon: '🔮', accent: '#c084fc', desc: '消耗品槽位上限永久 +1' },
  { id: 'reroll_surplus', name: '刷新折扣', cost: 10, icon: '🎲', accent: '#fb923c', desc: '商店基础刷新费用永久 -$2' },
];

// Booster Packs (Authentic Balatro 1.0.1f 3-Tier Weights: Normal 4 / Jumbo 2 / Mega 0.5)
export const PACK_CATALOG = [
  // Normal ($4, weight 4 -> 61.5%)
  { id: 'buffoon',         kind: 'buffoon',   tier: 'normal', name: '小丑补充包',     art: 'pack-buffoon',   cost: 4, size: 2, choose: 1, accent: '#ef4444', icon: '🃏', desc: '从 2 张小丑牌中任选 1 张加入阵容' },
  { id: 'arcana',          kind: 'arcana',    tier: 'normal', name: '奥秘补充包',     art: 'pack-arcana',    cost: 4, size: 3, choose: 1, accent: '#a855f7', icon: '🔮', desc: '从 3 张塔罗/印章牌中任选 1 张立即施放' },
  { id: 'celestial',       kind: 'celestial', tier: 'normal', name: '天体补充包',     art: 'pack-celestial', cost: 4, size: 3, choose: 1, accent: '#38bdf8', icon: '🪐', desc: '从 3 张星球牌中任选 1 张立即升级牌型' },
  { id: 'standard',        kind: 'standard',  tier: 'normal', name: '标准牌补充包',   art: 'pack-standard',  cost: 4, size: 3, choose: 1, accent: '#fbbf24', icon: '🎴', desc: '从 3 张扑克牌（可能含强化/蜡封）中任选 1 张加入牌组' },
  // Jumbo ($6, weight 2 -> 30.8%, still choose: 1!)
  { id: 'jumbo_buffoon',   kind: 'buffoon',   tier: 'jumbo',  name: '大号小丑包',     art: 'pack-buffoon',   cost: 6, size: 4, choose: 1, accent: '#ef4444', icon: '🃏', desc: '从 4 张小丑牌中任选 1 张加入阵容' },
  { id: 'jumbo_arcana',    kind: 'arcana',    tier: 'jumbo',  name: '大号奥秘包',     art: 'pack-arcana',    cost: 6, size: 4, choose: 1, accent: '#a855f7', icon: '🔮', desc: '从 4 张塔罗/印章牌中任选 1 张立即施放' },
  { id: 'jumbo_celestial', kind: 'celestial', tier: 'jumbo',  name: '大号天体包',     art: 'pack-celestial', cost: 6, size: 4, choose: 1, accent: '#38bdf8', icon: '🪐', desc: '从 4 张星球牌中任选 1 张立即升级牌型' },
  { id: 'jumbo_standard',  kind: 'standard',  tier: 'jumbo',  name: '大号标准牌包',   art: 'pack-standard',  cost: 6, size: 4, choose: 1, accent: '#fbbf24', icon: '🎴', desc: '从 4 张扑克牌（可能含强化/蜡封）中任选 1 张加入牌组' },
  // Mega ($8, Ante 2+, weight 0.5 -> 7.7%, choose: 2)
  { id: 'mega_buffoon',    kind: 'buffoon',   tier: 'mega',   name: '巨型小丑包',     art: 'pack-buffoon',   cost: 8, size: 4, choose: 2, accent: '#dc2626', icon: '🃏', desc: '从 4 张小丑牌中任选 2 张加入阵容' },
  { id: 'mega_arcana',     kind: 'arcana',    tier: 'mega',   name: '巨型奥秘包',     art: 'pack-arcana',    cost: 8, size: 4, choose: 2, accent: '#9333ea', icon: '🔮', desc: '从 4 张塔罗/印章牌中任选 2 张立即施放' },
  { id: 'mega_celestial',  kind: 'celestial', tier: 'mega',   name: '巨型天体包',     art: 'pack-celestial', cost: 8, size: 4, choose: 2, accent: '#0284c7', icon: '🪐', desc: '从 4 张星球牌中任选 2 张立即升级牌型' },
  { id: 'mega_standard',   kind: 'standard',  tier: 'mega',   name: '巨型标准牌包',   art: 'pack-standard',  cost: 8, size: 4, choose: 2, accent: '#d97706', icon: '🎴', desc: '从 4 张附魔/蜡封扑克牌中任选 2 张加入牌组' },
];

const NORMAL_PACK_IDS = ['buffoon', 'arcana', 'celestial', 'standard'];
const JUMBO_PACK_IDS = ['jumbo_buffoon', 'jumbo_arcana', 'jumbo_celestial', 'jumbo_standard'];
const MEGA_PACK_IDS = ['mega_buffoon', 'mega_arcana', 'mega_celestial', 'mega_standard'];
const STANDARD_TAROT_CATALOG = TAROT_CATALOG.filter(t => !t.spectral);
const SEAL_TAROT_CATALOG = TAROT_CATALOG.filter(t => t.spectral);
const ENHANCEMENT_TYPES = ['bonus', 'mult', 'glass', 'steel', 'gold', 'lucky'];
const SEAL_TYPES = ['red', 'blue', 'gold', 'purple'];
const SAVE_VERSION = 2;
export const DEFAULT_SEED = 20260421;
const SEED_ALPHABET = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ'; // 32 unambiguous uppercase chars

function mulberryStep(seedRef) {
  let t = (seedRef.v = (seedRef.v + 0x6d2b79f5) >>> 0);
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

export function formatSeedCode(seedInt) {
  const n1 = (seedInt >>> 0) || 1;
  const n2 = (Math.imul(n1 ^ 0x9e3779b9, 0x85ebca6b) >>> 0) || 1;
  let code = '';
  for (let i = 0; i < 4; i++) {
    code += SEED_ALPHABET[(n1 >>> (i * 5)) & 31];
  }
  for (let i = 0; i < 4; i++) {
    code += SEED_ALPHABET[(n2 >>> (i * 5)) & 31];
  }
  return code;
}

export function normalizeSeed(input) {
  if (input === undefined || input === null || input === '') {
    return { initialSeed: DEFAULT_SEED, seedCode: formatSeedCode(DEFAULT_SEED) };
  }
  if (typeof input === 'number' && Number.isFinite(input)) {
    const initialSeed = (Math.floor(input) >>> 0) || 1;
    return { initialSeed, seedCode: formatSeedCode(initialSeed) };
  }
  if (typeof input === 'string') {
    const cleaned = input.trim().toUpperCase().replace(/[^0-9A-Z]/g, '').slice(0, 16);
    if (!cleaned) {
      return { initialSeed: DEFAULT_SEED, seedCode: formatSeedCode(DEFAULT_SEED) };
    }
    let h = 2166136261 >>> 0;
    for (let i = 0; i < cleaned.length; i++) {
      h ^= cleaned.charCodeAt(i);
      h = Math.imul(h, 16777619) >>> 0;
    }
    const initialSeed = h || 1;
    const seedCode = cleaned.length === 8 ? cleaned : formatSeedCode(initialSeed);
    return { initialSeed, seedCode };
  }
  return { initialSeed: DEFAULT_SEED, seedCode: formatSeedCode(DEFAULT_SEED) };
}

function deriveNextSeed(prevSeed) {
  const base = ((prevSeed >>> 0) || DEFAULT_SEED);
  return (Math.imul((base + 0x9e3779b9) >>> 0, 0x85ebca6b) >>> 0) || 1;
}

function buildBossOrder(initialSeed) {
  if ((initialSeed >>> 0) === DEFAULT_SEED) {
    return BOSS_DEFS.map(b => b.id);
  }
  const remaining = BOSS_DEFS.slice(0, 7).slice();
  const showdown = BOSS_DEFS[7] ? BOSS_DEFS[7].id : 'crimson_heart';
  const ref = { v: ((initialSeed >>> 0) ^ 0x517cc1b7) >>> 0 };
  const order = [];
  for (let ante = 1; ante <= 7; ante++) {
    const eligible = remaining.filter(b => (b.minAnte || 1) <= ante);
    const pool = eligible.length > 0 ? eligible : remaining;
    const chosen = pool[Math.floor(mulberryStep(ref) * pool.length)];
    order.push(chosen.id);
    const rmIdx = remaining.findIndex(b => b.id === chosen.id);
    if (rmIdx >= 0) remaining.splice(rmIdx, 1);
  }
  order.push(showdown);
  return order;
}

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

function discountedCost(state, baseCost) {
  const disc = state.shopDiscount || 0;
  return Math.max(1, Math.floor(baseCost * (1 - disc)));
}

function getBaseRerollCost(state) {
  return Math.max(1, config.rerollBaseCost - (state.rerollDiscount || 0));
}

export function getInterest(state, money = state.money) {
  return Math.min(state.maxInterest || config.maxInterest, Math.floor(Math.max(0, money) / 5));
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
      deck.push({ uid: ++state.serial, suit, rank, enhancement: null, seal: null });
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

export function getBossForAnte(ante, state = null) {
  if (state && Array.isArray(state.bossOrder) && state.bossOrder.length > 0) {
    const id = state.bossOrder[(ante - 1) % state.bossOrder.length];
    return BOSS_DEFS.find(b => b.id === id) || BOSS_DEFS[(ante - 1) % BOSS_DEFS.length];
  }
  return BOSS_DEFS[(ante - 1) % BOSS_DEFS.length];
}

export function getUnlockedHandDefs(state) {
  const unlocked = new Set((state && state.unlockedSecretHands) || []);
  return HAND_DEFS.filter(h => !h.secret || unlocked.has(h.id));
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

  if (n === 5 && groups[0].count === 5 && isFlush) {
    handId = 'flush_five';
    cards.forEach(c => scoringIds.add(c.uid));
  } else if (n === 5 && groups[0].count === 3 && groups[1]?.count === 2 && isFlush) {
    handId = 'flush_house';
    cards.forEach(c => scoringIds.add(c.uid));
  } else if (n === 5 && groups[0].count === 5) {
    handId = 'five_kind';
    cards.forEach(c => scoringIds.add(c.uid));
  } else if (isFlush && isStraight) {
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
    secret: !!def.secret,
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
  const stuntCount = (state.jokers || []).filter(j => j.id === 'stuntman' && !j.disabled).length;
  return Math.max(3, config.handSize + (state.handSizeBonus || 0) + (state.tempHandSizeBonus || 0) - stuntCount * 2);
}

function getActiveHand(state) {
  if (!state) return null;
  if (state.screen === 'blind') return state.hand;
  if (state.screen === 'pack' && state.pack && Array.isArray(state.pack.hand) && state.pack.hand.length > 0) {
    return state.pack.hand;
  }
  return null;
}

function setActiveHand(state, cards) {
  if (state.screen === 'blind') {
    state.hand = cards;
  } else if (state.screen === 'pack' && state.pack && Array.isArray(state.pack.hand)) {
    state.pack.hand = cards;
  }
}

function editionExtraCost(edition) {
  if (edition === 'polychrome') return 5;
  if (edition === 'holo') return 3;
  if (edition === 'foil') return 2;
  return 0;
}

// Authentic Balatro 1.0.1f 4% Edition Rate: Foil 2.0%, Holo 1.4%, Polychrome 0.6%
function rollEdition(state) {
  const r = rand(state);
  if (r < 0.006) return 'polychrome';
  if (r < 0.020) return 'holo';
  if (r < 0.040) return 'foil';
  return null;
}

function makeJokerInstance(state, defId, forcedEdition = undefined) {
  const def = JOKER_CATALOG.find(j => j.id === defId) || JOKER_CATALOG[0];
  const edition = forcedEdition !== undefined ? forcedEdition : null;
  const extraCost = editionExtraCost(edition);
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
    scaleMult: 0,
    scaleXMult: 1,
    iceChips: def.id === 'ice_cream' ? 100 : 0,
    popMult: def.id === 'popcorn' ? 20 : 0,
    discardCounter: 0,
    discardProgress: 0,
    disabled: false,
  };
}

function makeTarotConsumable(state, tarotDef) {
  const def = typeof tarotDef === 'string'
    ? (TAROT_CATALOG.find(t => t.id === tarotDef) || TAROT_CATALOG[0])
    : (tarotDef || TAROT_CATALOG[0]);
  return {
    uid: ++state.serial,
    itemType: 'tarot',
    tarotId: def.id,
    kind: def.kind,
    enhancement: def.enhancement || null,
    targetSuit: def.targetSuit || null,
    seal: def.seal || null,
    spectral: !!def.spectral,
    minTargets: def.minTargets || 0,
    maxTargets: def.maxTargets || 0,
    name: def.name,
    rarity: def.spectral ? '印章' : '塔罗',
    desc: def.desc,
    icon: def.icon,
    badge: def.icon,
    accent: def.color,
    cost: def.cost,
    sellValue: Math.max(1, Math.floor(def.cost / 2)),
  };
}

function makePlanetConsumable(state, handDefOrId) {
  const def = typeof handDefOrId === 'string'
    ? (HAND_DEFS.find(h => h.id === handDefOrId) || HAND_DEFS[HAND_DEFS.length - 1])
    : (handDefOrId || HAND_DEFS[HAND_DEFS.length - 1]);
  return {
    uid: ++state.serial,
    itemType: 'planet',
    handId: def.id,
    kind: 'planet',
    minTargets: 0,
    maxTargets: 0,
    name: `${def.planet} · 升级${def.name}`,
    rarity: '星球',
    desc: `提升「${def.name}」等级 (+${def.levelChips} 筹码 / +${def.levelMult} 倍率)`,
    icon: '🪐',
    badge: 'Lv+1',
    accent: def.planetColor,
    cost: 3,
    sellValue: 1,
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

function syncMasterCard(state, card) {
  const master = state.masterDeck.find(m => m.uid === card.uid);
  if (master) {
    master.suit = card.suit;
    master.rank = card.rank;
    master.enhancement = card.enhancement || null;
    master.seal = card.seal || null;
  }
}

function applyPlanetUpgrade(state, handId, source = 'planet_shop', emitEvent = true, levels = 1, triggersConstellation = true) {
  const def = HAND_DEFS.find(h => h.id === handId) || HAND_DEFS[HAND_DEFS.length - 1];
  const stepLevels = Math.max(1, Math.round(levels || 1));
  const fromLevel = state.handLevels[def.id] || 1;
  const toLevel = fromLevel + stepLevels;
  const fromChips = def.baseChips + (fromLevel - 1) * def.levelChips;
  const toChips = def.baseChips + (toLevel - 1) * def.levelChips;
  const fromMult = def.baseMult + (fromLevel - 1) * def.levelMult;
  const toMult = def.baseMult + (toLevel - 1) * def.levelMult;

  state.handLevels[def.id] = toLevel;
  if (triggersConstellation) {
    for (const j of state.jokers) {
      if (j.id === 'constellation') {
        j.scaleXMult = Math.round(((j.scaleXMult ?? 1) + 0.1) * 100) / 100;
      }
    }
  }

  const record = {
    handId: def.id,
    handName: def.name,
    handNameEn: def.en,
    planetName: def.planet,
    planetColor: def.planetColor,
    fromLevel,
    toLevel,
    deltaLevels: stepLevels,
    fromChips,
    toChips,
    deltaChips: def.levelChips * stepLevels,
    fromMult,
    toMult,
    deltaMult: def.levelMult * stepLevels,
    source,
  };

  if (emitEvent) {
    pushEvent(state, 'hand_level_up', record);
  }
  return record;
}

function pushEvent(state, kind, extra = {}) {
  state.events.push({ id: ++state.serial, type: kind, kind, tick: state.tick, ...extra });
  if (state.events.length > 48) state.events.shift();
}

function startBlind(state, ante, blindIndex) {
  state.ante = ante;
  state.blindIndex = blindIndex;
  const boss = getBossForAnte(ante, state);
  state.boss = blindIndex === 2 ? boss : null;
  state.blindName = blindIndex === 0 ? '小盲注' : blindIndex === 1 ? '大盲注' : boss.name;
  state.blindTarget = getBlindTarget(ante, blindIndex, state.boss, state.stake, state.anteScale);
  state.blindReward = getBlindReward(blindIndex, state.stake);
  state.roundScore = 0;
  state.handsLeft = state.startingHands;
  state.discardsLeft = state.startingDiscards;
  state.handsPlayedThisBlind = 0;
  state.lastPlayedHandId = null;
  state.selectedUids = [];
  state.roundHandPlays = {};
  state.drawPile = shuffle(state, state.masterDeck.map(c => ({ ...c, seal: c.seal || null })));
  state.hand = [];
  state.discardPile = [];
  state.lastBreakdown = null;
  state.pack = null;
  state.screen = 'blind';
  for (const j of state.jokers) j.disabled = false;
  if (state.boss && state.boss.id === 'crimson_heart' && state.jokers.length > 0) {
    state.jokers[randInt(state, state.jokers.length)].disabled = true;
  }
  drawUpToHandSize(state);
}

function isJokerEligibleForPool(state, def) {
  if (def.id === 'cavendish' && !state.grosMichelExtinct) return false;
  if (def.id === 'gros_michel' && state.grosMichelExtinct) return false;
  return true;
}

function pickWeightedJokerDef(state, ownedIds, forceHighRarity = false) {
  const r = rand(state);
  let targetRarity = '普通';
  if (forceHighRarity) {
    // Restrained Gift Tag: 60% Common / 40% Uncommon / 0% Rare
    if (r < 0.40) targetRarity = '罕见';
  } else {
    // Authentic Balatro 1.0.1f locked across all Antes: 70% Common / 25% Uncommon / 5% Rare
    if (r < 0.05) targetRarity = '稀有';
    else if (r < 0.30) targetRarity = '罕见';
  }
  const eligible = JOKER_CATALOG.filter(j => isJokerEligibleForPool(state, j));
  let pool = eligible.filter(j => j.rarity === targetRarity && !ownedIds.has(j.id));
  if (pool.length === 0) pool = eligible.filter(j => !ownedIds.has(j.id));
  if (pool.length === 0) pool = eligible;
  const totalWeight = pool.reduce((sum, j) => sum + (j.shopWeight ?? 1), 0);
  let pick = rand(state) * totalWeight;
  for (const j of pool) {
    pick -= (j.shopWeight ?? 1);
    if (pick <= 0) return j;
  }
  return pool[pool.length - 1];
}

function pickRandomTarotDef(state, allowSpectralChance = 0, excludeIds = null) {
  if (allowSpectralChance > 0 && rand(state) < allowSpectralChance) {
    const spPool = excludeIds ? SEAL_TAROT_CATALOG.filter(t => !excludeIds.has(t.id)) : SEAL_TAROT_CATALOG;
    const pool = spPool.length > 0 ? spPool : SEAL_TAROT_CATALOG;
    return pool[randInt(state, pool.length)];
  }
  const stPool = excludeIds ? STANDARD_TAROT_CATALOG.filter(t => !excludeIds.has(t.id)) : STANDARD_TAROT_CATALOG;
  const pool = stPool.length > 0 ? stPool : STANDARD_TAROT_CATALOG;
  return pool[randInt(state, pool.length)];
}

function pickRandomPlanetDef(state, excludeIds = null) {
  const unlocked = getUnlockedHandDefs(state);
  const filtered = excludeIds ? unlocked.filter(h => !excludeIds.has(h.id)) : unlocked;
  const pool = filtered.length > 0 ? filtered : unlocked;
  return pool[randInt(state, pool.length)];
}

function createShopJokerItem(state, excludeIds) {
  const def = pickWeightedJokerDef(state, excludeIds, false);
  const edition = rollEdition(state);
  const extraCost = editionExtraCost(edition);
  const edTag = edition === 'polychrome' ? ' [多彩×1.5]' : edition === 'holo' ? ' [全息+10倍]' : edition === 'foil' ? ' [箔片+50筹]' : '';
  return {
    uid: ++state.serial,
    itemType: 'joker',
    defId: def.id,
    edition,
    name: `${def.name}${edTag}`,
    rarity: def.rarity,
    art: def.art,
    badge: def.badge,
    accent: def.accent,
    baseCost: def.cost + extraCost,
    cost: discountedCost(state, def.cost + extraCost),
    desc: def.desc,
    sold: false,
  };
}

function createShopPlanetItem(state, excludePlanetIds) {
  const planetDef = pickRandomPlanetDef(state, excludePlanetIds);
  return {
    uid: ++state.serial,
    itemType: 'planet',
    handId: planetDef.id,
    minTargets: 0,
    maxTargets: 0,
    name: `${planetDef.planet} · 升级${planetDef.name}`,
    rarity: '星球',
    baseCost: 3,
    cost: discountedCost(state, 3),
    accent: planetDef.planetColor,
    badge: 'Lv+1',
    icon: '🪐',
    desc: `提升「${planetDef.name}」等级 (+${planetDef.levelChips} 筹码 / +${planetDef.levelMult} 倍率)`,
    sold: false,
  };
}

function createShopTarotItem(state, excludeTarotIds) {
  // Normal shop never rolls Seal Spectrals directly (allowSpectralChance = 0)
  const tarotDef = pickRandomTarotDef(state, 0, excludeTarotIds);
  return {
    uid: ++state.serial,
    itemType: 'tarot',
    tarotId: tarotDef.id,
    kind: tarotDef.kind,
    spectral: false,
    minTargets: tarotDef.minTargets || 0,
    maxTargets: tarotDef.maxTargets || 0,
    name: tarotDef.name,
    rarity: '塔罗',
    baseCost: tarotDef.cost,
    cost: discountedCost(state, tarotDef.cost),
    accent: tarotDef.color,
    badge: tarotDef.icon,
    icon: tarotDef.icon,
    desc: tarotDef.desc,
    sold: false,
  };
}

// Tightened Mixed Shop Pool: Joker 58% (11.6) / Tarot 16% (3.2) / Planet 26% (5.2)
function createMixedShopItem(state, excludeJokerIds, excludeTarotIds, excludePlanetIds) {
  const roll = rand(state) * 20;
  if (roll < 11.6) {
    const jItem = createShopJokerItem(state, excludeJokerIds);
    excludeJokerIds.add(jItem.defId);
    return jItem;
  }
  if (roll < 14.8) {
    const tItem = createShopTarotItem(state, excludeTarotIds);
    excludeTarotIds.add(tItem.tarotId);
    return tItem;
  }
  const pItem = createShopPlanetItem(state, excludePlanetIds);
  excludePlanetIds.add(pItem.handId);
  return pItem;
}

function buildShopItems(state) {
  const excludeJokerIds = new Set(state.jokers.map(j => j.id));
  const excludeTarotIds = new Set();
  const excludePlanetIds = new Set();
  const items = [];
  const slotCount = Math.max(2, state.shopCardSlots || config.shopCardSlots);

  for (let i = 0; i < slotCount; i++) {
    items.push(createMixedShopItem(state, excludeJokerIds, excludeTarotIds, excludePlanetIds));
  }
  state.shopItems = items;
}

const PACK_KIND_WEIGHTS = { arcana: 32, celestial: 32, standard: 24, buffoon: 12 };

function rollPackTier(state) {
  // Authentic Balatro 1.0.1f 3-tier weights: Normal 4 / Jumbo 2 / Mega 0.5 (Mega only Ante 2+)
  if (state.ante < 2) {
    return rand(state) * 6 < 4 ? 'normal' : 'jumbo';
  }
  const r = rand(state) * 6.5;
  if (r < 4.0) return 'normal';
  if (r < 6.0) return 'jumbo';
  return 'mega';
}

function buildShopPacks(state) {
  const packs = [];
  const chosenKinds = new Set();
  for (let i = 0; i < 2; i++) {
    const tier = rollPackTier(state);
    const sourceIds = tier === 'mega' ? MEGA_PACK_IDS : tier === 'jumbo' ? JUMBO_PACK_IDS : NORMAL_PACK_IDS;
    const candidates = sourceIds
      .map(id => PACK_CATALOG.find(p => p.id === id))
      .filter(p => p && !chosenKinds.has(p.kind));
    const totalW = candidates.reduce((s, p) => s + (PACK_KIND_WEIGHTS[p.kind] || 20), 0);
    let pick = rand(state) * totalW;
    let def = candidates[candidates.length - 1] || PACK_CATALOG[0];
    for (const c of candidates) {
      pick -= (PACK_KIND_WEIGHTS[c.kind] || 20);
      if (pick <= 0) { def = c; break; }
    }
    chosenKinds.add(def.kind);
    packs.push({
      uid: ++state.serial,
      packId: def.id,
      kind: def.kind,
      tier: def.tier || tier,
      name: def.name,
      art: def.art,
      icon: def.icon,
      accent: def.accent,
      size: def.size,
      choose: def.choose,
      baseCost: def.cost,
      cost: discountedCost(state, def.cost),
      desc: def.desc,
      sold: false,
    });
  }
  state.shopPacks = packs;
}

function ensureAnteVoucher(state) {
  if (state.voucherAnte === state.ante && state.shopVoucher) {
    state.shopVoucher.cost = discountedCost(state, state.shopVoucher.baseCost);
    return;
  }
  state.voucherAnte = state.ante;
  const owned = new Set(state.vouchersOwned || []);
  const avail = VOUCHER_CATALOG.filter(v => !owned.has(v.id));
  if (avail.length === 0) {
    state.shopVoucher = null;
    return;
  }
  const def = avail[randInt(state, avail.length)];
  state.shopVoucher = {
    uid: ++state.serial,
    voucherId: def.id,
    name: def.name,
    desc: def.desc,
    icon: def.icon,
    accent: def.accent,
    baseCost: def.cost,
    cost: discountedCost(state, def.cost),
    sold: false,
  };
}

function enterShop(state) {
  state.rerollCost = getBaseRerollCost(state);
  state.freeRerolls = state.pendingFreeRerolls || 0;
  state.pendingFreeRerolls = 0;
  buildShopItems(state);
  buildShopPacks(state);
  ensureAnteVoucher(state);
  state.pack = null;
  state.selectedUids = [];
  state.screen = 'shop';
}

function openBoosterPack(state, packDefOrId, returnScreen = 'shop') {
  const def = typeof packDefOrId === 'string'
    ? (PACK_CATALOG.find(p => p.id === packDefOrId) || PACK_CATALOG[0])
    : packDefOrId;
  const items = [];
  let packHand = [];

  if (def.kind === 'buffoon') {
    const owned = new Set(state.jokers.map(j => j.id));
    const chosen = new Set();
    for (let i = 0; i < def.size; i++) {
      const jDef = pickWeightedJokerDef(state, new Set([...owned, ...chosen]), false);
      chosen.add(jDef.id);
      const edition = rollEdition(state);
      const edTag = edition === 'polychrome' ? ' [多彩×1.5]' : edition === 'holo' ? ' [全息+10倍]' : edition === 'foil' ? ' [箔片+50筹]' : '';
      items.push({
        uid: ++state.serial,
        itemType: 'joker',
        defId: jDef.id,
        edition,
        name: `${jDef.name}${edTag}`,
        rarity: jDef.rarity,
        art: jDef.art,
        badge: jDef.badge,
        accent: jDef.accent,
        desc: jDef.desc,
        picked: false,
      });
    }
  } else if (def.kind === 'celestial') {
    const pool = shuffle(state, getUnlockedHandDefs(state));
    const chosen = pool.slice(0, Math.min(def.size, pool.length));
    for (const h of chosen) {
      items.push({
        uid: ++state.serial,
        itemType: 'planet',
        handId: h.id,
        name: `${h.planet} · 升级${h.name}`,
        rarity: '星球',
        icon: '🪐',
        badge: 'Lv+1',
        accent: h.planetColor,
        desc: `提升「${h.name}」等级 (+${h.levelChips} 筹码 / +${h.levelMult} 倍率)`,
        picked: false,
      });
    }
  } else if (def.kind === 'arcana') {
    const usedIds = new Set();
    for (let i = 0; i < def.size; i++) {
      let tDef = pickRandomTarotDef(state, 0.04, usedIds);
      usedIds.add(tDef.id);
      items.push({
        uid: ++state.serial,
        itemType: 'tarot',
        tarotId: tDef.id,
        kind: tDef.kind,
        spectral: !!tDef.spectral,
        minTargets: tDef.minTargets || 0,
        maxTargets: tDef.maxTargets || 0,
        name: tDef.name,
        rarity: tDef.spectral ? '印章' : '塔罗',
        icon: tDef.icon,
        badge: tDef.icon,
        accent: tDef.color,
        desc: tDef.desc,
        picked: false,
      });
    }
    const sampleSize = Math.min(getCurrentHandSize(state), state.masterDeck.length);
    packHand = sortCards(
      shuffle(state, state.masterDeck.map(c => ({ ...c, seal: c.seal || null }))).slice(0, sampleSize),
      state.sortMode
    );
  } else if (def.kind === 'standard') {
    for (let i = 0; i < def.size; i++) {
      const suit = SUITS[randInt(state, SUITS.length)];
      const rank = RANKS[randInt(state, RANKS.length)];
      const enhancement = rand(state) < 0.22 ? ENHANCEMENT_TYPES[randInt(state, ENHANCEMENT_TYPES.length)] : null;
      const seal = rand(state) < 0.16 ? SEAL_TYPES[randInt(state, SEAL_TYPES.length)] : null;
      items.push({
        uid: ++state.serial,
        itemType: 'card',
        suit,
        rank,
        enhancement,
        seal,
        name: `${rankLabel(rank)}`,
        rarity: seal ? '蜡封牌' : enhancement ? '强化牌' : '标准牌',
        accent: seal ? SEAL_DEFS[seal].color : '#fbbf24',
        desc: '永久加入你的牌组',
        picked: false,
      });
    }
  }

  state.pack = {
    packId: def.id,
    kind: def.kind,
    tier: def.tier || 'normal',
    name: def.name,
    art: def.art,
    icon: def.icon,
    accent: def.accent,
    totalPicks: def.choose,
    remainingPicks: def.choose,
    returnScreen,
    items,
    hand: packHand,
  };
  state.selectedUids = [];
  state.screen = 'pack';
  pushEvent(state, 'open_pack', { packId: def.id, kind: def.kind, tier: def.tier || 'normal', name: def.name });
}

function rollSkipTag(state) {
  const totalW = SKIP_TAGS.reduce((s, t) => s + (t.weight || 1), 0);
  let pick = rand(state) * totalW;
  let base = SKIP_TAGS[SKIP_TAGS.length - 1];
  for (const t of SKIP_TAGS) {
    pick -= (t.weight || 1);
    if (pick <= 0) {
      base = t;
      break;
    }
  }
  const tag = { ...base };
  if (tag.id === 'orbital_hand') {
    const unlocked = getUnlockedHandDefs(state);
    const h = unlocked[randInt(state, unlocked.length)] || HAND_DEFS[HAND_DEFS.length - 1];
    tag.targetHandId = h.id;
    tag.targetHandName = h.name;
    tag.desc = `跳过使【${h.name}】升 +2 级`;
  } else if (tag.id === 'speed_money') {
    const payout = 4 + (state.skipsCount || 0) * 3;
    tag.payout = payout;
    tag.desc = `跳过立即获得 $${payout}（每次跳过递增 +$3）`;
  }
  return tag;
}

function prepareBlindSelect(state) {
  state.screen = 'blind_select';
  state.skipTag = rollSkipTag(state);
  state.selectedUids = [];
}

function recordLastConsumable(state, itemType, id) {
  if (itemType === 'planet') {
    const h = HAND_DEFS.find(x => x.id === id);
    if (h) {
      state.lastUsedConsumable = { itemType: 'planet', handId: h.id, name: `${h.planet} · 升级${h.name}` };
    }
  } else if (itemType === 'tarot') {
    const t = TAROT_CATALOG.find(x => x.id === id);
    if (t && t.id !== 'fool' && !t.spectral) {
      state.lastUsedConsumable = { itemType: 'tarot', tarotId: t.id, name: t.name };
    }
  }
}

function getEffectiveTargetUids(state, explicitTargets) {
  const hand = getActiveHand(state);
  if (!hand) return [];
  const raw = Array.isArray(explicitTargets) ? explicitTargets : (state.selectedUids || []);
  const handSet = new Set(hand.map(c => c.uid));
  const uniq = [];
  for (const u of raw) {
    if (handSet.has(u) && !uniq.includes(u)) uniq.push(u);
  }
  return uniq;
}

function checkTarotUsability(state, tarotDef, explicitTargets, { fromSlot = false } = {}) {
  if (!tarotDef) return { usable: false, reason: '无效塔罗' };
  if (tarotDef.kind === 'money' || tarotDef.kind === 'temperance') {
    return { usable: true, reason: null };
  }
  if (tarotDef.kind === 'fool') {
    const last = state.lastUsedConsumable;
    if (!last || (last.itemType !== 'planet' && last.itemType !== 'tarot') || (last.itemType === 'tarot' && last.tarotId === 'fool')) {
      return { usable: false, reason: '尚无可复制的上次塔罗/星球牌' };
    }
    const effectiveUsed = (state.consumables || []).length - (fromSlot ? 1 : 0);
    if (effectiveUsed >= state.maxConsumables) {
      return { usable: false, reason: '消耗品槽位已满' };
    }
    return { usable: true, reason: null };
  }
  if (tarotDef.kind === 'wheel') {
    const hasCandidate = (state.jokers || []).some(j => !j.edition);
    return hasCandidate
      ? { usable: true, reason: null }
      : { usable: false, reason: '需要至少 1 张无版本小丑牌' };
  }
  const hand = getActiveHand(state);
  if (!hand || hand.length === 0) {
    return { usable: false, reason: '需在对局或开包手牌阶段使用' };
  }
  const targets = getEffectiveTargetUids(state, explicitTargets);
  const minT = tarotDef.minTargets || 1;
  const maxT = tarotDef.maxTargets || 1;
  if (targets.length < minT) {
    return { usable: false, reason: minT === maxT ? `请选中 ${minT} 张手牌` : `请选中 ${minT}–${maxT} 张手牌` };
  }
  if (targets.length > maxT) {
    return { usable: false, reason: `最多选择 ${maxT} 张手牌` };
  }
  return { usable: true, reason: null };
}

export function canUseConsumable(state, uid, explicitTargets) {
  if (!state || state.result) return { usable: false, reason: '对局已结束' };
  const item = (state.consumables || []).find(c => c.uid === uid);
  if (!item) return { usable: false, reason: '消耗品不存在' };
  if (item.itemType === 'planet') return { usable: true, reason: null };
  const tarotDef = TAROT_CATALOG.find(t => t.id === item.tarotId);
  return checkTarotUsability(state, tarotDef, explicitTargets, { fromSlot: true });
}

function applyTarotEffect(state, tarotDef, explicitTargets, { fromSlot = false } = {}) {
  if (!tarotDef) return { ok: false, message: '无效塔罗' };

  if (tarotDef.kind === 'money') {
    const gain = Math.min(20, Math.max(0, state.money));
    state.money += gain;
    return { ok: true, kind: 'money', deltaMoney: gain, message: `隐士生效：获得 +$${gain}` };
  }

  if (tarotDef.kind === 'temperance') {
    const totalSell = (state.jokers || []).reduce((sum, j) => sum + Math.max(0, j.sellValue || 0), 0);
    const gain = Math.min(30, totalSell);
    state.money += gain;
    return { ok: true, kind: 'temperance', deltaMoney: gain, message: `节制生效：获得 +$${gain}` };
  }

  if (tarotDef.kind === 'fool') {
    const last = state.lastUsedConsumable;
    if (!last) return { ok: false, message: '尚无可复制的上次塔罗/星球牌' };
    const effectiveUsed = (state.consumables || []).length - (fromSlot ? 1 : 0);
    if (effectiveUsed >= state.maxConsumables) return { ok: false, message: '消耗品槽位已满' };
    let created = null;
    if (last.itemType === 'planet') {
      created = makePlanetConsumable(state, last.handId);
    } else if (last.itemType === 'tarot' && last.tarotId && last.tarotId !== 'fool') {
      created = makeTarotConsumable(state, last.tarotId);
    }
    if (!created) return { ok: false, message: '无法复制该消耗品' };
    state.consumables.push(created);
    return {
      ok: true,
      kind: 'fool',
      createdUid: created.uid,
      createdItemType: created.itemType,
      createdName: created.name,
      message: `愚者复制了【${created.name}】`,
    };
  }

  if (tarotDef.kind === 'wheel') {
    const candidates = state.jokers.filter(j => !j.edition);
    if (candidates.length === 0) return { ok: false, message: '无可用小丑' };
    const hit = rand(state) < 0.25;
    if (!hit) {
      pushEvent(state, 'wheel_result', { success: false, message: '哎呀！命运之轮未触发' });
      return { ok: true, kind: 'wheel', success: false, message: '哎呀！命运之轮未触发' };
    }
    const targetJoker = candidates[randInt(state, candidates.length)];
    const r = rand(state);
    const edition = r < 0.15 ? 'polychrome' : r < 0.50 ? 'holo' : 'foil';
    const extraCost = editionExtraCost(edition);
    targetJoker.edition = edition;
    targetJoker.cost += extraCost;
    targetJoker.sellValue = Math.max(1, Math.floor(targetJoker.cost / 2));
    const edLabel = edition === 'polychrome' ? '多彩 ×1.5' : edition === 'holo' ? '全息 +10倍' : '箔片 +50筹';
    pushEvent(state, 'wheel_result', { success: true, jokerUid: targetJoker.uid, edition, message: `${targetJoker.name} 获得 ${edLabel}!` });
    return { ok: true, kind: 'wheel', success: true, jokerUid: targetJoker.uid, edition, message: `${targetJoker.name} 获得 ${edLabel}!` };
  }

  const hand = getActiveHand(state);
  const targets = getEffectiveTargetUids(state, explicitTargets);
  if (!hand || targets.length === 0) return { ok: false, message: '未选中有效手牌' };

  if (tarotDef.kind === 'destroy') {
    const targetSet = new Set(targets);
    const newHand = hand.filter(c => !targetSet.has(c.uid));
    setActiveHand(state, newHand);
    state.masterDeck = state.masterDeck.filter(m => !targetSet.has(m.uid));
    state.selectedUids = [];
    if (state.screen === 'blind' && state.hand.length === 0 && state.drawPile.length > 0) {
      drawUpToHandSize(state);
    }
    return { ok: true, kind: 'destroy', destroyedUids: targets, message: `已摧毁 ${targets.length} 张牌` };
  }

  if (tarotDef.kind === 'death') {
    if (targets.length !== 2) return { ok: false, message: '死神需要恰好选中 2 张牌' };
    const idxA = hand.findIndex(c => c.uid === targets[0]);
    const idxB = hand.findIndex(c => c.uid === targets[1]);
    if (idxA < 0 || idxB < 0) return { ok: false, message: '选牌无效' };
    const leftCard = idxA < idxB ? hand[idxA] : hand[idxB];
    const rightCard = idxA < idxB ? hand[idxB] : hand[idxA];
    leftCard.rank = rightCard.rank;
    leftCard.suit = rightCard.suit;
    leftCard.enhancement = rightCard.enhancement || null;
    leftCard.seal = rightCard.seal || null;
    syncMasterCard(state, leftCard);
    if (state.sortMode !== 'custom') setActiveHand(state, sortCards(hand, state.sortMode));
    state.selectedUids = [];
    return {
      ok: true,
      kind: 'death',
      affectedUids: [leftCard.uid],
      sourceUid: rightCard.uid,
      message: `左侧牌已转化为 ${rankLabel(rightCard.rank)}`,
    };
  }

  if (tarotDef.kind === 'strength') {
    const affected = [];
    for (const uid of targets) {
      const card = hand.find(c => c.uid === uid);
      if (!card) continue;
      card.rank = card.rank === 14 ? 2 : card.rank + 1;
      syncMasterCard(state, card);
      affected.push(card.uid);
    }
    if (state.sortMode !== 'custom') setActiveHand(state, sortCards(hand, state.sortMode));
    state.selectedUids = [];
    return { ok: true, kind: 'strength', affectedUids: affected, message: `已强化 ${affected.length} 张牌点数 +1` };
  }

  if (tarotDef.kind === 'suit') {
    const affected = [];
    for (const uid of targets) {
      const card = hand.find(c => c.uid === uid);
      if (!card) continue;
      card.suit = tarotDef.targetSuit;
      syncMasterCard(state, card);
      affected.push(card.uid);
    }
    if (state.sortMode !== 'custom') setActiveHand(state, sortCards(hand, state.sortMode));
    state.selectedUids = [];
    return { ok: true, kind: 'suit', targetSuit: tarotDef.targetSuit, affectedUids: affected, message: `已转换 ${affected.length} 张牌花色` };
  }

  if (tarotDef.kind === 'enhance') {
    const affected = [];
    for (const uid of targets) {
      const card = hand.find(c => c.uid === uid);
      if (!card) continue;
      card.enhancement = tarotDef.enhancement;
      syncMasterCard(state, card);
      affected.push(card.uid);
    }
    state.selectedUids = [];
    return { ok: true, kind: 'enhance', enhancement: tarotDef.enhancement, affectedUids: affected, message: `已为 ${affected.length} 张牌附魔` };
  }

  if (tarotDef.kind === 'seal') {
    const affected = [];
    for (const uid of targets) {
      const card = hand.find(c => c.uid === uid);
      if (!card) continue;
      card.seal = tarotDef.seal;
      syncMasterCard(state, card);
      affected.push(card.uid);
    }
    state.selectedUids = [];
    const sDef = SEAL_DEFS[tarotDef.seal];
    return { ok: true, kind: 'seal', seal: tarotDef.seal, affectedUids: affected, message: `已盖上${sDef ? sDef.name : '蜡封'}` };
  }

  return { ok: false, message: '未知塔罗效果' };
}

function triggerPurpleSealOnDiscards(state, discardedCards) {
  const isClubBoss = state.boss && state.boss.id === 'the_club';
  const isPlantBoss = state.boss && state.boss.id === 'the_plant';
  for (const c of discardedCards) {
    if (c.seal !== 'purple') continue;
    const isFace = c.rank >= 11 && c.rank <= 13;
    if ((isClubBoss && c.suit === 'clubs') || (isPlantBoss && isFace)) continue;
    if (state.consumables.length < state.maxConsumables) {
      const tDef = pickRandomTarotDef(state, 0);
      const item = makeTarotConsumable(state, tDef);
      state.consumables.push(item);
      pushEvent(state, 'seal_trigger', { seal: 'purple', cardUid: c.uid, createdUid: item.uid, createdName: item.name });
    }
  }
}

function advanceDiscardJokers(state, discardCount) {
  if (discardCount <= 0) return;
  for (const j of state.jokers) {
    if (j.disabled) continue;
    if (j.id === 'yorick_discard') {
      j.discardCounter = (j.discardCounter || 0) + discardCount;
      while (j.discardCounter >= 23) {
        j.discardCounter -= 23;
        j.scaleXMult = Math.round(((j.scaleXMult || 1) + 1) * 100) / 100;
        pushEvent(state, 'joker_scale', { jokerUid: j.uid, id: j.id, scaleXMult: j.scaleXMult, discardProgress: j.discardCounter });
      }
      j.discardProgress = j.discardCounter;
    }
  }
}

export function setup(ctx, players, opts = {}) {
  const id = (players && players[0]) || 'player-1';
  const stakeId = (opts && STAKES[opts.stake]) ? opts.stake : config.stake;
  const stake = getStakeDef(stakeId);
  const style = getPlayStyle(opts?.playStyle);
  const startingDiscards = stake.startingDiscards - (style.discardPenalty || 0);
  const { initialSeed, seedCode } = normalizeSeed(opts && opts.seed);
  const bossOrder = buildBossOrder(initialSeed);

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
    initialSeed,
    seedCode,
    seed: initialSeed,
    bossOrder,
    stake: stake.id,
    playStyle: style.id,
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
    handsPlayedThisBlind: 0,
    lastPlayedHandId: null,
    blindsCleared: 0,
    startingHands: config.startingHands,
    startingDiscards,
    anteScale: config.anteScale * (style.targetScale || 1),
    handsLeft: config.startingHands,
    discardsLeft: startingDiscards,
    money: style.startingMoney ?? config.startingMoney,
    rerollCost: getBaseRerollCost(style),
    maxJokers: config.maxJokers,
    maxConsumables: config.maxConsumables,
    shopCardSlots: config.shopCardSlots,
    maxInterest: config.maxInterest,
    handSizeBonus: 0,
    tempHandSizeBonus: 0,
    shopDiscount: 0,
    rerollDiscount: style.rerollDiscount || 0,
    freeRerolls: 0,
    pendingFreeRerolls: 0,
    pendingInvestmentBonus: 0,
    skipsCount: 0,
    lastUsedConsumable: null,
    grosMichelExtinct: false,
    sortMode: 'rank',
    masterDeck: [],
    drawPile: [],
    hand: [],
    discardPile: [],
    selectedUids: [],
    jokers: [],
    consumables: [],
    vouchersOwned: [],
    voucherAnte: 0,
    shopVoucher: null,
    shopItems: [],
    shopPacks: [],
    pack: null,
    handLevels,
    handPlays,
    unlockedSecretHands: [],
    roundHandPlays: {},
    skipTag: { ...SKIP_TAGS[0], targetHandId: 'pair', targetHandName: '一对', desc: '跳过使【一对】升 +2 级' },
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
  if (action.type === 'restart' || action.type === 'newRun') return true;
  if (action.type === 'setStake') return !!STAKES[action.stake];
  if (action.type === 'applyTuning') return true;
  if (action.type === 'continueEndless') return state.result === 'win';
  if (action.type === 'debugEnd') return action.result === 'win' || action.result === 'loss';
  if (state.result) return false;

  const hasActiveHand = Boolean(getActiveHand(state));

  switch (action.type) {
    case 'toggleCard':
      return hasActiveHand && typeof action.uid === 'number';
    case 'setSelection':
      return hasActiveHand && Array.isArray(action.uids) && action.uids.length <= config.maxSelect;
    case 'clearSelection':
      return hasActiveHand;
    case 'sort':
      return hasActiveHand && (action.mode === 'rank' || action.mode === 'suit');
    case 'reorderHand':
      return hasActiveHand
        && (typeof action.uid === 'number' || Number.isFinite(action.fromIndex))
        && Number.isFinite(action.toIndex);
    case 'swapHandCards': {
      if (!hasActiveHand) return false;
      const hand = getActiveHand(state);
      const uA = typeof action.uidA === 'number' ? action.uidA : state.selectedUids[0];
      const uB = typeof action.uidB === 'number' ? action.uidB : state.selectedUids[1];
      return typeof uA === 'number' && typeof uB === 'number' && uA !== uB
        && hand.some(c => c.uid === uA) && hand.some(c => c.uid === uB);
    }
    case 'shiftSelectedHand': {
      if (!hasActiveHand || (action.dir !== -1 && action.dir !== 1)) return false;
      const targets = Array.isArray(action.uids) ? action.uids : state.selectedUids;
      return Array.isArray(targets) && targets.length > 0;
    }
    case 'play':
      return state.screen === 'blind' && state.handsLeft > 0 && state.selectedUids.length >= 1 && state.selectedUids.length <= config.maxSelect;
    case 'discard':
      return state.screen === 'blind' && state.discardsLeft > 0 && state.selectedUids.length >= 1 && state.selectedUids.length <= config.maxSelect;
    case 'cashOut':
      return state.screen === 'cashout';
    case 'buyShop': {
      if (state.screen !== 'shop' || typeof action.uid !== 'number') return false;
      const item = state.shopItems.find(it => it.uid === action.uid && !it.sold);
      if (!item || state.money < item.cost) return false;
      if (item.itemType === 'joker') return state.jokers.length < (state.maxJokers || config.maxJokers);
      if (item.itemType === 'planet') {
        if (action.mode === 'slot') return state.consumables.length < state.maxConsumables;
        return true;
      }
      if (item.itemType === 'tarot') {
        const tDef = TAROT_CATALOG.find(t => t.id === item.tarotId);
        if (!tDef) return false;
        const goesToSlot = action.mode === 'slot' || (tDef.minTargets > 0);
        if (goesToSlot) return state.consumables.length < state.maxConsumables;
        return checkTarotUsability(state, tDef, [], { fromSlot: false }).usable;
      }
      return false;
    }
    case 'buyPack': {
      if (state.screen !== 'shop' || typeof action.uid !== 'number') return false;
      const pk = (state.shopPacks || []).find(p => p.uid === action.uid && !p.sold);
      return Boolean(pk && state.money >= pk.cost);
    }
    case 'buyVoucher':
      return state.screen === 'shop' && Boolean(state.shopVoucher && !state.shopVoucher.sold && state.money >= state.shopVoucher.cost);
    case 'pickPackItem': {
      if (state.screen !== 'pack' || !state.pack || typeof action.uid !== 'number') return false;
      const it = state.pack.items.find(x => x.uid === action.uid && !x.picked);
      if (!it) return false;
      if (it.itemType === 'joker') return state.jokers.length < (state.maxJokers || config.maxJokers);
      if (it.itemType === 'tarot') {
        const tDef = TAROT_CATALOG.find(t => t.id === it.tarotId);
        return checkTarotUsability(state, tDef, action.targetUids).usable;
      }
      return true;
    }
    case 'skipPack':
      return state.screen === 'pack' && Boolean(state.pack);
    case 'useConsumable': {
      if (typeof action.uid !== 'number') return false;
      return canUseConsumable(state, action.uid, action.targetUids).usable;
    }
    case 'sellConsumable':
      return typeof action.uid === 'number' && (state.consumables || []).some(c => c.uid === action.uid);
    case 'reroll':
      return state.screen === 'shop' && ((state.freeRerolls || 0) > 0 || state.money >= state.rerollCost);
    case 'leaveShop':
      return state.screen === 'shop';
    case 'enterBlind':
      return state.screen === 'blind_select';
    case 'skipBlind':
      return state.screen === 'blind_select' && state.blindIndex < 2;
    case 'sellJoker':
      return typeof action.uid === 'number' && state.jokers.some(j => j.uid === action.uid);
    case 'moveJoker':
      return typeof action.uid === 'number' && (action.dir === -1 || action.dir === 1);
    case 'reorderJoker':
      return typeof action.uid === 'number' && Number.isFinite(action.toIndex);
    default:
      return false;
  }
}

// Resolve Blueprint chains safely (no cycles; stops at non-blueprint)
function resolveCopiedJoker(jokers, index) {
  const seen = new Set([index]);
  let cur = index;
  while (jokers[cur] && !jokers[cur].disabled && jokers[cur].id === 'blueprint') {
    const next = cur + 1;
    if (seen.has(next) || !jokers[next] || jokers[next].disabled) return null;
    seen.add(next);
    cur = next;
  }
  return jokers[cur] && !jokers[cur].disabled ? jokers[cur] : null;
}

function getEffectiveJokerEntries(jokers) {
  const list = [];
  for (let i = 0; i < jokers.length; i++) {
    const j = jokers[i];
    if (j.disabled) continue;
    if (j.id === 'blueprint') {
      const target = resolveCopiedJoker(jokers, i);
      if (target && target.id !== 'blueprint') {
        list.push({ sourceUid: j.uid, joker: target, isBlueprint: true });
      }
    } else {
      list.push({ sourceUid: j.uid, joker: j, isBlueprint: false });
    }
  }
  return list;
}

function getCardRetriggerSources(jokerEntries, card, isFirstScoringCard) {
  const sources = [];
  if (card.seal === 'red') {
    sources.push({ source: 'red_seal', jokerUid: null, label: '红封重触!' });
  }
  const isFace = card.rank >= 11 && card.rank <= 13;
  const isLow = card.rank >= 2 && card.rank <= 5;
  for (const entry of jokerEntries) {
    const jid = entry.joker.id;
    if (jid === 'hanging_chad' && isFirstScoringCard) {
      sources.push({ source: 'joker', jokerUid: entry.sourceUid, label: '挂票重触!' });
      sources.push({ source: 'joker', jokerUid: entry.sourceUid, label: '挂票重触!' });
    } else if (jid === 'sock_and_buskin' && isFace) {
      sources.push({ source: 'joker', jokerUid: entry.sourceUid, label: '面具重触!' });
    } else if (jid === 'hack_joker' && isLow) {
      sources.push({ source: 'joker', jokerUid: entry.sourceUid, label: '喜剧重触!' });
    }
  }
  return sources;
}

function getHeldRetriggerSources(jokerEntries, card) {
  const sources = [];
  if (card.seal === 'red') {
    sources.push({ source: 'red_seal', jokerUid: null, label: '红封重触!' });
  }
  for (const entry of jokerEntries) {
    if (entry.joker.id === 'mime_joker') {
      sources.push({ source: 'joker', jokerUid: entry.sourceUid, label: '默剧重触!' });
    }
  }
  return sources;
}

function applySingleIndependentJoker(state, joker, sourceUid, evalResult, playedCards, remainingHand, ctxVal, steps, isPreview = false) {
  let { chips, mult } = ctxVal;

  if (joker.id === 'classic_joker') {
    mult += 4;
    if (steps) steps.push({ kind: 'joker', jokerUid: sourceUid, chips, mult, deltaMult: 4, deltaText: '+4 倍', tone: 'mult' });
  } else if (joker.id === 'gros_michel') {
    mult += 15;
    if (steps) steps.push({ kind: 'joker', jokerUid: sourceUid, chips, mult, deltaMult: 15, deltaText: '+15 倍', tone: 'mult' });
  } else if (joker.id === 'ice_cream') {
    const add = Math.max(0, joker.iceChips ?? 100);
    if (add > 0) {
      chips += add;
      if (steps) steps.push({ kind: 'joker', jokerUid: sourceUid, chips, mult, deltaChips: add, deltaText: `+${add} 筹`, tone: 'chips' });
    }
  } else if (joker.id === 'popcorn') {
    const add = Math.max(0, joker.popMult ?? 20);
    if (add > 0) {
      mult += add;
      if (steps) steps.push({ kind: 'joker', jokerUid: sourceUid, chips, mult, deltaMult: add, deltaText: `+${add} 倍`, tone: 'mult' });
    }
  } else if (joker.id === 'banner') {
    const add = Math.max(0, state.discardsLeft || 0) * 30;
    if (add > 0) {
      chips += add;
      if (steps) steps.push({ kind: 'joker', jokerUid: sourceUid, chips, mult, deltaChips: add, deltaText: `+${add} 筹`, tone: 'chips' });
    }
  } else if (joker.id === 'green_joker') {
    const baseVal = isPreview ? (joker.scaleMult ?? 0) + 1 : (joker.scaleMult ?? 0);
    const add = Math.max(0, baseVal);
    if (add > 0) {
      mult += add;
      if (steps) steps.push({ kind: 'joker', jokerUid: sourceUid, chips, mult, deltaMult: add, deltaText: `+${add} 倍`, tone: 'mult' });
    }
  } else if (joker.id === 'abstract_joker') {
    const add = state.jokers.length * 3;
    mult += add;
    if (steps) steps.push({ kind: 'joker', jokerUid: sourceUid, chips, mult, deltaMult: add, deltaText: `+${add} 倍`, tone: 'mult' });
  } else if (joker.id === 'cosmic_chips') {
    const add = getTotalLevelUps(state.handLevels) * 15;
    if (add > 0) {
      chips += add;
      if (steps) steps.push({ kind: 'joker', jokerUid: sourceUid, chips, mult, deltaChips: add, deltaText: `+${add} 筹`, tone: 'chips' });
    }
  } else if (joker.id === 'stuntman') {
    chips += 250;
    if (steps) steps.push({ kind: 'joker', jokerUid: sourceUid, chips, mult, deltaChips: 250, deltaText: '+250 筹', tone: 'chips' });
  } else if (joker.id === 'half_joker' && playedCards.length <= 3) {
    mult += 20;
    if (steps) steps.push({ kind: 'joker', jokerUid: sourceUid, chips, mult, deltaMult: 20, deltaText: '+20 倍', tone: 'mult' });
  } else if (joker.id === 'jolly_pair' && evalResult.containsPair) {
    mult += 8;
    if (steps) steps.push({ kind: 'joker', jokerUid: sourceUid, chips, mult, deltaMult: 8, deltaText: '+8 倍', tone: 'mult' });
  } else if (joker.id === 'droll_flush' && evalResult.containsFlush) {
    mult += 10;
    if (steps) steps.push({ kind: 'joker', jokerUid: sourceUid, chips, mult, deltaMult: 10, deltaText: '+10 倍', tone: 'mult' });
  } else if (joker.id === 'golden_bull' && ctxVal.money > 0) {
    const add = ctxVal.money * 2;
    chips += add;
    if (steps) steps.push({ kind: 'joker', jokerUid: sourceUid, chips, mult, deltaChips: add, deltaText: `+${add} 筹`, tone: 'chips' });
  } else if (joker.id === 'constellation') {
    const xm = Math.round((joker.scaleXMult ?? 1) * 100) / 100;
    if (xm > 1) {
      mult = Math.round(mult * xm * 10) / 10;
      if (steps) steps.push({ kind: 'joker', jokerUid: sourceUid, chips, mult, xMult: xm, deltaText: `×${xm} 倍!`, tone: 'xmult' });
    }
  } else if (joker.id === 'yorick_discard') {
    const xm = Math.round((joker.scaleXMult || 1) * 100) / 100;
    if (xm > 1) {
      mult = Math.round(mult * xm * 10) / 10;
      if (steps) steps.push({ kind: 'joker', jokerUid: sourceUid, chips, mult, xMult: xm, deltaText: `尤里卡 ×${xm}!`, tone: 'xmult' });
    }
  } else if (joker.id === 'card_sharp' && ((state.roundHandPlays && state.roundHandPlays[evalResult.id]) || 0) >= 1) {
    mult = Math.round(mult * 3 * 10) / 10;
    if (steps) steps.push({ kind: 'joker', jokerUid: sourceUid, chips, mult, xMult: 3, deltaText: '×3 老千!', tone: 'xmult' });
  } else if (joker.id === 'flame_mult' && state.handsLeft === 1) {
    mult = Math.round(mult * 3 * 10) / 10;
    if (steps) steps.push({ kind: 'joker', jokerUid: sourceUid, chips, mult, xMult: 3, deltaText: '末手 ×3!', tone: 'xmult' });
  } else if (joker.id === 'blackboard') {
    const allBlack = remainingHand.every(c => c.suit === 'spades' || c.suit === 'clubs');
    if (allBlack) {
      mult = Math.round(mult * 3 * 10) / 10;
      if (steps) steps.push({ kind: 'joker', jokerUid: sourceUid, chips, mult, xMult: 3, deltaText: '×3 倍!', tone: 'xmult' });
    }
  } else if (joker.id === 'cavendish') {
    mult = Math.round(mult * 3 * 10) / 10;
    if (steps) steps.push({ kind: 'joker', jokerUid: sourceUid, chips, mult, xMult: 3, deltaText: '×3 倍!', tone: 'xmult' });
  }

  return { chips, mult, money: ctxVal.money };
}

// Unified scoring engine used by BOTH resolveHandScoring (live) and getHandPreview (side-effect-free)
function computeHandScoring(state, playedCards, { live = false, recordSteps = false } = {}) {
  const jokers = state.jokers || [];
  const hasSplash = jokers.some(j => j.id === 'splash_joker' && !j.disabled);
  const evalResult = evaluatePokerHand(playedCards, state.handLevels, hasSplash);
  const steps = recordSteps ? [] : null;

  if (state.boss && state.boss.id === 'the_psychic' && playedCards.length !== 5) {
    if (steps) {
      steps.push({ kind: 'base', handName: '未出满5张（无效）', level: evalResult.level, chips: 0, mult: 0, label: '通灵盲注：必须出5张！' });
      steps.push({ kind: 'total', chips: 0, mult: 0, handScore: 0 });
    }
    return { evalResult, playedCards, chips: 0, mult: 0, handScore: 0, earnedMoney: 0, steps: steps || [], brokenCardUids: [], invalidPsychic: true };
  }

  const isFlint = Boolean(state.boss && state.boss.id === 'the_flint');
  let chips = isFlint ? Math.max(1, Math.floor(evalResult.baseChips / 2)) : evalResult.baseChips;
  let mult = isFlint ? Math.max(1, Math.floor(evalResult.baseMult / 2)) : evalResult.baseMult;
  let effectiveMoney = state.money || 0;
  let earnedMoney = 0;
  let wipesMoney = false;

  if (state.boss && state.boss.id === 'the_ox') {
    const mostId = getMostPlayedHandId(state.handPlays || {});
    if (mostId && evalResult.id === mostId && effectiveMoney > 0) {
      wipesMoney = true;
      effectiveMoney = 0;
      if (live) {
        state.money = 0;
        pushEvent(state, 'ox_wipe');
      }
    }
  }

  if (live) {
    for (const j of jokers) {
      if (!j.disabled && j.id === 'green_joker') {
        j.scaleMult = (j.scaleMult ?? 0) + 1;
      }
    }
  }

  if (steps) {
    steps.push({
      kind: 'base',
      handName: evalResult.name,
      level: evalResult.level,
      chips,
      mult,
      label: `${evalResult.name} Lv.${evalResult.level}`,
    });
  }

  const isClubBoss = Boolean(state.boss && state.boss.id === 'the_club');
  const isPlantBoss = Boolean(state.boss && state.boss.id === 'the_plant');
  const brokenCardUids = [];
  const jokerEntries = getEffectiveJokerEntries(jokers);

  // Identify first non-debuffed scoring face card for Photograph (retrigger-compatible!)
  let firstFaceUid = null;
  for (const card of evalResult.scoringCards) {
    const isFace = card.rank >= 11 && card.rank <= 13;
    const debuffed = (isClubBoss && card.suit === 'clubs') || (isPlantBoss && isFace);
    if (!debuffed && isFace) {
      firstFaceUid = card.uid;
      break;
    }
  }

  // 1. Played scoring cards + retriggers
  for (let cardIdx = 0; cardIdx < evalResult.scoringCards.length; cardIdx++) {
    const card = evalResult.scoringCards[cardIdx];
    const isFace = card.rank >= 11 && card.rank <= 13;
    const debuffed = (isClubBoss && card.suit === 'clubs') || (isPlantBoss && isFace);
    if (debuffed) {
      if (steps) steps.push({ kind: 'card_debuff', cardUid: card.uid, chips, mult, deltaText: '禁用!', tone: 'muted' });
      continue;
    }

    const retriggers = getCardRetriggerSources(jokerEntries, card, cardIdx === 0);
    const totalPasses = 1 + retriggers.length;
    let glassTriggered = false;

    for (let pass = 0; pass < totalPasses; pass++) {
      if (pass > 0) {
        const rMeta = retriggers[pass - 1];
        if (steps) {
          steps.push({
            kind: 'retrigger',
            cardUid: card.uid,
            jokerUid: rMeta.jokerUid,
            source: rMeta.source,
            chips,
            mult,
            deltaText: rMeta.label,
            tone: 'retrigger',
          });
        }
      }

      const baseVal = cardChipValue(card.rank);
      chips += baseVal;
      if (steps) steps.push({ kind: 'card_chips', cardUid: card.uid, chips, mult, deltaChips: baseVal, deltaText: `+${baseVal}`, tone: 'chips' });

      if (card.enhancement === 'bonus') {
        chips += 30;
        if (steps) steps.push({ kind: 'card_enhance', cardUid: card.uid, chips, mult, deltaChips: 30, deltaText: '+30 筹', tone: 'chips' });
      } else if (card.enhancement === 'mult') {
        mult += 4;
        if (steps) steps.push({ kind: 'card_enhance', cardUid: card.uid, chips, mult, deltaMult: 4, deltaText: '+4 倍', tone: 'mult' });
      } else if (card.enhancement === 'glass') {
        mult = Math.round(mult * 2 * 10) / 10;
        glassTriggered = true;
        if (steps) steps.push({ kind: 'card_enhance', cardUid: card.uid, chips, mult, xMult: 2, deltaText: '×2 倍!', tone: 'xmult' });
      } else if (card.enhancement === 'lucky' && live) {
        if (rand(state) < (1 / 5)) {
          mult += 20;
          if (steps) steps.push({ kind: 'card_enhance', cardUid: card.uid, chips, mult, deltaMult: 20, deltaText: '幸运 +20倍!', tone: 'mult' });
        }
        if (rand(state) < (1 / 15)) {
          effectiveMoney += 20;
          earnedMoney += 20;
          state.money += 20;
          if (steps) steps.push({ kind: 'card_enhance', cardUid: card.uid, chips, mult, deltaMoney: 20, deltaText: '幸运 +$20!', tone: 'money' });
        }
      }

      if (card.seal === 'gold') {
        effectiveMoney += 3;
        earnedMoney += 3;
        if (live) state.money += 3;
        if (steps) steps.push({ kind: 'card_gold_seal', cardUid: card.uid, chips, mult, deltaMoney: 3, deltaText: '+$3 金封', tone: 'money' });
      }

      for (const entry of jokerEntries) {
        const joker = entry.joker;
        const jUid = entry.sourceUid;
        if (joker.id === 'lusty_hearts' && card.suit === 'hearts') {
          mult += 4;
          if (steps) steps.push({ kind: 'joker', jokerUid: jUid, cardUid: card.uid, chips, mult, deltaMult: 4, deltaText: '+4 倍', tone: 'mult' });
        } else if (joker.id === 'wrath_spades' && card.suit === 'spades') {
          mult += 4;
          if (steps) steps.push({ kind: 'joker', jokerUid: jUid, cardUid: card.uid, chips, mult, deltaMult: 4, deltaText: '+4 倍', tone: 'mult' });
        } else if (joker.id === 'greedy_diamonds' && card.suit === 'diamonds') {
          mult += 4;
          if (steps) steps.push({ kind: 'joker', jokerUid: jUid, cardUid: card.uid, chips, mult, deltaMult: 4, deltaText: '+4 倍', tone: 'mult' });
        } else if (joker.id === 'glutton_clubs' && card.suit === 'clubs') {
          mult += 4;
          if (steps) steps.push({ kind: 'joker', jokerUid: jUid, cardUid: card.uid, chips, mult, deltaMult: 4, deltaText: '+4 倍', tone: 'mult' });
        } else if (joker.id === 'scary_face' && isFace) {
          chips += 30;
          if (steps) steps.push({ kind: 'joker', jokerUid: jUid, cardUid: card.uid, chips, mult, deltaChips: 30, deltaText: '+30 筹', tone: 'chips' });
        } else if (joker.id === 'odd_todd' && (card.rank === 14 || card.rank === 9 || card.rank === 7 || card.rank === 5 || card.rank === 3)) {
          chips += 31;
          if (steps) steps.push({ kind: 'joker', jokerUid: jUid, cardUid: card.uid, chips, mult, deltaChips: 31, deltaText: '+31 筹', tone: 'chips' });
        } else if (joker.id === 'even_steven' && (card.rank === 10 || card.rank === 8 || card.rank === 6 || card.rank === 4 || card.rank === 2)) {
          mult += 4;
          if (steps) steps.push({ kind: 'joker', jokerUid: jUid, cardUid: card.uid, chips, mult, deltaMult: 4, deltaText: '+4 倍', tone: 'mult' });
        } else if (joker.id === 'photograph' && card.uid === firstFaceUid) {
          mult = Math.round(mult * 2 * 10) / 10;
          if (steps) steps.push({ kind: 'joker', jokerUid: jUid, cardUid: card.uid, chips, mult, xMult: 2, deltaText: '照片 ×2!', tone: 'xmult' });
        }
      }
    }

    if (live && glassTriggered && rand(state) < 0.25) {
      brokenCardUids.push(card.uid);
    }
  }

  // 2. Held-in-hand abilities (Steel, Baron K) + Red Seal / Mime retriggers
  const playedSet = new Set(playedCards.map(p => p.uid));
  const remainingHand = (state.hand || []).filter(c => !playedSet.has(c.uid));
  const baronEntries = jokerEntries.filter(e => e.joker.id === 'baron_king');

  for (const hc of remainingHand) {
    const isFace = hc.rank >= 11 && hc.rank <= 13;
    const debuffed = (isClubBoss && hc.suit === 'clubs') || (isPlantBoss && isFace);
    if (debuffed) continue;

    const hasHeldTrigger = hc.enhancement === 'steel' || (hc.rank === 13 && baronEntries.length > 0);
    if (!hasHeldTrigger) continue;

    const heldRetriggers = getHeldRetriggerSources(jokerEntries, hc);
    const totalPasses = 1 + heldRetriggers.length;

    for (let pass = 0; pass < totalPasses; pass++) {
      if (pass > 0) {
        const rMeta = heldRetriggers[pass - 1];
        if (steps) {
          steps.push({
            kind: 'retrigger',
            cardUid: hc.uid,
            jokerUid: rMeta.jokerUid,
            source: rMeta.source,
            chips,
            mult,
            deltaText: rMeta.label,
            tone: 'retrigger',
          });
        }
      }
      if (hc.enhancement === 'steel') {
        mult = Math.round(mult * 1.5 * 10) / 10;
        if (steps) steps.push({ kind: 'hand_steel', cardUid: hc.uid, chips, mult, xMult: 1.5, deltaText: '钢铁 ×1.5', tone: 'xmult' });
      }
      if (hc.rank === 13 && baronEntries.length > 0) {
        for (const be of baronEntries) {
          mult = Math.round(mult * 1.5 * 10) / 10;
          if (steps) steps.push({ kind: 'joker', jokerUid: be.sourceUid, cardUid: hc.uid, chips, mult, xMult: 1.5, deltaText: 'K男爵 ×1.5', tone: 'xmult' });
        }
      }
    }
  }

  // 3. Independent Jokers + Joker Editions (left to right)
  for (let i = 0; i < jokers.length; i++) {
    const joker = jokers[i];
    if (joker.disabled) continue;

    if (joker.edition === 'foil') {
      chips += 50;
      if (steps) steps.push({ kind: 'joker', jokerUid: joker.uid, chips, mult, deltaChips: 50, deltaText: '箔片 +50筹', tone: 'chips' });
    } else if (joker.edition === 'holo') {
      mult += 10;
      if (steps) steps.push({ kind: 'joker', jokerUid: joker.uid, chips, mult, deltaMult: 10, deltaText: '全息 +10倍', tone: 'mult' });
    }

    if (joker.id === 'blueprint') {
      const target = resolveCopiedJoker(jokers, i);
      if (target && target.id !== 'blueprint') {
        const res = applySingleIndependentJoker(state, target, joker.uid, evalResult, playedCards, remainingHand, { chips, mult, money: effectiveMoney }, steps, !live);
        chips = res.chips;
        mult = res.mult;
      }
    } else {
      const res = applySingleIndependentJoker(state, joker, joker.uid, evalResult, playedCards, remainingHand, { chips, mult, money: effectiveMoney }, steps, !live);
      chips = res.chips;
      mult = res.mult;
    }

    if (joker.edition === 'polychrome') {
      mult = Math.round(mult * 1.5 * 10) / 10;
      if (steps) steps.push({ kind: 'joker', jokerUid: joker.uid, chips, mult, xMult: 1.5, deltaText: '多彩 ×1.5!', tone: 'xmult' });
    }
  }

  // Apply once after Jokers, even when a card retriggers. A debuffed card
  // still forms the poker hand but cannot complete the five-card bonus.
  let styleLabel = '';
  if (state.playStyle === 'finesse' && playedCards.length <= 3) {
    const style = PLAY_STYLES.finesse;
    const deltaChips = style.chips + (state.ante - 1) * style.chipsPerAnte;
    chips += deltaChips;
    styleLabel = `${style.name} +${deltaChips} 筹`;
    if (steps) steps.push({ kind: 'style', chips, mult, deltaChips, deltaText: styleLabel, tone: 'chips' });
  } else if (state.playStyle === 'chorus' && evalResult.scoringCards.length === 5
    && !evalResult.scoringCards.some(card => isCardDebuffed(state, card))) {
    const { name, xMult } = PLAY_STYLES.chorus;
    mult = Math.round(mult * xMult * 10) / 10;
    styleLabel = `${name} ×${xMult}`;
    if (steps) steps.push({ kind: 'style', chips, mult, xMult, deltaText: styleLabel, tone: 'xmult' });
  }

  if (steps) {
    for (const uid of brokenCardUids) {
      steps.push({ kind: 'card_shatter', cardUid: uid, chips, mult, text: '玻璃碎裂!', deltaText: '玻璃碎裂!', tone: 'muted' });
    }
  }

  const handScore = Math.round(chips * mult);
  if (steps) {
    steps.push({ kind: 'total', chips, mult, handScore, earnedMoney });
  }

  return { evalResult, playedCards, chips, mult, handScore, earnedMoney, steps: steps || [], brokenCardUids, invalidPsychic: false, styleLabel, wipesMoney };
}

function resolveHandScoring(state, playedCards) {
  return computeHandScoring(state, playedCards, { live: true, recordSteps: true });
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

    if (action.type === 'setStake' || action.type === 'restart' || action.type === 'newRun') {
      const nextSeed = action.seed !== undefined ? action.seed : deriveNextSeed(state.initialSeed);
      const fresh = setup(ctx || { tick: 0 }, [playerId], {
        stake: action.stake || state.stake,
        playStyle: action.playStyle ?? state.playStyle,
        seed: nextSeed,
      });
      if (action.type !== 'setStake') {
        // A purchased hand belongs to this run. Only custom tuning survives a restart.
        fresh.startingHands = state.startingHands - (state.vouchersOwned.includes('grabber') ? 1 : 0);
        fresh.handsLeft = fresh.startingHands;
      }
      // Retain custom difficulty tuning, not the previous style's target modifier.
      const previousScale = getPlayStyle(state.playStyle).targetScale || 1;
      fresh.anteScale = state.anteScale / previousScale * (getPlayStyle(fresh.playStyle).targetScale || 1);
      fresh.blindTarget = getBlindTarget(1, 0, null, fresh.stake, fresh.anteScale);
      return fresh;
    }

    if (action.type === 'applyTuning') {
      const style = getPlayStyle(state.playStyle);
      const discardPenalty = style.discardPenalty || 0;
      const discardBonus = state.vouchersOwned.includes('wasteful') ? 1 : 0;
      if (action.stake && STAKES[action.stake] && action.stake !== state.stake) {
        const stakeDef = getStakeDef(action.stake);
        state.stake = stakeDef.id;
        state.startingDiscards = stakeDef.startingDiscards - discardPenalty + discardBonus;
        state.discardsLeft = Math.min(state.discardsLeft, state.startingDiscards);
        state.blindReward = getBlindReward(state.blindIndex, state.stake);
      }
      if (Number.isFinite(action.startingHands)) {
        const baseHands = Math.max(2, Math.min(8, Math.round(action.startingHands)));
        state.startingHands = baseHands + (state.vouchersOwned.includes('grabber') ? 1 : 0);
      }
      if (Number.isFinite(action.startingDiscards)) {
        const baseDiscards = Math.min(6, Math.round(action.startingDiscards));
        state.startingDiscards = Math.max(1, baseDiscards - discardPenalty) + discardBonus;
      }
      if (Number.isFinite(action.anteScale)) state.anteScale = Math.max(0.5, Math.min(2.0, action.anteScale)) * (style.targetScale || 1);
      state.blindTarget = getBlindTarget(state.ante, state.blindIndex, state.boss, state.stake, state.anteScale);
      return state;
    }

    if (action.type === 'continueEndless') {
      state.result = null;
      state.phase = 'playing';
      state.endless = true;
      enterShop(state);
      return state;
    }

    if (action.type === 'debugEnd') {
      state.result = action.result;
      state.phase = action.result;
      pushEvent(state, action.result);
      return state;
    }

    if (action.type === 'toggleCard') {
      const hand = getActiveHand(state);
      const idx = state.selectedUids.indexOf(action.uid);
      if (idx >= 0) {
        state.selectedUids.splice(idx, 1);
      } else if (state.selectedUids.length < config.maxSelect && hand && hand.some(c => c.uid === action.uid)) {
        state.selectedUids.push(action.uid);
      }
      p.x = 4 + (state.selectedUids.length / config.maxSelect) * 8;
      pushEvent(state, 'select', { count: state.selectedUids.length });
      return state;
    }

    if (action.type === 'setSelection') {
      const hand = getActiveHand(state) || [];
      const validSet = new Set(hand.map(c => c.uid));
      state.selectedUids = action.uids.filter(uid => validSet.has(uid)).slice(0, config.maxSelect);
      p.x = 4 + (state.selectedUids.length / config.maxSelect) * 8;
      return state;
    }

    if (action.type === 'clearSelection') {
      state.selectedUids = [];
      return state;
    }

    if (action.type === 'sort') {
      const hand = getActiveHand(state);
      state.sortMode = action.mode;
      if (hand) setActiveHand(state, sortCards(hand, state.sortMode));
      pushEvent(state, 'sort', { mode: action.mode });
      return state;
    }

    if (action.type === 'reorderHand') {
      const hand = getActiveHand(state);
      if (!hand || hand.length === 0) return state;
      const fromIdx = typeof action.uid === 'number'
        ? hand.findIndex(c => c.uid === action.uid)
        : Math.max(0, Math.min(hand.length - 1, Math.round(action.fromIndex)));
      if (fromIdx >= 0 && fromIdx < hand.length) {
        const toIdx = Math.max(0, Math.min(hand.length - 1, Math.round(action.toIndex)));
        state.sortMode = 'custom';
        if (fromIdx !== toIdx) {
          const [card] = hand.splice(fromIdx, 1);
          hand.splice(toIdx, 0, card);
          pushEvent(state, 'reorder_hand', { uid: card.uid, fromIndex: fromIdx, toIndex: toIdx });
        }
      }
      return state;
    }

    if (action.type === 'swapHandCards') {
      const hand = getActiveHand(state);
      if (!hand || hand.length < 2) return state;
      const uA = typeof action.uidA === 'number' ? action.uidA : state.selectedUids[0];
      const uB = typeof action.uidB === 'number' ? action.uidB : state.selectedUids[1];
      const idxA = hand.findIndex(c => c.uid === uA);
      const idxB = hand.findIndex(c => c.uid === uB);
      if (idxA >= 0 && idxB >= 0 && idxA !== idxB) {
        const tmp = hand[idxA];
        hand[idxA] = hand[idxB];
        hand[idxB] = tmp;
        state.sortMode = 'custom';
        pushEvent(state, 'reorder_hand', { mode: 'swap', uidA: uA, uidB: uB, indexA: idxA, indexB: idxB });
      }
      return state;
    }

    if (action.type === 'shiftSelectedHand') {
      const hand = getActiveHand(state);
      if (!hand || hand.length < 2) return state;
      const targets = Array.isArray(action.uids) ? action.uids : state.selectedUids;
      const selSet = new Set(targets);
      let moved = false;
      if (action.dir === -1) {
        for (let i = 1; i < hand.length; i++) {
          if (selSet.has(hand[i].uid) && !selSet.has(hand[i - 1].uid)) {
            const tmp = hand[i - 1];
            hand[i - 1] = hand[i];
            hand[i] = tmp;
            moved = true;
          }
        }
      } else if (action.dir === 1) {
        for (let i = hand.length - 2; i >= 0; i--) {
          if (selSet.has(hand[i].uid) && !selSet.has(hand[i + 1].uid)) {
            const tmp = hand[i + 1];
            hand[i + 1] = hand[i];
            hand[i] = tmp;
            moved = true;
          }
        }
      }
      if (moved) {
        state.sortMode = 'custom';
        pushEvent(state, 'reorder_hand', { mode: 'shift', dir: action.dir, uids: [...selSet] });
      }
      return state;
    }

    if (action.type === 'play') {
      const playedCards = state.hand.filter(c => state.selectedUids.includes(c.uid));
      if (playedCards.length === 0) return state;

      const isFirstHandOfBlind = (state.handsPlayedThisBlind || 0) === 0;
      const breakdown = resolveHandScoring(state, playedCards);

      // DNA Joker: on first hand of blind, if exactly 1 card played (and valid), clone it into masterDeck & hand!
      if (isFirstHandOfBlind && playedCards.length === 1 && !breakdown.invalidPsychic) {
        const dnaEntries = getEffectiveJokerEntries(state.jokers).filter(e => e.joker.id === 'dna_joker');
        for (const de of dnaEntries) {
          const src = playedCards[0];
          const clone = {
            uid: ++state.serial,
            suit: src.suit,
            rank: src.rank,
            enhancement: src.enhancement || null,
            seal: src.seal || null,
          };
          state.masterDeck.push({ ...clone });
          state.hand.push({ ...clone });
          pushEvent(state, 'joker_dna', { jokerUid: de.sourceUid, sourceCardUid: src.uid, newCardUid: clone.uid });
        }
      }

      state.handsLeft -= 1;
      state.totalHandsPlayed += 1;
      state.handsPlayedThisBlind = (state.handsPlayedThisBlind || 0) + 1;

      if (!breakdown.invalidPsychic) {
        const hid = breakdown.evalResult.id;
        state.lastPlayedHandId = hid;
        state.handPlays[hid] = (state.handPlays[hid] || 0) + 1;
        state.roundHandPlays[hid] = (state.roundHandPlays[hid] || 0) + 1;
        if (breakdown.evalResult.secret && !state.unlockedSecretHands.includes(hid)) {
          state.unlockedSecretHands.push(hid);
          pushEvent(state, 'secret_hand_unlock', { handId: hid, handName: breakdown.evalResult.name });
        }
      }
      state.roundScore += breakdown.handScore;
      state.bestHandScore = Math.max(state.bestHandScore, breakdown.handScore);
      state.lastBreakdown = breakdown;
      p.x = Math.min(15, 2 + (state.totalHandsPlayed % 12));

      // Ice Cream melts -5 chips after each played hand; melts away at <= 0
      const meltedUids = new Set();
      for (const j of state.jokers) {
        if (!j.disabled && j.id === 'ice_cream') {
          j.iceChips = Math.max(0, (j.iceChips ?? 100) - 5);
          if (j.iceChips <= 0) {
            meltedUids.add(j.uid);
            pushEvent(state, 'joker_extinct', {
              jokerUid: j.uid,
              jokerId: 'ice_cream',
              name: j.name,
              reason: 'melted',
              unlockedCavendish: false,
              message: '🍦 冰淇淋全部融化了！',
            });
          } else {
            pushEvent(state, 'joker_scale', { jokerUid: j.uid, id: 'ice_cream', iceChips: j.iceChips });
          }
        }
      }
      if (meltedUids.size > 0) {
        state.jokers = state.jokers.filter(j => !meltedUids.has(j.uid));
      }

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
        const hookDiscarded = [];
        for (let k = 0; k < 2 && state.hand.length > 0; k++) {
          const dropIdx = randInt(state, state.hand.length);
          const [dropped] = state.hand.splice(dropIdx, 1);
          state.discardPile.push(dropped);
          hookDiscarded.push(dropped);
        }
        if (hookDiscarded.length > 0) {
          triggerPurpleSealOnDiscards(state, hookDiscarded);
          advanceDiscardJokers(state, hookDiscarded.length);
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
        earnedMoney: breakdown.earnedMoney,
      });

      if (state.roundScore >= state.blindTarget) {
        state.blindsCleared += 1;
        state.tempHandSizeBonus = 0;
        const jokerEntries = getEffectiveJokerEntries(state.jokers);
        const mimeCount = jokerEntries.filter(e => e.joker.id === 'mime_joker').length;
        const isClubBoss = state.boss && state.boss.id === 'the_club';
        const isPlantBoss = state.boss && state.boss.id === 'the_plant';

        // End-of-round held cards: Gold enhancement (+$3) and Blue Seal (generate Planet)
        let goldBonus = 0;
        const blueSealPlanets = [];
        const planetHandId = state.lastPlayedHandId || breakdown.evalResult.id || 'high_card';

        for (const hc of state.hand) {
          const isFace = hc.rank >= 11 && hc.rank <= 13;
          const debuffed = (isClubBoss && hc.suit === 'clubs') || (isPlantBoss && isFace);
          if (debuffed) continue;

          const triggers = 1 + (hc.seal === 'red' ? 1 : 0) + mimeCount;
          if (hc.enhancement === 'gold') {
            goldBonus += 3 * triggers;
          }
          if (hc.seal === 'blue') {
            const blueTriggers = 1 + mimeCount;
            for (let t = 0; t < blueTriggers; t++) {
              if (state.consumables.length < state.maxConsumables) {
                const pItem = makePlanetConsumable(state, planetHandId);
                const hDef = HAND_DEFS.find(h => h.id === planetHandId) || HAND_DEFS[HAND_DEFS.length - 1];
                state.consumables.push(pItem);
                blueSealPlanets.push(pItem.name);
                pushEvent(state, 'seal_trigger', {
                  seal: 'blue',
                  cardUid: hc.uid,
                  createdUid: pItem.uid,
                  createdName: pItem.name,
                  handId: hDef.id,
                  handName: hDef.name,
                  planetName: hDef.planet,
                  planetColor: hDef.planetColor,
                });
              }
            }
          }
        }

        const jokerBonus = state.jokers.filter(j => j.id === 'golden_joker' && !j.disabled).length * 4;
        const investmentBonus = (state.blindIndex === 2 && (state.pendingInvestmentBonus || 0) > 0)
          ? state.pendingInvestmentBonus
          : 0;
        if (investmentBonus > 0) state.pendingInvestmentBonus = 0;

        // End-of-round Joker lifecycle: Banana Extinction, Popcorn Decay (-4 mult), Egg Appreciation (+$3 sellValue)
        const extinctUids = new Set();
        const extinctJokers = [];
        for (const j of state.jokers) {
          if (j.disabled) continue;
          if (j.id === 'gros_michel') {
            if (rand(state) < (1 / 6)) {
              extinctUids.add(j.uid);
              state.grosMichelExtinct = true;
              const rec = { jokerUid: j.uid, jokerId: 'gros_michel', name: j.name, reason: 'extinct', unlockedCavendish: true, message: '大麦克已灭绝！卡文迪什现已解锁！' };
              extinctJokers.push(rec);
              pushEvent(state, 'joker_extinct', rec);
            } else {
              pushEvent(state, 'joker_safe', { jokerUid: j.uid, jokerId: 'gros_michel', name: j.name, message: '大麦克安全过关！' });
            }
          } else if (j.id === 'cavendish') {
            if (rand(state) < (1 / 1000)) {
              extinctUids.add(j.uid);
              const rec = { jokerUid: j.uid, jokerId: 'cavendish', name: j.name, reason: 'extinct', unlockedCavendish: false, message: '卡文迪什灭绝了！(1/1000)' };
              extinctJokers.push(rec);
              pushEvent(state, 'joker_extinct', rec);
            }
          } else if (j.id === 'popcorn') {
            j.popMult = Math.max(0, (j.popMult ?? 20) - 4);
            if (j.popMult <= 0) {
              extinctUids.add(j.uid);
              const rec = { jokerUid: j.uid, jokerId: 'popcorn', name: j.name, reason: 'eaten', unlockedCavendish: false, message: '🍿 爆米花全部吃光了！' };
              extinctJokers.push(rec);
              pushEvent(state, 'joker_extinct', rec);
            } else {
              pushEvent(state, 'joker_scale', { jokerUid: j.uid, id: 'popcorn', popMult: j.popMult });
            }
          } else if (j.id === 'egg_joker') {
            j.sellValue = (j.sellValue || 2) + 3;
            pushEvent(state, 'joker_scale', {
              jokerUid: j.uid,
              id: 'egg_joker',
              name: j.name,
              sellValue: j.sellValue,
              deltaSell: 3,
              message: `🥚 金蛋增值 +$3（售价 $${j.sellValue}）`,
            });
          }
        }
        if (extinctUids.size > 0) {
          state.jokers = state.jokers.filter(j => !extinctUids.has(j.uid));
        }

        const interest = getInterest(state);
        const handsBonus = state.handsLeft;
        const totalEarn = state.blindReward + handsBonus + interest + goldBonus + jokerBonus + investmentBonus;
        state.cashoutInfo = {
          blindName: state.blindName,
          blindReward: state.blindReward,
          handsBonus,
          interest,
          goldBonus,
          jokerBonus,
          investmentBonus,
          blueSealPlanets,
          extinctJokers,
          totalEarn,
        };
        if (!state.endless && state.ante >= state.maxAnte && state.blindIndex === 2) {
          state.money += totalEarn;
          state.result = 'win';
          state.phase = 'win';
          pushEvent(state, 'win', { totalEarn });
        } else {
          state.screen = 'cashout';
          pushEvent(state, 'blind_clear', { totalEarn, investmentBonus, blueSealPlanets, extinctJokers });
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
      advanceDiscardJokers(state, discarded.length);
      triggerPurpleSealOnDiscards(state, discarded);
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
      enterShop(state);
      pushEvent(state, 'cashout', { money: state.money });
      return state;
    }

    if (action.type === 'buyShop') {
      const item = state.shopItems.find(it => it.uid === action.uid && !it.sold);
      if (!item || state.money < item.cost) return state;

      if (item.itemType === 'joker') {
        if (state.jokers.length >= (state.maxJokers || config.maxJokers)) return state;
        state.money -= item.cost;
        item.sold = true;
        state.jokers.push(makeJokerInstance(state, item.defId, item.edition || null));
        pushEvent(state, 'buy', { itemType: 'joker', name: item.name });
      } else if (item.itemType === 'planet') {
        state.money -= item.cost;
        item.sold = true;
        if (action.mode === 'slot') {
          state.consumables.push(makePlanetConsumable(state, item.handId));
          pushEvent(state, 'buy', { itemType: 'planet', mode: 'slot', name: item.name, handId: item.handId });
        } else {
          applyPlanetUpgrade(state, item.handId, 'planet_shop');
          recordLastConsumable(state, 'planet', item.handId);
          pushEvent(state, 'buy', { itemType: 'planet', mode: 'use', name: item.name, handId: item.handId });
        }
      } else if (item.itemType === 'tarot') {
        const tDef = TAROT_CATALOG.find(t => t.id === item.tarotId);
        if (!tDef) return state;
        const goesToSlot = action.mode === 'slot' || (tDef.minTargets > 0);
        if (goesToSlot && state.consumables.length >= state.maxConsumables) return state;
        if (!goesToSlot && !checkTarotUsability(state, tDef, [], { fromSlot: false }).usable) return state;
        state.money -= item.cost;
        item.sold = true;
        if (goesToSlot) {
          state.consumables.push(makeTarotConsumable(state, tDef));
          pushEvent(state, 'buy', { itemType: 'tarot', mode: 'slot', tarotId: tDef.id, name: item.name });
        } else {
          const res = applyTarotEffect(state, tDef, [], { fromSlot: false });
          if (res.ok) recordLastConsumable(state, 'tarot', tDef.id);
          pushEvent(state, 'buy', { itemType: 'tarot', mode: 'use', tarotId: tDef.id, name: item.name, message: res.message });
        }
      }
      return state;
    }

    if (action.type === 'buyPack') {
      const pk = (state.shopPacks || []).find(p => p.uid === action.uid && !p.sold);
      if (!pk || state.money < pk.cost) return state;
      state.money -= pk.cost;
      pk.sold = true;
      const def = PACK_CATALOG.find(d => d.id === pk.packId) || pk;
      openBoosterPack(state, def, 'shop');
      return state;
    }

    if (action.type === 'buyVoucher') {
      const v = state.shopVoucher;
      if (!v || v.sold || state.money < v.cost) return state;
      state.money -= v.cost;
      v.sold = true;
      if (!state.vouchersOwned.includes(v.voucherId)) state.vouchersOwned.push(v.voucherId);

      if (v.voucherId === 'overstock') {
        state.shopCardSlots = (state.shopCardSlots || config.shopCardSlots) + 1;
        const excludeJ = new Set([
          ...state.jokers.map(j => j.id),
          ...state.shopItems.filter(it => it.itemType === 'joker').map(it => it.defId),
        ]);
        const excludeT = new Set(state.shopItems.filter(it => it.itemType === 'tarot').map(it => it.tarotId));
        const excludeP = new Set(state.shopItems.filter(it => it.itemType === 'planet').map(it => it.handId));
        state.shopItems.push(createMixedShopItem(state, excludeJ, excludeT, excludeP));
      } else if (v.voucherId === 'grabber') {
        state.startingHands += 1;
      } else if (v.voucherId === 'wasteful') {
        state.startingDiscards += 1;
      } else if (v.voucherId === 'paint_brush') {
        state.handSizeBonus = (state.handSizeBonus || 0) + 1;
      } else if (v.voucherId === 'clearance_sale') {
        state.shopDiscount = 0.25;
        for (const it of state.shopItems) {
          if (!it.sold) it.cost = discountedCost(state, it.baseCost || it.cost);
        }
        for (const pk of state.shopPacks) {
          if (!pk.sold) pk.cost = discountedCost(state, pk.baseCost || pk.cost);
        }
      } else if (v.voucherId === 'seed_money') {
        state.maxInterest = 10;
      } else if (v.voucherId === 'crystal_ball') {
        state.maxConsumables += 1;
      } else if (v.voucherId === 'reroll_surplus') {
        state.rerollDiscount = (state.rerollDiscount || 0) + 2;
        state.rerollCost = Math.max(1, state.rerollCost - 2);
      }

      pushEvent(state, 'buy_voucher', { voucherId: v.voucherId, name: v.name });
      return state;
    }

    if (action.type === 'pickPackItem') {
      const pack = state.pack;
      if (!pack) return state;
      const item = pack.items.find(x => x.uid === action.uid && !x.picked);
      if (!item) return state;

      if (item.itemType === 'joker') {
        if (state.jokers.length >= (state.maxJokers || config.maxJokers)) return state;
        state.jokers.push(makeJokerInstance(state, item.defId, item.edition || null));
        pushEvent(state, 'pack_pick', { itemType: 'joker', name: item.name });
      } else if (item.itemType === 'planet') {
        applyPlanetUpgrade(state, item.handId, 'celestial_pack');
        recordLastConsumable(state, 'planet', item.handId);
        pushEvent(state, 'pack_pick', { itemType: 'planet', handId: item.handId, name: item.name });
      } else if (item.itemType === 'card') {
        const newCard = {
          uid: ++state.serial,
          suit: item.suit,
          rank: item.rank,
          enhancement: item.enhancement || null,
          seal: item.seal || null,
        };
        state.masterDeck.push(newCard);
        pushEvent(state, 'pack_pick', { itemType: 'card', cardUid: newCard.uid, suit: newCard.suit, rank: newCard.rank, enhancement: newCard.enhancement, seal: newCard.seal });
      } else if (item.itemType === 'tarot') {
        const tDef = TAROT_CATALOG.find(t => t.id === item.tarotId);
        if (!tDef || !checkTarotUsability(state, tDef, action.targetUids, { fromSlot: false }).usable) return state;
        const res = applyTarotEffect(state, tDef, action.targetUids, { fromSlot: false });
        if (!res.ok) return state;
        recordLastConsumable(state, 'tarot', tDef.id);
        pushEvent(state, 'pack_pick', { itemType: 'tarot', tarotId: tDef.id, name: item.name, ...res });
      }

      item.picked = true;
      pack.remainingPicks -= 1;
      state.selectedUids = [];
      if (pack.remainingPicks <= 0 || pack.items.every(x => x.picked)) {
        state.screen = pack.returnScreen || 'shop';
        state.pack = null;
      }
      return state;
    }

    if (action.type === 'skipPack') {
      const returnScreen = (state.pack && state.pack.returnScreen) || 'shop';
      state.pack = null;
      state.selectedUids = [];
      state.screen = returnScreen;
      pushEvent(state, 'skip_pack');
      return state;
    }

    if (action.type === 'useConsumable') {
      const idx = state.consumables.findIndex(c => c.uid === action.uid);
      if (idx < 0) return state;
      const item = state.consumables[idx];
      if (!canUseConsumable(state, item.uid, action.targetUids).usable) return state;

      if (item.itemType === 'planet') {
        state.consumables.splice(idx, 1);
        applyPlanetUpgrade(state, item.handId, 'consumable');
        recordLastConsumable(state, 'planet', item.handId);
        pushEvent(state, 'consumable_used', { itemType: 'planet', handId: item.handId, name: item.name, message: `${item.name} 生效!` });
        return state;
      }

      const tDef = TAROT_CATALOG.find(t => t.id === item.tarotId);
      const res = applyTarotEffect(state, tDef, action.targetUids, { fromSlot: true });
      if (!res.ok) return state;
      const rmIdx = state.consumables.findIndex(c => c.uid === item.uid);
      if (rmIdx >= 0) state.consumables.splice(rmIdx, 1);
      recordLastConsumable(state, 'tarot', tDef.id);
      pushEvent(state, 'consumable_used', { itemType: 'tarot', tarotId: tDef.id, name: item.name, ...res });
      return state;
    }

    if (action.type === 'sellConsumable') {
      const idx = state.consumables.findIndex(c => c.uid === action.uid);
      if (idx >= 0) {
        const [removed] = state.consumables.splice(idx, 1);
        state.money += removed.sellValue;
        pushEvent(state, 'sell_consumable', { name: removed.name, money: removed.sellValue });
      }
      return state;
    }

    if (action.type === 'reroll') {
      if ((state.freeRerolls || 0) > 0) {
        state.freeRerolls -= 1;
        buildShopItems(state);
        pushEvent(state, 'reroll', { cost: 0, free: true, freeRerollsLeft: state.freeRerolls });
        return state;
      }
      if (state.money < state.rerollCost) return state;
      state.money -= state.rerollCost;
      state.rerollCost += 1;
      buildShopItems(state);
      pushEvent(state, 'reroll', { cost: state.rerollCost, free: false, freeRerollsLeft: 0 });
      return state;
    }

    if (action.type === 'leaveShop') {
      state.freeRerolls = 0;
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
      let openedPackId = null;
      let rewardKind = 'money';
      let deltaMoney = 0;
      let deferredMoney = 0;
      let freeRerollsGranted = 0;
      let tempHandSizeGranted = 0;
      let rewardJoker = null;
      let jokerSlotFull = false;
      const upgrades = [];
      let rewardPack = null;

      if (tag.id === 'orbital_hand') {
        rewardKind = 'planets';
        const unlocked = getUnlockedHandDefs(state);
        const targetId = (tag.targetHandId && unlocked.some(h => h.id === tag.targetHandId))
          ? tag.targetHandId
          : (unlocked[randInt(state, unlocked.length)] || HAND_DEFS[HAND_DEFS.length - 1]).id;
        upgrades.push(applyPlanetUpgrade(state, targetId, 'skip_tag', true, 2, false));
      } else if (tag.id === 'arcana_pack' || tag.id === 'celestial_pack') {
        rewardKind = 'pack';
        openedPackId = tag.id === 'arcana_pack' ? 'arcana' : 'celestial';
        const pDef = PACK_CATALOG.find(pk => pk.id === openedPackId) || PACK_CATALOG[1];
        rewardPack = {
          packId: pDef.id,
          kind: pDef.kind,
          tier: pDef.tier || 'normal',
          name: pDef.name,
          art: pDef.art,
          icon: pDef.icon,
          accent: pDef.accent,
          size: pDef.size,
          choose: pDef.choose,
        };
      } else if (tag.id === 'free_reroll') {
        rewardKind = 'free_reroll';
        freeRerollsGranted = 2;
        state.pendingFreeRerolls = (state.pendingFreeRerolls || 0) + freeRerollsGranted;
      } else if (tag.id === 'speed_money') {
        rewardKind = 'money';
        deltaMoney = 4 + (state.skipsCount || 0) * 3;
        state.money += deltaMoney;
      } else if (tag.id === 'juggle_tag') {
        rewardKind = 'juggle';
        tempHandSizeGranted = 2;
        state.tempHandSizeBonus = (state.tempHandSizeBonus || 0) + tempHandSizeGranted;
      } else if (tag.id === 'investment') {
        rewardKind = 'investment';
        deferredMoney = 18;
        state.pendingInvestmentBonus = (state.pendingInvestmentBonus || 0) + deferredMoney;
      } else if (tag.id === 'uncommon_joker') {
        rewardKind = 'joker';
        if (state.jokers.length < (state.maxJokers || config.maxJokers)) {
          const owned = new Set(state.jokers.map(j => j.id));
          const chosen = pickWeightedJokerDef(state, owned, true);
          const inst = makeJokerInstance(state, chosen.id, rollEdition(state));
          state.jokers.push(inst);
          rewardJoker = {
            uid: inst.uid,
            id: inst.id,
            name: inst.name,
            art: inst.art,
            rarity: inst.rarity,
            edition: inst.edition,
            badge: inst.badge,
            accent: inst.accent,
            desc: inst.desc,
          };
        } else {
          jokerSlotFull = true;
        }
      }

      state.skipsCount = (state.skipsCount || 0) + 1;
      state.blindIndex += 1;
      prepareBlindSelect(state);
      pushEvent(state, 'skip_blind', { tagId: tag.id, tag: tag.name });
      pushEvent(state, 'skip_reward', {
        tagId: tag.id,
        tagName: tag.name,
        tagIcon: tag.icon,
        tagColor: tag.color || '#fbbf24',
        tagDesc: tag.desc,
        rewardKind,
        deltaMoney,
        deferredMoney,
        pendingInvestmentBonus: state.pendingInvestmentBonus || 0,
        freeRerollsGranted,
        pendingFreeRerolls: state.pendingFreeRerolls || 0,
        tempHandSizeGranted,
        tempHandSizeBonus: state.tempHandSizeBonus || 0,
        skipsCount: state.skipsCount,
        moneyAfter: state.money,
        joker: rewardJoker,
        jokerSlotFull,
        upgrades,
        pack: rewardPack,
      });
      if (openedPackId) {
        openBoosterPack(state, openedPackId, 'blind_select');
      }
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

// Deterministic Run State Serialization for localStorage resume
export function serializeRunState(state) {
  if (!state || typeof state !== 'object') return null;
  return JSON.stringify({ version: SAVE_VERSION, state });
}

export function deserializeRunState(payload) {
  try {
    const parsed = typeof payload === 'string' ? JSON.parse(payload) : payload;
    if (!parsed || typeof parsed !== 'object') return null;
    const raw = (parsed.version === SAVE_VERSION && parsed.state && typeof parsed.state === 'object')
      ? parsed.state
      : (parsed.selfId && Array.isArray(parsed.masterDeck) ? parsed : null);
    if (!raw || !raw.selfId || !Array.isArray(raw.masterDeck) || !raw.players || !raw.players[raw.selfId]) {
      return null;
    }
    // Deep clone via JSON round-trip to avoid external mutation
    const s = JSON.parse(JSON.stringify(raw));

    // Sanitize & backfill required fields for safe recovery
    if (!STAKES[s.stake]) s.stake = 'white';
    s.playStyle = getPlayStyle(s.playStyle).id;
    if (!Number.isFinite(s.seed)) s.seed = DEFAULT_SEED;
    if (!Number.isFinite(s.initialSeed)) s.initialSeed = s.seed;
    if (typeof s.seedCode !== 'string' || !s.seedCode) s.seedCode = formatSeedCode(s.initialSeed);
    if (!Array.isArray(s.bossOrder) || s.bossOrder.length !== BOSS_DEFS.length) {
      s.bossOrder = buildBossOrder(s.initialSeed);
    }
    if (!Number.isFinite(s.serial)) s.serial = 1000;
    if (!Number.isFinite(s.ante)) s.ante = 1;
    if (!Number.isFinite(s.blindIndex)) s.blindIndex = 0;
    if (!Number.isFinite(s.maxJokers)) s.maxJokers = config.maxJokers;
    if (!Number.isFinite(s.maxConsumables)) s.maxConsumables = config.maxConsumables;
    if (!Number.isFinite(s.shopCardSlots)) s.shopCardSlots = config.shopCardSlots;
    if (!Number.isFinite(s.maxInterest)) s.maxInterest = config.maxInterest;
    if (!Number.isFinite(s.handSizeBonus)) s.handSizeBonus = 0;
    if (!Number.isFinite(s.tempHandSizeBonus)) s.tempHandSizeBonus = 0;
    if (!Number.isFinite(s.shopDiscount)) s.shopDiscount = 0;
    if (!Number.isFinite(s.rerollDiscount)) s.rerollDiscount = 0;
    if (!Number.isFinite(s.freeRerolls)) s.freeRerolls = 0;
    if (!Number.isFinite(s.pendingFreeRerolls)) s.pendingFreeRerolls = 0;
    if (!Number.isFinite(s.pendingInvestmentBonus)) s.pendingInvestmentBonus = 0;
    if (!Number.isFinite(s.skipsCount)) s.skipsCount = 0;
    if (!s.lastUsedConsumable || typeof s.lastUsedConsumable !== 'object') s.lastUsedConsumable = null;
    if (!s.skipTag || !SKIP_TAGS.some(t => t.id === s.skipTag.id)) {
      s.skipTag = { ...SKIP_TAGS[0], targetHandId: 'pair', targetHandName: '一对', desc: '跳过使【一对】升 +2 级' };
    }
    if (typeof s.grosMichelExtinct !== 'boolean') s.grosMichelExtinct = false;
    if (!Number.isFinite(s.handsPlayedThisBlind)) s.handsPlayedThisBlind = 0;
    if (!Array.isArray(s.consumables)) s.consumables = [];
    if (!Array.isArray(s.vouchersOwned)) s.vouchersOwned = [];
    if (!Array.isArray(s.shopItems)) s.shopItems = [];
    if (!Array.isArray(s.shopPacks)) s.shopPacks = [];
    if (!Array.isArray(s.unlockedSecretHands)) s.unlockedSecretHands = [];
    if (!Array.isArray(s.selectedUids)) s.selectedUids = [];
    if (!Array.isArray(s.jokers)) s.jokers = [];
    if (!Array.isArray(s.hand)) s.hand = [];
    if (!Array.isArray(s.drawPile)) s.drawPile = [];
    if (!Array.isArray(s.discardPile)) s.discardPile = [];
    if (!Array.isArray(s.events)) s.events = [];
    if (!s.handLevels || typeof s.handLevels !== 'object') s.handLevels = {};
    if (!s.handPlays || typeof s.handPlays !== 'object') s.handPlays = {};
    if (!s.roundHandPlays || typeof s.roundHandPlays !== 'object') s.roundHandPlays = {};
    for (const h of HAND_DEFS) {
      if (!Number.isFinite(s.handLevels[h.id])) s.handLevels[h.id] = 1;
      if (!Number.isFinite(s.handPlays[h.id])) s.handPlays[h.id] = 0;
    }
    const normCard = (c) => {
      if (c && typeof c === 'object') {
        if (c.enhancement === undefined) c.enhancement = null;
        if (c.seal === undefined) c.seal = null;
      }
    };
    s.masterDeck.forEach(normCard);
    s.hand.forEach(normCard);
    s.drawPile.forEach(normCard);
    s.discardPile.forEach(normCard);
    s.jokers.forEach((j) => {
      if (!j) return;
      if (j.id === 'yorick_discard' && !Number.isFinite(j.discardProgress)) {
        j.discardProgress = Number.isFinite(j.discardCounter) ? j.discardCounter : 0;
      }
      if (j.id === 'ice_cream' && !Number.isFinite(j.iceChips)) j.iceChips = 100;
      if (j.id === 'popcorn' && !Number.isFinite(j.popMult)) j.popMult = 20;
    });
    if (s.pack && Array.isArray(s.pack.hand)) s.pack.hand.forEach(normCard);
    if (s.screen === 'pack' && !s.pack) s.screen = 'shop';
    return s;
  } catch {
    return null;
  }
}

// Fast O(N) candidate generator for Strategic Balatro Pilot (runs < 5ms across all 8 Antes!)
function scoreSubsetExact(state, subset) {
  if (state.boss && state.boss.id === 'the_psychic' && subset.length !== 5) return -1;
  const res = computeHandScoring(state, subset, { live: false, recordSteps: false });
  return res.handScore;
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

  // 3. Rank groups (5-kind, 4-kind, Full House, 3-kind, Two Pair, Pair)
  const byRank = {};
  for (const c of hand) (byRank[c.rank] = byRank[c.rank] || []).push(c);
  const groups = Object.values(byRank).sort((a, b) => b.length - a.length || b[0].rank - a[0].rank);

  if (groups[0] && groups[0].length >= 5) candidates.push(groups[0].slice(0, 5));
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

  // If Blackboard is owned, also try playing red cards so remaining hand is all-black!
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
    blueprint: 98, cavendish: 96, card_sharp: 90, constellation: 88,
    stuntman: 85, blackboard: 84, flame_mult: 82, yorick_discard: 80,
    photograph: 78, hanging_chad: 78, gros_michel: 75, sock_and_buskin: 74,
    ice_cream: 71, popcorn: 71, green_joker: 70, dna_joker: 68, cosmic_chips: 66,
    half_joker: 66, baron_king: 65, mime_joker: 64, golden_bull: 60,
    golden_joker: 62, banner: 62, odd_todd: 61, even_steven: 61,
    abstract_joker: 60, hack_joker: 58, droll_flush: 56, scary_face: 54,
    jolly_pair: 52, egg_joker: 55, lusty_hearts: 50, wrath_spades: 50,
    greedy_diamonds: 50, glutton_clubs: 50, splash_joker: 46, classic_joker: 42,
  };
  return scores[defId] || 40;
}

function jokerLivePower(j, state) {
  const hasStuntman = (state.jokers || []).some(x => x.id === 'stuntman');
  const hasBigChips = hasStuntman || (state.jokers || []).some(x => x.id === 'cosmic_chips' || x.id === 'golden_bull');
  const edBonus = j.edition === 'polychrome' ? 24 : j.edition === 'holo' ? 20 : j.edition === 'foil' ? (hasBigChips ? 4 : 14) : 0;
  let base = jokerPowerScore(j.id) + edBonus;
  const reliableFlat = new Set(['abstract_joker', 'green_joker', 'gros_michel', 'half_joker', 'popcorn', 'jolly_pair']);
  const flatMultCount = (state.jokers || []).filter(x => reliableFlat.has(x.id)).length;
  if (reliableFlat.has(j.id) && flatMultCount <= 1) {
    base += 22;
  }
  if (j.id === 'droll_flush' && hasStuntman) base -= 18;
  if (j.id === 'egg_joker') {
    if (state.ante >= 4 || (j.sellValue || 0) >= 12) return 15;
    return 48;
  }
  if (j.id === 'popcorn' && (j.popMult ?? 20) <= 8) return 32;
  if (j.id === 'ice_cream' && (j.iceChips ?? 100) <= 40) return 32;
  if (j.id === 'golden_joker' && state.ante >= 5) return 28;
  if (j.id === 'golden_bull' && state.money < 15) return 38;
  return base;
}

export function pilot(state) {
  if (state.result) return null;
  if (state.screen === 'cashout') return { type: 'cashOut' };

  if (state.screen === 'pack' && state.pack) {
    const avail = state.pack.items.filter(x => !x.picked);
    if (avail.length === 0) return { type: 'skipPack' };

    if (state.pack.kind === 'buffoon') {
      if (state.jokers.length >= (state.maxJokers || config.maxJokers)) return { type: 'skipPack' };
      const best = avail.slice().sort((a, b) => (jokerPowerScore(b.defId) + (b.edition ? 18 : 0)) - (jokerPowerScore(a.defId) + (a.edition ? 18 : 0)))[0];
      return { type: 'pickPackItem', uid: best.uid };
    }
    if (state.pack.kind === 'celestial') {
      const most = getMostPlayedHandId(state.handPlays);
      const preferred = avail.find(x => x.handId === most) || avail[0];
      return { type: 'pickPackItem', uid: preferred.uid };
    }
    if (state.pack.kind === 'standard') {
      const best = avail.slice().sort((a, b) => ((b.seal ? 20 : 0) + (b.enhancement ? 10 : 0) + b.rank) - ((a.seal ? 20 : 0) + (a.enhancement ? 10 : 0) + a.rank))[0];
      return { type: 'pickPackItem', uid: best.uid };
    }
    if (state.pack.kind === 'arcana') {
      const hermit = avail.find(x => x.tarotId === 'hermit');
      if (hermit && state.money >= 6) return { type: 'pickPackItem', uid: hermit.uid };
      const temp = avail.find(x => x.tarotId === 'temperance');
      const totalSell = (state.jokers || []).reduce((s, j) => s + (j.sellValue || 0), 0);
      if (temp && totalSell >= 6) return { type: 'pickPackItem', uid: temp.uid };
      const hand = state.pack.hand || [];
      if (hand.length >= 1) {
        const enh = avail.find(x => ['justice', 'chariot', 'empress', 'hierophant', 'magician', 'deja_vu', 'talisman', 'devil', 'strength'].includes(x.tarotId));
        if (enh) {
          const targets = hand.slice(0, Math.min(enh.maxTargets || 1, hand.length)).map(c => c.uid);
          return { type: 'pickPackItem', uid: enh.uid, targetUids: targets };
        }
      }
      return { type: 'skipPack' };
    }
    return { type: 'skipPack' };
  }

  if (state.screen === 'blind_select') {
    if (state.blindIndex < 2) {
      if (state.skipTag.id === 'investment' && state.ante <= 3) {
        return { type: 'skipBlind' };
      }
      if (state.skipTag.id === 'free_reroll' && state.ante >= 2 && state.ante <= 5) {
        return { type: 'skipBlind' };
      }
      if (state.skipTag.id === 'uncommon_joker' && state.jokers.length < (state.maxJokers || config.maxJokers) && state.ante >= 2 && state.ante <= 4) {
        return { type: 'skipBlind' };
      }
    }
    return { type: 'enterBlind' };
  }

  if (state.screen === 'shop') {
    // Use any planet or instant tarot sitting in consumable slots
    for (const c of (state.consumables || [])) {
      if (c.itemType === 'planet' || c.kind === 'money' || c.kind === 'temperance') {
        return { type: 'useConsumable', uid: c.uid };
      }
    }

    // Cash out ripe Egg Joker to fuel max interest / Ante 4+ engine building!
    const ripeEgg = state.jokers.find(j => j.id === 'egg_joker' && ((j.sellValue || 0) >= 13 || state.ante >= 5));
    if (ripeEgg) return { type: 'sellJoker', uid: ripeEgg.uid };

    for (let i = 0; i < state.jokers.length - 1; i++) {
      if (jokerOrderWeight(state.jokers[i]) > jokerOrderWeight(state.jokers[i + 1])) {
        return { type: 'moveJoker', uid: state.jokers[i].uid, dir: 1 };
      }
    }

    const availJokers = state.shopItems
      .filter(i => !i.sold && i.itemType === 'joker')
      .sort((a, b) => (jokerPowerScore(b.defId) + (b.edition ? 18 : 0)) - (jokerPowerScore(a.defId) + (a.edition ? 18 : 0)));

    for (const jItem of availJokers) {
      const pwr = jokerPowerScore(jItem.defId) + (jItem.edition ? 18 : 0);
      if (state.jokers.length < (state.maxJokers || config.maxJokers)) {
        if (state.money >= jItem.cost && (state.jokers.length < 3 || pwr >= 56)) {
          return { type: 'buyShop', uid: jItem.uid };
        }
      } else {
        const weakest = state.jokers.slice().sort((a, b) => jokerLivePower(a, state) - jokerLivePower(b, state))[0];
        if (weakest && pwr >= jokerLivePower(weakest, state) + 12 && state.money + weakest.sellValue >= jItem.cost) {
          return { type: 'sellJoker', uid: weakest.uid };
        }
      }
    }

    const interestFloor = (state.ante >= 2 && state.ante <= 6 && state.jokers.length >= 2) ? 20 : 0;
    const reserve = state.money >= interestFloor ? interestFloor : 0;

    // Buy high-value vouchers if flush with cash
    if (state.shopVoucher && !state.shopVoucher.sold && state.money - state.shopVoucher.cost >= Math.max(reserve - 5, 4)) {
      if (['grabber', 'overstock', 'clearance_sale', 'paint_brush', 'wasteful', 'seed_money', 'reroll_surplus'].includes(state.shopVoucher.voucherId)) {
        return { type: 'buyVoucher' };
      }
    }

    const planet = state.shopItems.find(i => !i.sold && i.itemType === 'planet' && state.money - i.cost >= reserve);
    if (planet) return { type: 'buyShop', uid: planet.uid };

    const tarot = state.shopItems.find(i => !i.sold && i.itemType === 'tarot' && state.money >= i.cost && (
      i.tarotId === 'hermit' ? state.money >= 8
        : i.tarotId === 'temperance' ? (state.jokers || []).reduce((s, j) => s + (j.sellValue || 0), 0) >= 8
        : (state.consumables.length < state.maxConsumables && ['justice', 'chariot', 'empress', 'hierophant', 'magician', 'deja_vu', 'talisman'].includes(i.tarotId) && state.money - i.cost >= reserve)
    ));
    if (tarot) return { type: 'buyShop', uid: tarot.uid };

    // Buy Buffoon, Celestial, or Arcana booster packs when helpful
    if (state.jokers.length < (state.maxJokers || config.maxJokers)) {
      const buffPack = (state.shopPacks || []).find(p => !p.sold && p.kind === 'buffoon' && state.money >= p.cost);
      if (buffPack) return { type: 'buyPack', uid: buffPack.uid };
    }
    const celPack = (state.shopPacks || []).find(p => !p.sold && p.kind === 'celestial' && state.money - p.cost >= reserve);
    if (celPack) return { type: 'buyPack', uid: celPack.uid };
    const arcPack = (state.shopPacks || []).find(p => !p.sold && p.kind === 'arcana' && state.money - p.cost >= reserve);
    if (arcPack) return { type: 'buyPack', uid: arcPack.uid };

    const xMultCount = state.jokers.filter(j => j.tier === 'xmult' || j.id === 'blueprint' || j.id === 'photograph').length;
    if (
      (state.freeRerolls || 0) > 0
      || (state.money - state.rerollCost >= 25 && state.rerollCost <= 8)
      || (state.ante >= 3 && xMultCount < 2 && state.money >= state.rerollCost + 6 && state.rerollCost <= 8)
    ) {
      return { type: 'reroll' };
    }

    return { type: 'leaveShop' };
  }

  if (state.hand.length === 0) return null;

  // Use held consumables during blind
  if ((state.consumables || []).length > 0) {
    for (const c of state.consumables) {
      if (c.itemType === 'planet' || c.kind === 'money') {
        return { type: 'useConsumable', uid: c.uid };
      }
      if (['enhance', 'seal', 'strength'].includes(c.kind) && state.hand.length >= (c.minTargets || 1)) {
        const sorted = state.hand.slice().sort((a, b) => b.rank - a.rank);
        const targets = sorted.slice(0, Math.min(c.maxTargets || 1, sorted.length)).map(x => x.uid);
        if (canUseConsumable(state, c.uid, targets).usable) {
          return { type: 'useConsumable', uid: c.uid, targetUids: targets };
        }
      }
    }
  }

  const { bestUids, bestScore } = chooseBestSubset(state);
  const remainingTarget = state.blindTarget - state.roundScore;

  const hasGreen = state.jokers.some(j => j.id === 'green_joker' && !j.disabled);
  const perHandNeed = remainingTarget / Math.max(1, state.handsLeft);

  const shouldDiscard = state.discardsLeft > 0 && !hasGreen && (
    bestScore < perHandNeed * 0.78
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
    playStyle: state.playStyle,
    screen: state.screen,
    ante: state.ante,
    blindIndex: state.blindIndex,
    roundScore: state.roundScore,
    blindTarget: state.blindTarget,
    money: state.money,
    jokers: state.jokers.length,
    consumables: (state.consumables || []).length,
    vouchers: (state.vouchersOwned || []).length,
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

  const enhancementsTotal = { bonus: 0, mult: 0, glass: 0, steel: 0, gold: 0, lucky: 0 };
  const enhancementsRemaining = { bonus: 0, mult: 0, glass: 0, steel: 0, gold: 0, lucky: 0 };
  const sealsTotal = { red: 0, blue: 0, gold: 0, purple: 0 };
  const sealsRemaining = { red: 0, blue: 0, gold: 0, purple: 0 };

  let remaining = 0;
  let inHand = 0;
  let discarded = 0;
  let enhancedTotal = 0;
  let enhancedRemaining = 0;
  let sealedTotal = 0;
  let sealedRemaining = 0;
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
    const seal = liveCard.seal || null;
    const debuffed = inBlind ? isCardDebuffed(state, liveCard) : false;

    const entry = {
      uid: liveCard.uid,
      suit,
      suitKey,
      rank,
      enhancement,
      seal,
      zone,
      debuffed,
    };

    cards.push(entry);
    if (suits[suitKey] !== undefined) suits[suitKey] += 1;

    if (enhancement) {
      enhancedTotal += 1;
      if (enhancementsTotal[enhancement] !== undefined) enhancementsTotal[enhancement] += 1;
    }
    if (seal) {
      sealedTotal += 1;
      if (sealsTotal[seal] !== undefined) sealsTotal[seal] += 1;
    }

    if (zone === 'draw') {
      remaining += 1;
      if (suitRemaining[suitKey] !== undefined) suitRemaining[suitKey] += 1;
      if (rankRemaining[rank] !== undefined) rankRemaining[rank] += 1;
      if (enhancement) {
        enhancedRemaining += 1;
        if (enhancementsRemaining[enhancement] !== undefined) enhancementsRemaining[enhancement] += 1;
      }
      if (seal) {
        sealedRemaining += 1;
        if (sealsRemaining[seal] !== undefined) sealsRemaining[seal] += 1;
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
          || ((b.seal ? 1 : 0) - (a.seal ? 1 : 0))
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
    sealedTotal,
    sealedRemaining,
    sealsTotal,
    sealsRemaining,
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
    projectedMoney: 0,
    isEstimate: false,
    wipesMoney: false,
    styleLabel: '',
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

  const sim = computeHandScoring(state, playedCards);
  const { evalResult } = sim;
  if (sim.invalidPsychic) {
    return {
      ...emptyPreview('通灵盲注：必须恰好打出 5 张牌！'),
      handKey: evalResult.id,
      handName: evalResult.en,
      handNameZh: evalResult.name,
      level: evalResult.level,
      scoringUids: evalResult.scoringUids,
    };
  }

  const isFlint = Boolean(state.boss && state.boss.id === 'the_flint');
  const baseChips = isFlint ? Math.max(1, Math.floor(evalResult.baseChips / 2)) : evalResult.baseChips;
  const baseMult = isFlint ? Math.max(1, Math.floor(evalResult.baseMult / 2)) : evalResult.baseMult;

  const projectedScore = sim.handScore;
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
    projectedChips: sim.chips,
    projectedMult: sim.mult,
    projectedScore,
    projectedMoney: sim.earnedMoney,
    isEstimate: evalResult.scoringCards.some(card => card.enhancement === 'lucky' && !isCardDebuffed(state, card)),
    wipesMoney: sim.wipesMoney,
    styleLabel: sim.styleLabel,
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
  const mk = (r, s, uid, enhancement = null, seal = null) => ({ rank: r, suit: s, uid, enhancement, seal });

  // 1. Core + Secret Poker Hand Evaluation
  const sf = evaluatePokerHand([mk(10, 'hearts', 1), mk(11, 'hearts', 2), mk(12, 'hearts', 3), mk(13, 'hearts', 4), mk(14, 'hearts', 5)], lv);
  const wheel = evaluatePokerHand([mk(14, 'spades', 1), mk(2, 'hearts', 2), mk(3, 'clubs', 3), mk(4, 'diamonds', 4), mk(5, 'spades', 5)], lv);
  const fh = evaluatePokerHand([mk(9, 'spades', 1), mk(9, 'hearts', 2), mk(9, 'clubs', 3), mk(4, 'diamonds', 4), mk(4, 'spades', 5)], lv);
  const pair = evaluatePokerHand([mk(14, 'spades', 1), mk(14, 'hearts', 2), mk(7, 'clubs', 3), mk(3, 'diamonds', 4)], lv, false);
  const fiveK = evaluatePokerHand([mk(14, 'spades', 1), mk(14, 'hearts', 2), mk(14, 'clubs', 3), mk(14, 'diamonds', 4), mk(14, 'spades', 5)], lv);
  const fHouse = evaluatePokerHand([mk(13, 'hearts', 1), mk(13, 'hearts', 2), mk(13, 'hearts', 3), mk(10, 'hearts', 4), mk(10, 'hearts', 5)], lv);
  const fFive = evaluatePokerHand([mk(14, 'hearts', 1), mk(14, 'hearts', 2), mk(14, 'hearts', 3), mk(14, 'hearts', 4), mk(14, 'hearts', 5)], lv);
  const pokerHands = sf.id === 'straight_flush'
    && wheel.id === 'straight'
    && fh.id === 'full_house'
    && fiveK.id === 'five_kind'
    && fHouse.id === 'flush_house'
    && fFive.id === 'flush_five'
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
    && s1.maxConsumables === 2
    && getUnlockedHandDefs(s1).length === 9
    && sGold.discardsLeft === 2
    && sGold.blindReward === 0;
  const stakeScaling = getBlindTarget(8, 2, null, 'white') === 100000
    && getBlindTarget(8, 2, null, 'green') === 200000
    && getBlindTarget(8, 2, null, 'gold') === 400000
    && getBlindTarget(5, 2, getBossForAnte(5), 'white') === 44000;

  // Styles share the same shuffle. Check edge cases where the visible
  // selection, scoring cards, and cards allowed by the boss differ.
  const finesse = setup(null, ['p'], { playStyle: 'finesse', stake: 'gold' });
  const chorus = setup(null, ['p'], { playStyle: 'chorus' });
  const venture = setup(null, ['p'], { playStyle: 'venture' });
  const sameDeal = [finesse, chorus, venture].every(run => run.hand.every((card, i) => card.uid === s1.hand[i].uid));
  finesse.hand = fh.scoringCards;
  finesse.ante = 3;
  const shortHand = getHandPreview(finesse, [1, 2]);
  const extraCards = getHandPreview(finesse, [1, 2, 3, 4]);
  finesse.boss = { id: 'the_psychic' };
  const blockedHand = getHandPreview(finesse, [1, 2]);
  chorus.hand = fh.scoringCards;
  chorus.selectedUids = fh.scoringUids;
  chorus.boss = { id: 'the_club' };
  const blockedChorus = getHandPreview(chorus);
  chorus.boss = null;
  const fullChorus = getHandPreview(chorus);
  applyAction(chorus, 'p', { type: 'play' });
  const styleScoring = sameDeal && finesse.discardsLeft === 1
    && shortHand.projectedChips === 10 + 9 + 9 + 16 && !extraCards.styleLabel
    && !blockedHand.valid && !blockedHand.styleLabel
    && chorus.money === 2 && !blockedChorus.styleLabel && fullChorus.projectedMult === 6
    && fullChorus.projectedScore === chorus.lastBreakdown.handScore
    && chorus.lastBreakdown.steps.some(step => step.kind === 'style' && step.deltaText === fullChorus.styleLabel);

  enterShop(venture);
  const restoredVenture = deserializeRunState(serializeRunState(venture));
  restoredVenture.shopVoucher = { voucherId: 'grabber', cost: 5, sold: false };
  applyAction(restoredVenture, 'p', { type: 'buyVoucher' });
  const replay = applyAction(restoredVenture, 'p', { type: 'restart' });
  const switched = applyAction(replay, 'p', { type: 'newRun', playStyle: 'classic' });
  const oldSave = JSON.parse(serializeRunState(s1));
  delete oldSave.state.playStyle;
  const stylePersistence = venture.money === 8 && venture.rerollCost === 4
    && restoredVenture.startingHands === 5 && replay.handsLeft === 4
    && replay.playStyle === 'venture' && replay.blindTarget === 336
    && switched.blindTarget === 300 && switched.money === 4 && switched.rerollCost === 5
    && deserializeRunState(oldSave)?.playStyle === 'classic';

  // 3. getDeckSnapshot (with seals)
  const snap0 = getDeckSnapshot(s1);
  const suitRemSum = snap0.suitRemaining.S + snap0.suitRemaining.H + snap0.suitRemaining.D + snap0.suitRemaining.C;
  const rankRemSum = DESC_RANKS.reduce((acc, r) => acc + snap0.rankRemaining[r], 0);
  const faceSum = snap0.faceRemaining.A + snap0.faceRemaining.K + snap0.faceRemaining.Q + snap0.faceRemaining.J;
  const expectedFaceRem = snap0.rankRemaining[14] + snap0.rankRemaining[13] + snap0.rankRemaining[12] + snap0.rankRemaining[11];
  const deckSnapshot = snap0.total === 52
    && snap0.remaining === 44
    && snap0.inHand === 8
    && snap0.discarded === 0
    && suitRemSum === 44
    && rankRemSum === 44
    && faceSum === expectedFaceRem
    && snap0.sealedTotal === 0
    && snap0.sealsTotal.red === 0;

  // 4. getHandPreview parity with Seals, Retriggers & Blueprint
  const sPrev = setup({ tick: 0 }, ['player-1'], { stake: 'white' });
  sPrev.jokers.push(
    makeJokerInstance(sPrev, 'hanging_chad', null),
    makeJokerInstance(sPrev, 'photograph', null),
    makeJokerInstance(sPrev, 'baron_king', null),
    makeJokerInstance(sPrev, 'blueprint', null),
    makeJokerInstance(sPrev, 'cavendish', 'polychrome')
  );
  sPrev.hand = [
    mk(13, 'spades', 901, 'bonus', 'red'),
    mk(13, 'hearts', 902, 'glass', 'gold'),
    mk(13, 'diamonds', 903, 'steel', 'red'),
    mk(7, 'clubs', 904, null, null),
  ];
  const seedBefore = sPrev.seed;
  const moneyBefore = sPrev.money;
  const prev = getHandPreview(sPrev, [901, 902]);
  const noSideEffects = sPrev.seed === seedBefore && sPrev.money === moneyBefore;
  applyAction(sPrev, 'player-1', { type: 'setSelection', uids: [901, 902] }, { tick: 1 });
  applyAction(sPrev, 'player-1', { type: 'play' }, { tick: 2 });
  const bd = sPrev.lastBreakdown;
  const hasRetriggerStep = bd.steps.some(st => st.kind === 'retrigger');
  const hasGoldSealStep = bd.steps.some(st => st.kind === 'card_gold_seal' && st.deltaMoney === 3);
  const handPreview = prev.valid
    && prev.projectedChips === bd.chips
    && prev.projectedMult === bd.mult
    && prev.projectedScore === bd.handScore
    && prev.projectedMoney === 3
    && sPrev.money === moneyBefore + 3
    && noSideEffects
    && hasRetriggerStep
    && hasGoldSealStep;

  // 5. Consumables + Deck Fixing Tarots (Death, Hanged Man, Strength, Suit, Seals)
  const sTar = setup({ tick: 0 }, ['player-1'], { stake: 'white' });
  sTar.hand = [
    mk(10, 'clubs', 5001, null, null),
    mk(13, 'hearts', 5002, 'glass', 'red'),
    mk(14, 'spades', 5003, null, null),
    mk(5, 'diamonds', 5004, null, null),
  ];
  sTar.masterDeck = sTar.hand.map(c => ({ ...c }));
  const deathItem = makeTarotConsumable(sTar, 'death');
  const strengthItem = makeTarotConsumable(sTar, 'strength');
  sTar.consumables.push(deathItem, strengthItem);
  applyAction(sTar, 'player-1', { type: 'useConsumable', uid: deathItem.uid, targetUids: [5002, 5001] }, { tick: 1 });
  // Left card (index 0, uid 5001) becomes right card (index 1, uid 5002: K hearts glass red)!
  const c5001 = sTar.hand.find(c => c.uid === 5001);
  const m5001 = sTar.masterDeck.find(c => c.uid === 5001);
  const deathOk = c5001 && c5001.rank === 13 && c5001.suit === 'hearts' && c5001.enhancement === 'glass' && c5001.seal === 'red'
    && m5001 && m5001.rank === 13 && m5001.seal === 'red';
  // Strength: A(14)->2 and K(13)->A(14)
  applyAction(sTar, 'player-1', { type: 'useConsumable', uid: strengthItem.uid, targetUids: [5003, 5002] }, { tick: 2 });
  const strengthOk = sTar.hand.find(c => c.uid === 5003)?.rank === 2 && sTar.hand.find(c => c.uid === 5002)?.rank === 14;
  // Hanged Man destroys 5004
  const hmItem = makeTarotConsumable(sTar, 'hanged_man');
  sTar.consumables.push(hmItem);
  applyAction(sTar, 'player-1', { type: 'useConsumable', uid: hmItem.uid, targetUids: [5004] }, { tick: 3 });
  const hangedOk = !sTar.hand.some(c => c.uid === 5004) && !sTar.masterDeck.some(c => c.uid === 5004);
  // Purple seal on discard + Blue seal on win
  const sSeal = setup({ tick: 0 }, ['player-1'], { stake: 'white' });
  sSeal.hand = [
    mk(14, 'spades', 6001, null, 'purple'),
    mk(14, 'hearts', 6002, 'glass', null),
    mk(14, 'clubs', 6003, 'glass', null),
    mk(14, 'diamonds', 6004, 'glass', null),
    mk(14, 'spades', 6005, 'glass', null),
    mk(2, 'hearts', 6006, null, 'blue'),
  ];
  sSeal.masterDeck = sSeal.hand.map(c => ({ ...c }));
  applyAction(sSeal, 'player-1', { type: 'setSelection', uids: [6001] }, { tick: 1 });
  applyAction(sSeal, 'player-1', { type: 'discard' }, { tick: 2 });
  const purpleOk = sSeal.consumables.length === 1 && sSeal.consumables[0].itemType === 'tarot';
  // Play 5-of-a-kind to win blind & unlock secret hand + trigger blue seal
  applyAction(sSeal, 'player-1', { type: 'setSelection', uids: [6002, 6003, 6004, 6005, sSeal.hand.find(c => c.uid !== 6006 && ![6002, 6003, 6004, 6005].includes(c.uid))?.uid].filter(Boolean) }, { tick: 3 });
  // Ensure we play 5 aces by setting hand explicitly for five_kind test
  sSeal.hand = [
    mk(14, 'hearts', 6002, 'glass', null),
    mk(14, 'clubs', 6003, 'glass', null),
    mk(14, 'diamonds', 6004, 'glass', null),
    mk(14, 'spades', 6005, 'glass', null),
    mk(14, 'hearts', 6007, 'glass', null),
    mk(2, 'hearts', 6006, null, 'blue'),
  ];
  applyAction(sSeal, 'player-1', { type: 'setSelection', uids: [6002, 6003, 6004, 6005, 6007] }, { tick: 4 });
  applyAction(sSeal, 'player-1', { type: 'play' }, { tick: 5 });
  const secretUnlockedOk = sSeal.unlockedSecretHands.includes('five_kind');
  const blueSealOk = sSeal.consumables.length === 2 && sSeal.consumables[1].itemType === 'planet' && sSeal.consumables[1].handId === 'five_kind';
  const consumablesAndSeals = deathOk && strengthOk && hangedOk && purpleOk && secretUnlockedOk && blueSealOk;

  // 6. Booster Packs & Vouchers
  const sShop = setup({ tick: 0 }, ['player-1'], { stake: 'white' });
  sShop.money = 50;
  enterShop(sShop);
  const hasPacksAndVoucher = sShop.shopPacks.length === 2 && Boolean(sShop.shopVoucher);
  applyAction(sShop, 'player-1', { type: 'buyVoucher' }, { tick: 1 });
  const voucherBought = sShop.vouchersOwned.length === 1 && sShop.shopVoucher.sold;
  const firstPack = sShop.shopPacks[0];
  applyAction(sShop, 'player-1', { type: 'buyPack', uid: firstPack.uid }, { tick: 2 });
  const enteredPack = sShop.screen === 'pack' && Boolean(sShop.pack);
  applyAction(sShop, 'player-1', { type: 'skipPack' }, { tick: 3 });
  const exitedPack = sShop.screen === 'shop' && sShop.pack === null;
  const packsAndVouchers = hasPacksAndVoucher && voucherBought && enteredPack && exitedPack;

  // 7. Deterministic Serialization Round-Trip
  const sSer = setup({ tick: 0 }, ['player-1'], { stake: 'green' });
  sSer.jokers.push(makeJokerInstance(sSer, 'yorick_discard', 'holo'));
  sSer.consumables.push(makeTarotConsumable(sSer, 'hermit'));
  const saved = serializeRunState(sSer);
  const restored = deserializeRunState(saved);
  const serOk = Boolean(restored)
    && restored.stake === 'green'
    && restored.seed === sSer.seed
    && restored.jokers.length === 1
    && restored.consumables.length === 1
    && serializeRunState(applyAction(sSer, 'player-1', { type: 'useConsumable', uid: sSer.consumables[0].uid }, { tick: 1 }))
      === serializeRunState(applyAction(restored, 'player-1', { type: 'useConsumable', uid: restored.consumables[0].uid }, { tick: 1 }));

  // 8. reorderHand & reorderJoker
  const sRe = setup({ tick: 0 }, ['player-1'], { stake: 'white' });
  const u0 = sRe.hand[0].uid;
  const u1 = sRe.hand[1].uid;
  applyAction(sRe, 'player-1', { type: 'reorderHand', uid: u0, toIndex: 2 }, { tick: 1 });
  const reorderHand = sRe.sortMode === 'custom' && sRe.hand[0].uid === u1 && sRe.hand[2].uid === u0;

  const sJk = setup({ tick: 0 }, ['player-1'], { stake: 'white' });
  const jA = makeJokerInstance(sJk, 'classic_joker', null);
  const jB = makeJokerInstance(sJk, 'cavendish', null);
  sJk.jokers.push(jA, jB);
  applyAction(sJk, 'player-1', { type: 'reorderJoker', uid: jA.uid, toIndex: 99 }, { tick: 1 });
  const reorderJoker = sJk.jokers[0].uid === jB.uid && sJk.jokers[1].uid === jA.uid;

  // Check existing shop/reward tests still align with 2-slot mixed shop
  const sEv = setup({ tick: 0 }, ['player-1'], { stake: 'white' });
  sEv.money = 50;
  enterShop(sEv);
  // Ensure a shop planet item is present for deterministic shop-planet event test
  let shopPlanet = sEv.shopItems.find(it => it.itemType === 'planet');
  if (!shopPlanet) {
    shopPlanet = createShopPlanetItem(sEv, new Set());
    sEv.shopItems.push(shopPlanet);
  }
  applyAction(sEv, 'player-1', { type: 'buyShop', uid: shopPlanet.uid }, { tick: 1 });
  const evShopLvl = sEv.events.find(e => e.type === 'hand_level_up' && e.source === 'planet_shop');
  const shopLvlOk = Boolean(
    evShopLvl
    && evShopLvl.kind === 'hand_level_up'
    && evShopLvl.handId === shopPlanet.handId
    && evShopLvl.fromLevel === 1
    && evShopLvl.toLevel === 2
    && evShopLvl.toChips - evShopLvl.fromChips === evShopLvl.deltaChips
    && evShopLvl.toMult - evShopLvl.fromMult === evShopLvl.deltaMult
    && Boolean(evShopLvl.planetName)
    && Boolean(evShopLvl.planetColor)
  );
  // Consumable planet upgrade
  const pCons = makePlanetConsumable(sEv, 'flush');
  sEv.consumables.push(pCons);
  applyAction(sEv, 'player-1', { type: 'useConsumable', uid: pCons.uid }, { tick: 2 });
  const evConsLvl = sEv.events.find(e => e.type === 'hand_level_up' && e.source === 'consumable' && e.handId === 'flush');
  // Celestial pack planet upgrade
  openBoosterPack(sEv, 'celestial', 'shop');
  const packPl = sEv.pack.items[0];
  applyAction(sEv, 'player-1', { type: 'pickPackItem', uid: packPl.uid }, { tick: 3 });
  const evPackLvl = sEv.events.find(e => e.type === 'hand_level_up' && e.source === 'celestial_pack' && e.handId === packPl.handId);

  // Skip reward events for all 8 SKIP_TAGS
  let allSkipRewardsOk = true;
  for (const tag of SKIP_TAGS) {
    const ss = setup({ tick: 0 }, ['player-1'], { stake: 'white' });
    ss.money = 18;
    ss.screen = 'blind_select';
    ss.blindIndex = 0;
    ss.skipTag = tag.id === 'orbital_hand'
      ? { ...tag, targetHandId: 'straight', targetHandName: '顺子', desc: '跳过使【顺子】升 +2 级' }
      : { ...tag };
    applyAction(ss, 'player-1', { type: 'skipBlind' }, { tick: 1 });
    const sr = ss.events.find(e => e.type === 'skip_reward' && e.tagId === tag.id);
    if (!sr || sr.tagName !== tag.name || sr.tagIcon !== tag.icon) { allSkipRewardsOk = false; break; }
    if (tag.id === 'orbital_hand' && (sr.rewardKind !== 'planets' || sr.upgrades.length !== 1 || sr.upgrades[0].handId !== 'straight' || sr.upgrades[0].deltaLevels !== 2 || ss.handLevels.straight !== 3 || ss.events.filter(e => e.type === 'hand_level_up' && e.source === 'skip_tag').length !== 1)) allSkipRewardsOk = false;
    if (tag.id === 'arcana_pack' && (sr.rewardKind !== 'pack' || !sr.pack || sr.pack.packId !== 'arcana' || sr.pack.choose !== 1 || ss.screen !== 'pack')) allSkipRewardsOk = false;
    if (tag.id === 'celestial_pack' && (sr.rewardKind !== 'pack' || !sr.pack || sr.pack.packId !== 'celestial' || sr.pack.choose !== 1 || ss.screen !== 'pack')) allSkipRewardsOk = false;
    if (tag.id === 'free_reroll' && (sr.rewardKind !== 'free_reroll' || sr.freeRerollsGranted !== 2 || ss.pendingFreeRerolls !== 2)) allSkipRewardsOk = false;
    if (tag.id === 'speed_money' && (sr.rewardKind !== 'money' || sr.deltaMoney !== 4 || ss.skipsCount !== 1)) allSkipRewardsOk = false;
    if (tag.id === 'juggle_tag' && (sr.rewardKind !== 'juggle' || sr.tempHandSizeGranted !== 2 || ss.tempHandSizeBonus !== 2)) allSkipRewardsOk = false;
    if (tag.id === 'investment' && (sr.rewardKind !== 'investment' || sr.deltaMoney !== 0 || sr.deferredMoney !== 18 || ss.pendingInvestmentBonus !== 18)) allSkipRewardsOk = false;
    if (tag.id === 'uncommon_joker' && (sr.rewardKind !== 'joker' || !sr.joker || !sr.joker.art || sr.joker.rarity === '稀有')) allSkipRewardsOk = false;
  }
  const rewardEvents = shopLvlOk && Boolean(evConsLvl) && Boolean(evPackLvl) && allSkipRewardsOk;

  // 10. Seed Randomization, Seed Code Reproducibility & Boss Order
  const sDef = setup({ tick: 0 }, ['player-1'], { stake: 'white' });
  const sA = setup({ tick: 0 }, ['player-1'], { stake: 'white', seed: 'K7X4M9P2' });
  const sA2 = setup({ tick: 0 }, ['player-1'], { stake: 'white', seed: 'k7x4m9p2' });
  const sB = setup({ tick: 0 }, ['player-1'], { stake: 'white', seed: 987654321 });
  const sC = applyAction(sB, 'player-1', { type: 'restart' }, { tick: 1 });
  const sD = applyAction(sC, 'player-1', { type: 'newRun', stake: 'green', seed: 'W3N8R5T6' }, { tick: 2 });
  const handSig = (st) => st.hand.map(c => `${c.rank}${c.suit[0]}`).join(',');
  const serSeeded = deserializeRunState(serializeRunState(sA));
  const seedIsolation = sDef.initialSeed === DEFAULT_SEED
    && sDef.bossOrder[4] === 'the_wall'
    && sA.seedCode === 'K7X4M9P2'
    && handSig(sA) === handSig(sA2)
    && sA.bossOrder[7] === 'crimson_heart'
    && handSig(sA) !== handSig(sB)
    && handSig(sB) !== handSig(sC)
    && handSig(sC) !== handSig(sD)
    && sD.stake === 'green'
    && sD.seedCode === 'W3N8R5T6'
    && Boolean(serSeeded)
    && serSeeded.initialSeed === sA.initialSeed
    && serSeeded.seedCode === 'K7X4M9P2';

  // 11. Boss minAnte enforcement across 50 random seeds
  let bossMinAnte = true;
  for (let i = 0; i < 50; i++) {
    const sb = setup({ tick: 0 }, ['player-1'], { stake: 'white', seed: (0x2468ace1 + i * 2654435761) >>> 0 });
    if (sb.bossOrder.length !== 8 || sb.bossOrder[7] !== 'crimson_heart') { bossMinAnte = false; break; }
    if (new Set(sb.bossOrder).size !== 8) { bossMinAnte = false; break; }
    for (let ante = 1; ante <= 8; ante++) {
      const b = getBossForAnte(ante, sb);
      if (!b || (b.minAnte || 1) > ante) { bossMinAnte = false; break; }
    }
    if (!bossMinAnte) break;
  }

  // 12. Selected-card reorder, swapHandCards, shiftSelectedHand in both blind & pack + Death visual order
  const sOrd = setup({ tick: 0 }, ['player-1'], { stake: 'white' });
  const c0 = sOrd.hand[0].uid;
  const c1 = sOrd.hand[1].uid;
  const c2 = sOrd.hand[2].uid;
  applyAction(sOrd, 'player-1', { type: 'setSelection', uids: [c0, c2] }, { tick: 1 });
  applyAction(sOrd, 'player-1', { type: 'swapHandCards' }, { tick: 2 });
  const blindSwapOk = sOrd.sortMode === 'custom'
    && sOrd.hand[0].uid === c2 && sOrd.hand[2].uid === c0
    && sOrd.selectedUids.includes(c0) && sOrd.selectedUids.includes(c2);
  applyAction(sOrd, 'player-1', { type: 'shiftSelectedHand', dir: 1 }, { tick: 3 });
  const blindShiftOk = sOrd.hand[1].uid === c2 && sOrd.hand[3].uid === c0
    && sOrd.selectedUids.length === 2;
  // Open Arcana pack with Death tarot and swap selected cards before casting Death
  openBoosterPack(sOrd, 'arcana', 'shop');
  const pkLeft = { rank: 3, suit: 'clubs', uid: 7701, enhancement: null, seal: null };
  const pkRight = { rank: 14, suit: 'hearts', uid: 7702, enhancement: 'glass', seal: 'red' };
  sOrd.masterDeck.push({ ...pkLeft }, { ...pkRight });
  sOrd.pack.hand = [pkLeft, pkRight, ...sOrd.pack.hand.slice(0, 2)];
  sOrd.pack.items[0] = {
    uid: 7799, itemType: 'tarot', tarotId: 'death', kind: 'death',
    minTargets: 2, maxTargets: 2, name: '死神', rarity: '塔罗', icon: '💀', badge: '💀', accent: '#e11d48', desc: '', picked: false,
  };
  applyAction(sOrd, 'player-1', { type: 'setSelection', uids: [7701, 7702] }, { tick: 4 });
  // Swap so 7702 (A hearts glass red) is now LEFT and 7701 (3 clubs) is RIGHT!
  applyAction(sOrd, 'player-1', { type: 'swapHandCards', uidA: 7701, uidB: 7702 }, { tick: 5 });
  const packSwapped = sOrd.pack.hand[0].uid === 7702 && sOrd.pack.hand[1].uid === 7701 && sOrd.selectedUids.length === 2;
  // Also test reorderHand by fromIndex/toIndex back so 7701 is left and 7702 is right, then cast Death!
  applyAction(sOrd, 'player-1', { type: 'reorderHand', fromIndex: 1, toIndex: 0 }, { tick: 6 });
  const packReordered = sOrd.pack.hand[0].uid === 7701 && sOrd.pack.hand[1].uid === 7702 && sOrd.selectedUids.length === 2;
  applyAction(sOrd, 'player-1', { type: 'pickPackItem', uid: 7799 }, { tick: 7 });
  const m7701 = sOrd.masterDeck.find(m => m.uid === 7701);
  const packDeathSynced = Boolean(m7701 && m7701.rank === 14 && m7701.suit === 'hearts' && m7701.enhancement === 'glass' && m7701.seal === 'red');
  const packAndSelectedReorder = blindSwapOk && blindShiftOk && packSwapped && packReordered && packDeathSynced;

  // 13. Authentic Balatro 1.0.1f Rules: 2-slot mixed shop, 4% edition pricing, Gros Michel -> Cavendish, Investment Boss payout, Acrobat last hand x3, Yorick 23 discards, Blackboard empty hand, Stuntman -2
  const sBal = setup({ tick: 0 }, ['player-1'], { stake: 'white', seed: 11223344 });
  sBal.money = 80;
  enterShop(sBal);
  const twoSlotMixedOk = sBal.shopItems.length === 2
    && sBal.shopItems.every(it => !(it.itemType === 'tarot' && it.spectral))
    && editionExtraCost('foil') === 2 && editionExtraCost('holo') === 3 && editionExtraCost('polychrome') === 5;
  // Cavendish locked until Gros Michel extinct
  const cavLocked = !isJokerEligibleForPool(sBal, JOKER_CATALOG.find(j => j.id === 'cavendish'))
    && isJokerEligibleForPool(sBal, JOKER_CATALOG.find(j => j.id === 'gros_michel'));
  // Trigger Gros Michel 1/6 extinction + Boss Investment Tag +$25 payout
  let grosExtinctOk = false;
  let invBossPaidOk = false;
  for (let attempt = 0; attempt < 30 && (!grosExtinctOk || !invBossPaidOk); attempt++) {
    const sg = setup({ tick: 0 }, ['player-1'], { stake: 'white', seed: (555000 + attempt * 9973) >>> 0 });
    sg.blindIndex = 2;
    sg.pendingInvestmentBonus = 25;
    sg.blindTarget = 100;
    sg.jokers.push(makeJokerInstance(sg, 'gros_michel', null));
    sg.hand = [mk(14, 'spades', 8801), mk(14, 'hearts', 8802)];
    applyAction(sg, 'player-1', { type: 'setSelection', uids: [8801, 8802] }, { tick: 1 });
    applyAction(sg, 'player-1', { type: 'play' }, { tick: 2 });
    if (sg.cashoutInfo && sg.cashoutInfo.investmentBonus === 25 && sg.pendingInvestmentBonus === 0) {
      invBossPaidOk = true;
    }
    if (sg.grosMichelExtinct && sg.jokers.length === 0 && sg.events.some(e => e.type === 'joker_extinct' && e.jokerId === 'gros_michel' && e.unlockedCavendish)) {
      grosExtinctOk = isJokerEligibleForPool(sg, JOKER_CATALOG.find(j => j.id === 'cavendish'))
        && !isJokerEligibleForPool(sg, JOKER_CATALOG.find(j => j.id === 'gros_michel'));
    }
  }
  // Flame Mult (Acrobat): x3 ONLY on handsLeft === 1; Blackboard works with empty remaining hand; Stuntman -2 hand size
  const sAcro = setup({ tick: 0 }, ['player-1'], { stake: 'white' });
  sAcro.jokers.push(makeJokerInstance(sAcro, 'flame_mult', null), makeJokerInstance(sAcro, 'blackboard', null), makeJokerInstance(sAcro, 'stuntman', null));
  const stuntSizeOk = getCurrentHandSize(sAcro) === 6;
  sAcro.hand = [mk(14, 'hearts', 8901)];
  sAcro.handsLeft = 2;
  const pNotLast = getHandPreview(sAcro, [8901]);
  sAcro.handsLeft = 1;
  const pLast = getHandPreview(sAcro, [8901]);
  const acroAndBlackboardOk = pNotLast.projectedMult === 3 && pLast.projectedMult === 9;
  // Yorick 23 discards -> +1x
  const sYor = setup({ tick: 0 }, ['player-1'], { stake: 'white' });
  const yj = makeJokerInstance(sYor, 'yorick_discard', null);
  sYor.jokers.push(yj);
  advanceDiscardJokers(sYor, 22);
  const yorBefore = yj.scaleXMult === 1 && yj.discardProgress === 22;
  advanceDiscardJokers(sYor, 1);
  const yorAfter = yj.scaleXMult === 2 && yj.discardProgress === 0;
  const balatro101f = twoSlotMixedOk && cavLocked && grosExtinctOk && invBossPaidOk && stuntSizeOk && acroAndBlackboardOk && yorBefore && yorAfter;

  // 14. Plan B: 6 new transition/decay/econ jokers + Blueprint copy + Free Reroll tag
  const sPB = setup({ tick: 0 }, ['player-1'], { stake: 'white', seed: 314159 });
  const jIce = makeJokerInstance(sPB, 'ice_cream', null);
  jIce.iceChips = 5; // Will melt after 1 hand!
  const jPop = makeJokerInstance(sPB, 'popcorn', null);
  jPop.popMult = 4; // Will be eaten after clearing blind!
  const jBan = makeJokerInstance(sPB, 'banner', null);
  const jOdd = makeJokerInstance(sPB, 'odd_todd', null);
  const jEvn = makeJokerInstance(sPB, 'even_steven', null);
  const jEgg = makeJokerInstance(sPB, 'egg_joker', null);
  const eggInitSell = jEgg.sellValue;
  sPB.jokers.push(makeJokerInstance(sPB, 'blueprint', null), jBan, jOdd, jEvn);
  // Hand: A spades (odd +31 chips, base 11), 8 hearts (even +4 mult, base 8); discardsLeft=3 => Banner +90 chips x2 via Blueprint = +180
  sPB.hand = [mk(14, 'spades', 9101), mk(8, 'hearts', 9102)];
  const pbPrev = getHandPreview(sPB, [9101, 9102]);
  // High Card (A only scores!): base 5 + 11(A) + 31(odd) + 180(banner*2) = 227 chips; mult = 1
  const oddBannerBpOk = pbPrev.projectedChips === 227 && pbPrev.projectedMult === 1;
  // Pair of 8s: base 10 + 8 + 8 = 26 + 180(banner*2) = 206 chips; mult = 2 + 4 + 4 = 10
  sPB.hand = [mk(8, 'spades', 9103), mk(8, 'hearts', 9104)];
  const evPrev = getHandPreview(sPB, [9103, 9104]);
  const evenOk = evPrev.projectedChips === 206 && evPrev.projectedMult === 10;
  // Ice cream melt + Popcorn eaten + Egg +$3 on blind clear
  sPB.jokers = [jIce, jPop, jEgg];
  sPB.blindTarget = 100;
  sPB.hand = [mk(14, 'spades', 9105), mk(14, 'hearts', 9106)];
  applyAction(sPB, 'player-1', { type: 'setSelection', uids: [9105, 9106] }, { tick: 1 });
  applyAction(sPB, 'player-1', { type: 'play' }, { tick: 2 });
  const iceMeltedOk = !sPB.jokers.some(j => j.id === 'ice_cream') && sPB.events.some(e => e.type === 'joker_extinct' && e.jokerId === 'ice_cream' && e.reason === 'melted');
  const popEatenOk = !sPB.jokers.some(j => j.id === 'popcorn') && sPB.events.some(e => e.type === 'joker_extinct' && e.jokerId === 'popcorn' && e.reason === 'eaten');
  const eggGrewOk = jEgg.sellValue === eggInitSell + 3;
  // Free reroll tag grants 2 free rerolls in next shop without raising rerollCost
  sPB.pendingFreeRerolls = 2;
  sPB.money = 0;
  enterShop(sPB);
  const rerollCostBefore = sPB.rerollCost;
  const freeRerollStartOk = sPB.freeRerolls === 2 && sPB.pendingFreeRerolls === 0;
  applyAction(sPB, 'player-1', { type: 'reroll' }, { tick: 3 });
  const freeRerollUsedOk = sPB.freeRerolls === 1 && sPB.money === 0 && sPB.rerollCost === rerollCostBefore;
  applyAction(sPB, 'player-1', { type: 'leaveShop' }, { tick: 4 });
  const freeRerollClearedOk = sPB.freeRerolls === 0;
  const planBTransitionJokers = oddBannerBpOk && evenOk && iceMeltedOk && popEatenOk && eggGrewOk && freeRerollStartOk && freeRerollUsedOk && freeRerollClearedOk;

  // 15. #119 Tarot/Pack/Skip Tightening: 3-tier packs, Temperance, Fool, Magician (Lucky), Orbital, Juggle
  const sTgt = setup({ tick: 0 }, ['player-1'], { stake: 'white', seed: 909090 });
  // Ante 1 never rolls Mega packs
  let ante1NoMega = true;
  for (let i = 0; i < 40; i++) {
    sTgt.ante = 1;
    buildShopPacks(sTgt);
    if (sTgt.shopPacks.some(p => p.tier === 'mega' || p.choose > 1)) { ante1NoMega = false; break; }
  }
  // Temperance: sums joker sellValues capped at $30
  const sTmp = setup({ tick: 0 }, ['player-1'], { stake: 'white' });
  sTmp.money = 5;
  const eggBig = makeJokerInstance(sTmp, 'egg_joker', null);
  eggBig.sellValue = 25;
  const jk2 = makeJokerInstance(sTmp, 'blueprint', null); // sellValue 5
  const jk3 = makeJokerInstance(sTmp, 'cavendish', null); // sellValue 2 -> sum 32 -> capped at 30
  sTmp.jokers.push(eggBig, jk2, jk3);
  const tmpCard = makeTarotConsumable(sTmp, 'temperance');
  sTmp.consumables.push(tmpCard);
  applyAction(sTmp, 'player-1', { type: 'useConsumable', uid: tmpCard.uid }, { tick: 1 });
  const temperanceOk = sTmp.money === 35 && sTmp.lastUsedConsumable && sTmp.lastUsedConsumable.tarotId === 'temperance';
  // Fool: unusable with no history, works at 2/2 full slots from slot, copies lastUsedConsumable, never copies self
  const sFool = setup({ tick: 0 }, ['player-1'], { stake: 'white' });
  const fool1 = makeTarotConsumable(sFool, 'fool');
  const dummyPl = makePlanetConsumable(sFool, 'flush');
  sFool.consumables.push(fool1, dummyPl);
  const foolBlockedEmpty = !canUseConsumable(sFool, fool1.uid).usable;
  // Set history to a tarot ('hermit') while slots are 2/2 full -> Fool from slot must succeed and replace itself with hermit!
  sFool.lastUsedConsumable = { itemType: 'tarot', tarotId: 'hermit', name: '隐士 · 资金翻倍' };
  const foolUsableFullSlot = canUseConsumable(sFool, fool1.uid).usable;
  applyAction(sFool, 'player-1', { type: 'useConsumable', uid: fool1.uid }, { tick: 2 });
  const foolCopiedHermit = sFool.consumables.length === 2
    && sFool.consumables.some(c => c.tarotId === 'hermit')
    && !sFool.consumables.some(c => c.tarotId === 'fool')
    && sFool.lastUsedConsumable.tarotId === 'hermit';
  const foolOk = foolBlockedEmpty && foolUsableFullSlot && foolCopiedHermit;
  // Magician (Lucky) + deterministic live proc (+20 mult and +$20) + preview side-effect-free
  const sLuck = setup({ tick: 0 }, ['player-1'], { stake: 'white', seed: 123456 });
  sLuck.hand = [mk(14, 'spades', 9501), mk(13, 'hearts', 9502)];
  sLuck.masterDeck = sLuck.hand.map(c => ({ ...c }));
  const magCard = makeTarotConsumable(sLuck, 'magician');
  sLuck.consumables.push(magCard);
  applyAction(sLuck, 'player-1', { type: 'useConsumable', uid: magCard.uid, targetUids: [9501, 9502] }, { tick: 1 });
  const magicianEnhanced = sLuck.hand.every(c => c.enhancement === 'lucky') && getDeckSnapshot(sLuck).enhancementsTotal.lucky === 2;
  let luckyMultHit = false;
  let luckyMoneyHit = false;
  for (let t = 0; t < 120 && (!luckyMultHit || !luckyMoneyHit); t++) {
    const sl = setup({ tick: 0 }, ['player-1'], { stake: 'white', seed: (777000 + t * 7919) >>> 0 });
    sl.hand = [mk(14, 'spades', 9601, 'lucky', 'red')];
    const seedP = sl.seed;
    const lp = getHandPreview(sl, [9601]);
    if (sl.seed !== seedP || lp.projectedMoney !== 0) { magicianEnhanced && (luckyMultHit = false); break; }
    applyAction(sl, 'player-1', { type: 'setSelection', uids: [9601] }, { tick: 1 });
    applyAction(sl, 'player-1', { type: 'play' }, { tick: 2 });
    if (sl.lastBreakdown.steps.some(st => st.kind === 'card_enhance' && st.deltaMult === 20)) luckyMultHit = true;
    if (sl.lastBreakdown.steps.some(st => st.kind === 'card_enhance' && st.deltaMoney === 20)) luckyMoneyHit = true;
  }
  const luckyOk = magicianEnhanced && luckyMultHit && luckyMoneyHit;
  // Juggle tag +2 hand size next blind ONLY, cleared after blind clear + serialization round-trip
  const sJug = setup({ tick: 0 }, ['player-1'], { stake: 'white' });
  sJug.screen = 'blind_select';
  sJug.blindIndex = 0;
  sJug.skipTag = { ...SKIP_TAGS.find(t => t.id === 'juggle_tag') };
  applyAction(sJug, 'player-1', { type: 'skipBlind' }, { tick: 1 });
  const jugSer = deserializeRunState(serializeRunState(sJug));
  applyAction(jugSer, 'player-1', { type: 'enterBlind' }, { tick: 2 });
  const jugActiveHandSize = jugSer.hand.length === 10 && jugSer.tempHandSizeBonus === 2 && jugSer.skipsCount === 1;
  jugSer.blindTarget = 10;
  applyAction(jugSer, 'player-1', { type: 'setSelection', uids: [jugSer.hand[0].uid] }, { tick: 3 });
  applyAction(jugSer, 'player-1', { type: 'play' }, { tick: 4 });
  const jugCleared = jugSer.tempHandSizeBonus === 0 && getCurrentHandSize(jugSer) === 8;
  const juggleOk = jugActiveHandSize && jugCleared;
  const tarotAndSkipTightening = ante1NoMega && temperanceOk && foolOk && luckyOk && juggleOk;

  const ok = pokerHands && authenticOpening && stakeScaling && deckSnapshot && handPreview
    && styleScoring && stylePersistence
    && consumablesAndSeals && packsAndVouchers && serOk && reorderHand && reorderJoker && rewardEvents && seedIsolation && bossMinAnte && packAndSelectedReorder && balatro101f && planBTransitionJokers && tarotAndSkipTightening;
  return {
    ok,
    pokerHands,
    authenticOpening,
    stakeScaling,
    styleScoring,
    stylePersistence,
    deckSnapshot,
    handPreview,
    consumablesAndSeals,
    packsAndVouchers,
    serialization: serOk,
    reorderHand,
    reorderJoker,
    rewardEvents,
    seedIsolation,
    bossMinAnte,
    packAndSelectedReorder,
    balatro101f,
    planBTransitionJokers,
    tarotAndSkipTightening,
  };
}
