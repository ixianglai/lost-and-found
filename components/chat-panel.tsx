"use client";

import { useEffect, useRef, useState } from "react";
import { BOT_NAME, chatReply, type ChatSource } from "@/lib/chat";
import type { GameState, StoryNode } from "@/lib/types";

interface Msg {
  role: "user" | "bot";
  text: string;
  source?: ChatSource;
}

const QUICK = ["3 号柜怎么开？", "我现在该做什么？", "值班手册写了什么？", "你是谁？"];

const SOURCE_LABEL: Record<ChatSource, string> = {
  scene: "场景",
  clue: "线索本",
  rule: "规则",
  refuse: "边界",
  none: "无记录",
};

export default function ChatPanel({
  open,
  state,
  node,
  onClose,
}: {
  open: boolean;
  state: GameState;
  node: StoryNode;
  onClose: () => void;
}) {
  const [msgs, setMsgs] = useState<Msg[]>([
    {
      role: "bot",
      text: "我是值班助手「小失」。失物招领处的事可以问我——3 号柜、值班手册、今晚的规矩都行。我只依据你已经拿到的线索回答，不会剧透。",
      source: "rule",
    },
  ]);
  const [input, setInput] = useState("");
  const [typing, setTyping] = useState(false);
  const logRef = useRef<HTMLDivElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (logRef.current) logRef.current.scrollTop = logRef.current.scrollHeight;
  }, [msgs, typing, open]);

  useEffect(() => {
    return () => {
      if (timer.current) clearTimeout(timer.current);
    };
  }, []);

  if (!open) return null;

  function send(text: string) {
    const q = text.trim();
    if (!q || typing) return;
    setInput("");
    setMsgs((m) => [...m, { role: "user", text: q }]);
    setTyping(true);
    const reply = chatReply(q, state, node);
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      setMsgs((m) => [...m, { role: "bot", text: reply.text, source: reply.source }]);
      setTyping(false);
    }, 420);
  }

  return (
    <div className="modal" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal-box chat-box">
        <div className="chat-head">
          <h3 className="modal-title">值 班 助 手 · {BOT_NAME}</h3>
          <span className="chat-badge">离线 · 只读线索本</span>
        </div>
        <div className="chat-log" ref={logRef}>
          {msgs.map((m, i) => (
            <div key={i} className={`chat-msg ${m.role}`}>
              <div className="chat-bubble">
                {m.role === "bot" ? (
                  <span className="chat-src">{m.source ? SOURCE_LABEL[m.source] : "回答"}</span>
                ) : null}
                {m.text}
              </div>
            </div>
          ))}
          {typing ? (
            <div className="chat-msg bot">
              <div className="chat-bubble chat-typing">正在查线索本…</div>
            </div>
          ) : null}
        </div>
        <div className="chat-quick">
          {QUICK.map((q) => (
            <button key={q} type="button" className="chat-chip" onClick={() => send(q)} disabled={typing}>
              {q}
            </button>
          ))}
        </div>
        <form
          className="chat-input-row"
          onSubmit={(e) => {
            e.preventDefault();
            send(input);
          }}
        >
          <input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="问小失：3 号柜怎么开？"
            maxLength={60}
            aria-label="向值班助手提问"
          />
          <button type="submit" className="modal-btn" disabled={typing || !input.trim()}>
            发送
          </button>
        </form>
        <div className="modal-actions">
          <button className="modal-btn" onClick={onClose}>
            关闭
          </button>
        </div>
      </div>
    </div>
  );
}
