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
  const query = selector => panel.querySelector(selector);
  const chips = query('#blinds-row');
  chips.innerHTML = route.map((blind, i) => {
    const target = formatNum(blind.blindTarget);
    const label = `${i === blindIndex ? '当前' : '查看'}第 ${i + 1} 关 · ${blind.blindName} · 目标 ${target} · 赏金 $${blind.blindReward}`;
    return `<li ${i === blindIndex ? 'aria-current="step"' : ''}>
      <button type="button" title="${label}" aria-label="${label}">
        ${routeChip(i, i < blindIndex)}<span>${target}</span>
      </button>
    </li>`;
  }).join('');
  query('.blind-bonuses').textContent = [
    state.tempHandSizeBonus > 0 && `手牌上限 +${state.tempHandSizeBonus}`,
    state.pendingFreeRerolls > 0 && `下次免费刷新 ×${state.pendingFreeRerolls}`,
    state.pendingInvestmentBonus > 0 && `首领奖金 +$${formatNum(state.pendingInvestmentBonus)}`,
  ].filter(Boolean).join(' · ');

  const actions = query('.blind-actions');
  const inspection = query('.blind-inspection');
  const rule = boss.desc.replace(/^终极 Boss：/, '').replace('本回合', '在此关');
  actions.querySelector('.blind-warning').textContent = current.boss ? rule : '';
  const enter = query('#btn-enter-blind');
  const skip = query('#btn-skip-blind');
  const preview = query('#btn-preview-boss');
  const back = query('#btn-return-blind');
  enter.setAttribute('aria-label', '迎战' + current.blindName);
  skip.hidden = !!current.boss || !skipTag;
  preview.hidden = !!current.boss;
  preview.querySelector('span').textContent = `预览第 3 关 · ${boss.name}`;
  back.textContent = `← 返回${current.blindName}`;
  if (skipTag && !current.boss) {
    skip.title = skipTag.name + ' · ' + skipTag.desc;
    skip.querySelector('span').textContent = skipOffer(state);
  }

  // Inspection is local to the poster. Never advance the run or roll a skip
  // reward for a future blind until the player actually reaches it.
  const buttons = [...chips.querySelectorAll('button')];
  function show(index) {
    const blind = route[index];
    const inspecting = index !== blindIndex;
    panel.dataset.blind = index;
    buttons.forEach((button, i) => button.setAttribute('aria-pressed', String(i === index)));
    query('.blind-portrait').src = `./assets/blind-${index}.webp`;
    query('.blind-ante').textContent = inspecting
      ? `第 ${index + 1} 关 · ${index < blindIndex ? '已结束' : blind.boss ? '首领预览' : '关卡预览'}`
      : `底注 ${ante}${state.endless ? ' ∞' : ' / ' + state.maxAnte} · ${getStakeDef(stake).short}`;
    query('#blind-select-heading').textContent = blind.blindName;
    query('.blind-goal').textContent = formatNum(blind.blindTarget);
    query('.blind-payout').textContent = '$' + blind.blindReward;
    actions.toggleAttribute('inert', inspecting);
    inspection.hidden = !inspecting;
    inspection.querySelector('.blind-warning').textContent = blind.boss
      ? rule : index > blindIndex ? '可跳过，抵达时揭晓奖励' : '';
  }
  buttons.forEach((button, i) => button.onclick = () => show(i));
  preview.onclick = () => {
    show(2);
    buttons[2].focus({ preventScroll: true });
  };
  back.onclick = () => {
    show(blindIndex);
    buttons[blindIndex].focus({ preventScroll: true });
  };
  show(blindIndex);
}
