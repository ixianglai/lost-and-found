/**
 * 程序化生成的环境 BGM：低音 drone + 雨声 + 稀疏八音盒音符。
 * 不依赖任何音频文件，纯 Web Audio 合成；浏览器要求首次用户手势后才能出声，
 * 所以由 BgmToggle 在第一次点击 / 按键时启动。
 */
const STORAGE_KEY = "lost-found.bgm.v1";

let ctx: AudioContext | null = null;
let master: GainNode | null = null;
let noiseSource: AudioBufferSourceNode | null = null;
const oscillators: OscillatorNode[] = [];
let noteTimer: ReturnType<typeof setTimeout> | null = null;
let running = false;

let enabled = true;
let loaded = false;

function storageAvailable(): boolean {
  try {
    return typeof window !== "undefined" && !!window.localStorage;
  } catch {
    return false;
  }
}

function readEnabled(): boolean {
  if (!storageAvailable()) return true;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    return raw !== "0";
  } catch {
    return true;
  }
}

export function isBgmEnabled(): boolean {
  if (typeof window === "undefined") return true;
  if (!loaded) {
    enabled = readEnabled();
    loaded = true;
  }
  return enabled;
}

export function setBgmEnabled(on: boolean): void {
  enabled = on;
  loaded = true;
  if (storageAvailable()) {
    try {
      window.localStorage.setItem(STORAGE_KEY, on ? "1" : "0");
    } catch {
      /* 存储不可用时只影响下次是否自动开启 */
    }
  }
  if (on) startBgm();
  else stopBgm();
}

export function toggleBgm(): boolean {
  const next = !isBgmEnabled();
  setBgmEnabled(next);
  return next;
}

function ensureCtx(): AudioContext | null {
  if (typeof window === "undefined") return null;
  if (ctx) return ctx;
  const Ctor =
    window.AudioContext ??
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctor) return null;
  try {
    ctx = new Ctor();
  } catch {
    return null;
  }
  return ctx;
}

function buildGraph(c: AudioContext): void {
  if (master) return;

  master = c.createGain();
  master.gain.value = 0;
  master.connect(c.destination);

  /* 雨声：白噪声经过低通滤波 */
  const len = Math.floor(c.sampleRate * 2);
  const buf = c.createBuffer(1, len, c.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i += 1) data[i] = Math.random() * 2 - 1;
  const noise = c.createBufferSource();
  noise.buffer = buf;
  noise.loop = true;
  const lp = c.createBiquadFilter();
  lp.type = "lowpass";
  lp.frequency.value = 850;
  const ng = c.createGain();
  ng.gain.value = 0.032;
  noise.connect(lp);
  lp.connect(ng);
  ng.connect(master);
  noise.start();
  noiseSource = noise;

  /* 低音 drone：三个正弦 / 三角波，用慢速 LFO 轻微起伏 */
  const addDrone = (freq: number, gain: number, type: OscillatorType) => {
    const osc = c.createOscillator();
    osc.type = type;
    osc.frequency.value = freq;
    const g = c.createGain();
    g.gain.value = gain;
    const lfo = c.createOscillator();
    lfo.type = "sine";
    lfo.frequency.value = 0.06 + Math.random() * 0.05;
    const lfoGain = c.createGain();
    lfoGain.gain.value = gain * 0.55;
    lfo.connect(lfoGain);
    lfoGain.connect(g.gain);
    osc.connect(g);
    g.connect(master as GainNode);
    osc.start();
    lfo.start();
    oscillators.push(osc, lfo);
  };
  addDrone(55, 0.05, "sine");
  addDrone(82.41, 0.024, "triangle");
  addDrone(110, 0.016, "sine");
}

/* 小调五声音阶，八音盒用 */
const SCALE = [220, 261.63, 293.66, 329.63, 392, 440, 523.25, 659.25];

function pluckNote(c: AudioContext, freq: number, when: number, vol: number): void {
  if (!master) return;
  const osc = c.createOscillator();
  osc.type = "triangle";
  osc.frequency.value = freq;
  const g = c.createGain();
  g.gain.setValueAtTime(0.0001, when);
  g.gain.linearRampToValueAtTime(vol, when + 0.02);
  g.gain.exponentialRampToValueAtTime(0.0001, when + 2.6);
  osc.connect(g);
  g.connect(master);
  osc.start(when);
  osc.stop(when + 2.8);
}

function scheduleNote(): void {
  if (!running || !ctx || !master) return;
  const c = ctx;
  const now = c.currentTime + 0.05;
  const idx = Math.floor(Math.random() * SCALE.length);
  pluckNote(c, SCALE[idx], now, 0.042);
  if (Math.random() < 0.3) {
    const idx2 = Math.min(SCALE.length - 1, idx + 2);
    pluckNote(c, SCALE[idx2], now + 0.36, 0.028);
  }
  noteTimer = setTimeout(scheduleNote, 1800 + Math.random() * 2200);
}

export function startBgm(): void {
  if (typeof window === "undefined") return;
  if (!isBgmEnabled() || running) return;
  const c = ensureCtx();
  if (!c) return;
  try {
    void c.resume();
    buildGraph(c);
    if (!master) return;
    running = true;
    master.gain.cancelScheduledValues(c.currentTime);
    master.gain.setValueAtTime(Math.max(0, master.gain.value), c.currentTime);
    master.gain.linearRampToValueAtTime(0.9, c.currentTime + 2.2);
    if (noteTimer) clearTimeout(noteTimer);
    scheduleNote();
  } catch {
    running = false;
  }
}

export function stopBgm(): void {
  running = false;
  if (noteTimer) {
    clearTimeout(noteTimer);
    noteTimer = null;
  }
  if (!ctx || !master) return;
  const c = ctx;
  try {
    master.gain.cancelScheduledValues(c.currentTime);
    master.gain.setValueAtTime(Math.max(0, master.gain.value), c.currentTime);
    master.gain.linearRampToValueAtTime(0, c.currentTime + 0.35);
    setTimeout(() => {
      if (!running && ctx) {
        try {
          void ctx.suspend();
        } catch {
          /* 忽略 */
        }
      }
    }, 450);
  } catch {
    /* 忽略 */
  }
}

/** 仅用于测试：当前是否真的在出声 */
export function isBgmRunning(): boolean {
  return running;
}

/** 仅用于测试：清理全部音频节点 */
export function disposeBgm(): void {
  running = false;
  if (noteTimer) {
    clearTimeout(noteTimer);
    noteTimer = null;
  }
  try {
    noiseSource?.stop();
  } catch {
    /* 忽略 */
  }
  noiseSource = null;
  oscillators.forEach((o) => {
    try {
      o.stop();
    } catch {
      /* 忽略 */
    }
  });
  oscillators.length = 0;
  try {
    master?.disconnect();
  } catch {
    /* 忽略 */
  }
  master = null;
  try {
    void ctx?.close();
  } catch {
    /* 忽略 */
  }
  ctx = null;
}
