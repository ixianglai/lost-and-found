import type { GameState } from "./types";

const SAVE_KEY = "lost-found.saves.v1";
const ALBUM_KEY = "lost-found.album.v1";
const ALBUM_META_KEY = "lost-found.albumMeta.v1";

export const MANUAL_SLOTS = ["s1", "s2", "s3"] as const;
export type SlotId = "auto" | (typeof MANUAL_SLOTS)[number];

export interface SaveSlot {
  at: number;
  state: GameState;
}

export type SaveSlots = Record<string, SaveSlot>;

let memSlots: SaveSlots = {};
let memAlbum: string[] = [];
let memAlbumMeta: Record<string, number> = {};

function storageAvailable(): boolean {
  try {
    return typeof window !== "undefined" && !!window.localStorage;
  } catch {
    return false;
  }
}

function readRaw(key: string): string | null {
  if (!storageAvailable()) return null;
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function writeRaw(key: string, value: string): void {
  if (!storageAvailable()) return;
  try {
    window.localStorage.setItem(key, value);
  } catch {
    /* 存储不可用时只保留内存副本 */
  }
}

function parseJson<T>(raw: string | null): T | null {
  if (!raw) return null;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

/* ---------------- 存档槽 ---------------- */
export function readSaves(): SaveSlots {
  const stored = parseJson<SaveSlots>(readRaw(SAVE_KEY));
  if (stored && typeof stored === "object") {
    for (const [id, slot] of Object.entries(stored)) {
      if (!slot || !slot.state || !slot.state.nodeId) continue;
      const cur = memSlots[id];
      if (!cur || (slot.at ?? 0) >= (cur.at ?? 0)) memSlots[id] = slot;
    }
  }
  return { ...memSlots };
}

export function writeSlot(id: string, state: GameState): SaveSlot {
  const slot: SaveSlot = { at: Date.now(), state: JSON.parse(JSON.stringify(state)) as GameState };
  memSlots[id] = slot;
  writeRaw(SAVE_KEY, JSON.stringify(memSlots));
  return slot;
}

export function dropSlot(id: string): void {
  delete memSlots[id];
  writeRaw(SAVE_KEY, JSON.stringify(memSlots));
}

/* ---------------- 结局图鉴（并集，永不覆盖） ---------------- */
export function readAlbum(): string[] {
  const stored = parseJson<string[]>(readRaw(ALBUM_KEY));
  if (Array.isArray(stored)) {
    stored.forEach((k) => {
      if (typeof k === "string" && !memAlbum.includes(k)) memAlbum.push(k);
    });
  }
  const meta = parseJson<Record<string, number>>(readRaw(ALBUM_META_KEY));
  if (meta && typeof meta === "object") {
    Object.entries(meta).forEach(([k, v]) => {
      if (!memAlbumMeta[k]) memAlbumMeta[k] = v;
    });
  }
  return [...memAlbum];
}

export function readAlbumMeta(): Record<string, number> {
  readAlbum();
  return { ...memAlbumMeta };
}

export function unlockEnding(key: string): boolean {
  const album = readAlbum();
  if (album.includes(key)) return false;
  memAlbum.push(key);
  memAlbumMeta[key] = Date.now();
  writeRaw(ALBUM_KEY, JSON.stringify(memAlbum));
  writeRaw(ALBUM_META_KEY, JSON.stringify(memAlbumMeta));
  return true;
}

/* ---------------- 进度快照 / 合并（用于账号云同步） ---------------- */
export interface ProgressSnapshot {
  album: string[];
  meta: Record<string, number>;
  slots: SaveSlots;
}

export function snapshotProgress(): ProgressSnapshot {
  readAlbum();
  readSaves();
  return {
    album: [...memAlbum],
    meta: { ...memAlbumMeta },
    slots: JSON.parse(JSON.stringify(memSlots)) as SaveSlots,
  };
}

/** 把另一份进度并入本地：图鉴取并集，存档按时间取较新的一份，永不丢数据 */
export function mergeProgress(remote: Partial<ProgressSnapshot> | null | undefined): { added: number } {
  if (!remote || typeof remote !== "object") return { added: 0 };
  readAlbum();
  readSaves();
  let added = 0;
  if (Array.isArray(remote.album)) {
    remote.album.forEach((k) => {
      if (typeof k === "string" && !memAlbum.includes(k)) {
        memAlbum.push(k);
        added += 1;
      }
    });
  }
  if (remote.meta && typeof remote.meta === "object") {
    Object.entries(remote.meta).forEach(([k, v]) => {
      if (typeof v === "number" && !memAlbumMeta[k]) memAlbumMeta[k] = v;
    });
  }
  if (remote.slots && typeof remote.slots === "object") {
    Object.entries(remote.slots).forEach(([id, slot]) => {
      if (!slot || !slot.state || !slot.state.nodeId) return;
      const cur = memSlots[id];
      if (!cur || (slot.at ?? 0) > (cur.at ?? 0)) memSlots[id] = slot;
    });
  }
  writeRaw(ALBUM_KEY, JSON.stringify(memAlbum));
  writeRaw(ALBUM_META_KEY, JSON.stringify(memAlbumMeta));
  writeRaw(SAVE_KEY, JSON.stringify(memSlots));
  return { added };
}

/* ---------------- 进度码 ---------------- */
function encodeBase64(text: string): string {
  if (typeof btoa === "function") return btoa(unescape(encodeURIComponent(text)));
  return Buffer.from(text, "utf8").toString("base64");
}

function decodeBase64(text: string): string {
  if (typeof atob === "function") return decodeURIComponent(escape(atob(text)));
  return Buffer.from(text, "base64").toString("utf8");
}

export function exportCode(): string {
  readSaves();
  readAlbum();
  const payload = { v: 1, album: memAlbum, meta: memAlbumMeta, slots: memSlots };
  try {
    return encodeBase64(JSON.stringify(payload));
  } catch {
    return "";
  }
}

interface CodePayload {
  album?: string[];
  meta?: Record<string, number>;
  slots?: SaveSlots;
}

export function importCode(code: string): number | false {
  let raw: unknown;
  try {
    raw = JSON.parse(decodeBase64(code.replace(/\s/g, "")));
  } catch {
    return false;
  }
  if (!raw || typeof raw !== "object") return false;
  const payload = raw as CodePayload;
  if (!Array.isArray(payload.album) && !payload.slots && !payload.meta) return false;

  readAlbum();
  let added = 0;
  if (Array.isArray(payload.album)) {
    payload.album.forEach((k) => {
      if (typeof k === "string" && !memAlbum.includes(k)) {
        memAlbum.push(k);
        added += 1;
      }
    });
  }
  if (payload.meta && typeof payload.meta === "object") {
    Object.entries(payload.meta).forEach(([k, v]) => {
      if (!memAlbumMeta[k]) memAlbumMeta[k] = v;
    });
  }
  if (payload.slots && typeof payload.slots === "object") {
    Object.entries(payload.slots).forEach(([id, slot]) => {
      if (!slot || !slot.state || !slot.state.nodeId) return;
      const cur = memSlots[id];
      if (!cur || (slot.at ?? 0) >= (cur.at ?? 0)) memSlots[id] = slot;
    });
  }
  writeRaw(ALBUM_KEY, JSON.stringify(memAlbum));
  writeRaw(ALBUM_META_KEY, JSON.stringify(memAlbumMeta));
  writeRaw(SAVE_KEY, JSON.stringify(memSlots));
  return added;
}

export function formatTime(ms: number): string {
  if (!ms) return "--:--";
  const d = new Date(ms);
  const pad = (n: number) => (n < 10 ? `0${n}` : String(n));
  return `${d.getMonth() + 1}/${d.getDate()} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}
