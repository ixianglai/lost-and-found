import { createWorkBuddyCloud } from "@tencent-ai/workbuddy-cloud-sdk";
import { mergeProgress, snapshotProgress, type SaveSlots } from "./save";

/**
 * 账号与云同步（WorkBuddy 云服务：Auth + Database）。
 * 前端只持有 publicConfig 里的公开配置；用户身份、数据隔离都由服务端 RLS 负责。
 * 构建时用 NEXT_PUBLIC_CLOUD=0 可以关闭（例如 GitHub Pages 静态版，不在云服务域名下）。
 */
export const CLOUD_CONFIG = {
  endpoint: "https://lost-found-night.app.workbuddy.host",
  oauthRelayBaseUrl: "https://www.workbuddy.cn/v2/as/genie-baas/oauth",
  publishableKey: "wbpk_yRhQ72RYHn9K4qnMqiiBVs_lmjVWV8P73CIUKKU92Al1YbXxW1YmzQE",
} as const;

const TABLE = "lost_found_progress" as const;

export function cloudEnabled(): boolean {
  return process.env.NEXT_PUBLIC_CLOUD !== "0" && typeof window !== "undefined";
}

type SavedSlot = { at: number; state: Record<string, unknown> };

interface Database {
  public: {
    Tables: {
      lost_found_progress: {
        Row: {
          owner_id: string;
          album: string[];
          album_meta: Record<string, number>;
          saves: Record<string, SavedSlot>;
          updated_at: string;
        };
        Insert: {
          album: string[];
          album_meta: Record<string, number>;
          saves: Record<string, SavedSlot>;
          updated_at?: string;
        };
        Update: {
          album?: string[];
          album_meta?: Record<string, number>;
          saves?: Record<string, SavedSlot>;
          updated_at?: string;
        };
      };
    };
    Views: Record<string, never>;
    Functions: Record<string, never>;
    Enums: Record<string, never>;
    CompositeTypes: Record<string, never>;
  };
}

type CloudClient = ReturnType<typeof createWorkBuddyCloud<Database>>;
let client: CloudClient | null = null;

function getClient(): CloudClient | null {
  if (!cloudEnabled()) return null;
  if (client) return client;
  try {
    client = createWorkBuddyCloud<Database>({
      endpoint: CLOUD_CONFIG.endpoint,
      oauthRelayBaseUrl: CLOUD_CONFIG.oauthRelayBaseUrl,
      publishableKey: CLOUD_CONFIG.publishableKey,
    });
  } catch {
    client = null;
  }
  return client;
}

export interface AccountInfo {
  id: string;
  label: string;
}

function maskUser(u: { phone?: string; email?: string; name?: string }): string {
  if (u.phone) {
    const p = u.phone.replace(/\s+/g, "");
    const digits = p.replace(/^\+?86/, "");
    if (digits.length >= 7) return `${digits.slice(0, 3)}****${digits.slice(-4)}`;
    return "手机号账号";
  }
  if (u.email) {
    const [name, domain] = u.email.split("@");
    return `${name.slice(0, 2)}***@${domain ?? ""}`;
  }
  return u.name?.trim() || "值班员";
}

export const PROGRESS_SYNCED_EVENT = "lost-found:progress-synced";

function announceSync(): void {
  if (typeof window !== "undefined") window.dispatchEvent(new Event(PROGRESS_SYNCED_EVENT));
}

function toAccount(u: { id: string; phone?: string; email?: string; name?: string } | null | undefined): AccountInfo | null {
  if (!u || !u.id) return null;
  return { id: u.id, label: maskUser(u) };
}

/** 当前登录的账号；未登录或未启用云服务时返回 null */
export async function getAccount(): Promise<AccountInfo | null> {
  const c = getClient();
  if (!c) return null;
  try {
    const { data, error } = await c.auth.getSession();
    if (error || !data) return null;
    signedInCache = true;
    return toAccount(data.user);
  } catch {
    return null;
  }
}

/** 登录态订阅：返回取消订阅函数 */
export function onAccountChange(cb: (account: AccountInfo | null) => void): () => void {
  const c = getClient();
  if (!c) return () => {};
  try {
    return c.auth.onAuthStateChange((_event, session) => {
      signedInCache = !!session?.user;
      cb(toAccount(session?.user ?? null));
    });
  } catch {
    return () => {};
  }
}

/* ---------------- 手机号验证码登录 ---------------- */

export interface PhoneChallenge {
  phone: string;
  verificationId: string;
  isExistingUser: boolean;
}

export async function sendPhoneCode(phone: string): Promise<{ ok: boolean; error?: string; challenge?: PhoneChallenge }> {
  const c = getClient();
  if (!c) return { ok: false, error: "当前地址不支持账号同步" };
  if (!/^1\d{10}$/.test(phone)) return { ok: false, error: "请输入正确的 11 位手机号" };
  try {
    const sent = await c.auth.sendOtp({ phone });
    if (sent.error) return { ok: false, error: sent.error.message || "验证码发送失败" };
    return {
      ok: true,
      challenge: { phone, verificationId: sent.data.verificationId, isExistingUser: sent.data.isExistingUser },
    };
  } catch {
    return { ok: false, error: "网络异常，验证码没有发出去" };
  }
}

export async function verifyPhoneCode(
  phone: string,
  code: string,
  challenge: PhoneChallenge,
): Promise<{ ok: boolean; error?: string }> {
  const c = getClient();
  if (!c) return { ok: false, error: "当前地址不支持账号同步" };
  if (!challenge || challenge.phone !== phone) return { ok: false, error: "请先获取当前手机号的验证码" };
  if (!/^\d{4,6}$/.test(code.trim())) return { ok: false, error: "请输入收到的验证码" };
  try {
    const res = await c.auth.verifyOtp({
      phone: challenge.phone,
      verificationId: challenge.verificationId,
      isExistingUser: challenge.isExistingUser,
      token: code.trim(),
    });
    if (res.error) return { ok: false, error: res.error.message || "验证码不正确或已过期" };
    signedInCache = true;
    await syncNow();
    return { ok: true };
  } catch {
    return { ok: false, error: "网络异常，请稍后再试" };
  }
}

/* ---------------- 第三方登录（微信扫码 / WorkBuddy 账号） ---------------- */

function buildRedirect(): string {
  const back = new URL(window.location.href);
  back.pathname = "/";
  for (const key of ["code", "state", "provider"]) back.searchParams.delete(key);
  return back.toString();
}

export async function startOAuth(provider: "wechat" | "workbuddy"): Promise<{ ok: boolean; error?: string }> {
  const c = getClient();
  if (!c) return { ok: false, error: "当前地址不支持账号同步" };
  try {
    const res = await c.auth.signInWithOAuth({ provider, redirectTo: buildRedirect() });
    if (res.error) return { ok: false, error: res.error.message || "登录暂时不可用" };
    window.location.assign(res.data.url);
    return { ok: true };
  } catch {
    return { ok: false, error: "网络异常，登录没有发起" };
  }
}

/** 第三方登录回到站点根路径时调用：兑换会话、清掉 URL 上的回调参数、同步进度 */
export async function handleOAuthReturn(): Promise<{ handled: boolean; error?: string }> {
  if (typeof window === "undefined") return { handled: false };
  const c = getClient();
  if (!c) return { handled: false };
  const url = new URL(window.location.href);
  const provider = url.searchParams.get("provider");
  if (!url.searchParams.has("code") && !url.searchParams.has("error")) return { handled: false };

  const clearParams = () => {
    for (const key of ["code", "state", "provider"]) url.searchParams.delete(key);
    window.history.replaceState(null, "", `${url.pathname}${url.search}${url.hash}`);
  };

  try {
    /* WorkBuddy 回调：SDK 要求无条件先试一次（回调地址不一定带 provider）。
     * 不是 WorkBuddy 回调时返回 { data: null, error: null }，不是失败。 */
    if (provider !== "wechat") {
      const wb = await c.auth.handleWorkBuddyCallback();
      if (wb.error) return { handled: true, error: wb.error.message || "登录失败，请重试" };
      if (wb.data) {
        signedInCache = true;
        clearParams();
        await syncNow();
        return { handled: true };
      }
    }

    if (provider !== "wechat") return { handled: false };
    const res = await c.auth.handleWechatWebCallback();
    if (res.error) return { handled: true, error: res.error.message || "登录失败，请重试" };
    if (res.data) {
      signedInCache = true;
      clearParams();
      await syncNow();
      return { handled: true };
    }
    return { handled: false };
  } catch {
    return { handled: true, error: "网络异常，登录没有完成" };
  }
}

/* ---------------- 进度同步 ---------------- */

interface ProgressRow {
  album?: string[];
  album_meta?: Record<string, number>;
  saves?: Record<string, SavedSlot>;
}

/** 拉取云端进度并与本地合并（图鉴并集 / 存档取新），再把合并结果写回云端 */
export async function syncNow(): Promise<{ ok: boolean; error?: string; added?: number }> {
  const c = getClient();
  if (!c) return { ok: false, error: "当前地址不支持账号同步" };
  try {
    const { data: session } = await c.auth.getSession();
    if (!session) return { ok: false, error: "请先登录账号" };
    signedInCache = true;

    const pulled = await c.database.from(TABLE).select("album, album_meta, saves").maybeSingle();
    if (pulled.error) return { ok: false, error: pulled.error.message || "读取云端进度失败" };
    const row = (pulled.data ?? null) as ProgressRow | null;
    const merged = mergeProgress(
      row
        ? {
            album: row.album ?? [],
            meta: row.album_meta ?? {},
            slots: (row.saves ?? {}) as unknown as SaveSlots,
          }
        : null,
    );
    const snap = snapshotProgress();
    const pushed = await c.database
      .from(TABLE)
      .upsert(
        {
          album: snap.album,
          album_meta: snap.meta,
          saves: snap.slots,
          updated_at: new Date().toISOString(),
        },
        { onConflict: "owner_id" },
      );
    if (pushed.error) return { ok: false, error: pushed.error.message || "写入云端进度失败", added: merged.added };
    announceSync();
    return { ok: true, added: merged.added };
  } catch {
    return { ok: false, error: "网络异常，进度没有同步" };
  }
}

let pushTimer: ReturnType<typeof setTimeout> | null = null;
let signedInCache: boolean | null = null;

/** 本地进度变化后调用：已登录时延迟合并写入云端（不阻塞游戏） */
export function schedulePush(): void {
  if (!cloudEnabled()) return;
  if (pushTimer) clearTimeout(pushTimer);
  pushTimer = setTimeout(() => {
    pushTimer = null;
    void (async () => {
      if (signedInCache === false) return;
      const c = getClient();
      if (!c) return;
      try {
        const { data } = await c.auth.getSession();
        signedInCache = !!data;
        if (!data) return;
        const snap = snapshotProgress();
        await c.database.from(TABLE).upsert(
          {
            album: snap.album,
            album_meta: snap.meta,
            saves: snap.slots,
            updated_at: new Date().toISOString(),
          },
          { onConflict: "owner_id" },
        );
      } catch {
        /* 离线时静默失败，下次同步再补 */
      }
    })();
  }, 1400);
}

export async function signOutCloud(): Promise<void> {
  const c = getClient();
  if (!c) return;
  try {
    await c.auth.signOut();
  } catch {
    /* 忽略 */
  }
  signedInCache = false;
}
