// Joker's Gambit — Visual Effects Engine (FX Particles, Glass Shatter, 3-Tier Balatro Fire,
// Unclipped Viewport Pop Badges, Damped Shake, Hitstop, Odometer Rolling & Big-Number Formatter)

const VFX_STYLE_ID = 'vfx-engine-styles';

const TONE_GLOW = {
  chips: 'rgba(0, 147, 255, 0.92)',
  mult: 'rgba(254, 95, 85, 0.95)',
  xmult: 'rgba(168, 85, 247, 0.95)',
  gold: 'rgba(245, 183, 0, 0.95)',
  debuff: 'rgba(248, 113, 113, 0.85)',
  shatter: 'rgba(56, 189, 248, 0.95)',
  retrigger: 'rgba(192, 132, 252, 0.95)',
};

const SHAKE_PRESETS = {
  light: { amp: 2.5, duration: 100, rot: 0.12 },
  medium: { amp: 5.5, duration: 180, rot: 0.28 },
  heavy: { amp: 10.0, duration: 260, rot: 0.52 },
};

/**
 * Formats numbers for Balatro-style HUD displays:
 * - Up to 999,999: integer comma formatting ("12,450")
 * - 1M..999.99M: "1.24M"
 * - 1B..999.99B: "3.50B"
 * - >= 1e12: scientific notation ("1.20e12")
 */
export function formatNum(n) {
  const num = Number(n);
  if (!Number.isFinite(num)) return '0';
  const sign = num < 0 ? '-' : '';
  const abs = Math.abs(num);

  if (abs < 1_000_000) {
    if (Math.abs(abs - Math.round(abs)) < 1e-6) {
      return sign + Math.round(abs).toLocaleString('en-US');
    }
    const rounded = Number(abs.toFixed(2));
    return sign + rounded.toLocaleString('en-US', { maximumFractionDigits: 2 });
  }
  if (abs < 1_000_000_000) {
    const m = abs / 1_000_000;
    if (m >= 999.995) return sign + '1.00B';
    return sign + m.toFixed(2) + 'M';
  }
  if (abs < 1_000_000_000_000) {
    const b = abs / 1_000_000_000;
    if (b >= 999.995) return sign + '1.00e12';
    return sign + b.toFixed(2) + 'B';
  }
  return sign + abs.toExponential(2).replace('+', '');
}

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function injectVfxStyles() {
  if (typeof document === 'undefined') return;
  if (document.getElementById(VFX_STYLE_ID)) return;

  const style = document.createElement('style');
  style.id = VFX_STYLE_ID;
  style.textContent = `
    .vfx-pop-layer {
      position: fixed;
      inset: 0;
      pointer-events: none;
      z-index: 950;
      overflow: visible;
    }

    .vfx-fire-canvas {
      position: absolute;
      left: -16px;
      top: -46px;
      width: calc(100% + 32px);
      height: calc(100% + 56px);
      pointer-events: none;
      z-index: 0;
      mix-blend-mode: screen;
    }

    .score-machine > :not(.vfx-fire-canvas) {
      position: relative;
      z-index: 2;
    }

    .score-machine .hand-name {
      text-shadow:
        0 1px 3px rgba(0, 0, 0, 0.92),
        0 0 8px rgba(0, 0, 0, 0.72);
    }

    .score-machine .hand-level {
      background: rgba(10, 22, 36, 0.86);
      text-shadow: 0 1px 2px rgba(0, 0, 0, 0.85);
    }

    .vfx-pop-badge {
      position: fixed;
      left: 0;
      top: 0;
      pointer-events: none;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      padding: 4px 12px;
      border-radius: 999px;
      font-family: "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", "Segoe UI", system-ui, sans-serif;
      font-size: 17px;
      font-weight: 900;
      line-height: 1.15;
      letter-spacing: 0.3px;
      white-space: nowrap;
      font-variant-numeric: tabular-nums;
      color: #ffffff;
      border: 2px solid rgba(255, 255, 255, 0.85);
      text-shadow:
        0 2px 0 rgba(0, 0, 0, 0.85),
        0 0 6px rgba(0, 0, 0, 0.55);
      box-shadow:
        0 7px 18px rgba(0, 0, 0, 0.52),
        0 2px 0 rgba(0, 0, 0, 0.72),
        inset 0 1px 0 rgba(255, 255, 255, 0.42);
      will-change: transform, opacity;
      z-index: 951;
    }

    .vfx-pop-badge.tone-chips {
      background: linear-gradient(180deg, #1ea7ff 0%, #0077e6 60%, #0058b3 100%);
      border-color: #b9e4ff;
      box-shadow:
        0 6px 18px rgba(0, 147, 255, 0.55),
        0 2px 0 rgba(0, 29, 68, 0.9),
        inset 0 1px 0 rgba(255, 255, 255, 0.48);
    }

    .vfx-pop-badge.tone-mult {
      background: linear-gradient(180deg, #ff7066 0%, #fe5f55 52%, #c8251d 100%);
      border-color: #ffd1cd;
      box-shadow:
        0 6px 18px rgba(254, 95, 85, 0.58),
        0 2px 0 rgba(74, 12, 10, 0.92),
        inset 0 1px 0 rgba(255, 255, 255, 0.45);
    }

    .vfx-pop-badge.tone-xmult {
      font-size: 19px;
      padding: 5px 14px;
      background: linear-gradient(135deg, #ff8f00 0%, #ec2f6a 52%, #a855f7 100%);
      border-color: #fef08a;
      box-shadow:
        0 0 22px rgba(255, 143, 0, 0.65),
        0 6px 20px rgba(168, 85, 247, 0.58),
        0 2px 0 rgba(59, 7, 100, 0.92),
        inset 0 1px 0 rgba(255, 255, 255, 0.55);
    }

    .vfx-pop-badge.tone-gold {
      background: linear-gradient(180deg, #ffd13b 0%, #f5b700 55%, #b87400 100%);
      border-color: #fff5c2;
      color: #fffef5;
      text-shadow:
        0 2px 0 rgba(62, 32, 0, 0.92),
        0 0 7px rgba(0, 0, 0, 0.65);
      box-shadow:
        0 6px 18px rgba(245, 183, 0, 0.6),
        0 2px 0 rgba(66, 36, 0, 0.92),
        inset 0 1px 0 rgba(255, 255, 255, 0.6);
    }

    .vfx-pop-badge.tone-debuff {
      background: linear-gradient(180deg, #475569 0%, #27303f 65%, #1e1b24 100%);
      border-color: #f87171;
      color: #fecaca;
      box-shadow:
        0 6px 16px rgba(153, 27, 27, 0.55),
        0 2px 0 rgba(15, 23, 42, 0.95);
    }

    .vfx-pop-badge.tone-shatter {
      background: linear-gradient(180deg, #7dd3fc 0%, #0ea5e9 55%, #0369a1 100%);
      border-color: #f0f9ff;
      color: #ffffff;
      box-shadow:
        0 0 20px rgba(125, 211, 252, 0.78),
        0 5px 16px rgba(2, 132, 199, 0.6),
        0 2px 0 rgba(8, 47, 73, 0.92);
    }

    .vfx-pop-badge.tone-retrigger {
      background: linear-gradient(180deg, #d8b4fe 0%, #c084fc 45%, #7e22ce 100%);
      border-color: #f5e9ff;
      box-shadow:
        0 0 20px rgba(192, 132, 252, 0.72),
        0 5px 16px rgba(126, 34, 206, 0.55),
        0 2px 0 rgba(46, 16, 101, 0.92);
    }

    .fire-t1 {
      border-color: #fb923c !important;
      box-shadow:
        0 0 18px rgba(251, 146, 60, 0.85),
        inset 0 0 12px rgba(254, 215, 170, 0.35) !important;
    }

    .fire-t2 {
      border-color: #fde047 !important;
      box-shadow:
        0 0 26px rgba(255, 140, 0, 0.96),
        0 0 42px rgba(251, 191, 36, 0.55),
        inset 0 0 16px rgba(254, 240, 138, 0.52) !important;
    }

    .fire-t3 {
      border-color: #a5f3fc !important;
      box-shadow:
        0 0 28px rgba(56, 189, 248, 0.98),
        0 0 48px rgba(129, 140, 248, 0.72),
        inset 0 0 18px rgba(224, 242, 254, 0.68) !important;
    }
  `;
  document.head.appendChild(style);
}

export class VfxEngine {
  constructor({
    fxCanvas = null,
    shakeTargetEl = null,
    scoreMachineEl = null,
    chipsBoxEl = null,
    multBoxEl = null,
    popLayerEl = null,
  } = {}) {
    injectVfxStyles();

    this.fxCanvas = fxCanvas;
    this.fxCtx = fxCanvas ? fxCanvas.getContext('2d') : null;
    this.shakeTargetEl = shakeTargetEl;
    this.scoreMachineEl = scoreMachineEl;
    this.chipsBoxEl = chipsBoxEl;
    this.multBoxEl = multBoxEl;

    this.reducedMotion =
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (typeof window !== 'undefined' && typeof window.matchMedia === 'function') {
      const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
      this._onReducedMotionChange = (ev) => this.setReducedMotion(ev.matches);
      if (typeof mq.addEventListener === 'function') {
        mq.addEventListener('change', this._onReducedMotionChange);
        this._reducedMotionMq = mq;
      }
    }

    this._destroyed = false;
    this._dpr = 1;
    this._fxW = 0;
    this._fxH = 0;
    this._fxWasDirty = false;

    // Pop layer (always viewport-fixed so Jokers / Cards / Held cards never clip)
    this._ownsPopLayer = false;
    if (popLayerEl) {
      this.popLayerEl = popLayerEl;
      this.popLayerEl.classList.add('vfx-pop-layer');
    } else if (typeof document !== 'undefined') {
      const existing = document.getElementById('vfx-pop-layer');
      if (existing) {
        this.popLayerEl = existing;
      } else {
        const layer = document.createElement('div');
        layer.id = 'vfx-pop-layer';
        layer.className = 'vfx-pop-layer';
        layer.setAttribute('aria-hidden', 'true');
        document.body.appendChild(layer);
        this.popLayerEl = layer;
        this._ownsPopLayer = true;
      }
    } else {
      this.popLayerEl = null;
    }

    // Dedicated Balatro Fire Canvas mounted inside scoreMachineEl
    this.fireCanvas = null;
    this.fireCtx = null;
    this._fireW = 0;
    this._fireH = 0;
    this._fireTarget = 0;
    this._fireCurrent = 0;
    this._fireParticles = [];
    this._fireSpawnCarry = 0;
    this._fireWasDirty = false;
    this._fireTime = 0;
    this._fireZones = null;
    this._fireZoneMeasureAt = 0;

    this._initFireCanvas();

    // Main FX particles, flying coins & shockwave rings
    this._particles = [];
    this._shards = [];
    this._rings = [];
    this._coins = [];

    // Damped sinusoidal shake state
    this._shake = {
      active: false,
      elapsed: 0,
      duration: 0,
      amp: 0,
      rot: 0,
      phaseX: 0,
      phaseY: 0,
    };

    // Active animations / timers / rolls
    this._pulseAnims = new WeakMap();
    this._activeRolls = new Map();
    this._hitstopTimers = new Set();
    this._recentAnchorPops = new Map();

    // Resize handling
    this._onResize = () => {
      this._resizeFxCanvas();
      this._resizeFireCanvas();
      this._fireZoneMeasureAt = 0;
    };
    if (typeof window !== 'undefined') {
      window.addEventListener('resize', this._onResize, { passive: true });
    }
    this._resizeFxCanvas();
    this._resizeFireCanvas();

    // 60fps RAF loop
    this._rafId = null;
    this._lastTs = typeof performance !== 'undefined' ? performance.now() : 0;
    this._loop = (ts) => {
      if (this._destroyed) return;
      const dt = Math.min(0.05, Math.max(0.001, (ts - this._lastTs) / 1000));
      this._lastTs = ts;
      this._stepFx(dt);
      this._stepFire(dt, ts);
      this._stepShake(dt);
      this._rafId = requestAnimationFrame(this._loop);
    };
    if (typeof requestAnimationFrame === 'function') {
      this._rafId = requestAnimationFrame(this._loop);
    }
  }

  _initFireCanvas() {
    if (!this.scoreMachineEl || typeof document === 'undefined') return;
    const computed =
      typeof window !== 'undefined' && window.getComputedStyle
        ? window.getComputedStyle(this.scoreMachineEl)
        : null;
    if (computed && computed.position === 'static') {
      this.scoreMachineEl.style.position = 'relative';
    }
    if (computed && computed.overflow !== 'visible') {
      this.scoreMachineEl.style.overflow = 'visible';
    }

    const canvas = document.createElement('canvas');
    canvas.className = 'vfx-fire-canvas';
    canvas.setAttribute('aria-hidden', 'true');
    this.scoreMachineEl.insertBefore(canvas, this.scoreMachineEl.firstChild);
    this.fireCanvas = canvas;
    this.fireCtx = canvas.getContext('2d');
  }

  _resizeFxCanvas() {
    if (!this.fxCanvas || !this.fxCtx || typeof window === 'undefined') return;
    this._dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = this.fxCanvas.clientWidth || window.innerWidth;
    const h = this.fxCanvas.clientHeight || window.innerHeight;
    if (w === this._fxW && h === this._fxH && this.fxCanvas.width === Math.floor(w * this._dpr)) {
      return;
    }
    this._fxW = w;
    this._fxH = h;
    this.fxCanvas.width = Math.max(1, Math.floor(w * this._dpr));
    this.fxCanvas.height = Math.max(1, Math.floor(h * this._dpr));
    this.fxCtx.setTransform(this._dpr, 0, 0, this._dpr, 0, 0);
  }

  _resizeFireCanvas() {
    if (!this.fireCanvas || !this.fireCtx || typeof window === 'undefined') return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const rect = this.fireCanvas.getBoundingClientRect();
    const w = Math.round(rect.width);
    const h = Math.round(rect.height);
    if (w <= 0 || h <= 0) return;
    if (w === this._fireW && h === this._fireH && this.fireCanvas.width === Math.floor(w * dpr)) {
      return;
    }
    this._fireW = w;
    this._fireH = h;
    this.fireCanvas.width = Math.max(1, Math.floor(w * dpr));
    this.fireCanvas.height = Math.max(1, Math.floor(h * dpr));
    this.fireCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  _measureFireZones(ts) {
    if (!this.fireCanvas) return null;
    if (this._fireZones && ts - this._fireZoneMeasureAt < 250) return this._fireZones;
    this._resizeFireCanvas();
    const fcRect = this.fireCanvas.getBoundingClientRect();
    if (fcRect.width <= 0 || fcRect.height <= 0) return null;

    const zones = [];
    for (const box of [this.chipsBoxEl, this.multBoxEl]) {
      if (!box) continue;
      const r = box.getBoundingClientRect();
      if (r.width > 4 && r.height > 4) {
        zones.push({
          left: r.left - fcRect.left,
          top: r.top - fcRect.top,
          width: r.width,
          height: r.height,
        });
      }
    }
    if (zones.length === 0) {
      zones.push({
        left: 20,
        top: fcRect.height * 0.42,
        width: Math.max(40, fcRect.width - 40),
        height: Math.max(30, fcRect.height * 0.36),
      });
    }
    this._fireZones = zones;
    this._fireZoneMeasureAt = ts;
    return zones;
  }

  setReducedMotion(flag) {
    this.reducedMotion = !!flag;
    if (this.reducedMotion && this._shake.active) {
      this._shake.active = false;
      if (this.shakeTargetEl) {
        this.shakeTargetEl.style.transform = '';
      }
    }
  }

  /**
   * Spawn vibrant glowing spark/diamond/confetti burst on #fx-canvas.
   */
  burst(x, y, color = '#fbbf24', count = 18, opts = {}) {
    if (this._destroyed || !this.fxCtx) return;
    if (!Number.isFinite(x) || !Number.isFinite(y)) return;

    const actualCount = this.reducedMotion ? Math.min(6, Math.max(3, Math.round(count * 0.3))) : count;
    const shapes = opts.shapes || ['diamond', 'spark', 'confetti'];
    const palette = Array.isArray(opts.palette) && opts.palette.length > 0 ? opts.palette : [color, '#ffffff', color];
    const baseSpeed = opts.speed ?? (this.reducedMotion ? 2.8 : 5.4);
    const gravity = opts.gravity ?? 0.22;
    const drag = opts.drag ?? 0.965;
    const upwardBias = opts.upwardBias ?? 1.8;
    const baseSize = opts.size ?? 5.5;

    for (let i = 0; i < actualCount; i++) {
      const angle = (Math.PI * 2 * i) / actualCount + (Math.random() - 0.5) * 0.55;
      const sp = baseSpeed * (0.45 + Math.random() * 0.85);
      const shape = shapes[i % shapes.length];
      const pColor = palette[i % palette.length];
      this._particles.push({
        x,
        y,
        vx: Math.cos(angle) * sp,
        vy: Math.sin(angle) * sp - upwardBias * (0.4 + Math.random() * 0.8),
        gravity,
        drag,
        size: baseSize * (0.6 + Math.random() * 0.75),
        shape,
        color: pColor,
        rot: Math.random() * Math.PI * 2,
        vrot: (Math.random() - 0.5) * 0.28,
        spin: Math.random() * Math.PI * 2,
        vspin: 0.14 + Math.random() * 0.2,
        life: 1,
        decay: (opts.decay ?? 0.018) * (0.75 + Math.random() * 0.65),
      });
    }

    if (!this.reducedMotion && (opts.ring || actualCount >= 22)) {
      this._rings.push({
        x,
        y,
        radius: 8,
        maxRadius: opts.ringRadius ?? 72,
        color,
        life: 1,
        decay: 0.055,
        lineWidth: 3.5,
      });
    }
  }

  /**
   * Shatter a glass card into crystalline triangle shards bursting from a DOMRect (or Element).
   */
  shatterCard(rectOrEl, color = '#93c5fd') {
    if (this._destroyed || !this.fxCtx || !rectOrEl) return;
    const rect =
      typeof rectOrEl.getBoundingClientRect === 'function'
        ? rectOrEl.getBoundingClientRect()
        : rectOrEl;
    if (!rect || !Number.isFinite(rect.left) || !Number.isFinite(rect.top)) return;

    const w = Math.max(24, rect.width || 80);
    const h = Math.max(32, rect.height || 112);
    const cx = rect.left + w * 0.5;
    const cy = rect.top + h * 0.5;

    const shardCount = this.reducedMotion ? 8 : 22;
    const cols = 4;
    const rows = Math.ceil(shardCount / cols);

    for (let i = 0; i < shardCount; i++) {
      const col = i % cols;
      const row = Math.floor(i / cols);
      const px = rect.left + ((col + 0.15 + Math.random() * 0.7) / cols) * w;
      const py = rect.top + ((row + 0.15 + Math.random() * 0.7) / rows) * h;

      const dx = px - cx;
      const dy = py - cy;
      const dist = Math.hypot(dx, dy) || 1;
      const burstSpeed = (this.reducedMotion ? 2.2 : 3.8) + Math.random() * 4.8;
      const vx = (dx / dist) * burstSpeed + (Math.random() - 0.5) * 2.2;
      const vy = (dy / dist) * burstSpeed - 2.4 - Math.random() * 2.5;

      // Irregular crystalline glass triangle vertices
      const sz = 9 + Math.random() * 14;
      const a0 = Math.random() * Math.PI * 2;
      const a1 = a0 + 1.5 + Math.random() * 1.1;
      const a2 = a1 + 1.5 + Math.random() * 1.1;
      const pts = [
        [Math.cos(a0) * sz, Math.sin(a0) * sz],
        [Math.cos(a1) * sz * (0.65 + Math.random() * 0.5), Math.sin(a1) * sz * (0.65 + Math.random() * 0.5)],
        [Math.cos(a2) * sz * (0.55 + Math.random() * 0.6), Math.sin(a2) * sz * (0.55 + Math.random() * 0.6)],
      ];

      this._shards.push({
        x: px,
        y: py,
        vx,
        vy,
        gravity: 0.34,
        drag: 0.985,
        pts,
        rot: Math.random() * Math.PI * 2,
        vrot: (Math.random() - 0.5) * 0.34,
        glintPhase: Math.random() * Math.PI * 2,
        color,
        life: 1,
        decay: 0.015 + Math.random() * 0.014,
      });
    }

    // Crisp crystalline sparkles & shockwave ring
    this.burst(cx, cy, color, this.reducedMotion ? 5 : 14, {
      shapes: ['diamond', 'spark'],
      palette: ['#ffffff', '#e0f2fe', color, '#38bdf8'],
      speed: 6.2,
      gravity: 0.14,
      upwardBias: 1.4,
      size: 4.5,
      ring: true,
      ringRadius: Math.max(w, h) * 0.85,
    });
  }

  /**
   * Spawn an unclipped high-contrast Balatro bouncy pill badge over an Element or DOMRect.
   */
  pop(anchorElOrRect, text, tone = 'chips', opts = {}) {
    if (this._destroyed || !this.popLayerEl || typeof document === 'undefined') return null;

    const badge = document.createElement('div');
    const safeTone = TONE_GLOW[tone] ? tone : 'chips';
    badge.className = `vfx-pop-badge tone-${safeTone}`;
    badge.textContent = String(text ?? '');
    if (opts.fontSize) badge.style.fontSize = `${opts.fontSize}px`;

    // Resolve anchor coordinates in viewport space
    const vw = window.innerWidth || 1280;
    const vh = window.innerHeight || 800;
    let x = vw * 0.5;
    let y = vh * 0.42;
    let anchorKey = 'center';

    if (anchorElOrRect) {
      const r =
        typeof anchorElOrRect.getBoundingClientRect === 'function'
          ? anchorElOrRect.getBoundingClientRect()
          : anchorElOrRect;
      if (r && Number.isFinite(r.left) && Number.isFinite(r.top)) {
        const rw = r.width ?? 0;
        x = r.left + rw * 0.5;
        y = r.top - 24;
        anchorKey = `${Math.round(x / 24)}:${Math.round(y / 24)}`;
      }
    }

    // Slight anti-overlap stagger when multiple pops fire on the same anchor rapidly
    const now = performance.now();
    const prev = this._recentAnchorPops.get(anchorKey);
    let stackIdx = 0;
    if (prev && now - prev.ts < 240) {
      stackIdx = (prev.idx + 1) % 4;
    }
    this._recentAnchorPops.set(anchorKey, { ts: now, idx: stackIdx });
    if (this._recentAnchorPops.size > 32) {
      for (const [k, v] of this._recentAnchorPops) {
        if (now - v.ts > 400) this._recentAnchorPops.delete(k);
      }
    }

    x += (opts.offsetX || 0) + (stackIdx === 0 ? 0 : (stackIdx % 2 === 1 ? 14 : -14));
    y += (opts.offsetY || 0) - stackIdx * 24;

    // Position temporarily to measure width/height accurately, then viewport-clamp
    const bw = Math.min(240, Math.max(72, String(text ?? '').length * 11 + 28));
    const bh = 32;
    const margin = opts.margin ?? 16;
    const clampedX = clamp(x, margin + bw * 0.5, Math.max(margin + bw * 0.5, vw - margin - bw * 0.5));
    const clampedY = clamp(y, margin + bh * 0.5 + 18, Math.max(margin + bh * 0.5 + 18, vh - margin - bh * 0.5));

    badge.style.left = `${clampedX}px`;
    badge.style.top = `${clampedY}px`;
    badge.style.transform = 'translate(-50%, -50%)';
    this.popLayerEl.appendChild(badge);

    const speedMult = opts.speedMult && opts.speedMult > 0 ? opts.speedMult : 1;
    const duration = Math.max(280, Math.round((opts.duration ?? 720) / speedMult));
    const tilt = this.reducedMotion ? 0 : (Math.random() - 0.5) * 11;

    const cleanup = () => {
      if (badge.parentNode) badge.parentNode.removeChild(badge);
    };

    if (typeof badge.animate === 'function') {
      const keyframes = this.reducedMotion
        ? [
            { transform: 'translate(-50%, -50%) scale(0.92)', opacity: 0, offset: 0 },
            { transform: 'translate(-50%, -58%) scale(1)', opacity: 1, offset: 0.18 },
            { transform: 'translate(-50%, -66%) scale(1)', opacity: 1, offset: 0.74 },
            { transform: 'translate(-50%, -82%) scale(0.96)', opacity: 0, offset: 1 },
          ]
        : [
            { transform: `translate(-50%, -30%) scale(0.32) rotate(${(-tilt * 1.4).toFixed(1)}deg)`, opacity: 0, offset: 0 },
            { transform: `translate(-50%, -62%) scale(1.24) rotate(${tilt.toFixed(1)}deg)`, opacity: 1, offset: 0.18 },
            { transform: 'translate(-50%, -68%) scale(1.0) rotate(0deg)', opacity: 1, offset: 0.32 },
            { transform: 'translate(-50%, -82%) scale(1.02) rotate(0deg)', opacity: 1, offset: 0.68 },
            { transform: 'translate(-50%, -126%) scale(0.86) rotate(0deg)', opacity: 0, offset: 1 },
          ];
      const anim = badge.animate(keyframes, {
        duration,
        easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
        fill: 'forwards',
      });
      anim.onfinish = cleanup;
      anim.oncancel = cleanup;
    } else {
      setTimeout(cleanup, duration);
    }

    return badge;
  }

  /**
   * Set target fire heat level in [0, 1]:
   * - 0: smoothly extinguished
   * - (0, 0.5): Tier 1 warm orange-amber flames
   * - [0.5, 0.82): Tier 2 blazing orange-gold flames + embers
   * - [0.82, 1]: Tier 3 electric blue-white overkill plasma flame
   */
  setFire(level = 0) {
    const lv = clamp(Number(level) || 0, 0, 1);
    this._fireTarget = lv;

    const boxes = [this.chipsBoxEl, this.multBoxEl].filter(Boolean);
    for (const box of boxes) {
      box.classList.remove('fire-t1', 'fire-t2', 'fire-t3', 'on-fire');
      if (lv > 0.001) {
        box.classList.add('on-fire');
        if (lv >= 0.82) box.classList.add('fire-t3');
        else if (lv >= 0.5) box.classList.add('fire-t2');
        else box.classList.add('fire-t1');
      }
    }
  }

  /**
   * Snappy Web Animations API scale + glow punch for HUD Chips/Mult boxes.
   */
  pulseBox(el, tone = 'chips') {
    if (!el || this._destroyed) return;
    const prev = this._pulseAnims.get(el);
    if (prev) {
      try {
        prev.cancel();
      } catch {
        // Ignore cancel errors
      }
    }

    const glow = TONE_GLOW[tone] || TONE_GLOW.chips;
    if (typeof el.animate === 'function') {
      const peakScale = this.reducedMotion ? 1.04 : 1.22;
      const anim = el.animate(
        [
          { transform: 'scale(1)', filter: 'brightness(1)' },
          {
            transform: `scale(${peakScale})`,
            filter: `brightness(1.28) drop-shadow(0 0 14px ${glow})`,
            offset: 0.28,
          },
          { transform: 'scale(1)', filter: 'brightness(1)' },
        ],
        {
          duration: 160,
          easing: 'cubic-bezier(0.34, 1.56, 0.64, 1)',
        }
      );
      this._pulseAnims.set(el, anim);
      anim.onfinish = () => {
        if (this._pulseAnims.get(el) === anim) this._pulseAnims.delete(el);
      };
    }
  }

  /**
   * Damped sinusoidal shake on shakeTargetEl ('light' | 'medium' | 'heavy').
   */
  shake(tier = 'light') {
    if (this._destroyed || this.reducedMotion || !this.shakeTargetEl) return;
    const preset =
      typeof tier === 'object' && tier !== null
        ? {
            amp: Number(tier.amp ?? tier.mag ?? 5),
            duration: Number(tier.duration ?? 180),
            rot: Number(tier.rot ?? 0.25),
          }
        : SHAKE_PRESETS[tier] || SHAKE_PRESETS.light;

    // Upgrade if stronger or reset if inactive
    if (!this._shake.active || preset.amp >= this._shake.amp * 0.85) {
      this._shake.active = true;
      this._shake.elapsed = 0;
      this._shake.duration = preset.duration / 1000;
      this._shake.amp = preset.amp;
      this._shake.rot = preset.rot;
      this._shake.phaseX = Math.random() * Math.PI * 2;
      this._shake.phaseY = Math.random() * Math.PI * 2;
    }
  }

  /**
   * Expand dual concentric retrigger halo + directional sparks around a card/joker.
   */
  retriggerHalo(elOrRect, color = '#f43f5e') {
    if (this._destroyed || !this.fxCtx || !elOrRect) return;
    const r = typeof elOrRect.getBoundingClientRect === 'function' ? elOrRect.getBoundingClientRect() : elOrRect;
    if (!r || !Number.isFinite(r.left) || !Number.isFinite(r.top)) return;
    const cx = r.left + (r.width || 80) * 0.5;
    const cy = r.top + (r.height || 110) * 0.5;
    const maxR = Math.max(r.width || 80, r.height || 110) * 0.72;

    if (!this.reducedMotion) {
      this._rings.push({
        x: cx, y: cy, radius: 14, maxRadius: maxR, color, life: 1, decay: 0.052, lineWidth: 4,
      });
      this._rings.push({
        x: cx, y: cy, radius: 6, maxRadius: maxR * 0.76, color: '#fef08a', life: 1, decay: 0.068, lineWidth: 2.5,
      });
    }
    this.burst(cx, cy, color, this.reducedMotion ? 4 : 12, {
      shapes: ['diamond', 'spark'],
      palette: [color, '#fef08a', '#ffffff'],
      speed: 4.4,
      gravity: 0.1,
      upwardBias: 0.8,
      size: 4.5,
    });
  }

  /**
   * Arcane swirl flash when a Tarot / Planet transforms, enchants, or destroys a card.
   */
  cardTransformFlash(elOrRect, color = '#c084fc') {
    if (this._destroyed || !this.fxCtx || !elOrRect) return;
    const r = typeof elOrRect.getBoundingClientRect === 'function' ? elOrRect.getBoundingClientRect() : elOrRect;
    if (!r || !Number.isFinite(r.left) || !Number.isFinite(r.top)) return;
    const cx = r.left + (r.width || 88) * 0.5;
    const cy = r.top + (r.height || 124) * 0.5;
    this.burst(cx, cy, color, this.reducedMotion ? 5 : 22, {
      shapes: ['diamond', 'spark', 'confetti'],
      palette: [color, '#fde047', '#ffffff', '#7dd3fc'],
      speed: 5.8,
      gravity: 0.14,
      upwardBias: 2.2,
      size: 5.2,
      ring: true,
      ringRadius: 78,
    });
  }

  /**
   * Ceremonial pack-opening burst.
   */
  packRevealBurst(x, y, color = '#fbbf24') {
    if (this._destroyed || !this.fxCtx) return;
    this.burst(x, y, color, this.reducedMotion ? 6 : 32, {
      shapes: ['diamond', 'confetti', 'spark'],
      palette: [color, '#fde047', '#ffffff', '#38bdf8', '#f472b6'],
      speed: 6.8,
      gravity: 0.18,
      upwardBias: 2.8,
      size: 6,
      ring: true,
      ringRadius: 120,
    });
  }

  /**
   * Cosmic dual-ring shockwave + stardust burst for Poker Hand Level-Up.
   */
  planetShockwave(x, y, color = '#38bdf8') {
    if (this._destroyed || !this.fxCtx) return;
    if (!Number.isFinite(x) || !Number.isFinite(y)) return;

    if (!this.reducedMotion) {
      this._rings.push({
        x, y, radius: 18, maxRadius: 185, color, life: 1, decay: 0.036, lineWidth: 5,
      });
      this._rings.push({
        x, y, radius: 10, maxRadius: 128, color: '#fef08a', life: 1, decay: 0.048, lineWidth: 3,
      });
    }
    this.burst(x, y, color, this.reducedMotion ? 6 : 36, {
      shapes: ['diamond', 'spark', 'diamond'],
      palette: [color, '#ffffff', '#fde047', '#bae6fd'],
      speed: 7.4,
      gravity: 0.08,
      drag: 0.96,
      upwardBias: 1.6,
      size: 5.8,
      decay: 0.015,
    });
  }

  /**
   * Celebratory starburst for Skip Blind Tag reward reveal.
   */
  skipTagBurst(x, y, color = '#fbbf24') {
    if (this._destroyed || !this.fxCtx) return;
    if (!Number.isFinite(x) || !Number.isFinite(y)) return;

    if (!this.reducedMotion) {
      this._rings.push({
        x, y, radius: 14, maxRadius: 155, color, life: 1, decay: 0.042, lineWidth: 4.5,
      });
    }
    this.burst(x, y, color, this.reducedMotion ? 5 : 28, {
      shapes: ['diamond', 'confetti', 'spark'],
      palette: [color, '#fde047', '#ffffff', '#fb923c'],
      speed: 6.4,
      gravity: 0.16,
      upwardBias: 2.5,
      size: 5.5,
      decay: 0.016,
    });
  }

  /**
   * Lush coin fountain arcing from center stage toward HUD money counter.
   */
  moneyFountain(fromElOrRect, toElOrRect, amount = 12) {
    if (this._destroyed || !this.fxCtx || !toElOrRect) return;
    const count = clamp(Math.round(6 + amount * 0.45), 6, 18);
    const fr =
      fromElOrRect && typeof fromElOrRect.getBoundingClientRect === 'function'
        ? fromElOrRect.getBoundingClientRect()
        : fromElOrRect || { left: this._fxW * 0.5, top: this._fxH * 0.44, width: 0, height: 0 };
    const cx = fr.left + (fr.width || 0) * 0.5;
    const cy = fr.top + (fr.height || 0) * 0.5;

    this.burst(cx, cy, '#fbbf24', this.reducedMotion ? 5 : 24, {
      shapes: ['diamond', 'confetti'],
      palette: ['#fde047', '#fbbf24', '#ffffff', '#f59e0b'],
      speed: 6.2,
      gravity: 0.24,
      upwardBias: 3.6,
      size: 5.2,
      ring: true,
      ringRadius: 105,
    });
    this.coinFlight(fr, toElOrRect, count);
  }

  /**
   * Arc golden coin particles from an anchor toward the HUD money readout.
   */
  coinFlight(fromElOrRect, toElOrRect, count = 6) {
    if (this._destroyed || !this.fxCtx || this.reducedMotion || !fromElOrRect || !toElOrRect) return;
    const fr = typeof fromElOrRect.getBoundingClientRect === 'function' ? fromElOrRect.getBoundingClientRect() : fromElOrRect;
    const tr = typeof toElOrRect.getBoundingClientRect === 'function' ? toElOrRect.getBoundingClientRect() : toElOrRect;
    if (!fr || !tr || !Number.isFinite(fr.left) || !Number.isFinite(tr.left)) return;

    const sx = fr.left + (fr.width || 60) * 0.5;
    const sy = fr.top + (fr.height || 60) * 0.5;
    const tx = tr.left + (tr.width || 60) * 0.5;
    const ty = tr.top + (tr.height || 30) * 0.5;
    const n = clamp(Math.round(count) || 4, 2, 12);

    for (let i = 0; i < n; i++) {
      this._coins.push({
        sx: sx + (Math.random() - 0.5) * 28,
        sy: sy + (Math.random() - 0.5) * 20,
        cx: (sx + tx) * 0.5 + (Math.random() - 0.5) * 110,
        cy: Math.min(sy, ty) - 55 - Math.random() * 65,
        tx,
        ty,
        t: -i * 0.08,
        speed: 1.7 + Math.random() * 0.45,
        r: 5.5 + Math.random() * 2,
      });
    }
  }

  /**
   * Immediately finish any active odometer rolls & hitstop timers (used by animation skip).
   */
  skipActive() {
    for (const [targetEl, roll] of this._activeRolls) {
      cancelAnimationFrame(roll.rafId);
      if (roll.finalText !== undefined && targetEl) {
        targetEl.textContent = roll.finalText;
      }
      roll.resolve();
    }
    this._activeRolls.clear();
    for (const entry of this._hitstopTimers) {
      clearTimeout(entry.timer);
      entry.resolve();
    }
    this._hitstopTimers.clear();
  }

  /**
   * Brief dramatic hitstop pause (0ms if reducedMotion).
   */
  hitstop(ms) {
    if (this._destroyed || this.reducedMotion || !ms || ms <= 0) {
      return Promise.resolve();
    }
    return new Promise((resolve) => {
      const entry = { resolve, timer: null };
      entry.timer = setTimeout(() => {
        this._hitstopTimers.delete(entry);
        resolve();
      }, ms);
      this._hitstopTimers.add(entry);
    });
  }

  /**
   * Smoothly roll a numeric readout with ease-out quintic via requestAnimationFrame.
   * Cancels any prior roll on the same element.
   * Accepts either (el, from, to, durationMs, { onTick, format }) or (el, from, to, durationMs, onTick).
   */
  rollNumber(el, from, to, durationMs = 480, optsOrOnTick = {}) {
    const opts =
      typeof optsOrOnTick === 'function' ? { onTick: optsOrOnTick } : optsOrOnTick || {};
    const format = typeof opts.format === 'function' ? opts.format : formatNum;
    const onTick = typeof opts.onTick === 'function' ? opts.onTick : null;

    if (!el || this._destroyed) {
      return Promise.resolve();
    }

    // Cancel any existing roll on this element
    const prev = this._activeRolls.get(el);
    if (prev) {
      cancelAnimationFrame(prev.rafId);
      this._activeRolls.delete(el);
      prev.resolve();
    }

    const startVal = Number(from) || 0;
    const endVal = Number(to) || 0;
    const dur = Math.max(0, Number(durationMs) || 0);

    if (dur <= 16 || startVal === endVal || this.reducedMotion) {
      el.textContent = format(endVal);
      if (onTick) onTick(1);
      return Promise.resolve();
    }

    return new Promise((resolve) => {
      const startTime = performance.now();
      let lastTickTs = 0;
      const state = { rafId: 0, resolve, finalText: format(endVal) };
      this._activeRolls.set(el, state);

      const tick = (now) => {
        if (this._destroyed || this._activeRolls.get(el) !== state) return;
        const raw = clamp((now - startTime) / dur, 0, 1);
        // Ease-out quintic: rapid surge then silky deceleration
        const eased = 1 - Math.pow(1 - raw, 5);
        const current = startVal + (endVal - startVal) * eased;
        el.textContent = format(raw >= 1 ? endVal : Math.round(current));

        if (onTick && (raw >= 1 || now - lastTickTs >= 40)) {
          lastTickTs = now;
          onTick(raw);
        }

        if (raw >= 1) {
          this._activeRolls.delete(el);
          resolve();
        } else {
          state.rafId = requestAnimationFrame(tick);
        }
      };

      state.rafId = requestAnimationFrame(tick);
    });
  }

  _stepFx(dt) {
    if (!this.fxCtx) return;
    const hasWork =
      this._particles.length > 0 || this._shards.length > 0 || this._rings.length > 0 || this._coins.length > 0;
    if (!hasWork) {
      if (this._fxWasDirty) {
        this.fxCtx.clearRect(0, 0, this._fxW, this._fxH);
        this._fxWasDirty = false;
      }
      return;
    }

    this._fxWasDirty = true;
    const ctx = this.fxCtx;
    const stepScale = dt * 60;
    ctx.clearRect(0, 0, this._fxW, this._fxH);

    // 1. Expanding impact / shatter rings
    for (let i = this._rings.length - 1; i >= 0; i--) {
      const r = this._rings[i];
      r.life -= r.decay * stepScale;
      if (r.life <= 0) {
        this._rings.splice(i, 1);
        continue;
      }
      const p = 1 - r.life;
      const rad = lerp(r.radius, r.maxRadius, 1 - Math.pow(1 - p, 3));
      ctx.save();
      ctx.globalAlpha = r.life * 0.75;
      ctx.strokeStyle = r.color;
      ctx.lineWidth = Math.max(1, r.lineWidth * r.life);
      ctx.beginPath();
      ctx.arc(r.x, r.y, rad, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // 2. Glowing diamonds, sparks, confetti
    for (let i = this._particles.length - 1; i >= 0; i--) {
      const p = this._particles[i];
      const dragFactor = Math.pow(p.drag, stepScale);
      p.vx *= dragFactor;
      p.vy = p.vy * dragFactor + p.gravity * stepScale;
      p.x += p.vx * stepScale;
      p.y += p.vy * stepScale;
      p.rot += p.vrot * stepScale;
      p.spin += p.vspin * stepScale;
      p.life -= p.decay * stepScale;

      if (p.life <= 0) {
        this._particles.splice(i, 1);
        continue;
      }

      const alpha = clamp(p.life * 1.15, 0, 1);
      const sz = p.size * (0.45 + 0.55 * p.life);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.translate(p.x, p.y);

      if (p.shape === 'spark') {
        const ang = Math.atan2(p.vy, p.vx);
        const speedLen = Math.min(18, Math.hypot(p.vx, p.vy) * 2.2 + sz);
        ctx.rotate(ang);
        ctx.strokeStyle = p.color;
        ctx.lineCap = 'round';
        ctx.lineWidth = Math.max(1.5, sz * 0.42);
        ctx.beginPath();
        ctx.moveTo(-speedLen * 0.6, 0);
        ctx.lineTo(speedLen * 0.4, 0);
        ctx.stroke();
        // Hot white spark core
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = Math.max(0.8, sz * 0.18);
        ctx.beginPath();
        ctx.moveTo(-speedLen * 0.2, 0);
        ctx.lineTo(speedLen * 0.35, 0);
        ctx.stroke();
      } else if (p.shape === 'diamond') {
        ctx.rotate(p.rot);
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.moveTo(0, -sz * 1.35);
        ctx.lineTo(sz * 0.72, 0);
        ctx.lineTo(0, sz * 1.35);
        ctx.lineTo(-sz * 0.72, 0);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,0.75)';
        ctx.beginPath();
        ctx.arc(0, 0, sz * 0.28, 0, Math.PI * 2);
        ctx.fill();
      } else if (p.shape === 'confetti') {
        ctx.rotate(p.rot);
        const squash = Math.cos(p.spin);
        ctx.fillStyle = p.color;
        ctx.fillRect(-sz * 0.85, -sz * 0.48 * squash, sz * 1.7, sz * 0.96 * Math.abs(squash) + 1);
      } else {
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(0, 0, sz, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // 3. Crystalline glass triangle shards
    for (let i = this._shards.length - 1; i >= 0; i--) {
      const s = this._shards[i];
      const dragFactor = Math.pow(s.drag, stepScale);
      s.vx *= dragFactor;
      s.vy = s.vy * dragFactor + s.gravity * stepScale;
      s.x += s.vx * stepScale;
      s.y += s.vy * stepScale;
      s.rot += s.vrot * stepScale;
      s.glintPhase += 0.25 * stepScale;
      s.life -= s.decay * stepScale;

      if (s.life <= 0) {
        this._shards.splice(i, 1);
        continue;
      }

      const glint = 0.45 + 0.55 * Math.abs(Math.sin(s.glintPhase));
      ctx.save();
      ctx.translate(s.x, s.y);
      ctx.rotate(s.rot);
      ctx.globalAlpha = clamp(s.life * 1.15, 0, 1);

      ctx.beginPath();
      ctx.moveTo(s.pts[0][0], s.pts[0][1]);
      ctx.lineTo(s.pts[1][0], s.pts[1][1]);
      ctx.lineTo(s.pts[2][0], s.pts[2][1]);
      ctx.closePath();

      // Translucent ice fill + specular flash
      ctx.fillStyle = glint > 0.82 ? 'rgba(240, 249, 255, 0.88)' : s.color;
      ctx.globalAlpha = clamp(s.life * (0.45 + glint * 0.4), 0, 0.92);
      ctx.fill();

      // Crisp specular glass edge
      ctx.globalAlpha = clamp(s.life * 0.95, 0, 1);
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.25;
      ctx.stroke();

      ctx.restore();
    }

    // 4. Arcing golden coins toward HUD money counter
    for (let i = this._coins.length - 1; i >= 0; i--) {
      const c = this._coins[i];
      c.t += dt * c.speed;
      if (c.t < 0) continue;
      if (c.t >= 1) {
        this._coins.splice(i, 1);
        continue;
      }
      const u = 1 - c.t;
      const x = u * u * c.sx + 2 * u * c.t * c.cx + c.t * c.t * c.tx;
      const y = u * u * c.sy + 2 * u * c.t * c.cy + c.t * c.t * c.ty;
      const spinX = Math.max(0.28, Math.abs(Math.cos(c.t * Math.PI * 5)));
      ctx.save();
      ctx.translate(x, y);
      ctx.scale(spinX, 1);
      ctx.fillStyle = '#fbbf24';
      ctx.strokeStyle = '#fef08a';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(0, 0, c.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#92400e';
      ctx.font = 'bold 8px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('$', 0, 0.5);
      ctx.restore();
    }
  }

  _stepFire(dt, ts) {
    if (!this.fireCtx || !this.fireCanvas) return;

    // Smooth interpolation toward target heat level
    const rate = this._fireTarget > this._fireCurrent ? 5.8 : 4.2;
    this._fireCurrent += (this._fireTarget - this._fireCurrent) * Math.min(1, dt * rate);
    if (Math.abs(this._fireTarget - this._fireCurrent) < 0.002) {
      this._fireCurrent = this._fireTarget;
    }

    const active = this._fireCurrent > 0.003 || this._fireParticles.length > 0;
    if (!active) {
      if (this._fireWasDirty) {
        this.fireCtx.clearRect(0, 0, this._fireW, this._fireH);
        this._fireWasDirty = false;
      }
      return;
    }

    const zones = this._measureFireZones(ts);
    if (!zones || this._fireW <= 0 || this._fireH <= 0) return;

    this._fireWasDirty = true;
    this._fireTime += dt;
    const ctx = this.fireCtx;
    const lv = this._fireCurrent;
    const tier = lv >= 0.82 ? 3 : lv >= 0.5 ? 2 : 1;

    ctx.clearRect(0, 0, this._fireW, this._fireH);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';

    // Base warm/plasma rim glow hugging behind the top edges of Chips & Mult boxes
    const pulse = 0.88 + 0.12 * Math.sin(this._fireTime * (tier === 3 ? 16 : 10));
    for (const z of zones) {
      const cx = z.left + z.width * 0.5;
      const topY = z.top - 2;
      const rx = z.width * (0.68 + lv * 0.22);
      const ry = (20 + lv * 28) * pulse;
      const grad = ctx.createRadialGradient(cx, topY, 2, cx, topY - ry * 0.3, Math.max(rx, ry));
      if (tier === 3) {
        grad.addColorStop(0, `rgba(224, 248, 255, ${(0.44 * lv).toFixed(3)})`);
        grad.addColorStop(0.45, `rgba(56, 189, 248, ${(0.36 * lv).toFixed(3)})`);
        grad.addColorStop(0.8, `rgba(99, 102, 241, ${(0.18 * lv).toFixed(3)})`);
        grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
      } else if (tier === 2) {
        grad.addColorStop(0, `rgba(255, 246, 196, ${(0.4 * lv).toFixed(3)})`);
        grad.addColorStop(0.45, `rgba(255, 148, 20, ${(0.34 * lv).toFixed(3)})`);
        grad.addColorStop(0.82, `rgba(234, 60, 0, ${(0.16 * lv).toFixed(3)})`);
        grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
      } else {
        grad.addColorStop(0, `rgba(255, 224, 130, ${(0.34 * lv).toFixed(3)})`);
        grad.addColorStop(0.5, `rgba(255, 118, 20, ${(0.28 * lv).toFixed(3)})`);
        grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
      }
      ctx.fillStyle = grad;
      ctx.fillRect(cx - rx, topY - ry * 1.4, rx * 2, ry * 2.1);
    }

    // Spawn rising flame tongues & glowing embers along box top/outer perimeter
    if (lv > 0.01 && !this.reducedMotion) {
      const spawnPerSec = lerp(24, 88, lv);
      this._fireSpawnCarry += spawnPerSec * dt;
      const maxParticles = 76;

      while (this._fireSpawnCarry >= 1 && this._fireParticles.length < maxParticles) {
        this._fireSpawnCarry -= 1;
        const z = zones[Math.floor(Math.random() * zones.length)];
        const isEmber = Math.random() < (tier === 3 ? 0.34 : tier === 2 ? 0.24 : 0.16);
        const edgeX = z.left - 3 + Math.random() * (z.width + 6);
        const edgeY = z.top - 3 + Math.random() * 8;

        if (isEmber) {
          this._fireParticles.push({
            kind: 'ember',
            x: edgeX,
            y: edgeY,
            vx: (Math.random() - 0.5) * (tier === 3 ? 52 : 34),
            vy: -(48 + Math.random() * (45 + lv * 65)),
            size: 1.5 + Math.random() * 2.3,
            life: 1,
            decay: 0.9 + Math.random() * 0.9,
            swayPhase: Math.random() * Math.PI * 2,
            swaySpeed: 5 + Math.random() * 6,
            tier,
          });
        } else {
          this._fireParticles.push({
            kind: 'flame',
            x: edgeX,
            y: edgeY + 2,
            vx: (Math.random() - 0.5) * 16,
            vy: -(34 + Math.random() * (28 + lv * 52)),
            radius: lerp(9, 17, lv) * (0.7 + Math.random() * 0.65),
            life: 1,
            decay: lerp(1.9, 1.35, lv) * (0.8 + Math.random() * 0.45),
            swayPhase: Math.random() * Math.PI * 2,
            swaySpeed: 6 + Math.random() * 5,
            tier,
          });
        }
      }
    }

    // Update & render fire particles
    for (let i = this._fireParticles.length - 1; i >= 0; i--) {
      const p = this._fireParticles[i];
      p.life -= p.decay * dt;
      if (p.life <= 0) {
        this._fireParticles.splice(i, 1);
        continue;
      }

      p.swayPhase += p.swaySpeed * dt;
      const sway = Math.sin(p.swayPhase) * (p.kind === 'ember' ? 28 : 14);
      p.x += (p.vx + sway) * dt;
      p.y += p.vy * dt;

      const t = p.life; // 1 -> 0
      const pt = p.tier;

      if (p.kind === 'flame') {
        const rad = p.radius * (0.28 + 0.72 * t);
        const stretchY = 1.45;
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.scale(1, stretchY);
        const grad = ctx.createRadialGradient(0, 0, rad * 0.1, 0, 0, rad);
        if (pt === 3) {
          // Tier 3: electric blue-white overkill plasma
          grad.addColorStop(0, `rgba(255, 255, 255, ${(0.88 * t).toFixed(3)})`);
          grad.addColorStop(0.32, `rgba(125, 232, 255, ${(0.72 * t).toFixed(3)})`);
          grad.addColorStop(0.68, `rgba(37, 99, 235, ${(0.45 * t).toFixed(3)})`);
          grad.addColorStop(1, 'rgba(99, 102, 241, 0)');
        } else if (pt === 2) {
          // Tier 2: blazing orange-gold flames
          grad.addColorStop(0, `rgba(255, 250, 210, ${(0.84 * t).toFixed(3)})`);
          grad.addColorStop(0.34, `rgba(255, 196, 40, ${(0.72 * t).toFixed(3)})`);
          grad.addColorStop(0.7, `rgba(255, 78, 0, ${(0.42 * t).toFixed(3)})`);
          grad.addColorStop(1, 'rgba(180, 20, 0, 0)');
        } else {
          // Tier 1: warm orange-amber flames
          grad.addColorStop(0, `rgba(255, 232, 150, ${(0.74 * t).toFixed(3)})`);
          grad.addColorStop(0.4, `rgba(255, 146, 36, ${(0.62 * t).toFixed(3)})`);
          grad.addColorStop(0.78, `rgba(225, 65, 12, ${(0.32 * t).toFixed(3)})`);
          grad.addColorStop(1, 'rgba(150, 20, 0, 0)');
        }
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(0, 0, rad, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      } else {
        // Rising luminous ember / spark
        ctx.save();
        ctx.globalAlpha = clamp(t * 1.2, 0, 1);
        ctx.fillStyle =
          pt === 3 ? (t > 0.5 ? '#ffffff' : '#67e8f9') : pt === 2 ? '#fef08a' : '#fdba74';
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size * (0.45 + 0.55 * t), 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }

    ctx.restore();
  }

  _stepShake(dt) {
    if (!this._shake.active || !this.shakeTargetEl) return;
    this._shake.elapsed += dt;
    const progress = this._shake.elapsed / Math.max(0.001, this._shake.duration);
    if (progress >= 1) {
      this._shake.active = false;
      this.shakeTargetEl.style.transform = '';
      return;
    }

    // Damped sinusoidal oscillation (organic dual-frequency X/Y + subtle roll)
    const env = Math.exp(-3.6 * progress) * (1 - progress);
    const omega = 58;
    const tx = Math.sin(this._shake.elapsed * omega + this._shake.phaseX) * this._shake.amp * env;
    const ty = Math.cos(this._shake.elapsed * omega * 1.37 + this._shake.phaseY) * this._shake.amp * 0.82 * env;
    const rot = Math.sin(this._shake.elapsed * omega * 0.72) * this._shake.rot * env;

    this.shakeTargetEl.style.transform = `translate3d(${tx.toFixed(2)}px, ${ty.toFixed(2)}px, 0) rotate(${rot.toFixed(3)}deg)`;
  }

  destroy() {
    if (this._destroyed) return;
    this._destroyed = true;

    if (this._rafId !== null && typeof cancelAnimationFrame === 'function') {
      cancelAnimationFrame(this._rafId);
      this._rafId = null;
    }
    if (typeof window !== 'undefined') {
      window.removeEventListener('resize', this._onResize);
      if (this._reducedMotionMq && this._onReducedMotionChange) {
        this._reducedMotionMq.removeEventListener('change', this._onReducedMotionChange);
      }
    }

    for (const [, roll] of this._activeRolls) {
      cancelAnimationFrame(roll.rafId);
      roll.resolve();
    }
    this._activeRolls.clear();

    for (const entry of this._hitstopTimers) {
      clearTimeout(entry.timer);
      entry.resolve();
    }
    this._hitstopTimers.clear();

    if (this.shakeTargetEl) {
      this.shakeTargetEl.style.transform = '';
    }
    this.setFire(0);

    if (this.fxCtx) {
      this.fxCtx.clearRect(0, 0, this._fxW, this._fxH);
    }
    if (this.fireCanvas && this.fireCanvas.parentNode) {
      this.fireCanvas.parentNode.removeChild(this.fireCanvas);
    }
    if (this._ownsPopLayer && this.popLayerEl && this.popLayerEl.parentNode) {
      this.popLayerEl.parentNode.removeChild(this.popLayerEl);
    }
  }
}
