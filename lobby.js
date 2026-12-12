import { getStakeDef, getPlayStyle, PLAY_STYLES, STAKES } from './logic.js';
import { formatNum } from './vfx.js';

const dailyBestKey = 'jg_daily_best';

export function dailyChallenge() {
  const day = Math.floor((Date.now() + 8 * 3600000) / 86400000);
  const date = new Date(day * 86400000).toISOString().slice(0, 10);
  const rotation = ['finesse', 'chorus', 'venture', 'classic'];
  return {
    dailyDate: date,
    seed: date.replaceAll('-', ''),
    playStyle: rotation[day % rotation.length],
    stake: day % 3 === 0 ? 'green' : 'white',
  };
}

function dailyRecord(date) {
  try {
    const record = JSON.parse(localStorage.getItem(dailyBestKey));
    if (record?.date === date) return Number(record.score) || 0;
  } catch {
    // Storage may be unavailable in private mode.
  }
  return 0;
}

export function recordDailyScore(state) {
  const date = state.dailyDate;
  if (!date || date !== dailyChallenge().dailyDate || state.bestHandScore <= dailyRecord(date)) return;
  try {
    localStorage.setItem(dailyBestKey, JSON.stringify({ date, score: state.bestHandScore }));
  } catch {
    // Playing does not require storage.
  }
}

export function initLobby({ loadSavedRun, startRun, audio }) {
  const dialog = document.getElementById('lobby-dialog');
  const byId = id => document.getElementById(id);
  const headings = { mode: '牌局设置', skins: '选择卡面', guide: '玩法指南', daily: '每日挑战', replace: '替换当前牌局？' };

  function showPanel(name) {
    byId('lobby-heading').textContent = headings[name];
    for (const panel of dialog.querySelectorAll('section')) {
      panel.hidden = panel.id !== name + '-panel';
    }
    dialog.showModal();
    dialog.scrollTop = 0;
    audio.playModal(true);
  }

  byId('close-sheet').onclick = () => dialog.close();
  dialog.addEventListener('click', event => {
    if (event.target === dialog) dialog.close();
  });
  for (const button of document.querySelectorAll('[data-panel]')) {
    button.onclick = () => showPanel(button.dataset.panel);
  }

  const saved = loadSavedRun();
  let options = { stake: saved?.stake || 'white', playStyle: saved?.playStyle || 'classic' };
  let draft;
  function renderOptions() {
    byId('mode-label').textContent = getPlayStyle(options.playStyle).name + ' · ' + getStakeDef(options.stake).short;
  }

  function renderSelection() {
    for (const button of dialog.querySelectorAll('[data-option]')) {
      const active = draft[button.dataset.option] === button.value;
      button.setAttribute('aria-pressed', String(active));
    }
    const stake = getStakeDef(draft.stake);
    const style = getPlayStyle(draft.playStyle);
    const target = Math.round(stake.bases.at(-1) * 2 * (style.targetScale || 1));
    const discards = stake.startingDiscards - (style.discardPenalty || 0);
    const reward = stake.smallBlindReward ? '小盲赏金 $' + stake.smallBlindReward : '小盲无赏金';
    byId('stake-desc').textContent = `终局目标 ${formatNum(target)} · 弃牌 ${discards} 次 · ${reward}`;
  }
  function addChoice(parent, key, item, suit) {
    const button = document.createElement('button');
    button.type = 'button';
    button.value = item.id;
    button.dataset.option = key;
    button.style.setProperty('--accent', item.color);
    button.innerHTML = suit
      ? `<strong><i>${suit}</i>${item.name}</strong><span>${item.desc}</span>`
      : `<i></i>${item.short}`;
    button.onclick = () => {
      draft[key] = item.id;
      renderSelection();
      audio.playSelect(true);
    };
    parent.appendChild(button);
  }
  Object.values(PLAY_STYLES).forEach((item, i) => addChoice(byId('style-selector'), 'playStyle', item, '♠♣♥♦'[i]));
  for (const stake of Object.values(STAKES)) addChoice(byId('stake-selector'), 'stake', stake);
  renderOptions();

  byId('btn-mode').onclick = () => {
    draft = { ...options };
    renderSelection();
    showPanel('mode');
  };
  byId('confirm-mode').onclick = () => {
    options = draft;
    renderOptions();
    dialog.close();
  };

  byId('start').onclick = () => {
    const previous = loadSavedRun();
    if (!previous) return startRun(options);
    byId('save-description').textContent = `开始新局将覆盖${getPlayStyle(previous.playStyle).name}流派、底注 ${previous.ante} 的存档。每日挑战进度单独保存。`;
    showPanel('replace');
  };
  byId('replace-run').onclick = () => {
    dialog.close();
    startRun(options);
  };
  byId('btn-continue-run').onclick = () => {
    const previous = loadSavedRun();
    if (previous) startRun(null, previous);
  };

  function showDaily() {
    const challenge = dailyChallenge();
    const style = getPlayStyle(challenge.playStyle);
    const stake = getStakeDef(challenge.stake);
    const recent = loadSavedRun(true);
    const resume = recent?.dailyDate === challenge.dailyDate;
    byId('daily-date').textContent = challenge.dailyDate + '  ·  ' + stake.name;
    byId('daily-mode').textContent = style.name + '流派';
    byId('daily-description').textContent = style.desc;
    byId('daily-stake').textContent = stake.smallBlindReward ? '每关可出牌 4 次，小盲赏金 $3' : '目标增长加快，小盲无基础赏金';
    byId('daily-record').textContent = '今日最佳单手  ' + formatNum(dailyRecord(challenge.dailyDate));
    byId('daily-start').firstElementChild.textContent = resume ? '继续挑战 · 底注 ' + recent.ante : '开始挑战';
    byId('daily-start').onclick = () => {
      dialog.close();
      if (dailyChallenge().dailyDate !== challenge.dailyDate) return showDaily();
      startRun(challenge, resume ? recent : null);
    };
    showPanel('daily');
  }
  byId('btn-daily').onclick = showDaily;
}
