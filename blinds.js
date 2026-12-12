import { getBlindReward, getBlindTarget, getBossForAnte, getStakeDef } from './logic.js';
import { formatNum } from './vfx.js';

const symbols = [
  'M24 10C21 15 11 19 11 26a7 7 0 0 0 12 4q0 4-4 7h10q-4-3-4-7a7 7 0 0 0 12-4C37 19 27 15 24 10Z',
  'M24 10L35 24 24 38 13 24Z',
  'M11 17l7 5 6-9 6 9 7-5-3 13H14Zm4 15h18v3H15Z',
];

function routeChip(index, passed) {
  const mark = passed ? 'M11 25l4-4 6 6 12-13 4 4-16 17Z' : symbols[index];
  return `<svg viewBox="0 0 48 48" aria-hidden="true">
    <circle cx="24" cy="24" r="23" fill="var(--chip)" stroke="currentColor" stroke-width="1.5"/>
    <circle cx="24" cy="24" r="20" fill="none" stroke="currentColor" stroke-width="4" stroke-dasharray="7.85 7.86"/>
    <circle cx="24" cy="24" r="16.5" fill="none" stroke="currentColor"/>
    <path d="${mark}" fill="currentColor"/>
  </svg>`;
}

function skipOffer(state) {
  const tag = state.skipTag;
  switch (tag.id) {
    case 'orbital_hand': return `${tag.targetHandName || '随机牌型'} +2 级`;
    case 'arcana_pack': return '免费奥秘包 · 3 选 1';
    case 'celestial_pack': return '免费天体包 · 3 选 1';
    case 'free_reroll': return '下次进店免费刷新 2 次';
    case 'speed_money': return `立即获得 $${tag.payout ?? 4 + state.skipsCount * 3}`;
    case 'juggle_tag': return '下回合手牌上限 +2';
    case 'investment': return '击败本轮首领 +$18';
    case 'uncommon_joker': return state.jokers.length >= state.maxJokers
      ? '牌槽已满，无奖励' : '随机小丑牌 ×1';
    default: return tag.desc;
  }
}

// The live blind fields still describe the previous round until enterBlind.
export function previewBlind(state, index) {
  const { ante, stake, anteScale } = state;
  const boss = index === 2 ? getBossForAnte(ante, state) : null;
  return {
    boss,
    blindName: boss ? boss.name : index === 0 ? '小盲注' : '大盲注',
    blindTarget: getBlindTarget(ante, index, boss, stake, anteScale),
    blindReward: getBlindReward(index, stake),
  };
}

export function renderBlindSelect(panel, state) {
  const { ante, blindIndex, stake, skipTag } = state;
  const route = [0, 1, 2].map(i => previewBlind(state, i));
  const current = route[blindIndex];
  const { boss } = route[2];
  const isBoss = blindIndex === 2;
  const query = selector => panel.querySelector(selector);
  panel.dataset.blind = blindIndex;
  query('.blind-portrait').src = `./assets/blind-${blindIndex}.webp`;
  query('#blinds-row').innerHTML = route.map((blind, i) => {
    const target = formatNum(blind.blindTarget);
    const label = `${blind.blindName} · 目标 ${target} · 赏金 $${blind.blindReward}`;
    return `<li title="${label}" aria-label="${label}" ${i === blindIndex ? 'aria-current="step"' : ''}>
      ${routeChip(i, i < blindIndex)}<span>${target}</span></li>`;
  }).join('');
  query('.blind-ante').textContent = `底注 ${ante}${state.endless ? ' ∞' : ' / ' + state.maxAnte} · ${getStakeDef(stake).short}`;
  query('#blind-select-heading').textContent = current.blindName;
  query('.blind-goal').textContent = formatNum(current.blindTarget);
  query('.blind-payout').textContent = '$' + current.blindReward;
  query('.blind-bonuses').textContent = [
    state.tempHandSizeBonus > 0 && `手牌上限 +${state.tempHandSizeBonus}`,
    state.pendingFreeRerolls > 0 && `下次免费刷新 ×${state.pendingFreeRerolls}`,
    state.pendingInvestmentBonus > 0 && `首领奖金 +$${formatNum(state.pendingInvestmentBonus)}`,
  ].filter(Boolean).join(' · ');

  const warning = query('.blind-warning');
  const title = document.createElement('strong');
  title.textContent = isBoss ? '' : boss.name;
  warning.replaceChildren(title, boss.desc.replace(/^终极 Boss：/, ''));

  const enter = query('#btn-enter-blind');
  enter.setAttribute('aria-label', '迎战' + current.blindName);
  const skip = query('#btn-skip-blind');
  skip.hidden = isBoss || !skipTag;
  if (!skip.hidden) {
    skip.title = skipTag.name + ' · ' + skipTag.desc;
    skip.querySelector('span').textContent = skipOffer(state);
  }
}
