// B08《深夜推开 AI 娘休息室》音频与多角色中文配音引擎
// 1. Qwen3-TTS 6角色戏感配音（从 ./assets/audio/manifest.json 动态读取 15 条精准时长 MP3）
// 2. 温暖深夜 Lo-Fi 电钢琴和弦 + 窗外细雨白噪滤波（纯 WebAudio 零外链延迟、随时柔和起播 + 说话时自动 Sidechain 闪避压低）
// 3. 物理互动微音效：推木门吱呀、403 警报红闪蜂鸣、遥控器滴声切档、电饭煲泄气咕嘟、拔总电源瞬间断电低频

const AUDIO_BASE = './assets/audio/';

// 深夜治愈 Lo-Fi 电钢琴和弦循环（Fmaj7 -> Em7 -> Dm9 -> Cmaj7）
const LOFI_CHORDS = [
  [174.61, 220.00, 261.63, 329.63, 392.00], // Fmaj9
  [164.81, 196.00, 246.94, 293.66, 392.00], // Em7
  [146.83, 174.61, 220.00, 261.63, 329.63], // Dm9
  [130.81, 164.81, 196.00, 246.94, 329.63], // Cmaj7
];

export function createDormAudio() {
  let ctx = null;
  let masterGain = null;
  let bgmDuckGain = null;
  let bgmGain = null;
  let rainGain = null;
  let sfxGain = null;
  let voiceGain = null;
  let voiceComp = null;

  let muted = false;
  let voiceEnabled = true;
  let started = false;
  let rainNode = null;

  let manifest = null;
  const decodedBuffers = new Map();
  const pendingLoads = new Map();
  const failedUrls = new Set();

  let activeVoiceSource = null;
  let activeVoiceGain = null;
  let voiceToken = 0;

  let chordIdx = 0;
  let nextChordAt = 0;

  function ensureInit() {
    if (ctx) {
      if (ctx.state === 'suspended') ctx.resume().catch(() => {});
      return true;
    }
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return false;
    try {
      ctx = new AudioCtx();

      masterGain = ctx.createGain();
      masterGain.gain.value = muted ? 0.0 : 0.92;
      masterGain.connect(ctx.destination);

      bgmDuckGain = ctx.createGain();
      bgmDuckGain.gain.value = 0.85;
      bgmDuckGain.connect(masterGain);

      bgmGain = ctx.createGain();
      bgmGain.gain.value = 0.24;
      bgmGain.connect(bgmDuckGain);

      rainGain = ctx.createGain();
      rainGain.gain.value = 0.14;
      rainGain.connect(bgmDuckGain);

      sfxGain = ctx.createGain();
      sfxGain.gain.value = 0.72;
      sfxGain.connect(masterGain);

      voiceComp = ctx.createDynamicsCompressor();
      voiceComp.threshold.value = -16;
      voiceComp.knee.value = 18;
      voiceComp.ratio.value = 3.0;
      voiceComp.attack.value = 0.008;
      voiceComp.release.value = 0.16;

      voiceGain = ctx.createGain();
      voiceGain.gain.value = voiceEnabled ? 1.08 : 0.0;
      voiceComp.connect(voiceGain);
      voiceGain.connect(masterGain);

      startRainBed();
      started = true;
      nextChordAt = ctx.currentTime + 0.15;
      return true;
    } catch {
      ctx = null;
      return false;
    }
  }

  function startRainBed() {
    if (!ctx || rainNode) return;
    const len = ctx.sampleRate * 4;
    const buf = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const data = buf.getChannelData(ch);
      let b0 = 0, b1 = 0, b2 = 0;
      for (let i = 0; i < len; i++) {
        const white = Math.random() * 2 - 1;
        b0 = 0.997 * b0 + white * 0.029;
        b1 = 0.985 * b1 + white * 0.032;
        b2 = 0.950 * b2 + white * 0.048;
        data[i] = (b0 + b1 + b2) * 0.42;
      }
    }
    const src = ctx.createBufferSource();
    src.buffer = buf;
    src.loop = true;

    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 1650;
    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 240;

    src.connect(hp);
    hp.connect(lp);
    lp.connect(rainGain);
    src.start();
    rainNode = src;
  }

  function playRhodesNote(freq, startTime, dur, vel = 0.14) {
    if (!ctx) return;
    const osc = ctx.createOscillator();
    const harm = ctx.createOscillator();
    const g = ctx.createGain();
    const lp = ctx.createBiquadFilter();

    osc.type = 'sine';
    osc.frequency.value = freq;
    harm.type = 'triangle';
    harm.frequency.value = freq * 2.002;

    const hGain = ctx.createGain();
    hGain.gain.setValueAtTime(0.18, startTime);
    hGain.gain.exponentialRampToValueAtTime(0.01, startTime + 0.45);

    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(1400, startTime);
    lp.frequency.exponentialRampToValueAtTime(520, startTime + dur);

    g.gain.setValueAtTime(0.0001, startTime);
    g.gain.linearRampToValueAtTime(vel, startTime + 0.025);
    g.gain.exponentialRampToValueAtTime(0.0008, startTime + dur);

    osc.connect(lp);
    harm.connect(hGain);
    hGain.connect(lp);
    lp.connect(g);
    g.connect(bgmGain);

    osc.start(startTime);
    harm.start(startTime);
    osc.stop(startTime + dur + 0.05);
    harm.stop(startTime + dur + 0.05);
  }

  function update(dt) {
    if (!started || !ctx || ctx.state !== 'running') return;
    const now = ctx.currentTime;
    if (now >= nextChordAt) {
      const chord = LOFI_CHORDS[chordIdx % LOFI_CHORDS.length];
      chordIdx++;
      chord.forEach((f, i) => {
        playRhodesNote(f, now + i * 0.055, 2.9, i === 0 ? 0.16 : 0.095);
      });
      // Gentle upper bell melody sparkle
      if (Math.random() < 0.72) {
        const hi = chord[Math.floor(Math.random() * chord.length)] * 2.0;
        playRhodesNote(hi, now + 1.35, 1.4, 0.055);
      }
      nextChordAt = now + 2.85;
    }
  }

  async function loadManifest() {
    if (manifest) return manifest;
    try {
      const res = await fetch(`${AUDIO_BASE}manifest.json`);
      if (!res.ok) return null;
      manifest = await res.json();
      return manifest;
    } catch {
      return null;
    }
  }

  async function loadBuffer(url) {
    if (!ctx) return null;
    if (decodedBuffers.has(url)) return decodedBuffers.get(url);
    if (failedUrls.has(url)) return null;
    if (pendingLoads.has(url)) return pendingLoads.get(url);
    const p = (async () => {
      try {
        const res = await fetch(url);
        if (!res.ok) {
          failedUrls.add(url);
          return null;
        }
        const arr = await res.arrayBuffer();
        const buf = await ctx.decodeAudioData(arr);
        decodedBuffers.set(url, buf);
        return buf;
      } catch {
        failedUrls.add(url);
        return null;
      } finally {
        pendingLoads.delete(url);
      }
    })();
    pendingLoads.set(url, p);
    return p;
  }

  async function preloadAll() {
    const m = await loadManifest();
    if (!m?.voices || !ctx) return;
    const urls = Object.values(m.voices).map(v => `${AUDIO_BASE}${v.file}`);
    await Promise.allSettled(urls.map(u => loadBuffer(u)));
  }

  function setDucking(isSpeaking) {
    if (!ctx || !bgmDuckGain) return;
    const now = ctx.currentTime;
    bgmDuckGain.gain.cancelScheduledValues(now);
    bgmDuckGain.gain.setTargetAtTime(isSpeaking ? 0.34 : 0.86, now, 0.12);
  }

  function stopVoice() {
    voiceToken++;
    if (activeVoiceSource) {
      try { activeVoiceSource.onended = null; activeVoiceSource.stop(); } catch {}
      activeVoiceSource = null;
    }
    if (activeVoiceGain) {
      try { activeVoiceGain.disconnect(); } catch {}
      activeVoiceGain = null;
    }
    setDucking(false);
  }

  async function playVoice(voiceId, onEnd) {
    if (!ensureInit()) return 0;
    const m = await loadManifest();
    const entry = m?.voices?.[voiceId];
    if (!entry) return 0;

    stopVoice();
    const myToken = voiceToken;
    const buf = await loadBuffer(`${AUDIO_BASE}${entry.file}`);
    if (!buf || myToken !== voiceToken) return entry.duration || 0;

    const src = ctx.createBufferSource();
    src.buffer = buf;
    const g = ctx.createGain();
    g.gain.value = 1.0;
    src.connect(g);
    g.connect(voiceComp);

    activeVoiceSource = src;
    activeVoiceGain = g;
    setDucking(true);

    src.onended = () => {
      if (myToken === voiceToken) {
        activeVoiceSource = null;
        activeVoiceGain = null;
        setDucking(false);
        if (onEnd) onEnd();
      }
    };
    src.start();
    return buf.duration;
  }

  // ---- 物理互动微音效 ----
  function playDoorCreak() {
    if (!ensureInit() || muted) return;
    const now = ctx.currentTime;
    // Soft wooden latch click + gentle low hinge sweep
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(190, now);
    osc.frequency.exponentialRampToValueAtTime(115, now + 0.14);
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.22, now + 0.015);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
    osc.connect(g);
    g.connect(sfxGain);
    osc.start(now);
    osc.stop(now + 0.25);

    const creak = ctx.createOscillator();
    const cg = ctx.createGain();
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 640;
    bp.Q.value = 5;
    creak.type = 'sawtooth';
    creak.frequency.setValueAtTime(280, now + 0.12);
    creak.frequency.linearRampToValueAtTime(340, now + 0.45);
    creak.frequency.linearRampToValueAtTime(240, now + 0.78);
    cg.gain.setValueAtTime(0.0001, now + 0.12);
    cg.gain.linearRampToValueAtTime(0.055, now + 0.35);
    cg.gain.exponentialRampToValueAtTime(0.0008, now + 0.82);
    creak.connect(bp);
    bp.connect(cg);
    cg.connect(sfxGain);
    creak.start(now + 0.12);
    creak.stop(now + 0.85);
  }

  function playAlert403() {
    if (!ensureInit() || muted) return;
    const now = ctx.currentTime;
    [0, 0.22].forEach(off => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(520, now + off);
      osc.frequency.linearRampToValueAtTime(390, now + off + 0.15);
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 1400;
      g.gain.setValueAtTime(0.001, now + off);
      g.gain.linearRampToValueAtTime(0.16, now + off + 0.02);
      g.gain.exponentialRampToValueAtTime(0.001, now + off + 0.17);
      osc.connect(lp);
      lp.connect(g);
      g.connect(sfxGain);
      osc.start(now + off);
      osc.stop(now + off + 0.19);
    });
  }

  function playRemoteClick(isLow = true) {
    if (!ensureInit() || muted) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(isLow ? 880 : 620, now);
    osc.frequency.exponentialRampToValueAtTime(isLow ? 440 : 980, now + 0.12);
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.22, now + 0.01);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
    osc.connect(g);
    g.connect(sfxGain);
    osc.start(now);
    osc.stop(now + 0.16);
  }

  function playSteamPop() {
    if (!ensureInit() || muted) return;
    const now = ctx.currentTime;
    // Cute ceramic pop + short steam hiss
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(360, now);
    osc.frequency.exponentialRampToValueAtTime(720, now + 0.09);
    g.gain.setValueAtTime(0.2, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
    osc.connect(g);
    g.connect(sfxGain);
    osc.start(now);
    osc.stop(now + 0.14);

    const len = Math.floor(ctx.sampleRate * 0.45);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.exp(-i / (len * 0.35));
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 2600;
    const ng = ctx.createGain();
    ng.gain.value = 0.16;
    src.connect(hp);
    hp.connect(ng);
    ng.connect(sfxGain);
    src.start(now + 0.04);
  }

  function playPowerThreat() {
    if (!ensureInit() || muted) return;
    const now = ctx.currentTime;
    // Dramatic power-down bass drop
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(220, now);
    osc.frequency.exponentialRampToValueAtTime(42, now + 0.48);
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.35, now + 0.03);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.52);
    osc.connect(g);
    g.connect(sfxGain);
    osc.start(now);
    osc.stop(now + 0.55);
  }

  function playChime() {
    if (!ensureInit() || muted) return;
    const now = ctx.currentTime;
    [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.value = f;
      g.gain.setValueAtTime(0.001, now + i * 0.055);
      g.gain.linearRampToValueAtTime(0.11, now + i * 0.055 + 0.015);
      g.gain.exponentialRampToValueAtTime(0.001, now + i * 0.055 + 0.38);
      osc.connect(g);
      g.connect(sfxGain);
      osc.start(now + i * 0.055);
      osc.stop(now + i * 0.055 + 0.42);
    });
  }

  function setMuted(val) {
    muted = !!val;
    if (masterGain && ctx) {
      masterGain.gain.setTargetAtTime(muted ? 0.0 : 0.92, ctx.currentTime, 0.05);
    }
    return muted;
  }

  function setVoiceEnabled(val) {
    voiceEnabled = !!val;
    if (voiceGain && ctx) {
      voiceGain.gain.setTargetAtTime(voiceEnabled ? 1.08 : 0.0, ctx.currentTime, 0.05);
    }
    return voiceEnabled;
  }

  return {
    init: () => { const ok = ensureInit(); if (ok) preloadAll(); return ok; },
    loadManifest,
    update,
    playVoice,
    stopVoice,
    playDoorCreak,
    playAlert403,
    playRemoteClick,
    playSteamPop,
    playPowerThreat,
    playChime,
    setMuted,
    setVoiceEnabled,
    get isMuted() { return muted; },
    get isVoiceEnabled() { return voiceEnabled; },
    get decodedCount() { return decodedBuffers.size; },
    get failedCount() { return failedUrls.size; },
  };
}
