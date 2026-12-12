// Joker's Gambit (小丑狂牌) — Balatro-Style Tactile Deck Stack, Quick-Peek & 4x13 Deck Viewer
import { getDeckSnapshot, cardChipValue, rankLabel } from './logic.js';

const SUIT_META = [
  { key: 'S', suit: 'spades',   symbol: '♠', nameZh: '黑桃' },
  { key: 'H', suit: 'hearts',   symbol: '♥', nameZh: '红桃' },
  { key: 'D', suit: 'diamonds', symbol: '♦', nameZh: '方块' },
  { key: 'C', suit: 'clubs',    symbol: '♣', nameZh: '梅花' },
];

const SUIT_BY_KEY = Object.fromEntries(SUIT_META.map(s => [s.key, s]));
const DESC_RANKS = [14, 13, 12, 11, 10, 9, 8, 7, 6, 5, 4, 3, 2];

const ENH_META = {
  bonus: { short: '+30', nameZh: '奖励牌', detail: '计分时额外 +30 筹码', toneClass: 'dv-tip-chips' },
  mult:  { short: '+4',  nameZh: '倍率牌', detail: '计分时额外 +4 倍率', toneClass: 'dv-tip-mult' },
  glass: { short: '×2',  nameZh: '玻璃牌', detail: '计分时 ×2 倍率（25% 概率碎裂）', toneClass: 'dv-tip-xmult' },
  steel: { short: '钢',  nameZh: '钢铁牌', detail: '留在手牌中时 ×1.5 倍率', toneClass: 'dv-tip-xmult' },
  gold:  { short: '金',  nameZh: '黄金牌', detail: '回合结束留在手牌中 +$3 金币', toneClass: 'dv-tip-xmult' },
  lucky: { short: '幸',  nameZh: '幸运牌', detail: '计分时 1/5 概率 +20 倍率、1/15 概率 +$20 金币', toneClass: 'dv-tip-chips' },
};

const ENH_ORDER = ['bonus', 'mult', 'glass', 'steel', 'gold', 'lucky'];

const SEAL_META = {
  red:    { short: '红', icon: '↻', nameZh: '红蜡封', detail: '计分或留手触发时额外重触发 1 次', toneClass: 'dv-tip-mult' },
  blue:   { short: '蓝', icon: '🪐', nameZh: '蓝蜡封', detail: '获胜回合结束留在手中时生成 1 张星球牌', toneClass: 'dv-tip-chips' },
  gold:   { short: '金', icon: '$', nameZh: '金蜡封', detail: '计分时立即获得 +$3 金币', toneClass: 'dv-tip-xmult' },
  purple: { short: '紫', icon: '★', nameZh: '紫蜡封', detail: '被弃牌时生成 1 张随机塔罗牌', toneClass: 'dv-tip-seal-purple' },
};

const SEAL_ORDER = ['red', 'blue', 'gold', 'purple'];

const ZONE_LABEL = {
  draw: '剩余牌堆',
  hand: '当前手中',
  discard: '已出 · 已弃',
};

function clamp(val, min, max) {
  return Math.max(min, Math.min(max, val));
}

function isEditableTarget(target) {
  if (!target || !(target instanceof Element)) return false;
  const tag = target.tagName;
  if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return true;
  if (target.isContentEditable) return true;
  return false;
}

export const SKIN_FACE_ART = {
  court: {
    11: './assets/court-1.webp',
    12: './assets/court-2.webp',
    13: './assets/court-3.webp',
    14: './assets/court-0.webp',
  },
  dwarf_bunny: {
    11: './assets/skin-bunny-j.webp',
    12: './assets/skin-bunny-q.webp',
    13: './assets/skin-bunny-k.webp',
    14: './assets/skin-bunny-a.webp',
  },
  ragdoll_cat: {
    11: './assets/skin-ragdoll-j.webp',
    12: './assets/skin-ragdoll-q.webp',
    13: './assets/skin-ragdoll-k.webp',
    14: './assets/skin-ragdoll-a.webp',
  },
};

export class DeckViewer {
  constructor({ pillEl, getState, getCardSkin, onModalToggle, onToggle } = {}) {
    this.pillEl = pillEl || null;
    this.getState = typeof getState === 'function' ? getState : () => null;
    this.getCardSkin = typeof getCardSkin === 'function' ? getCardSkin : () => 'classic';
    this.onModalToggle = typeof onModalToggle === 'function'
      ? onModalToggle
      : (typeof onToggle === 'function' ? onToggle : null);

    this._isOpen = false;
    this._mode = 'full'; // 'full' | 'remaining'
    this._lastState = null;
    this._overrideRemaining = null;
    this._lastDisplayedRemaining = null;
    this._peekTimer = null;
    this._peekVisible = false;
    this._destroyed = false;
    this._cellMetaMap = new WeakMap();

    this._bound = {};
    this._initPill();
    this._initPeek();
    this._initModal();
    this._initCardTooltip();
    this._bindEvents();

    const initial = this.getState();
    if (initial) this.update(initial);
  }

  _initPill() {
    if (!this.pillEl) return;
    this.pillEl.classList.add('dv-deck-widget');
    this.pillEl.removeAttribute('title');
    this.pillEl.setAttribute('role', 'button');
    this.pillEl.setAttribute('tabindex', '0');
    this.pillEl.setAttribute('aria-haspopup', 'dialog');
    this.pillEl.setAttribute('aria-expanded', 'false');
    this.pillEl.setAttribute('aria-label', '查看牌组 (快捷键 V)');

    this.pillEl.innerHTML = `
      <div class="dv-stack-wrap" data-dv-stack-wrap>
        <div class="dv-stack-base dv-has-cards" data-dv-stack-base>
          <div class="dv-card-back">
            <span class="dv-card-back-motif">✦</span>
          </div>
        </div>
      </div>
      <div class="dv-deck-meta">
        <span class="dv-count" id="deck-count"><span data-dv-rem>44</span><span class="dv-count-total" data-dv-tot>/52</span></span>
        <span class="dv-hint">牌组 <kbd>V</kbd></span>
      </div>
      <span class="dv-boss-dot dv-hidden" data-dv-boss-dot>!</span>
    `;

    this._stackWrapEl = this.pillEl.querySelector('[data-dv-stack-wrap]');
    this._stackBaseEl = this.pillEl.querySelector('[data-dv-stack-base]');
    this._remEl = this.pillEl.querySelector('[data-dv-rem]');
    this._totEl = this.pillEl.querySelector('[data-dv-tot]');
    this._bossDotEl = this.pillEl.querySelector('[data-dv-boss-dot]');
  }

  _initPeek() {
    this._peekEl = document.createElement('div');
    this._peekEl.className = 'dv-peek dv-hidden';
    this._peekEl.setAttribute('role', 'tooltip');
    this._peekEl.setAttribute('aria-hidden', 'true');
    document.body.appendChild(this._peekEl);
  }

  _initModal() {
    this._backdropEl = document.createElement('div');
    this._backdropEl.className = 'dv-modal-backdrop dv-hidden';
    this._backdropEl.setAttribute('role', 'dialog');
    this._backdropEl.setAttribute('aria-modal', 'true');
    this._backdropEl.setAttribute('aria-label', '牌组总览');

    this._backdropEl.innerHTML = `
      <div class="dv-modal" data-dv-modal>
        <div class="dv-modal-header">
          <div class="dv-header-left">
            <div class="dv-title-block">
              <div class="dv-title-emblem">♠</div>
              <h2 class="dv-modal-title">牌组总览 <span>· Deck Inspector</span></h2>
            </div>
            <div class="dv-stat-pills" data-dv-stats></div>
          </div>
          <div class="dv-header-right">
            <div class="dv-tabs" role="tablist">
              <button type="button" class="dv-tab active" role="tab" data-dv-tab="full">全部牌组 (含已出状态)</button>
              <button type="button" class="dv-tab" role="tab" data-dv-tab="remaining">仅看剩余牌堆</button>
            </div>
            <button type="button" class="dv-close-btn" data-dv-close>关闭 (Esc)</button>
          </div>
        </div>
        <div class="dv-modal-body">
          <div class="dv-summary-strip">
            <div class="dv-suit-chips" data-dv-suit-chips></div>
            <div class="dv-enh-chips" data-dv-enh-chips></div>
            <div class="dv-seal-chips" data-dv-seal-chips></div>
          </div>
          <div class="dv-boss-banner dv-hidden" data-dv-boss-banner></div>
          <div class="dv-matrix-wrap">
            <div class="dv-matrix" data-dv-matrix></div>
          </div>
          <div class="dv-legend">
            <div class="dv-legend-items">
              <span class="dv-legend-item"><span class="dv-swatch sw-draw"></span>剩余牌堆</span>
              <span class="dv-legend-item"><span class="dv-swatch sw-hand"></span>当前手中</span>
              <span class="dv-legend-item"><span class="dv-swatch sw-discard"></span>已出 · 已弃</span>
              <span class="dv-legend-item"><span class="dv-swatch sw-enh"></span>强化附魔</span>
              <span class="dv-legend-item"><span class="dv-swatch sw-seal"></span>蜡封印章</span>
              <span class="dv-legend-item"><span class="dv-swatch sw-debuff"></span>Boss 削弱</span>
            </div>
            <span>悬停卡牌查看详情 · 按 V 或 Esc 关闭</span>
          </div>
        </div>
      </div>
    `;

    this._modalEl = this._backdropEl.querySelector('[data-dv-modal]');
    this._statsEl = this._backdropEl.querySelector('[data-dv-stats]');
    this._suitChipsEl = this._backdropEl.querySelector('[data-dv-suit-chips]');
    this._enhChipsEl = this._backdropEl.querySelector('[data-dv-enh-chips]');
    this._sealChipsEl = this._backdropEl.querySelector('[data-dv-seal-chips]');
    this._bossBannerEl = this._backdropEl.querySelector('[data-dv-boss-banner]');
    this._matrixEl = this._backdropEl.querySelector('[data-dv-matrix]');
    this._tabBtns = Array.from(this._backdropEl.querySelectorAll('[data-dv-tab]'));
    this._closeBtn = this._backdropEl.querySelector('[data-dv-close]');

    document.body.appendChild(this._backdropEl);
  }

  _initCardTooltip() {
    this._cardTipEl = document.createElement('div');
    this._cardTipEl.className = 'dv-card-tooltip dv-hidden';
    document.body.appendChild(this._cardTipEl);
  }

  _bindEvents() {
    if (this.pillEl) {
      this._bound.onPillClick = (ev) => {
        ev.preventDefault();
        this.toggle();
      };
      this._bound.onPillEnter = () => {
        if (this._isOpen) return;
        clearTimeout(this._peekTimer);
        this._peekTimer = setTimeout(() => {
          if (!this._isOpen && !this._destroyed) this._showPeek();
        }, 80);
      };
      this._bound.onPillLeave = () => {
        clearTimeout(this._peekTimer);
        this._hidePeek();
      };
      this._bound.onPillFocus = () => {
        if (!this._isOpen) this._showPeek();
      };
      this._bound.onPillBlur = () => {
        this._hidePeek();
      };
      this._bound.onPillKey = (ev) => {
        if (ev.key === 'Enter' || ev.key === ' ') {
          ev.preventDefault();
          this.toggle();
        }
      };

      this.pillEl.addEventListener('click', this._bound.onPillClick);
      this.pillEl.addEventListener('mouseenter', this._bound.onPillEnter);
      this.pillEl.addEventListener('mouseleave', this._bound.onPillLeave);
      this.pillEl.addEventListener('focus', this._bound.onPillFocus);
      this.pillEl.addEventListener('blur', this._bound.onPillBlur);
      this.pillEl.addEventListener('keydown', this._bound.onPillKey);
    }

    this._bound.onBackdropClick = (ev) => {
      if (ev.target === this._backdropEl) this.close();
    };
    this._backdropEl.addEventListener('click', this._bound.onBackdropClick);

    this._bound.onCloseClick = () => this.close();
    this._closeBtn.addEventListener('click', this._bound.onCloseClick);

    this._bound.onTabClick = (ev) => {
      const btn = ev.currentTarget;
      const mode = btn.getAttribute('data-dv-tab');
      if (mode === 'full' || mode === 'remaining') {
        this._mode = mode;
        this._syncTabs();
        this._renderModal();
      }
    };
    for (const btn of this._tabBtns) {
      btn.addEventListener('click', this._bound.onTabClick);
    }

    this._bound.onMatrixOver = (ev) => {
      const cell = ev.target.closest('.dv-cell');
      if (!cell || !this._matrixEl.contains(cell)) return;
      const meta = this._cellMetaMap.get(cell);
      if (!meta || meta.cards.length === 0) {
        this._hideCardTooltip();
        return;
      }
      this._showCardTooltip(cell, meta);
    };
    this._bound.onMatrixLeave = () => this._hideCardTooltip();
    this._matrixEl.addEventListener('mouseover', this._bound.onMatrixOver);
    this._matrixEl.addEventListener('mouseleave', this._bound.onMatrixLeave);

    this._bound.onKeyDown = (ev) => {
      if (this._destroyed) return;
      if (ev.key === 'Escape' && this._isOpen) {
        ev.preventDefault();
        ev.stopPropagation();
        this.close();
        return;
      }
      if ((ev.key === 'v' || ev.key === 'V') && !ev.ctrlKey && !ev.metaKey && !ev.altKey && !ev.repeat) {
        if (isEditableTarget(ev.target) || this.pillEl?.closest('[inert]') || this._getCurrentState()?.result) return;
        ev.preventDefault();
        this.toggle();
      }
    };
    window.addEventListener('keydown', this._bound.onKeyDown, true);

    this._bound.onResize = () => {
      if (this._peekVisible) this._positionPeek();
      this._hideCardTooltip();
    };
    window.addEventListener('resize', this._bound.onResize);
  }

  _getCurrentState() {
    return this._lastState || this.getState();
  }

  _getSnapshot() {
    const st = this._getCurrentState();
    if (!st) return null;
    return getDeckSnapshot(st);
  }

  update(state, overrideRemainingCount = null) {
    if (this._destroyed) return;
    if (state) this._lastState = state;
    this._overrideRemaining = Number.isFinite(overrideRemainingCount) ? Math.max(0, Math.round(overrideRemainingCount)) : null;

    const snap = this._getSnapshot();
    if (!snap) return;

    const displayRem = this._overrideRemaining !== null ? this._overrideRemaining : snap.remaining;
    const total = snap.total;

    if (this.pillEl) {
      if (this._remEl) this._remEl.textContent = String(displayRem);
      if (this._totEl) this._totEl.textContent = `/${total}`;

      // Scale layered card-stack edge thickness from 1px to 10px
      const depth = displayRem <= 0
        ? 0
        : clamp(Math.ceil((displayRem / Math.max(1, total)) * 10), 1, 10);

      if (this._stackWrapEl) {
        this._stackWrapEl.style.setProperty('--dv-depth', `${depth}px`);
        this._stackWrapEl.style.setProperty('--dv-d1', `${Math.max(1, Math.round(depth * 0.35))}px`);
        this._stackWrapEl.style.setProperty('--dv-d2', `${Math.max(2, Math.round(depth * 0.58))}px`);
        this._stackWrapEl.style.setProperty('--dv-d3', `${Math.max(2, Math.round(depth * 0.8))}px`);
      }

      if (this._stackBaseEl) {
        this._stackBaseEl.classList.toggle('dv-has-cards', displayRem > 0);
        this._stackBaseEl.classList.toggle('dv-empty', displayRem <= 0);
      }

      if (this._bossDotEl) {
        this._bossDotEl.classList.toggle('dv-hidden', !snap.bossDebuffHint);
      }

      if (this._lastDisplayedRemaining !== null && this._lastDisplayedRemaining !== displayRem) {
        this.pillEl.classList.remove('dv-tick');
        void this.pillEl.offsetWidth;
        this.pillEl.classList.add('dv-tick');
      }
      this._lastDisplayedRemaining = displayRem;
    }

    if (this._peekVisible && !this._isOpen) {
      this._renderPeek(snap, displayRem);
      this._positionPeek();
    }

    if (this._isOpen) {
      this._renderModal(snap);
    }
  }

  _showPeek() {
    if (!this.pillEl || this._isOpen) return;
    const snap = this._getSnapshot();
    if (!snap) return;
    const displayRem = this._overrideRemaining !== null ? this._overrideRemaining : snap.remaining;
    this._renderPeek(snap, displayRem);
    this._peekEl.classList.remove('dv-hidden');
    this._peekEl.setAttribute('aria-hidden', 'false');
    this._peekVisible = true;
    this._positionPeek();
    requestAnimationFrame(() => {
      if (this._peekVisible) this._peekEl.classList.add('dv-visible');
    });
  }

  _hidePeek() {
    this._peekVisible = false;
    if (!this._peekEl) return;
    this._peekEl.classList.remove('dv-visible');
    this._peekEl.classList.add('dv-hidden');
    this._peekEl.setAttribute('aria-hidden', 'true');
  }

  _positionPeek() {
    if (!this.pillEl || !this._peekEl) return;
    const margin = 12;
    const pillRect = this.pillEl.getBoundingClientRect();
    const peekRect = this._peekEl.getBoundingClientRect();
    const vw = window.innerWidth;
    const vh = window.innerHeight;

    let left = pillRect.left + pillRect.width / 2 - peekRect.width / 2;
    left = clamp(left, margin, Math.max(margin, vw - peekRect.width - margin));

    let top = pillRect.top - peekRect.height - 10;
    if (top < margin) {
      top = Math.min(vh - peekRect.height - margin, pillRect.bottom + 10);
    }
    top = clamp(top, margin, Math.max(margin, vh - peekRect.height - margin));

    this._peekEl.style.left = `${Math.round(left)}px`;
    this._peekEl.style.top = `${Math.round(top)}px`;
  }

  _renderPeek(snap, displayRem) {
    const suitHtml = SUIT_META.map(s => {
      const rem = snap.suitRemaining[s.key] || 0;
      const tot = snap.suits[s.key] || 0;
      const pct = tot > 0 ? Math.round((rem / tot) * 100) : 0;
      return `
        <div class="dv-peek-suit-card">
          <div class="dv-peek-suit-top dv-suit-${s.key}">
            <span>${s.symbol}</span><span>${rem}</span>
          </div>
          <div class="dv-peek-suit-sub">/ ${tot}</div>
          <div class="dv-peek-suit-bar"><span class="dv-bar-${s.key}" style="width:${pct}%"></span></div>
        </div>
      `;
    }).join('');

    const facesHtml = ['A', 'K', 'Q', 'J'].map(f => {
      const cnt = snap.faceRemaining[f] || 0;
      return `
        <div class="dv-face-chip ${cnt === 0 ? 'dv-zero' : ''}">
          <span class="dv-face-rank">${f}</span>
          <span>${cnt}</span>
        </div>
      `;
    }).join('');

    const rankStripHtml = DESC_RANKS.map(r => {
      const cnt = snap.rankRemaining[r] || 0;
      return `
        <div class="dv-rank-mini ${cnt === 0 ? 'dv-zero' : ''}">
          <span class="dv-rank-mini-lbl">${rankLabel(r)}</span>
          <span class="dv-rank-mini-cnt">${cnt}</span>
        </div>
      `;
    }).join('');

    const enhRow = snap.enhancedTotal > 0
      ? `<div class="dv-peek-enh"><span>✨ 剩余强化牌</span><span>${snap.enhancedRemaining} / ${snap.enhancedTotal}</span></div>`
      : '';

    const sealCounts = this._computeSealStats(snap);
    const sealRow = sealCounts.totalAll > 0
      ? `<div class="dv-peek-seal"><span>🔖 剩余蜡封牌</span><span>${sealCounts.remAll} / ${sealCounts.totalAll}</span></div>`
      : '';

    const bossRow = snap.bossDebuffHint
      ? `<div class="dv-peek-boss">⚠ ${snap.bossDebuffHint}（牌堆中 ${snap.debuffedRemaining} 张受影响）</div>`
      : '';

    this._peekEl.innerHTML = `
      <div class="dv-peek-head">
        <span class="dv-peek-title">剩余牌堆速览</span>
        <span class="dv-peek-ratio">${displayRem} / ${snap.total}</span>
      </div>
      <div class="dv-peek-zones">
        <span>手中 <strong>${snap.inHand}</strong></span>
        <span>·</span>
        <span>已出/弃 <strong>${snap.discarded}</strong></span>
      </div>
      <div class="dv-peek-suits">${suitHtml}</div>
      <div class="dv-peek-faces">${facesHtml}</div>
      <div class="dv-peek-rank-strip">${rankStripHtml}</div>
      ${enhRow}
      ${sealRow}
      ${bossRow}
      <div class="dv-peek-foot">点击或按 V 查看完整牌组</div>
    `;
  }

  _computeSealStats(snap) {
    const totals = { red: 0, blue: 0, gold: 0, purple: 0 };
    const rems = { red: 0, blue: 0, gold: 0, purple: 0 };
    let totalAll = 0;
    let remAll = 0;
    if (snap.sealsTotal && snap.sealsRemaining) {
      for (const k of SEAL_ORDER) {
        totals[k] = snap.sealsTotal[k] || 0;
        rems[k] = snap.sealsRemaining[k] || 0;
        totalAll += totals[k];
        remAll += rems[k];
      }
      return { totals, rems, totalAll, remAll };
    }
    for (const s of SUIT_META) {
      const row = snap.matrix && snap.matrix[s.key];
      if (!row) continue;
      for (const r of DESC_RANKS) {
        const list = row[r] || [];
        for (const c of list) {
          if (c.seal && totals[c.seal] !== undefined) {
            totals[c.seal] += 1;
            totalAll += 1;
            if (c.zone === 'draw') {
              rems[c.seal] += 1;
              remAll += 1;
            }
          }
        }
      }
    }
    return { totals, rems, totalAll, remAll };
  }

  _syncTabs() {
    for (const btn of this._tabBtns) {
      const isAct = btn.getAttribute('data-dv-tab') === this._mode;
      btn.classList.toggle('active', isAct);
      btn.setAttribute('aria-selected', isAct ? 'true' : 'false');
    }
  }

  _renderModal(passedSnap = null) {
    const snap = passedSnap || this._getSnapshot();
    if (!snap) return;

    this._statsEl.innerHTML = `
      <span class="dv-stat-pill is-draw">剩余<strong>${snap.remaining}</strong></span>
      <span class="dv-stat-pill is-hand">手牌<strong>${snap.inHand}</strong></span>
      <span class="dv-stat-pill is-discard">已出弃<strong>${snap.discarded}</strong></span>
      <span class="dv-stat-pill">总牌数<strong>${snap.total}</strong></span>
    `;

    this._suitChipsEl.innerHTML = SUIT_META.map(s => {
      const rem = snap.suitRemaining[s.key] || 0;
      const tot = snap.suits[s.key] || 0;
      const pct = tot > 0 ? Math.round((rem / tot) * 100) : 0;
      return `
        <div class="dv-suit-chip">
          <span class="dv-suit-${s.key}">${s.symbol} ${rem}/${tot}</span>
          <span class="dv-suit-chip-bar"><span class="dv-bar-${s.key}" style="width:${pct}%"></span></span>
        </div>
      `;
    }).join('');

    const enhTotals = snap.enhancementsTotal || { bonus: 0, mult: 0, glass: 0, steel: 0, gold: 0 };
    const enhRems = snap.enhancementsRemaining || { bonus: 0, mult: 0, glass: 0, steel: 0, gold: 0 };
    const showRemainingOnly = this._mode === 'remaining';

    this._enhChipsEl.innerHTML = ENH_ORDER.map(key => {
      const meta = ENH_META[key];
      const count = showRemainingOnly ? (enhRems[key] || 0) : (enhTotals[key] || 0);
      const labelCount = showRemainingOnly ? `${count}` : `${enhRems[key] || 0}/${count}`;
      return `<span class="dv-enh-chip ${count > 0 ? `enh-${key}` : 'dv-zero'}">${meta.nameZh.slice(0, 2)} ${labelCount}</span>`;
    }).join('');

    if (this._sealChipsEl) {
      const sealStats = this._computeSealStats(snap);
      this._sealChipsEl.innerHTML = SEAL_ORDER.map(key => {
        const meta = SEAL_META[key];
        const count = showRemainingOnly ? (sealStats.rems[key] || 0) : (sealStats.totals[key] || 0);
        const labelCount = showRemainingOnly ? `${count}` : `${sealStats.rems[key] || 0}/${count}`;
        return `<span class="dv-seal-chip ${count > 0 ? `seal-${key}` : 'dv-zero'}"><span class="dv-seal-dot s-${key}"></span>${meta.short}封 ${labelCount}</span>`;
      }).join('');
    }

    if (snap.bossDebuffHint) {
      this._bossBannerEl.classList.remove('dv-hidden');
      this._bossBannerEl.innerHTML = `
        <span>⚠ 当前 Boss 削弱效果：${snap.bossDebuffHint}</span>
        <span class="dv-boss-count">牌堆中 ${snap.debuffedRemaining} 张失效</span>
      `;
    } else {
      this._bossBannerEl.classList.add('dv-hidden');
      this._bossBannerEl.innerHTML = '';
    }

    const activeSkin = this.getCardSkin ? this.getCardSkin() : 'classic';
    if (this._modalEl) this._modalEl.dataset.cardSkin = activeSkin;

    // Build 4x13 Matrix Grid
    this._matrixEl.innerHTML = '';

    const corner = document.createElement('div');
    corner.className = 'dv-corner-head';
    corner.textContent = '花色 \\ 点数';
    this._matrixEl.appendChild(corner);

    for (const r of DESC_RANKS) {
      const remCnt = snap.rankRemaining[r] || 0;
      const colHead = document.createElement('div');
      colHead.className = `dv-col-head${remCnt === 0 ? ' dv-zero' : ''}`;
      colHead.innerHTML = `<span class="dv-col-rank">${rankLabel(r)}</span><span class="dv-col-cnt">${remCnt}</span>`;
      this._matrixEl.appendChild(colHead);
    }

    for (const s of SUIT_META) {
      const rowHead = document.createElement('div');
      rowHead.className = 'dv-row-head';
      const rem = snap.suitRemaining[s.key] || 0;
      const tot = snap.suits[s.key] || 0;
      rowHead.innerHTML = `
        <span class="dv-row-emblem dv-suit-${s.key}">${s.symbol}</span>
        <span class="dv-row-cnt">${rem}/${tot}</span>
      `;
      this._matrixEl.appendChild(rowHead);

      for (const r of DESC_RANKS) {
        const allInCell = (snap.matrix[s.key] && snap.matrix[s.key][r]) ? snap.matrix[s.key][r] : [];
        const drawInCell = allInCell.filter(c => c.zone === 'draw');
        const handInCell = allInCell.filter(c => c.zone === 'hand');

        const cellEl = document.createElement('div');

        if (allInCell.length === 0) {
          cellEl.className = 'dv-cell dv-cell-missing';
          cellEl.textContent = '·';
          this._matrixEl.appendChild(cellEl);
          continue;
        }

        if (showRemainingOnly && drawInCell.length === 0) {
          const inHandHere = handInCell.length > 0;
          cellEl.className = `dv-cell dv-cell-ghost${inHandHere ? ' dv-ghost-hand' : ''}`;
          cellEl.innerHTML = `
            <span class="dv-cell-rank">${rankLabel(r)}${s.symbol}</span>
            <span style="font-size:9px;font-weight:800;">${inHandHere ? '手中' : '已出'}</span>
          `;
          this._cellMetaMap.set(cellEl, { suitKey: s.key, rank: r, cards: allInCell });
          this._matrixEl.appendChild(cellEl);
          continue;
        }

        const displayCards = showRemainingOnly ? drawInCell : allInCell;
        const primary = displayCards[0];
        const stackCount = displayCards.length;

        const classes = ['dv-cell', `dv-card-${s.key}`, `dv-zone-${primary.zone}`];
        if (primary.enhancement) classes.push(`dv-enh-${primary.enhancement}`);
        if (primary.seal) classes.push(`dv-seal-${primary.seal}`);
        if (primary.debuffed) classes.push('dv-debuffed');
        if (stackCount > 1) classes.push('dv-stacked');
        const skinArt = SKIN_FACE_ART[activeSkin] && SKIN_FACE_ART[activeSkin][r];
        if (skinArt) classes.push('dv-has-skin-art');
        cellEl.className = classes.join(' ');

        const enhBadgeHtml = primary.enhancement && ENH_META[primary.enhancement]
          ? `<span class="dv-enh-pip enh-${primary.enhancement}">${ENH_META[primary.enhancement].short}</span>`
          : '';
        const sealBadgeHtml = primary.seal && SEAL_META[primary.seal]
          ? `<span class="dv-seal-pip seal-${primary.seal}" title="${SEAL_META[primary.seal].nameZh}">${SEAL_META[primary.seal].icon}</span>`
          : '';
        const debuffHtml = primary.debuffed ? `<span class="dv-debuff-x" title="被当前 Boss 削弱">✕</span>` : '';
        const handTagHtml = primary.zone === 'hand' ? `<span class="dv-hand-tag">手中</span>` : '';
        const stackHtml = stackCount > 1 ? `<span class="dv-stack-badge">×${stackCount}</span>` : '';
        const centerVisualHtml = skinArt
          ? `<img class="dv-cell-art" src="${skinArt}" alt="" loading="lazy" decoding="async" onerror="this.style.display='none'" /><span class="dv-cell-suit-corner">${s.symbol}</span>`
          : `<div class="dv-cell-pip">${s.symbol}</div>`;

        cellEl.innerHTML = `
          <div class="dv-cell-top">
            <span class="dv-cell-rank">${rankLabel(r)}</span>
            ${enhBadgeHtml}
          </div>
          ${centerVisualHtml}
          ${sealBadgeHtml}
          ${debuffHtml}
          ${handTagHtml}
          ${stackHtml}
        `;

        this._cellMetaMap.set(cellEl, { suitKey: s.key, rank: r, cards: allInCell });
        this._matrixEl.appendChild(cellEl);
      }
    }
  }

  _showCardTooltip(anchorEl, meta) {
    if (!this._cardTipEl || !meta || !meta.cards.length) return;
    const suitInfo = SUIT_BY_KEY[meta.suitKey] || SUIT_META[0];
    const primary = meta.cards[0];
    const chips = cardChipValue(meta.rank);

    const enhLine = primary.enhancement && ENH_META[primary.enhancement]
      ? `<div class="dv-tip-row">附魔：<span class="${ENH_META[primary.enhancement].toneClass}">${ENH_META[primary.enhancement].nameZh}</span>（${ENH_META[primary.enhancement].detail}）</div>`
      : `<div class="dv-tip-row">附魔：普通扑克牌</div>`;

    const sealLine = primary.seal && SEAL_META[primary.seal]
      ? `<div class="dv-tip-row">蜡封：<span class="${SEAL_META[primary.seal].toneClass}">${SEAL_META[primary.seal].nameZh}</span>（${SEAL_META[primary.seal].detail}）</div>`
      : '';

    const debuffLine = primary.debuffed
      ? `<div class="dv-tip-row dv-tip-warn">✕ 当前 Boss 生效中：此牌计分与附魔均失效</div>`
      : '';

    let stackLine = '';
    if (meta.cards.length > 1) {
      const counts = { draw: 0, hand: 0, discard: 0 };
      for (const c of meta.cards) counts[c.zone] = (counts[c.zone] || 0) + 1;
      stackLine = `<div class="dv-tip-row">同名卡牌 ×${meta.cards.length}（牌堆 ${counts.draw} · 手中 ${counts.hand} · 已出弃 ${counts.discard}）</div>`;
    }

    this._cardTipEl.innerHTML = `
      <div class="dv-tip-title">
        <span class="dv-suit-${suitInfo.key}">${suitInfo.symbol}${rankLabel(meta.rank)} · ${suitInfo.nameZh} ${rankLabel(meta.rank)}</span>
        <span class="dv-tip-zone z-${primary.zone}">${ZONE_LABEL[primary.zone] || primary.zone}</span>
      </div>
      <div class="dv-tip-row">基础筹码：<span class="dv-tip-chips">+${chips} 筹码</span></div>
      ${enhLine}
      ${sealLine}
      ${debuffLine}
      ${stackLine}
    `;

    this._cardTipEl.classList.remove('dv-hidden');
    const margin = 12;
    const ar = anchorEl.getBoundingClientRect();
    const tr = this._cardTipEl.getBoundingClientRect();
    const vw = window.innerWidth;
    const vh = window.innerHeight;

    let left = ar.left + ar.width / 2 - tr.width / 2;
    left = clamp(left, margin, Math.max(margin, vw - tr.width - margin));

    let top = ar.top - tr.height - 8;
    if (top < margin) top = ar.bottom + 8;
    top = clamp(top, margin, Math.max(margin, vh - tr.height - margin));

    this._cardTipEl.style.left = `${Math.round(left)}px`;
    this._cardTipEl.style.top = `${Math.round(top)}px`;
  }

  _hideCardTooltip() {
    if (this._cardTipEl) this._cardTipEl.classList.add('dv-hidden');
  }

  open() {
    if (this._destroyed || this._isOpen) return;
    this._isOpen = true;
    clearTimeout(this._peekTimer);
    this._hidePeek();
    this._syncTabs();
    this._renderModal();

    this._backdropEl.classList.remove('dv-hidden');
    if (this.pillEl) {
      this.pillEl.classList.add('dv-open');
      this.pillEl.setAttribute('aria-expanded', 'true');
    }
    requestAnimationFrame(() => {
      if (this._isOpen) this._backdropEl.classList.add('dv-visible');
    });
    if (this.onModalToggle) this.onModalToggle(true);
  }

  close() {
    if (this._destroyed || !this._isOpen) return;
    this._isOpen = false;
    this._hideCardTooltip();
    this._backdropEl.classList.remove('dv-visible');
    this._backdropEl.classList.add('dv-hidden');
    if (this.pillEl) {
      this.pillEl.classList.remove('dv-open');
      this.pillEl.setAttribute('aria-expanded', 'false');
    }
    if (this.onModalToggle) this.onModalToggle(false);
  }

  toggle() {
    if (this._isOpen) this.close();
    else this.open();
  }

  isOpen() {
    return this._isOpen;
  }

  destroy() {
    if (this._destroyed) return;
    this._destroyed = true;
    clearTimeout(this._peekTimer);
    if (this.pillEl) {
      this.pillEl.removeEventListener('click', this._bound.onPillClick);
      this.pillEl.removeEventListener('mouseenter', this._bound.onPillEnter);
      this.pillEl.removeEventListener('mouseleave', this._bound.onPillLeave);
      this.pillEl.removeEventListener('focus', this._bound.onPillFocus);
      this.pillEl.removeEventListener('blur', this._bound.onPillBlur);
      this.pillEl.removeEventListener('keydown', this._bound.onPillKey);
    }
    if (this._backdropEl) {
      this._backdropEl.removeEventListener('click', this._bound.onBackdropClick);
      this._backdropEl.remove();
    }
    if (this._peekEl) this._peekEl.remove();
    if (this._cardTipEl) this._cardTipEl.remove();
    window.removeEventListener('keydown', this._bound.onKeyDown, true);
    window.removeEventListener('resize', this._bound.onResize);
  }
}
