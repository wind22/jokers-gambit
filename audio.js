// Dual-Layer Retro Casino Lounge WebAudio Engine (BGM + Tactile Balatro Foley & Scoring SFX)
// Single AudioContext, silent pre-gesture, anti-clip DynamicsCompressor, visibility-safe,
// anti-fatigue ±4% pitch / ±1.5dB gain jitter, StereoPannerNode support, and continuous fire bed.

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

// Build a tiny valid 16-bit signed PCM all-zero silent WAV Data-URI (~100ms @ 8kHz mono).
// Playing a non-muted silent <audio> forces iOS AVAudioSession into Playback category
// so WebAudio plays cleanly over phone speakers even when the hardware silent switch is ON.
let _cachedSilentWavUri = null;
function getSilentWavDataUri() {
  if (_cachedSilentWavUri) return _cachedSilentWavUri;
  const sampleRate = 8000;
  const numSamples = 800; // 100ms
  const dataBytes = numSamples * 2;
  const totalBytes = 44 + dataBytes;
  const buf = new ArrayBuffer(totalBytes);
  const view = new DataView(buf);
  const writeStr = (off, s) => {
    for (let i = 0; i < s.length; i++) view.setUint8(off + i, s.charCodeAt(i));
  };
  writeStr(0, 'RIFF');
  view.setUint32(4, totalBytes - 8, true);
  writeStr(8, 'WAVE');
  writeStr(12, 'fmt ');
  view.setUint32(16, 16, true);      // PCM chunk size
  view.setUint16(20, 1, true);       // PCM format
  view.setUint16(22, 1, true);       // mono
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true);
  view.setUint16(32, 2, true);       // block align
  view.setUint16(34, 16, true);      // bits per sample
  writeStr(36, 'data');
  view.setUint32(40, dataBytes, true);
  // PCM samples remain all-zero (absolute silence)
  const bytes = new Uint8Array(buf);
  let bin = '';
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
  _cachedSilentWavUri = 'data:audio/wav;base64,' + (typeof btoa === 'function' ? btoa(bin) : '');
  return _cachedSilentWavUri;
}

export class BalatroAudio {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.bgmGain = null;
    this.sfxGain = null;
    this._analyser = null;
    this._analyserBuf = null;
    this._mediaBridge = null;
    this._bgmBaseGain = 0.36;
    this.muted = false;
    this.started = false;
    this.bgmTimer = null;
    this.stepIndex = 0;
    this.isBoss = false;

    this._noiseBuffer = null;
    this._lastHoverTs = 0;
    this._lastOdometerTs = 0;
    this._duckTimer = null;

    // Continuous fire crackle/roar bed state
    this._fireLevel = 0;
    this._fireNodes = null;
    this._fireStopTimer = null;

    const resumeIfActive = () => {
      if (this.muted) return;
      if (typeof document !== 'undefined' && document.hidden) return;
      this._resumeContextIfNeeded();
      this._syncMediaBridge();
    };

    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', () => {
        if (document.hidden) {
          if (this.ctx) this.ctx.suspend().catch(() => {});
          if (this._mediaBridge) {
            try { this._mediaBridge.pause(); } catch {}
          }
        } else {
          resumeIfActive();
        }
      });
    }
    if (typeof window !== 'undefined') {
      window.addEventListener('pageshow', resumeIfActive);
      window.addEventListener('focus', resumeIfActive);
    }
  }

  _isSuspendedOrInterrupted() {
    if (!this.ctx) return false;
    return this.ctx.state === 'suspended' || this.ctx.state === 'interrupted';
  }

  _resumeContextIfNeeded() {
    if (!this.ctx || this.muted) return;
    if (this._isSuspendedOrInterrupted()) {
      this.ctx.resume().catch(() => {});
    }
  }

  _ensureIosPlaybackBridge() {
    try {
      if (typeof navigator !== 'undefined' && navigator.audioSession && 'type' in navigator.audioSession) {
        if (navigator.audioSession.type !== 'playback') {
          navigator.audioSession.type = 'playback';
        }
      }
    } catch {
      // Ignore if audioSession is read-only or unsupported
    }

    try {
      if (typeof document === 'undefined') return;
      if (!this._mediaBridge) {
        const audioEl = document.createElement('audio');
        audioEl.setAttribute('playsinline', '');
        audioEl.setAttribute('webkit-playsinline', '');
        audioEl.playsInline = true;
        audioEl.loop = true;
        audioEl.muted = false; // Must stay unmuted so iOS switches AVAudioSession to Playback
        audioEl.volume = 0.01;
        audioEl.preload = 'auto';
        audioEl.src = getSilentWavDataUri();
        this._mediaBridge = audioEl;
      }
      this._syncMediaBridge();
    } catch {
      // Ignore media bridge errors in restricted headless environments
    }
  }

  _syncMediaBridge() {
    if (!this._mediaBridge) return;
    try {
      if (this.muted || (typeof document !== 'undefined' && document.hidden)) {
        if (!this._mediaBridge.paused) this._mediaBridge.pause();
      } else if (this.started && this._mediaBridge.paused) {
        const p = this._mediaBridge.play();
        if (p && typeof p.catch === 'function') p.catch(() => {});
      }
    } catch {
      // Ignore autoplay errors prior to user gesture
    }
  }

  unlock() {
    try {
      if (typeof window === 'undefined') return;
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      if (!this.ctx) {
        this.ctx = new AC();
        const comp = this.ctx.createDynamicsCompressor();
        comp.threshold.value = -12;
        comp.knee.value = 18;
        comp.ratio.value = 6;
        comp.attack.value = 0.005;
        comp.release.value = 0.15;

        this.master = this.ctx.createGain();
        this.master.gain.value = this.muted ? 0 : 0.78;

        this.bgmGain = this.ctx.createGain();
        this.bgmGain.gain.value = this._bgmBaseGain;

        this.sfxGain = this.ctx.createGain();
        this.sfxGain.gain.value = 0.68;

        this.bgmGain.connect(comp);
        this.sfxGain.connect(comp);
        comp.connect(this.master);
        this.master.connect(this.ctx.destination);

        if (typeof this.ctx.createAnalyser === 'function') {
          this._analyser = this.ctx.createAnalyser();
          this._analyser.fftSize = 256;
          this._analyserBuf = new Float32Array(this._analyser.fftSize);
          this.master.connect(this._analyser);
        }
      }

      if (!this.started) {
        this.started = true;
        this.startBgm();
      }
      this._ensureIosPlaybackBridge();
      this._resumeContextIfNeeded();
      if (this._fireLevel > 0.01 && !this.muted) {
        this._applyFireBed();
      }
    } catch {
      // Ignore audio init errors in restricted environments
    }
  }

  setMuted(flag) {
    this.muted = !!flag;
    if (this.master && this.ctx) {
      this.master.gain.setTargetAtTime(this.muted ? 0 : 0.78, this.ctx.currentTime, 0.03);
    }
    if (!this.muted) {
      this._resumeContextIfNeeded();
    }
    this._syncMediaBridge();
    this._applyFireBed();
    return this.muted;
  }

  toggleMute() {
    return this.setMuted(!this.muted);
  }

  isMuted() {
    return this.muted;
  }

  getDiagnostics() {
    let peakLevel = 0;
    if (this._analyser && this._analyserBuf) {
      try {
        this._analyser.getFloatTimeDomainData(this._analyserBuf);
        for (let i = 0; i < this._analyserBuf.length; i++) {
          const a = Math.abs(this._analyserBuf[i]);
          if (a > peakLevel) peakLevel = a;
        }
      } catch {
        // Ignore analyser errors
      }
    }
    let audioSessionType = null;
    try {
      if (typeof navigator !== 'undefined' && navigator.audioSession) {
        audioSessionType = navigator.audioSession.type || null;
      }
    } catch {}
    return {
      muted: this.muted,
      started: this.started,
      ctxState: this.ctx ? this.ctx.state : 'none',
      bgmRunning: this.bgmTimer !== null,
      bgmBaseGain: this._bgmBaseGain,
      hasMediaBridge: !!this._mediaBridge,
      mediaBridgePaused: this._mediaBridge ? this._mediaBridge.paused : true,
      audioSessionType,
      peakLevel: Number(peakLevel.toFixed(5)),
    };
  }

  setBossMode(boss) {
    this.isBoss = !!boss;
  }

  startBgm() {
    if (this.bgmTimer || typeof window === 'undefined') return;
    // Iconic Balatro-inspired hypnotic 3/4 lounge synth chords (Dm9 -> G13 -> Cmaj9 -> A7)
    const chords = [
      [146.83, 220.0, 261.63, 329.63, 349.23], // Dm9
      [196.0, 246.94, 329.63, 349.23, 440.0], // G13
      [130.81, 196.0, 246.94, 293.66, 329.63], // Cmaj9
      [110.0, 164.81, 207.65, 246.94, 311.13], // A7alt
    ];
    const melody = [523.25, 0, 440.0, 392.0, 0, 329.63, 349.23, 0, 440.0, 493.88, 0, 392.0];

    const playStep = () => {
      if (!this.ctx || this.muted) return;
      if (this._isSuspendedOrInterrupted()) {
        this.ctx.resume().catch(() => {});
        return;
      }
      if (this.ctx.state !== 'running') return;
      const now = this.ctx.currentTime;
      const beat = this.stepIndex % 6;
      const bar = Math.floor(this.stepIndex / 6) % chords.length;
      const chord = chords[bar];
      const transpose = this.isBoss ? 1.05946 : 1.0;

      // Warm Rhodes pad tuned for both headphones and phone micro-speakers
      if (beat === 0) {
        chord.forEach((freq, idx) => {
          const osc = this.ctx.createOscillator();
          const gain = this.ctx.createGain();
          const filter = this.ctx.createBiquadFilter();
          osc.type = idx === 0 ? 'triangle' : 'sine';
          osc.frequency.setValueAtTime(freq * transpose, now);
          filter.type = 'lowpass';
          filter.frequency.setValueAtTime(this.isBoss ? 1650 : 1350, now);

          gain.gain.setValueAtTime(0.0001, now);
          gain.gain.linearRampToValueAtTime(idx === 0 ? 0.16 : 0.072, now + 0.055);
          gain.gain.exponentialRampToValueAtTime(0.0001, now + 1.85);

          osc.connect(filter);
          filter.connect(gain);
          gain.connect(this.bgmGain);
          osc.start(now);
          osc.stop(now + 1.9);
        });
      }

      // Gentle waltz bass pulse + soft octave-up harmonic so mobile speakers carry the bassline
      if (beat === 0 || beat === 3) {
        const bassFreq = (beat === 0 ? chord[0] * 0.5 : chord[1] * 0.5) * transpose;
        const bass = this.ctx.createOscillator();
        const bg = this.ctx.createGain();
        bass.type = 'triangle';
        bass.frequency.setValueAtTime(bassFreq, now);
        bg.gain.setValueAtTime(0.0001, now);
        bg.gain.linearRampToValueAtTime(0.16, now + 0.02);
        bg.gain.exponentialRampToValueAtTime(0.0001, now + 0.42);
        bass.connect(bg);
        bg.connect(this.bgmGain);
        bass.start(now);
        bass.stop(now + 0.45);

        const bassOct = this.ctx.createOscillator();
        const bog = this.ctx.createGain();
        bassOct.type = 'triangle';
        bassOct.frequency.setValueAtTime(bassFreq * 2.0, now);
        bog.gain.setValueAtTime(0.0001, now);
        bog.gain.linearRampToValueAtTime(0.07, now + 0.02);
        bog.gain.exponentialRampToValueAtTime(0.0001, now + 0.36);
        bassOct.connect(bog);
        bog.connect(this.bgmGain);
        bassOct.start(now);
        bassOct.stop(now + 0.39);
      }

      // Clear nostalgic synth bell lead
      const melFreq = melody[this.stepIndex % melody.length];
      if (melFreq > 0) {
        const osc = this.ctx.createOscillator();
        const mg = this.ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(melFreq * transpose, now);
        mg.gain.setValueAtTime(0.0001, now);
        mg.gain.linearRampToValueAtTime(0.085, now + 0.015);
        mg.gain.exponentialRampToValueAtTime(0.0001, now + 0.5);
        osc.connect(mg);
        mg.connect(this.bgmGain);
        osc.start(now);
        osc.stop(now + 0.52);
      }

      this.stepIndex = (this.stepIndex + 1) % 48;
    };

    this.bgmTimer = window.setInterval(playStep, 340);
    // Fire an immediate beat shortly after gesture unlock so sound responds without delay
    window.setTimeout(playStep, 20);
  }

  stopBgm() {
    if (this.bgmTimer !== null) {
      clearInterval(this.bgmTimer);
      this.bgmTimer = null;
    }
  }

  // ===== Anti-Fatigue & Routing Helpers =====

  _jitterPitch(freq, amount = 0.04) {
    return freq * (1 + (Math.random() * 2 - 1) * amount);
  }

  _jitterGain(vol, dbRange = 1.5) {
    const db = (Math.random() * 2 - 1) * dbRange;
    return vol * Math.pow(10, db / 20);
  }

  _connectOutput(node, pan = 0) {
    if (!this.ctx || !this.sfxGain) return;
    const clampedPan = clamp(Number(pan) || 0, -0.35, 0.35);
    if (Math.abs(clampedPan) > 0.005 && typeof this.ctx.createStereoPanner === 'function') {
      try {
        const panner = this.ctx.createStereoPanner();
        panner.pan.value = clampedPan;
        node.connect(panner);
        panner.connect(this.sfxGain);
        return;
      } catch {
        // Safe fallback if StereoPannerNode unavailable
      }
    }
    node.connect(this.sfxGain);
  }

  _ensureNoiseBuffer() {
    if (!this.ctx) return null;
    if (this._noiseBuffer && this._noiseBuffer.sampleRate === this.ctx.sampleRate) {
      return this._noiseBuffer;
    }
    const len = Math.floor(this.ctx.sampleRate * 2.0);
    const buffer = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    this._noiseBuffer = buffer;
    return buffer;
  }

  _canPlay() {
    if (!this.ctx || this.muted) return false;
    if (this._isSuspendedOrInterrupted()) {
      this.ctx.resume().catch(() => {});
    }
    return true;
  }

  _playOsc({
    type = 'triangle',
    freqStart = 440,
    freqEnd = null,
    dur = 0.09,
    vol = 0.22,
    attack = 0.006,
    delay = 0,
    pan = 0,
    filterType = null,
    filterFreqStart = null,
    filterFreqEnd = null,
    filterQ = 1,
    jitter = true,
  }) {
    if (!this._canPlay()) return;
    const now = this.ctx.currentTime + Math.max(0, delay);
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    const pMult = jitter ? 1 + (Math.random() * 2 - 1) * 0.04 : 1;
    const f0 = Math.max(20, freqStart * pMult);
    const f1 = freqEnd !== null ? Math.max(20, freqEnd * pMult) : null;
    const v = Math.max(0.0005, jitter ? this._jitterGain(vol) : vol);

    osc.type = type;
    osc.frequency.setValueAtTime(f0, now);
    if (f1 !== null) {
      osc.frequency.exponentialRampToValueAtTime(f1, now + dur);
    }

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(v, now + Math.min(attack, dur * 0.4));
    gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);

    if (filterType && filterFreqStart) {
      const filter = this.ctx.createBiquadFilter();
      filter.type = filterType;
      filter.Q.value = filterQ;
      filter.frequency.setValueAtTime(Math.max(40, filterFreqStart), now);
      if (filterFreqEnd) {
        filter.frequency.exponentialRampToValueAtTime(Math.max(40, filterFreqEnd), now + dur);
      }
      osc.connect(filter);
      filter.connect(gain);
    } else {
      osc.connect(gain);
    }

    this._connectOutput(gain, pan);
    osc.start(now);
    osc.stop(now + dur + 0.025);
  }

  _playNoise({
    dur = 0.06,
    vol = 0.14,
    attack = 0.004,
    delay = 0,
    filterType = 'bandpass',
    freqStart = 1800,
    freqEnd = null,
    q = 1.6,
    pan = 0,
    jitter = true,
  }) {
    if (!this._canPlay()) return;
    const buf = this._ensureNoiseBuffer();
    if (!buf) return;

    const now = this.ctx.currentTime + Math.max(0, delay);
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const offset = Math.random() * Math.max(0.1, buf.duration - dur - 0.05);

    const filter = this.ctx.createBiquadFilter();
    filter.type = filterType;
    filter.Q.value = q;
    const f0 = Math.max(60, jitter ? this._jitterPitch(freqStart) : freqStart);
    filter.frequency.setValueAtTime(f0, now);
    if (freqEnd !== null) {
      const f1 = Math.max(60, jitter ? this._jitterPitch(freqEnd) : freqEnd);
      filter.frequency.exponentialRampToValueAtTime(f1, now + dur);
    }

    const gain = this.ctx.createGain();
    const v = Math.max(0.0005, jitter ? this._jitterGain(vol) : vol);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(v, now + Math.min(attack, dur * 0.35));
    gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);

    src.connect(filter);
    filter.connect(gain);
    this._connectOutput(gain, pan);

    src.start(now, offset, dur + 0.03);
  }

  // Preserved low-level tone helper
  tone(freq, dur = 0.09, type = 'triangle', vol = 0.25, slideTo = null, pan = 0) {
    this._playOsc({
      type,
      freqStart: freq,
      freqEnd: slideTo,
      dur,
      vol,
      attack: 0.008,
      pan,
      jitter: false,
    });
  }

  // ===== Tactile Card & Table Foley =====

  playDeal(idx = 0, pan = 0) {
    this.unlock();
    const rate = 0.92 + Math.min(Math.max(idx, 0), 10) * 0.035;
    // Bandpassed white-noise paper slide
    this._playNoise({
      dur: 0.055,
      vol: 0.14,
      attack: 0.004,
      filterType: 'bandpass',
      freqStart: 1450 * rate,
      freqEnd: 2450 * rate,
      q: 1.8,
      pan,
    });
    // Crisp wood card-snap click
    this._playOsc({
      type: 'triangle',
      freqStart: 340 * rate,
      freqEnd: 185 * rate,
      dur: 0.032,
      vol: 0.14,
      attack: 0.002,
      pan,
    });
    this._playOsc({
      type: 'sine',
      freqStart: 1120 * rate,
      freqEnd: 680 * rate,
      dur: 0.018,
      vol: 0.06,
      attack: 0.001,
      pan,
    });
  }

  playHover(pan = 0) {
    // Passive hover: do not force unlock pre-gesture; throttle >= 45ms
    if (!this.ctx || this.muted || this.ctx.state !== 'running') return;
    const nowMs = typeof performance !== 'undefined' ? performance.now() : Date.now();
    if (nowMs - this._lastHoverTs < 45) return;
    this._lastHoverTs = nowMs;

    this._playNoise({
      dur: 0.02,
      vol: 0.045,
      attack: 0.002,
      filterType: 'bandpass',
      freqStart: 2700,
      freqEnd: 2200,
      q: 2.6,
      pan,
    });
    this._playOsc({
      type: 'sine',
      freqStart: 700,
      freqEnd: 520,
      dur: 0.018,
      vol: 0.032,
      attack: 0.002,
      pan,
    });
  }

  playSelect(selected, count = 1, pan = 0) {
    this.unlock();
    if (selected) {
      const rate = 1.0 + Math.min(Math.max(count - 1, 0), 5) * 0.07;
      this._playOsc({
        type: 'triangle',
        freqStart: 470 * rate,
        freqEnd: 760 * rate,
        dur: 0.068,
        vol: 0.21,
        attack: 0.003,
        pan,
      });
      this._playOsc({
        type: 'sine',
        freqStart: 940 * rate,
        freqEnd: 1140 * rate,
        dur: 0.052,
        vol: 0.09,
        attack: 0.003,
        pan,
      });
      this._playNoise({
        dur: 0.022,
        vol: 0.065,
        filterType: 'bandpass',
        freqStart: 2300 * rate,
        q: 2.2,
        pan,
      });
    } else {
      const rate = 0.82;
      this._playOsc({
        type: 'triangle',
        freqStart: 400 * rate,
        freqEnd: 215 * rate,
        dur: 0.072,
        vol: 0.17,
        attack: 0.004,
        pan,
      });
      this._playNoise({
        dur: 0.026,
        vol: 0.055,
        filterType: 'bandpass',
        freqStart: 1100,
        freqEnd: 560,
        q: 1.5,
        pan,
      });
    }
  }

  playClearWave(count = 1) {
    this.unlock();
    const steps = clamp(Math.round(count) || 1, 1, 5);
    for (let i = 0; i < steps; i++) {
      const t = i / Math.max(1, steps);
      const pan = -0.22 + t * 0.44;
      const delay = i * 0.026;
      const f = 540 - i * 52;
      this._playOsc({
        type: 'triangle',
        freqStart: f,
        freqEnd: f * 0.68,
        dur: 0.055,
        vol: 0.13,
        delay,
        pan,
      });
      this._playNoise({
        dur: 0.032,
        vol: 0.05,
        delay,
        filterType: 'bandpass',
        freqStart: 1700 - i * 180,
        freqEnd: 850,
        q: 1.6,
        pan,
      });
    }
  }

  playReorderSnap(pan = 0) {
    this.unlock();
    // Crisp wooden swap snap
    this._playOsc({
      type: 'triangle',
      freqStart: 540,
      freqEnd: 310,
      dur: 0.034,
      vol: 0.18,
      attack: 0.002,
      pan,
    });
    this._playNoise({
      dur: 0.02,
      vol: 0.12,
      attack: 0.001,
      filterType: 'bandpass',
      freqStart: 1750,
      freqEnd: 1200,
      q: 3.2,
      pan,
    });
  }

  playPlayLaunch(count = 1) {
    this.unlock();
    const boost = 1 + Math.min(Math.max(count - 1, 0), 4) * 0.04;
    // Energetic upward whoosh
    this._playNoise({
      dur: 0.14,
      vol: 0.15,
      attack: 0.012,
      filterType: 'bandpass',
      freqStart: 520,
      freqEnd: 2200 * boost,
      q: 1.4,
    });
    // Punchy ascending anticipation interval
    this._playOsc({
      type: 'triangle',
      freqStart: 310 * boost,
      freqEnd: 523.25 * boost,
      dur: 0.14,
      vol: 0.2,
      attack: 0.008,
      pan: -0.1,
    });
    this._playOsc({
      type: 'sine',
      freqStart: 465 * boost,
      freqEnd: 783.99 * boost,
      dur: 0.15,
      vol: 0.14,
      delay: 0.02,
      attack: 0.008,
      pan: 0.1,
    });
  }

  playDiscard(count = 1) {
    this.unlock();
    // Airy bandpassed downward whoosh + muted felt thump (clearly distinct from Play)
    this._playNoise({
      dur: 0.135,
      vol: 0.19,
      attack: 0.006,
      filterType: 'bandpass',
      freqStart: 1450,
      freqEnd: 420,
      q: 1.5,
      pan: 0.18,
    });
    this._playOsc({
      type: 'triangle',
      freqStart: 175,
      freqEnd: 74,
      dur: 0.095,
      vol: 0.18,
      attack: 0.004,
      pan: 0.16,
    });
    const extra = Math.min(Math.max(count - 1, 0), 4);
    for (let i = 1; i <= extra; i++) {
      this._playNoise({
        dur: 0.075,
        vol: 0.085,
        delay: i * 0.028,
        filterType: 'bandpass',
        freqStart: 1250 - i * 80,
        freqEnd: 440,
        q: 1.7,
        pan: 0.12 + i * 0.05,
      });
    }
  }

  // ===== Escalating Scoring Choreography SFX =====

  playChipStep(stepIdx = 0, pan = 0) {
    this.unlock();
    // +1 semitone per step, capped at +14
    const semi = Math.min(Math.max(stepIdx, 0), 14);
    const ratio = Math.pow(2, semi / 12);
    const base = 523.25 * ratio; // C5 -> D6

    // Crisp glassy blue bell/chime
    this._playOsc({
      type: 'triangle',
      freqStart: base,
      freqEnd: base * 1.03,
      dur: 0.115,
      vol: 0.24,
      attack: 0.003,
      pan,
    });
    this._playOsc({
      type: 'sine',
      freqStart: base * 2.0,
      freqEnd: base * 2.02,
      dur: 0.085,
      vol: 0.11,
      attack: 0.002,
      pan,
    });
    // Tiny casino-chip transient click
    this._playNoise({
      dur: 0.014,
      vol: 0.055,
      filterType: 'bandpass',
      freqStart: 2800 * Math.min(1.5, ratio),
      q: 2.5,
      pan,
    });
  }

  playMultStep(stepIdx = 0, pan = 0) {
    this.unlock();
    const semi = Math.min(Math.max(stepIdx, 0), 14);
    const ratio = Math.pow(2, semi / 12);
    const base = 277.18 * ratio; // C#4 climbing up

    // Warm punchy red synth hit
    this._playOsc({
      type: 'sawtooth',
      freqStart: base,
      freqEnd: base * 1.06,
      dur: 0.145,
      vol: 0.19,
      attack: 0.004,
      filterType: 'lowpass',
      filterFreqStart: 1800 * Math.min(1.6, ratio),
      filterFreqEnd: 480,
      filterQ: 2.0,
      pan,
    });
    this._playOsc({
      type: 'triangle',
      freqStart: base * 1.5,
      freqEnd: base * 1.56,
      dur: 0.125,
      vol: 0.18,
      attack: 0.004,
      pan,
    });
    this._playOsc({
      type: 'sine',
      freqStart: 125,
      freqEnd: 66,
      dur: 0.068,
      vol: 0.15,
      attack: 0.003,
      pan,
    });
  }

  _duckBgm(durationMs = 420, targetGain = 0.12) {
    if (!this.ctx || !this.bgmGain || this.muted) return;
    const now = this.ctx.currentTime;
    try {
      this.bgmGain.gain.cancelScheduledValues(now);
      this.bgmGain.gain.setTargetAtTime(targetGain, now, 0.025);
      if (this._duckTimer !== null) clearTimeout(this._duckTimer);
      this._duckTimer = setTimeout(() => {
        this._duckTimer = null;
        if (!this.ctx || !this.bgmGain) return;
        this.bgmGain.gain.setTargetAtTime(this._bgmBaseGain, this.ctx.currentTime, 0.14);
      }, durationMs);
    } catch {
      // Ignore gain scheduling errors
    }
  }

  playXMult(stepIdx = 0, multVal = 2, pan = 0) {
    this.unlock();
    this._duckBgm(360, 0.13);
    const stepSemi = Math.min(Math.max(stepIdx, 0), 12) * 0.85;
    const valBoost = Math.min(6, Math.log2(Math.max(1.2, Number(multVal) || 2)) * 2.0);
    const ratio = Math.pow(2, (stepSemi + valBoost) / 12);

    // Heavy sub-thump impact
    this._playOsc({
      type: 'sine',
      freqStart: 118,
      freqEnd: 42,
      dur: 0.22,
      vol: 0.36,
      attack: 0.004,
      pan: pan * 0.5,
      jitter: false,
    });
    // Rising resonant sawtooth swell
    this._playOsc({
      type: 'sawtooth',
      freqStart: 220 * ratio,
      freqEnd: 330 * ratio,
      dur: 0.24,
      vol: 0.18,
      attack: 0.01,
      filterType: 'lowpass',
      filterFreqStart: 2400,
      filterFreqEnd: 900,
      filterQ: 1.8,
      pan,
    });
    // Shimmering power chord (root, fifth, octave)
    const chord = [440, 659.25, 880];
    chord.forEach((f, i) => {
      this._playOsc({
        type: i === 2 ? 'sine' : 'triangle',
        freqStart: f * ratio,
        freqEnd: f * ratio * 1.02,
        dur: 0.25,
        vol: i === 0 ? 0.18 : 0.14,
        delay: i * 0.014,
        attack: 0.005,
        pan: clamp(pan + (i - 1) * 0.12, -0.35, 0.35),
      });
    });
  }

  playGlassShatter() {
    this.unlock();
    // High-frequency crystalline crack & shatter burst
    this._playNoise({
      dur: 0.032,
      vol: 0.24,
      attack: 0.001,
      filterType: 'bandpass',
      freqStart: 4600,
      freqEnd: 3200,
      q: 2.2,
    });
    this._playNoise({
      dur: 0.15,
      vol: 0.2,
      delay: 0.012,
      attack: 0.004,
      filterType: 'highpass',
      freqStart: 3200,
      freqEnd: 5600,
      q: 1.2,
    });
    // Multi-partial inharmonic glass tinkle shards
    const partials = [2340, 3120, 4190, 2780, 5120, 3680];
    partials.forEach((freq, i) => {
      this._playOsc({
        type: 'sine',
        freqStart: freq,
        freqEnd: freq * 0.97,
        dur: 0.09 + (i % 3) * 0.055,
        vol: 0.11 - i * 0.01,
        delay: 0.01 + i * 0.018,
        attack: 0.002,
        pan: -0.28 + (i / (partials.length - 1)) * 0.56,
      });
    });
  }

  playOdometerTick(progress = 0) {
    if (!this.ctx || this.muted || this.ctx.state !== 'running') return;
    const nowMs = typeof performance !== 'undefined' ? performance.now() : Date.now();
    if (nowMs - this._lastOdometerTs < 40) return;
    this._lastOdometerTs = nowMs;

    const p = clamp(Number(progress) || 0, 0, 1);
    const freq = 540 + p * 440;
    this._playOsc({
      type: 'triangle',
      freqStart: freq,
      freqEnd: freq * 1.08,
      dur: 0.026,
      vol: 0.1,
      attack: 0.002,
    });
    this._playNoise({
      dur: 0.011,
      vol: 0.04,
      filterType: 'bandpass',
      freqStart: 1900 + p * 900,
      q: 2.8,
    });
  }

  playScoreSlam(big = false, overkill = false) {
    this.unlock();
    if (big || overkill) this._duckBgm(overkill ? 680 : 480, overkill ? 0.1 : 0.14);
    const punchFreq = overkill ? 135 : big ? 160 : 210;
    const punchVol = overkill ? 0.42 : big ? 0.34 : 0.27;
    // Dramatic impact slam
    this._playOsc({
      type: 'sine',
      freqStart: punchFreq,
      freqEnd: 46,
      dur: 0.24,
      vol: punchVol,
      attack: 0.004,
      jitter: false,
    });
    this._playOsc({
      type: 'triangle',
      freqStart: big ? 230 : 270,
      freqEnd: overkill ? 580 : big ? 480 : 360,
      dur: 0.22,
      vol: 0.24,
      attack: 0.006,
    });

    // Chime burst
    const notes = overkill
      ? [523.25, 659.25, 783.99, 1046.5, 1318.5, 1567.98]
      : big
      ? [523.25, 659.25, 783.99, 1046.5]
      : [523.25, 659.25];
    notes.forEach((f, i) => {
      this._playOsc({
        type: i >= 3 ? 'sine' : 'triangle',
        freqStart: f,
        freqEnd: f * 1.015,
        dur: overkill ? 0.32 : 0.24,
        vol: overkill ? 0.17 : 0.15,
        delay: 0.055 + i * 0.032,
        attack: 0.005,
        pan: clamp(-0.24 + i * 0.1, -0.35, 0.35),
        jitter: false,
      });
    });
  }

  playBlindBeat() {
    this.unlock();
    // Uplifting celebratory major-9th arpeggio
    const arp = [523.25, 659.25, 783.99, 987.77, 1174.66, 1567.98];
    arp.forEach((f, i) => {
      const delay = i * 0.062;
      const pan = -0.25 + (i / (arp.length - 1)) * 0.5;
      this._playOsc({
        type: 'triangle',
        freqStart: f,
        freqEnd: f * 1.01,
        dur: 0.28,
        vol: 0.21,
        delay,
        attack: 0.005,
        pan,
        jitter: false,
      });
      this._playOsc({
        type: 'sine',
        freqStart: f * 2,
        dur: 0.2,
        vol: 0.075,
        delay: delay + 0.008,
        attack: 0.005,
        pan,
        jitter: false,
      });
    });
  }

  // ===== Continuous Fire Crackle / Roar Bed =====

  setFireIntensity(level = 0) {
    this._fireLevel = clamp(Number(level) || 0, 0, 1);
    this._applyFireBed();
  }

  _applyFireBed() {
    if (!this.ctx) return;

    const shouldBurn = this._fireLevel > 0.01 && !this.muted;
    const now = this.ctx.currentTime;

    if (!shouldBurn) {
      if (this._fireNodes) {
        try {
          this._fireNodes.gain.gain.cancelScheduledValues(now);
          this._fireNodes.gain.gain.setTargetAtTime(0, now, 0.055);
        } catch {
          // Ignore ramp errors
        }
        if (this._fireStopTimer === null) {
          this._fireStopTimer = setTimeout(() => {
            this._fireStopTimer = null;
            if (this._fireLevel <= 0.01 || this.muted) {
              this._teardownFireBed();
            }
          }, 280);
        }
      }
      return;
    }

    if (this._fireStopTimer !== null) {
      clearTimeout(this._fireStopTimer);
      this._fireStopTimer = null;
    }

    if (this.ctx.state !== 'running') {
      // Wait until AudioContext is running before spinning up continuous noise loop
      return;
    }

    if (!this._fireNodes) {
      const buf = this._ensureNoiseBuffer();
      if (!buf) return;
      try {
        const src = this.ctx.createBufferSource();
        src.buffer = buf;
        src.loop = true;

        const lp = this.ctx.createBiquadFilter();
        lp.type = 'lowpass';
        lp.frequency.setValueAtTime(600, now);
        lp.Q.value = 1.1;

        const hp = this.ctx.createBiquadFilter();
        hp.type = 'highpass';
        hp.frequency.setValueAtTime(110, now);

        const gain = this.ctx.createGain();
        gain.gain.setValueAtTime(0.0001, now);

        // Subtle crackle LFO modulating lowpass cutoff for organic flame flicker
        const lfo = this.ctx.createOscillator();
        const lfoGain = this.ctx.createGain();
        lfo.type = 'sine';
        lfo.frequency.setValueAtTime(7.5, now);
        lfoGain.gain.setValueAtTime(135, now);
        lfo.connect(lfoGain);
        lfoGain.connect(lp.frequency);

        src.connect(hp);
        hp.connect(lp);
        lp.connect(gain);
        gain.connect(this.sfxGain);

        src.start(now);
        lfo.start(now);

        this._fireNodes = { src, lp, hp, gain, lfo, lfoGain };
      } catch {
        this._fireNodes = null;
        return;
      }
    }

    const lv = this._fireLevel;
    // Lowpass cutoff smoothly ramps 600Hz -> 2400Hz with level
    const targetCutoff = 600 + lv * 1800;
    const targetGain = 0.025 + lv * 0.145;
    this._fireNodes.lp.frequency.setTargetAtTime(targetCutoff, now, 0.08);
    this._fireNodes.lfoGain.gain.setTargetAtTime(80 + lv * 180, now, 0.08);
    this._fireNodes.gain.gain.setTargetAtTime(targetGain, now, 0.07);
  }

  _teardownFireBed() {
    if (!this._fireNodes) return;
    const { src, lfo, gain } = this._fireNodes;
    this._fireNodes = null;
    try {
      src.stop();
    } catch {
      // Already stopped
    }
    try {
      lfo.stop();
    } catch {
      // Already stopped
    }
    try {
      gain.disconnect();
    } catch {
      // Ignore disconnect errors
    }
  }

  // ===== UI, Economy & End-State SFX =====

  playModal(open = true) {
    this.unlock();
    if (open) {
      this._playOsc({
        type: 'triangle',
        freqStart: 340,
        freqEnd: 540,
        dur: 0.055,
        vol: 0.13,
        attack: 0.004,
      });
      this._playNoise({
        dur: 0.045,
        vol: 0.055,
        filterType: 'bandpass',
        freqStart: 1400,
        freqEnd: 2200,
        q: 1.8,
      });
    } else {
      this._playOsc({
        type: 'triangle',
        freqStart: 480,
        freqEnd: 280,
        dur: 0.05,
        vol: 0.11,
        attack: 0.004,
      });
      this._playNoise({
        dur: 0.04,
        vol: 0.045,
        filterType: 'bandpass',
        freqStart: 1800,
        freqEnd: 920,
        q: 1.8,
      });
    }
  }

  playCoin() {
    this.unlock();
    this._playOsc({ type: 'sine', freqStart: 987.77, dur: 0.085, vol: 0.23, jitter: false });
    this._playOsc({ type: 'sine', freqStart: 1318.51, dur: 0.15, vol: 0.25, delay: 0.065, jitter: false });
  }

  playWin() {
    this.unlock();
    [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
      this._playOsc({
        type: 'triangle',
        freqStart: f,
        dur: 0.24,
        vol: 0.25,
        delay: i * 0.092,
        pan: -0.2 + i * 0.13,
        jitter: false,
      });
    });
  }

  playLoss() {
    this.unlock();
    this._duckBgm(750, 0.09);
    [392, 349.23, 311.13, 246.94].forEach((f, i) => {
      this._playOsc({
        type: 'sawtooth',
        freqStart: f,
        freqEnd: f * 0.92,
        dur: 0.25,
        vol: 0.17,
        delay: i * 0.12,
        filterType: 'lowpass',
        filterFreqStart: 1200,
        filterFreqEnd: 420,
        jitter: false,
      });
    });
  }

  // ===== Retrigger, Tarot, Booster Pack, Voucher & Seal Foley =====

  playRetrigger(stepIdx = 0, pan = 0) {
    this.unlock();
    const semi = Math.min(Math.max(stepIdx, 0), 14);
    const ratio = Math.pow(2, semi / 12);
    const f = 660 * ratio;
    // Double crystalline echo shimmer
    this._playOsc({
      type: 'triangle',
      freqStart: f,
      freqEnd: f * 1.18,
      dur: 0.085,
      vol: 0.19,
      attack: 0.002,
      pan: clamp(pan - 0.1, -0.35, 0.35),
    });
    this._playOsc({
      type: 'sine',
      freqStart: f * 1.5,
      freqEnd: f * 1.75,
      dur: 0.11,
      vol: 0.14,
      delay: 0.042,
      attack: 0.003,
      pan: clamp(pan + 0.12, -0.35, 0.35),
    });
  }

  playSealGold(pan = 0) {
    this.unlock();
    this._playOsc({ type: 'sine', freqStart: 1174.66, freqEnd: 1318.51, dur: 0.07, vol: 0.2, pan, jitter: false });
    this._playOsc({ type: 'triangle', freqStart: 1567.98, dur: 0.14, vol: 0.22, delay: 0.055, pan, jitter: false });
  }

  playTarotUse(kind = 'enhance') {
    this.unlock();
    this._duckBgm(380, 0.14);
    if (kind === 'destroy') {
      // Crisp arcane slice + crumble
      this._playNoise({ dur: 0.14, vol: 0.2, filterType: 'bandpass', freqStart: 2800, freqEnd: 650, q: 1.5 });
      this._playOsc({ type: 'sawtooth', freqStart: 320, freqEnd: 110, dur: 0.18, vol: 0.16, filterType: 'lowpass', filterFreqStart: 1600, filterFreqEnd: 340 });
      return;
    }
    const notes = kind === 'planet'
      ? [392.0, 493.88, 587.33, 783.99, 1174.66]
      : [440.0, 554.37, 659.25, 880.0];
    notes.forEach((f, i) => {
      this._playOsc({
        type: i % 2 === 0 ? 'triangle' : 'sine',
        freqStart: f,
        freqEnd: f * 1.015,
        dur: 0.22,
        vol: 0.16,
        delay: i * 0.045,
        attack: 0.006,
        pan: -0.2 + i * 0.1,
        jitter: false,
      });
    });
  }

  playPackOpen() {
    this.unlock();
    this._duckBgm(460, 0.13);
    // Foil wrapper tear noise
    this._playNoise({
      dur: 0.16,
      vol: 0.22,
      attack: 0.008,
      filterType: 'bandpass',
      freqStart: 1800,
      freqEnd: 4200,
      q: 1.3,
    });
    // Celebratory reveal shimmer chord
    const notes = [392.0, 523.25, 659.25, 783.99, 1046.5];
    notes.forEach((f, i) => {
      this._playOsc({
        type: i >= 3 ? 'sine' : 'triangle',
        freqStart: f,
        freqEnd: f * 1.012,
        dur: 0.28,
        vol: 0.15,
        delay: 0.06 + i * 0.036,
        attack: 0.006,
        pan: -0.24 + i * 0.12,
        jitter: false,
      });
    });
  }

  playVoucherBuy() {
    this.unlock();
    this._duckBgm(450, 0.13);
    // Crisp stamp thump + golden triad
    this._playOsc({ type: 'sine', freqStart: 170, freqEnd: 65, dur: 0.12, vol: 0.28, jitter: false });
    [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
      this._playOsc({
        type: 'triangle',
        freqStart: f,
        dur: 0.24,
        vol: 0.18,
        delay: 0.04 + i * 0.05,
        pan: -0.18 + i * 0.12,
        jitter: false,
      });
    });
  }

  playSpeedToggle(speed = 1) {
    this.unlock();
    const f = speed >= 3 ? 920 : speed >= 2 ? 740 : 560;
    this._playOsc({ type: 'triangle', freqStart: f, freqEnd: f * 1.15, dur: 0.048, vol: 0.15, attack: 0.002 });
  }

  // ===== Dedicated Planet Level-Up & Skip-Blind Reward SFX =====

  playPlanetLevelUp(comboIdx = 0) {
    this.unlock();
    this._duckBgm(680, 0.11);
    const semi = Math.min(Math.max(comboIdx, 0), 4) * 2;
    const ratio = Math.pow(2, semi / 12);

    // Warm cosmic sub-shimmer pad
    this._playOsc({
      type: 'sine',
      freqStart: 261.63 * ratio,
      freqEnd: 293.66 * ratio,
      dur: 0.55,
      vol: 0.14,
      attack: 0.04,
      jitter: false,
    });

    // Ascending celestial harp / stardust arpeggio
    const arp = [523.25, 659.25, 783.99, 987.77, 1174.66, 1567.98];
    arp.forEach((f, i) => {
      const delay = i * 0.052;
      const pan = -0.26 + (i / (arp.length - 1)) * 0.52;
      this._playOsc({
        type: i >= 4 ? 'sine' : 'triangle',
        freqStart: f * ratio,
        freqEnd: f * ratio * 1.012,
        dur: 0.34,
        vol: 0.16 + (i === arp.length - 1 ? 0.06 : 0),
        delay,
        attack: 0.004,
        pan,
        jitter: false,
      });
    });

    // Crisp glockenspiel chime chord at apex
    const chord = [1046.5, 1318.51, 1567.98];
    chord.forEach((f, i) => {
      this._playOsc({
        type: 'sine',
        freqStart: f * ratio,
        dur: 0.42,
        vol: 0.12,
        delay: 0.32 + i * 0.015,
        attack: 0.003,
        pan: (i - 1) * 0.18,
        jitter: false,
      });
    });
  }

  playStatStepUp(isMult = false) {
    if (!this._canPlay()) return;
    const base = isMult ? 783.99 : 659.25;
    this._playOsc({
      type: 'triangle',
      freqStart: base,
      freqEnd: base * 1.25,
      dur: 0.11,
      vol: 0.16,
      attack: 0.003,
      jitter: false,
    });
    this._playOsc({
      type: 'sine',
      freqStart: base * 2,
      dur: 0.09,
      vol: 0.08,
      delay: 0.015,
      attack: 0.002,
      jitter: false,
    });
  }

  playSkipTagBurst() {
    this.unlock();
    this._duckBgm(520, 0.12);
    // Crisp energetic burst + brassy fanfare stab
    this._playNoise({
      dur: 0.11,
      vol: 0.16,
      attack: 0.004,
      filterType: 'bandpass',
      freqStart: 1200,
      freqEnd: 3200,
      q: 1.5,
    });
    this._playOsc({ type: 'sine', freqStart: 160, freqEnd: 68, dur: 0.14, vol: 0.28, jitter: false });
    [392.0, 493.88, 587.33, 783.99].forEach((f, i) => {
      this._playOsc({
        type: 'triangle',
        freqStart: f,
        freqEnd: f * 1.01,
        dur: 0.22,
        vol: 0.15,
        delay: 0.025 + i * 0.032,
        pan: -0.2 + i * 0.13,
        jitter: false,
      });
    });
  }

  playSkipMoneyCascade(deltaMoney = 12) {
    this.unlock();
    this._duckBgm(620, 0.12);
    const coins = clamp(Math.round(4 + deltaMoney / 4), 4, 10);
    for (let i = 0; i < coins; i++) {
      const delay = i * 0.055;
      const f = 987.77 * Math.pow(2, (i % 5) / 12);
      const pan = -0.25 + (i / Math.max(1, coins - 1)) * 0.5;
      this._playOsc({
        type: 'sine',
        freqStart: f,
        freqEnd: f * 1.04,
        dur: 0.09,
        vol: 0.16,
        delay,
        attack: 0.002,
        pan,
      });
      this._playOsc({
        type: 'triangle',
        freqStart: f * 1.5,
        dur: 0.065,
        vol: 0.09,
        delay: delay + 0.014,
        attack: 0.002,
        pan,
      });
    }
    // Bright cash-register bell finish
    this._playOsc({
      type: 'sine',
      freqStart: 2093.0,
      dur: 0.34,
      vol: 0.16,
      delay: coins * 0.055 + 0.03,
      attack: 0.002,
      jitter: false,
    });
  }

  playSkipJokerAcquire(isHolo = false) {
    this.unlock();
    this._duckBgm(680, 0.11);
    // Deep velvet sub impact
    this._playOsc({ type: 'sine', freqStart: 130.81, freqEnd: 65.41, dur: 0.26, vol: 0.3, jitter: false });
    // Prestigious Lydian reveal chord
    const notes = isHolo
      ? [523.25, 659.25, 739.99, 987.77, 1318.51, 1567.98]
      : [440.0, 554.37, 659.25, 880.0, 1108.73];
    notes.forEach((f, i) => {
      this._playOsc({
        type: i >= 3 ? 'sine' : 'triangle',
        freqStart: f,
        freqEnd: f * 1.015,
        dur: 0.38,
        vol: 0.16,
        delay: 0.04 + i * 0.048,
        attack: 0.005,
        pan: -0.24 + (i / Math.max(1, notes.length - 1)) * 0.48,
        jitter: false,
      });
    });
  }

  playCashoutLineTick(idx = 0) {
    if (!this._canPlay()) return;
    const semi = Math.min(Math.max(idx, 0), 8) * 1.5;
    const f = 783.99 * Math.pow(2, semi / 12);
    const pan = -0.16 + Math.min(idx, 5) * 0.06;
    this._playOsc({ type: 'triangle', freqStart: f, freqEnd: f * 1.05, dur: 0.085, vol: 0.14, attack: 0.002, pan });
    this._playOsc({ type: 'sine', freqStart: f * 2, dur: 0.075, vol: 0.07, delay: 0.012, attack: 0.002, pan });
  }

  playCashRegister() {
    this.unlock();
    this._duckBgm(520, 0.13);
    // Crisp metallic drawer snap + bright dual cash-register bell + coin scatter
    this._playNoise({ dur: 0.045, vol: 0.16, filterType: 'bandpass', freqStart: 2200, freqEnd: 1100, q: 2.2 });
    this._playOsc({ type: 'sine', freqStart: 1318.51, dur: 0.24, vol: 0.2, delay: 0.02, jitter: false });
    this._playOsc({ type: 'sine', freqStart: 1975.53, dur: 0.34, vol: 0.22, delay: 0.065, jitter: false });
    [1046.5, 1318.51, 1567.98, 2093.0].forEach((f, i) => {
      this._playOsc({
        type: 'triangle',
        freqStart: f,
        dur: 0.14,
        vol: 0.12,
        delay: 0.08 + i * 0.038,
        pan: -0.2 + i * 0.14,
        jitter: false,
      });
    });
  }

  playSkinSwitch(skinId = 'classic') {
    this.unlock();
    const notes =
      skinId === 'dwarf_bunny'
        ? [587.33, 739.99, 880.0, 1174.66] // Warm D-major sparkle
        : skinId === 'ragdoll_cat'
          ? [523.25, 659.25, 783.99, 1318.51] // Ethereal Cmaj9 shimmer
          : [440.0, 554.37, 659.25, 880.0];
    notes.forEach((f, i) => {
      this._playOsc({
        type: i >= 2 ? 'sine' : 'triangle',
        freqStart: f,
        freqEnd: f * 1.02,
        dur: 0.2,
        vol: 0.13,
        delay: i * 0.036,
        attack: 0.004,
        pan: -0.18 + i * 0.12,
        jitter: false,
      });
    });
  }
}
