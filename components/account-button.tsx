"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  cloudEnabled,
  getAccount,
  handleOAuthReturn,
  onAccountChange,
  sendPhoneCode,
  signOutCloud,
  startOAuth,
  syncNow,
  verifyPhoneCode,
  type AccountInfo,
  type PhoneChallenge,
} from "@/lib/cloud";

/**
 * 账号入口（右下角悬浮按钮 + 弹窗）。
 * 手机号验证码 / 微信扫码 / WorkBuddy 账号三种登录方式，登录后把结局图鉴与存档同步到账号。
 */
export default function AccountButton() {
  const [enabled, setEnabled] = useState(false);
  const [open, setOpen] = useState(false);
  const [account, setAccount] = useState<AccountInfo | null>(null);
  const [phone, setPhone] = useState("");
  const [code, setCode] = useState("");
  const [phoneErr, setPhoneErr] = useState("");
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  const [countdown, setCountdown] = useState(0);
  const [syncing, setSyncing] = useState(false);
  const challengeRef = useRef<PhoneChallenge | null>(null);
  const cdTimer = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    if (!cloudEnabled()) return;
    setEnabled(true);
    let alive = true;
    void (async () => {
      const ret = await handleOAuthReturn();
      if (!alive) return;
      if (ret.error) {
        setMsg(ret.error);
        setOpen(true);
      }
      const acc = await getAccount();
      if (alive) setAccount(acc);
    })();
    const off = onAccountChange((acc) => {
      if (alive) setAccount(acc);
    });
    return () => {
      alive = false;
      off();
    };
  }, []);

  useEffect(() => {
    return () => {
      if (cdTimer.current) clearInterval(cdTimer.current);
    };
  }, []);

  const startCountdown = useCallback(() => {
    setCountdown(60);
    if (cdTimer.current) clearInterval(cdTimer.current);
    cdTimer.current = setInterval(() => {
      setCountdown((v) => {
        if (v <= 1) {
          if (cdTimer.current) clearInterval(cdTimer.current);
          return 0;
        }
        return v - 1;
      });
    }, 1000);
  }, []);

  if (!enabled) return null;

  async function onSendCode() {
    if (busy || countdown > 0) return;
    setPhoneErr("");
    setMsg("");
    if (!/^1\d{10}$/.test(phone)) {
      setPhoneErr("请输入正确的 11 位手机号");
      return;
    }
    setBusy(true);
    const res = await sendPhoneCode(phone);
    setBusy(false);
    if (!res.ok || !res.challenge) {
      setMsg(res.error ?? "验证码发送失败");
      return;
    }
    challengeRef.current = res.challenge;
    setCode("");
    startCountdown();
    setMsg("验证码已发送，注意查收短信");
  }

  async function onVerify() {
    if (busy) return;
    setMsg("");
    const pending = challengeRef.current;
    if (!pending || pending.phone !== phone) {
      setMsg("请先获取当前手机号的验证码");
      return;
    }
    setBusy(true);
    const res = await verifyPhoneCode(phone, code, pending);
    setBusy(false);
    if (!res.ok) {
      setMsg(res.error ?? "验证码不正确或已过期");
      return;
    }
    challengeRef.current = null;
    setCode("");
    setMsg("登录成功，进度已同步");
    setAccount(await getAccount());
  }

  async function onOAuth(provider: "wechat" | "workbuddy") {
    if (busy) return;
    setBusy(true);
    setMsg("");
    const res = await startOAuth(provider);
    if (!res.ok) {
      setBusy(false);
      setMsg(res.error ?? "登录暂时不可用");
    }
  }

  async function onSync() {
    if (syncing) return;
    setSyncing(true);
    setMsg("");
    const res = await syncNow();
    setSyncing(false);
    if (!res.ok) {
      setMsg(res.error ?? "同步失败，请稍后再试");
      return;
    }
    setMsg(res.added ? `已同步，从云端找回 ${res.added} 个结局` : "已同步，本地与云端一致");
  }

  async function onSignOut() {
    setBusy(true);
    await signOutCloud();
    setBusy(false);
    setAccount(null);
    setMsg("已退出登录。本地图鉴仍保留在这台设备上。");
  }

  return (
    <>
      <button
        type="button"
        className={`account-fab ${account ? "on" : ""}`}
        onClick={() => {
          setMsg("");
          setOpen(true);
        }}
        title={account ? `账号：${account.label}` : "登录账号，同步结局图鉴"}
        aria-label={account ? "账号与云同步" : "登录账号"}
      >
        {account ? "✓" : "账"}
      </button>

      {open ? (
        <div className="modal" onClick={(e) => e.target === e.currentTarget && setOpen(false)}>
          <div className="modal-box account-box">
            <div className="chat-head">
              <h3 className="modal-title">值 班 员 账 号</h3>
              <span className="chat-badge">云同步 · 可跨设备</span>
            </div>

            {account ? (
              <div className="account-signed">
                <p className="account-hello">
                  已登录：<b>{account.label}</b>
                </p>
                <p className="modal-sub">
                  结局图鉴与存档会存到这个账号里。换了设备、清了浏览器缓存，登录后都能找回来。
                </p>
                <div className="account-actions">
                  <button className="modal-btn" onClick={onSync} disabled={syncing}>
                    {syncing ? "同步中…" : "立即同步"}
                  </button>
                  <button className="modal-btn" onClick={onSignOut} disabled={busy}>
                    退出登录
                  </button>
                </div>
              </div>
            ) : (
              <>
                <p className="modal-sub">
                  登录后，结局图鉴和存档会保存在账号里——清缓存、换浏览器、换手机都不会清零。
                </p>

                <div className="account-field">
                  <label htmlFor="acc-phone">手机号</label>
                  <div className="account-row">
                    <input
                      id="acc-phone"
                      value={phone}
                      inputMode="numeric"
                      maxLength={11}
                      placeholder="11 位手机号"
                      onChange={(e) => {
                        setPhone(e.target.value.replace(/\D/g, "").slice(0, 11));
                        setPhoneErr("");
                      }}
                    />
                    <button
                      type="button"
                      className="modal-btn"
                      onClick={onSendCode}
                      disabled={busy || countdown > 0}
                    >
                      {countdown > 0 ? `${countdown}s 后重发` : "获取验证码"}
                    </button>
                  </div>
                  {phoneErr ? <p className="account-err">{phoneErr}</p> : null}
                </div>

                <div className="account-field">
                  <label htmlFor="acc-code">验证码</label>
                  <div className="account-row">
                    <input
                      id="acc-code"
                      value={code}
                      inputMode="numeric"
                      maxLength={6}
                      placeholder="短信验证码"
                      onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") void onVerify();
                      }}
                    />
                    <button type="button" className="modal-btn" onClick={onVerify} disabled={busy || !code}>
                      {busy ? "请稍候…" : "登录 / 注册"}
                    </button>
                  </div>
                </div>

                <div className="account-or">
                  <span>或</span>
                </div>

                <div className="account-oauth">
                  <button type="button" className="modal-btn" onClick={() => onOAuth("wechat")} disabled={busy}>
                    微信扫码登录
                  </button>
                  <button type="button" className="modal-btn" onClick={() => onOAuth("workbuddy")} disabled={busy}>
                    使用 WorkBuddy 登录
                  </button>
                </div>
                <p className="account-note">
                  首次登录会自动注册。图鉴只记录在账号里，不会公开展示。
                </p>
              </>
            )}

            {msg ? <p className="account-msg">{msg}</p> : null}

            <div className="modal-actions">
              <button className="modal-btn" onClick={() => setOpen(false)}>
                关闭
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}
