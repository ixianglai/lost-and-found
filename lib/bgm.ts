/**
 * 程序化生成的环境 BGM：雨夜底噪（雨丝 / 雨点 / 远处雷声）+ 按剧情氛围切换的音乐层。
 * 不依赖任何音频文件，纯 Web Audio 合成；浏览器要求首次用户手势后才能出声，
 * 所以由 BgmToggle 在第一次点击 / 按键时启动。
 *
 * 氛围（BgmMood）由当前剧情节点决定：日常值班 / 异样 / 紧张 / 终局，
 * 以及不同结局的收束曲。切换时雨声不断，只交叉淡化音乐层。
 */
const STORAGE_KEY = "lost-found.bgm.v1";

export type BgmMood =
  | "calm"
  | "unease"
  | "tense"
  | "dread"
  | "ending_warm"
  | "ending_dark"
  | "silence";

interface DroneSpec {
  freq: number;
  gain: number;
  type: OscillatorType;
}

interface MoodSpec {
  /** 雨丝层音量（600~2800Hz 带通噪声，柔和沙沙声） */
  hiss: number;
  /** 雨声主体（中低频） */
  body: number;
  /** 雨声远处隆隆声 */
  rumble: number;
  /** 雨声低通截止频率，越低越闷 */
  cutoff: number;
  /** 雷声间隔（毫秒区间），null 表示不打雷 */
  thunder: [number, number] | null;
  drone: DroneSpec[];
  /** 和弦垫（慢起慢落），可选 */
  pad?: { freqs: number[]; gain: number };
  /** 八音盒 / 钢琴音池与节奏 */
  scale: number[];
  noteGap: [number, number];
  noteVol: number;
  /** 心跳（紧张 / 终局） */
  heartbeat?: { bpm: number; gain: number };
  /** 滴答声（紧张） */
  tick?: number;
}

const MOODS: Record<BgmMood, MoodSpec> = {
  /* 日常值班：雨夜安静，稀疏八音盒，暖色低音 */
  calm: {
    hiss: 0.03,
    body: 0.05,
    rumble: 0.05,
    cutoff: 1400,
    thunder: [22000, 46000],
    drone: [
      { freq: 55, gain: 0.05, type: "sine" },
      { freq: 82.41, gain: 0.024, type: "triangle" },
      { freq: 110, gain: 0.014, type: "sine" },
    ],
    pad: { freqs: [130.81, 164.81, 196], gain: 0.018 },
    scale: [220, 261.63, 293.66, 329.63, 392, 440, 523.25, 659.25],
    noteGap: [1900, 4200],
    noteVol: 0.042,
  },
  /* 异样：低音下移，加入小二度，八音盒变慢变稀 */
  unease: {
    hiss: 0.028,
    body: 0.06,
    rumble: 0.075,
    cutoff: 950,
    thunder: [14000, 30000],
    drone: [
      { freq: 49, gain: 0.06, type: "sine" },
      { freq: 73.42, gain: 0.03, type: "triangle" },
      { freq: 77.78, gain: 0.016, type: "sine" },
    ],
    pad: { freqs: [116.54, 138.59, 155.56], gain: 0.02 },
    scale: [207.65, 233.08, 246.94, 311.13, 349.23, 415.3, 466.16],
    noteGap: [2800, 6200],
    noteVol: 0.036,
  },
  /* 紧张：心跳 + 滴答 + 紧促的低音脉冲，八音盒几乎消失 */
  tense: {
    hiss: 0.026,
    body: 0.07,
    rumble: 0.09,
    cutoff: 760,
    thunder: [9000, 20000],
    drone: [
      { freq: 43.65, gain: 0.075, type: "sine" },
      { freq: 65.41, gain: 0.035, type: "sawtooth" },
    ],
    scale: [146.83, 174.61, 196, 220, 261.63],
    noteGap: [4200, 7600],
    noteVol: 0.03,
    heartbeat: { bpm: 96, gain: 0.11 },
    tick: 0.014,
  },
  /* 终局：不协和低音簇，雷声更近，几乎只有雨和压迫感 */
  dread: {
    hiss: 0.024,
    body: 0.075,
    rumble: 0.11,
    cutoff: 600,
    thunder: [7000, 16000],
    drone: [
      { freq: 36.71, gain: 0.085, type: "sine" },
      { freq: 38.89, gain: 0.05, type: "sine" },
      { freq: 55, gain: 0.045, type: "triangle" },
      { freq: 58.27, gain: 0.03, type: "sine" },
    ],
    scale: [110, 116.54, 155.56, 164.81],
    noteGap: [5200, 9000],
    noteVol: 0.034,
    heartbeat: { bpm: 76, gain: 0.09 },
  },
  /* 温暖结局：雨停了一半，大调八音盒，像天亮前 */
  ending_warm: {
    hiss: 0.02,
    body: 0.035,
    rumble: 0.03,
    cutoff: 2200,
    thunder: [40000, 70000],
    drone: [
      { freq: 65.41, gain: 0.045, type: "sine" },
      { freq: 98, gain: 0.022, type: "triangle" },
      { freq: 130.81, gain: 0.016, type: "sine" },
    ],
    pad: { freqs: [130.81, 164.81, 196, 246.94], gain: 0.024 },
    scale: [261.63, 293.66, 329.63, 392, 440, 523.25, 587.33, 659.25],
    noteGap: [1300, 2800],
    noteVol: 0.05,
  },
  /* 暗色结局：小调低回，雨又大了 */
  ending_dark: {
    hiss: 0.028,
    body: 0.06,
    rumble: 0.08,
    cutoff: 800,
    thunder: [18000, 36000],
    drone: [
      { freq: 41.2, gain: 0.07, type: "sine" },
      { freq: 61.74, gain: 0.032, type: "triangle" },
      { freq: 82.41, gain: 0.02, type: "sine" },
    ],
    pad: { freqs: [123.47, 146.83, 164.81], gain: 0.02 },
    scale: [164.81, 196, 220, 246.94, 293.66, 329.63],
    noteGap: [2400, 5200],
    noteVol: 0.038,
  },
  /* 关机：雨声退远，只剩一点电流般的低鸣 */
  silence: {
    hiss: 0.006,
    body: 0.01,
    rumble: 0.012,
    cutoff: 300,
    thunder: null,
    drone: [{ freq: 30, gain: 0.03, type: "sine" }],
    scale: [],
    noteGap: [9000, 12000],
    noteVol: 0,
  },
};

export const BGM_MOODS = Object.keys(MOODS) as BgmMood[];

/** 紧张 / 异样的节点集合，其余默认 calm */
const TENSE_NODES = new Set(["chase", "locker3", "locker3_inside", "oldlog_late", "assemble_rule", "assemble_ok", "quiz_rule", "quiz_ok", "final"]);
const UNEASE_NODES = new Set([
  "drawer",
  "photo",
  "register13",
  "tear",
  "oldlog_back",
  "club",
  "door",
  "figure",
  "knock",
  "ask2",
  "refuse",
  "give",
  "door2",
  "locker3_open",
  "locker3_deep",
  "umbrella_take",
]);

/** 根据当前节点与结局推导 BGM 氛围 */
export function moodForNode(nodeId: string, endingKey?: string | null): BgmMood {
  if (endingKey) {
    if (endingKey === "off") return "silence";
    if (endingKey === "true" || endingKey === "handover") return "ending_warm";
    if (endingKey === "thirteenth" || endingKey === "false" || endingKey === "mad" || endingKey === "sub") {
      return endingKey === "thirteenth" || endingKey === "mad" ? "dread" : "ending_dark";
    }
    return "ending_dark";
  }
  if (TENSE_NODES.has(nodeId)) return "tense";
  if (UNEASE_NODES.has(nodeId)) return "unease";
  return "calm";
}

let ctx: AudioContext | null = null;
let master: GainNode | null = null;
let tone: BiquadFilterNode | null = null;

interface RainLayer {
  hiss: GainNode;
  body: GainNode;
  rumble: GainNode;
  cutoff: BiquadFilterNode;
  sources: AudioBufferSourceNode[];
  lfos: OscillatorNode[];
}

interface MusicLayer {
  bus: GainNode;
  stop: () => void;
}

let rain: RainLayer | null = null;
let music: MusicLayer | null = null;
let noteTimer: ReturnType<typeof setTimeout> | null = null;
let dripTimer: ReturnType<typeof setTimeout> | null = null;
let thunderTimer: ReturnType<typeof setTimeout> | null = null;
let tickTimer: ReturnType<typeof setInterval> | null = null;
let beatTimer: ReturnType<typeof setInterval> | null = null;

let running = false;
let enabled = true;
let loaded = false;
let currentMood: BgmMood = "calm";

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

export function getBgmMood(): BgmMood {
  return currentMood;
}

/** 切换氛围：雨声不断，只交叉淡化音乐层。未开始播放时只记住目标氛围。 */
export function setBgmMood(mood: BgmMood): void {
  if (!(mood in MOODS)) return;
  if (mood === currentMood) return;
  currentMood = mood;
  if (!running || !ctx || !master) return;
  try {
    applyMood(ctx, mood);
  } catch {
    /* 音频节点异常时保持静默，不影响游戏 */
  }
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

function makeNoiseBuffer(c: AudioContext, seconds: number): AudioBuffer {
  const len = Math.max(1, Math.floor(c.sampleRate * seconds));
  const buf = c.createBuffer(1, len, c.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i += 1) data[i] = Math.random() * 2 - 1;
  /* 首尾各 40ms 淡入淡出：循环接缝处从 0 起落，避免每几秒一次的“咔哒” */
  const fade = Math.min(Math.floor(c.sampleRate * 0.04), Math.floor(len / 4));
  for (let i = 0; i < fade; i += 1) {
    const k = i / fade;
    data[i] *= k;
    data[len - 1 - i] *= k;
  }
  return buf;
}

/* ---------------- 雨声底层（常驻） ---------------- */

function buildRain(c: AudioContext, dest: GainNode): RainLayer {
  const spec = MOODS[currentMood];

  const hiss = c.createGain();
  hiss.gain.value = spec.hiss;
  /* 雨丝只保留 600~2800Hz 的柔和沙沙声：上端加低通，切掉白噪声高频，
     否则 1kHz 以上一直延伸到 20kHz 的宽带白噪声会变成电子“滋滋”底噪 */
  const hp = c.createBiquadFilter();
  hp.type = "highpass";
  hp.frequency.value = 600;
  hp.Q.value = 0.5;
  const hissLp = c.createBiquadFilter();
  hissLp.type = "lowpass";
  hissLp.frequency.value = 2800;
  hissLp.Q.value = 0.5;
  const hissSrc = c.createBufferSource();
  hissSrc.buffer = makeNoiseBuffer(c, 4);
  hissSrc.loop = true;
  hissSrc.connect(hp);
  hp.connect(hissLp);
  hissLp.connect(hiss);
  hiss.connect(dest);
  hissSrc.start();

  const body = c.createGain();
  body.gain.value = spec.body;
  const cutoff = c.createBiquadFilter();
  cutoff.type = "lowpass";
  cutoff.frequency.value = spec.cutoff;
  cutoff.Q.value = 0.6;
  const bodySrc = c.createBufferSource();
  bodySrc.buffer = makeNoiseBuffer(c, 4);
  bodySrc.loop = true;
  bodySrc.connect(cutoff);
  cutoff.connect(body);
  body.connect(dest);
  bodySrc.start();

  const rumble = c.createGain();
  rumble.gain.value = spec.rumble;
  const lp2 = c.createBiquadFilter();
  lp2.type = "lowpass";
  lp2.frequency.value = 160;
  const rumbleSrc = c.createBufferSource();
  rumbleSrc.buffer = makeNoiseBuffer(c, 5);
  rumbleSrc.loop = true;
  rumbleSrc.connect(lp2);
  lp2.connect(rumble);
  rumble.connect(dest);
  rumbleSrc.start();

  /* 阵风：很慢的 LFO 让雨声有起伏 */
  const lfos: OscillatorNode[] = [];
  const addGust = (target: GainNode, base: number, depth: number, rate: number) => {
    const lfo = c.createOscillator();
    lfo.type = "sine";
    lfo.frequency.value = rate;
    const lg = c.createGain();
    lg.gain.value = base * depth;
    lfo.connect(lg);
    lg.connect(target.gain);
    lfo.start();
    lfos.push(lfo);
  };
  addGust(body, spec.body, 0.45, 0.05 + Math.random() * 0.04);
  addGust(hiss, spec.hiss, 0.35, 0.07 + Math.random() * 0.05);

  return {
    hiss,
    body,
    rumble,
    cutoff,
    sources: [hissSrc, bodySrc, rumbleSrc],
    lfos,
  };
}

function rampTo(param: AudioParam, value: number, c: AudioContext, seconds: number): void {
  try {
    param.cancelScheduledValues(c.currentTime);
    param.setValueAtTime(Math.max(0, param.value), c.currentTime);
    param.linearRampToValueAtTime(value, c.currentTime + seconds);
  } catch {
    /* 忽略 */
  }
}

/* ---------------- 雨点 / 雷声 ---------------- */

/** 一滴雨打在窗台上的短促声：正弦 + 低通，柔和不刺耳 */
function drip(c: AudioContext, dest: GainNode): void {
  const now = c.currentTime + 0.01;
  const freq = 900 + Math.random() * 900;
  const osc = c.createOscillator();
  osc.type = "sine";
  osc.frequency.setValueAtTime(freq, now);
  osc.frequency.exponentialRampToValueAtTime(freq * 0.72, now + 0.05);
  const lp = c.createBiquadFilter();
  lp.type = "lowpass";
  lp.frequency.value = 1800;
  lp.Q.value = 0.5;
  const g = c.createGain();
  const vol = 0.008 + Math.random() * 0.012;
  g.gain.setValueAtTime(0.0001, now);
  g.gain.linearRampToValueAtTime(vol, now + 0.004);
  g.gain.exponentialRampToValueAtTime(0.0001, now + 0.09);
  osc.connect(lp);
  lp.connect(g);
  g.connect(dest);
  osc.start(now);
  osc.stop(now + 0.12);
}

function scheduleDrip(): void {
  if (!running || !ctx || !master) return;
  drip(ctx, master);
  dripTimer = setTimeout(scheduleDrip, 90 + Math.random() * 300);
}

/** 远处的雷：低频噪声滚过 + 下潜的低音 */
function thunder(c: AudioContext, dest: GainNode): void {
  const now = c.currentTime + 0.05;
  const dur = 2.4 + Math.random() * 1.8;
  const src = c.createBufferSource();
  src.buffer = makeNoiseBuffer(c, Math.ceil(dur) + 1);
  const lp = c.createBiquadFilter();
  lp.type = "lowpass";
  lp.frequency.setValueAtTime(320, now);
  lp.frequency.exponentialRampToValueAtTime(70, now + dur);
  const g = c.createGain();
  const vol = 0.12 + Math.random() * 0.1;
  g.gain.setValueAtTime(0.0001, now);
  g.gain.linearRampToValueAtTime(vol, now + 0.18);
  g.gain.exponentialRampToValueAtTime(0.0001, now + dur);
  src.connect(lp);
  lp.connect(g);
  g.connect(dest);
  src.start(now);
  src.stop(now + dur + 0.2);

  const sub = c.createOscillator();
  sub.type = "sine";
  sub.frequency.setValueAtTime(48, now);
  sub.frequency.exponentialRampToValueAtTime(26, now + dur * 0.8);
  const sg = c.createGain();
  sg.gain.setValueAtTime(0.0001, now);
  sg.gain.linearRampToValueAtTime(vol * 0.9, now + 0.25);
  sg.gain.exponentialRampToValueAtTime(0.0001, now + dur * 0.9);
  sub.connect(sg);
  sg.connect(dest);
  sub.start(now);
  sub.stop(now + dur);
}

function scheduleThunder(): void {
  if (!running || !ctx || !master) return;
  const range = MOODS[currentMood].thunder;
  if (!range) return;
  const delay = range[0] + Math.random() * (range[1] - range[0]);
  thunderTimer = setTimeout(() => {
    if (running && ctx && master) {
      try {
        thunder(ctx, master);
      } catch {
        /* 忽略 */
      }
    }
    scheduleThunder();
  }, delay);
}

/* ---------------- 音乐层（随氛围切换） ---------------- */

function pluck(c: AudioContext, dest: GainNode, freq: number, when: number, vol: number): void {
  const osc = c.createOscillator();
  osc.type = "triangle";
  osc.frequency.value = freq;
  const osc2 = c.createOscillator();
  osc2.type = "sine";
  osc2.frequency.value = freq * 2.003;
  const g = c.createGain();
  g.gain.setValueAtTime(0.0001, when);
  g.gain.linearRampToValueAtTime(vol, when + 0.02);
  g.gain.exponentialRampToValueAtTime(0.0001, when + 3.1);
  const g2 = c.createGain();
  g2.gain.value = 0.22;
  osc.connect(g);
  osc2.connect(g2);
  g2.connect(g);
  g.connect(dest);
  osc.start(when);
  osc2.start(when);
  osc.stop(when + 3.2);
  osc2.stop(when + 3.2);
}

function buildMusic(c: AudioContext, dest: GainNode, mood: BgmMood): MusicLayer {
  const spec = MOODS[mood];
  const bus = c.createGain();
  bus.gain.value = 0;
  bus.connect(dest);

  /* 空间感：一条短反馈延迟，让八音盒有走廊回响 */
  const delay = c.createDelay(0.6);
  delay.delayTime.value = 0.34;
  const fb = c.createGain();
  fb.gain.value = 0.3;
  const dlp = c.createBiquadFilter();
  dlp.type = "lowpass";
  dlp.frequency.value = 1600;
  const wet = c.createGain();
  wet.gain.value = 0.35;
  bus.connect(delay);
  delay.connect(dlp);
  dlp.connect(fb);
  fb.connect(delay);
  dlp.connect(wet);
  wet.connect(dest);

  const nodes: OscillatorNode[] = [];

  /* 低音 drone：正弦 / 三角波，慢速 LFO 起伏 */
  spec.drone.forEach((d) => {
    const osc = c.createOscillator();
    osc.type = d.type;
    osc.frequency.value = d.freq;
    const g = c.createGain();
    g.gain.value = d.gain;
    const lfo = c.createOscillator();
    lfo.type = "sine";
    lfo.frequency.value = 0.05 + Math.random() * 0.06;
    const lg = c.createGain();
    lg.gain.value = d.gain * 0.5;
    lfo.connect(lg);
    lg.connect(g.gain);
    osc.connect(g);
    g.connect(bus);
    osc.start();
    lfo.start();
    nodes.push(osc, lfo);
  });

  /* 和弦垫：慢起慢落的三角波，按固定呼吸节奏 */
  if (spec.pad) {
    spec.pad.freqs.forEach((f) => {
      const osc = c.createOscillator();
      osc.type = "triangle";
      osc.frequency.value = f;
      const g = c.createGain();
      g.gain.value = spec.pad!.gain * 0.5;
      const lfo = c.createOscillator();
      lfo.type = "sine";
      lfo.frequency.value = 0.035 + Math.random() * 0.02;
      const lg = c.createGain();
      lg.gain.value = spec.pad!.gain * 0.5;
      /* LFO 让增益在 0 ~ gain 之间呼吸 */
      lfo.connect(lg);
      lg.connect(g.gain);
      osc.connect(g);
      g.connect(bus);
      osc.start();
      lfo.start();
      nodes.push(osc, lfo);
    });
  }

  /* 心跳 */
  if (spec.heartbeat) {
    const hb = spec.heartbeat;
    const thump = (t: number, vol: number) => {
      const osc = c.createOscillator();
      osc.type = "sine";
      osc.frequency.setValueAtTime(64, t);
      osc.frequency.exponentialRampToValueAtTime(36, t + 0.16);
      const g = c.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(vol, t + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.22);
      osc.connect(g);
      g.connect(bus);
      osc.start(t);
      osc.stop(t + 0.26);
    };
    const period = 60000 / hb.bpm;
    beatTimer = setInterval(() => {
      if (!running || !ctx) return;
      const t = ctx.currentTime + 0.02;
      thump(t, hb.gain);
      thump(t + 0.26, hb.gain * 0.62);
    }, period);
  }

  /* 滴答 */
  if (spec.tick) {
    const tickVol = spec.tick;
    tickTimer = setInterval(() => {
      if (!running || !ctx) return;
      const t = ctx.currentTime + 0.01;
      const osc = ctx.createOscillator();
      osc.type = "triangle";
      osc.frequency.value = 1320;
      const lp = ctx.createBiquadFilter();
      lp.type = "lowpass";
      lp.frequency.value = 1800;
      const g = ctx.createGain();
      g.gain.setValueAtTime(tickVol, t);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.045);
      osc.connect(lp);
      lp.connect(g);
      g.connect(bus);
      osc.start(t);
      osc.stop(t + 0.06);
    }, 1000);
  }

  return {
    bus,
    stop: () => {
      nodes.forEach((n) => {
        try {
          n.stop();
        } catch {
          /* 忽略 */
        }
      });
      try {
        bus.disconnect();
        delay.disconnect();
        dlp.disconnect();
        fb.disconnect();
        wet.disconnect();
      } catch {
        /* 忽略 */
      }
    },
  };
}

function clearMusicTimers(): void {
  if (noteTimer) {
    clearTimeout(noteTimer);
    noteTimer = null;
  }
  if (tickTimer) {
    clearInterval(tickTimer);
    tickTimer = null;
  }
  if (beatTimer) {
    clearInterval(beatTimer);
    beatTimer = null;
  }
}

function startMoodMusic(c: AudioContext, mood: BgmMood, fade: number): void {
  clearMusicTimers();
  const old = music;
  if (old) {
    rampTo(old.bus.gain, 0, c, Math.min(0.9, fade));
    setTimeout(() => {
      try {
        old.stop();
      } catch {
        /* 忽略 */
      }
    }, Math.min(1000, fade * 1000 + 150));
  }
  const layer = buildMusic(c, master as GainNode, mood);
  music = layer;
  rampTo(layer.bus.gain, 1, c, fade);
  /* 音符调度闭包在 buildMusic 里，通过重复调用 scheduleNote 需要从外部触发： */
  const spec = MOODS[mood];
  if (spec.scale.length && spec.noteVol > 0) {
    const tick = () => {
      if (!running || !ctx || music !== layer) return;
      const t = ctx.currentTime + 0.06;
      const idx = Math.floor(Math.random() * spec.scale.length);
      pluck(ctx, layer.bus, spec.scale[idx], t, spec.noteVol);
      if (Math.random() < 0.32) {
        const idx2 = Math.min(spec.scale.length - 1, idx + 2);
        pluck(ctx, layer.bus, spec.scale[idx2], t + 0.38, spec.noteVol * 0.66);
      }
      noteTimer = setTimeout(tick, spec.noteGap[0] + Math.random() * (spec.noteGap[1] - spec.noteGap[0]));
    };
    noteTimer = setTimeout(tick, 600 + Math.random() * spec.noteGap[1]);
  }
}

function applyMood(c: AudioContext, mood: BgmMood): void {
  const spec = MOODS[mood];
  if (rain) {
    rampTo(rain.hiss.gain, spec.hiss, c, 1.6);
    rampTo(rain.body.gain, spec.body, c, 1.6);
    rampTo(rain.rumble.gain, spec.rumble, c, 1.6);
    rampTo(rain.cutoff.frequency, spec.cutoff, c, 1.6);
  }
  startMoodMusic(c, mood, 1.4);
  if (thunderTimer) {
    clearTimeout(thunderTimer);
    thunderTimer = null;
  }
  scheduleThunder();
}

function buildGraph(c: AudioContext): void {
  if (master) return;
  master = c.createGain();
  master.gain.value = 0;
  /* 总输出前加一道 4.2kHz 低通：兜底去掉任何高频毛刺，听感更暖更干净 */
  tone = c.createBiquadFilter();
  tone.type = "lowpass";
  tone.frequency.value = 4200;
  tone.Q.value = 0.4;
  master.connect(tone);
  tone.connect(c.destination);
  rain = buildRain(c, master);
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
    if (noteTimer) {
      clearTimeout(noteTimer);
      noteTimer = null;
    }
    startMoodMusic(c, currentMood, 2);
    if (dripTimer) clearTimeout(dripTimer);
    scheduleDrip();
    if (thunderTimer) clearTimeout(thunderTimer);
    scheduleThunder();
  } catch {
    running = false;
  }
}

export function stopBgm(): void {
  running = false;
  clearMusicTimers();
  if (dripTimer) {
    clearTimeout(dripTimer);
    dripTimer = null;
  }
  if (thunderTimer) {
    clearTimeout(thunderTimer);
    thunderTimer = null;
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
  clearMusicTimers();
  if (dripTimer) {
    clearTimeout(dripTimer);
    dripTimer = null;
  }
  if (thunderTimer) {
    clearTimeout(thunderTimer);
    thunderTimer = null;
  }
  try {
    music?.stop();
  } catch {
    /* 忽略 */
  }
  music = null;
  try {
    rain?.sources.forEach((s) => s.stop());
    rain?.lfos.forEach((o) => o.stop());
  } catch {
    /* 忽略 */
  }
  rain = null;
  try {
    master?.disconnect();
    tone?.disconnect();
  } catch {
    /* 忽略 */
  }
  master = null;
  tone = null;
  try {
    void ctx?.close();
  } catch {
    /* 忽略 */
  }
  ctx = null;
}
