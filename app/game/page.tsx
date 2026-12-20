"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { CLUES, ENDINGS, STORY, START_NODE } from "@/lib/story";
import {
  AD_GAIN,
  MAX_POWER,
  applyAd,
  choose,
  createState,
  failureOf,
  isChoiceAvailable,
  isChoiceVisible,
  moveTo,
  solvePuzzle,
  type ProgressContext,
} from "@/lib/engine";
import { buildHint, type HintResult } from "@/lib/hint";
import { RECOVER_NOTE, powerClass, powerLevel, powerNote, powerState, type PowerLevel } from "@/lib/power";
import { moodForNode, setBgmMood } from "@/lib/bgm";
import { ROUTE_LIST, routeOf } from "@/lib/route";
import { PROGRESS_SYNCED_EVENT, schedulePush } from "@/lib/cloud";
import { asset } from "@/lib/asset";
import ChatPanel from "@/components/chat-panel";
import type { Choice, ClueId, GameState } from "@/lib/types";
import {
  MANUAL_SLOTS,
  dropSlot,
  exportCode,
  formatTime,
  importCode,
  readAlbum,
  readSaves,
  unlockEnding,
  writeSlot,
  type SaveSlot,
  type SaveSlots,
} from "@/lib/save";

const NODE_TOTAL = Object.keys(STORY).length;
const ENDING_TOTAL = Object.keys(ENDINGS).length;

const AD_LIST = [
  { icon: "🔦", title: "失物招领处 · 招夜班", desc: "工作轻松，包吃住。<br>要求：能熬夜，不认床。", tail: "已有 1 人应聘，至今未离职" },
  { icon: "🍜", title: "老陈泡面 · 深夜食堂", desc: "红烧牛肉面 12 元，加蛋另算。<br>营业时间：保安室灯亮着的时候。", tail: "本广告由保安室赞助播出" },
  { icon: "🎭", title: "校园戏剧社 · 火热招新", desc: "沉浸式剧本体验，包吓哭。<br>报名即送《夜间剧本 v3》一本。", tail: "温馨提示：你已经被报名了" },
  { icon: "📚", title: "二手教材回收", desc: "《马克思主义基本原理》九成新。<br>原价 45，现价 3 元。", tail: "收书的人已经毕业了" },
  { icon: "☂️", title: "寻物启事", desc: "寻找一把黑色雨伞，2003 年 4 月 27 日<br>遗失于值班室。酬谢面议。", tail: "失主每年都来问一次" },
  { icon: "🔋", title: "充电宝租赁 · 1 元 / 小时", desc: "就在一楼大厅，押金 99。<br>柜子打不开请找保安。", tail: "保安已经下班了" },
  { icon: "🎓", title: "保研经验分享会", desc: "主讲人：某不愿透露姓名的学长。<br>地点：线上。", tail: "该会议已取消" },
  { icon: "💳", title: "失物招领处 · 会员卡", desc: "年费 18 元，全场失物免看广告。<br>限时优惠，仅剩今天。", tail: "余额不足 ¥0.00" },
];

type Modal = null | "clues" | "save" | "ad" | "hint" | "code" | "chat";

function GameBody() {
  const params = useSearchParams();
  const router = useRouter();

  const [state, setState] = useState<GameState>(() => createState());
  const [history, setHistory] = useState<GameState[]>([]);
  const [input, setInput] = useState("");
  const [toast, setToast] = useState("");
  const [modal, setModal] = useState<Modal>(null);
  const [saveMode, setSaveMode] = useState<"save" | "load">("load");
  const [confirmSlot, setConfirmSlot] = useState<string | null>(null);
  const [hint, setHint] = useState<HintResult | null>(null);
  const [adIdx, setAdIdx] = useState(0);
  const [adLeft, setAdLeft] = useState(3);
  const [codeText, setCodeText] = useState("");
  const [album, setAlbum] = useState<string[]>([]);
  const [saves, setSaves] = useState<SaveSlots>({});
  const [unlockedNew, setUnlockedNew] = useState(false);
  const [specialJustUnlocked, setSpecialJustUnlocked] = useState(false);
  const [placed, setPlaced] = useState<string[]>([]);

  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const toastUntil = useRef(0);
  const seeded = useRef(false);
  const demoSeed = useRef(false);
  const skipAuto = useRef(false);
  const prevPowerLevel = useRef<PowerLevel | null>(null);

  const showToast = useCallback((msg: string, ms = 2400) => {
    setToast(msg);
    toastUntil.current = Date.now() + ms;
    if (toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => {
      setToast("");
      toastUntil.current = 0;
    }, ms);
  }, []);

  const clearToast = useCallback(() => {
    if (toastTimer.current) clearTimeout(toastTimer.current);
    toastUntil.current = 0;
    setToast("");
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimer.current) clearTimeout(toastTimer.current);
    };
  }, []);

  /* 演示深链：/game?node=locker3&clues=oldlog&power=90（只看场景，不写自动存档、不解锁图鉴） */
  useEffect(() => {
    if (seeded.current) return;
    const nodeId = params.get("node");
    if (nodeId && STORY[nodeId]) {
      seeded.current = true;
      demoSeed.current = true;
      prevPowerLevel.current = null;
      const base = createState();
      const clues = (params.get("clues") ?? "")
        .split(",")
        .filter((c): c is ClueId => c in CLUES);
      const power = Number(params.get("power") ?? base.power);
      setState({
        ...base,
        nodeId,
        clues,
        power: Number.isFinite(power) ? Math.max(0, Math.min(MAX_POWER, power)) : base.power,
        visited: nodeId === START_NODE ? [START_NODE] : [START_NODE, nodeId],
      });
      return;
    }
    if (params.get("continue")) {
      seeded.current = true;
      skipAuto.current = true;
      prevPowerLevel.current = null;
      const auto = readSaves().auto;
      if (auto) {
        setState(auto.state);
        showToast("已读取自动存档");
      } else {
        showToast("没有找到存档，从序章开始");
      }
    }
  }, [params, showToast]);

  const node = STORY[state.nodeId] ?? STORY[START_NODE];
  const ending = node.ending ? ENDINGS[node.ending] : null;

  /* 自动存档：每走一步覆盖 auto；走到结局清空 auto；演示深链不写入 */
  useEffect(() => {
    if (demoSeed.current) return;
    if (skipAuto.current) {
      skipAuto.current = false;
      return;
    }
    const n = STORY[state.nodeId];
    if (!n) return;
    if (n.ending) dropSlot("auto");
    else writeSlot("auto", state);
  }, [state]);

  /* 解锁结局（演示深链不解锁）；首次完成任意结局时开放特殊分支 */
  useEffect(() => {
    if (demoSeed.current) return;
    const n = STORY[state.nodeId];
    if (!n?.ending) return;
    const before = readAlbum().length;
    const isNew = unlockEnding(n.ending);
    const after = readAlbum();
    setAlbum(after);
    setUnlockedNew(isNew);
    setSpecialJustUnlocked(before === 0 && after.length > 0);
  }, [state.nodeId]);

  /* 电量跌破档位时提示画面变化；电量回升时也告诉玩家屏幕稳住了。
   * 刚弹出过其他提示（谜题失败、剧情、广告解锁等）时不覆盖它。 */
  useEffect(() => {
    const lvl = powerLevel(state.power);
    const prev = prevPowerLevel.current;
    prevPowerLevel.current = lvl;
    if (prev === null || lvl === prev) return;
    if (Date.now() < toastUntil.current) return;
    if (lvl > prev) {
      const note = powerNote(lvl);
      if (note) showToast(note, 3000);
    } else {
      showToast(RECOVER_NOTE, 2000);
    }
  }, [state.power, showToast]);

  /* 背景音乐随剧情氛围切换：日常 / 异样 / 紧张 / 结局 */
  useEffect(() => {
    const n = STORY[state.nodeId];
    setBgmMood(moodForNode(state.nodeId, n?.ending ?? null));
    setPlaced([]);
  }, [state.nodeId]);

  /* 走进特殊分支时提示一次，让玩家明确知道已经换了路线 */
  const route = routeOf(state);
  const routeKey = route?.key ?? null;
  const prevRoute = useRef<string | null>(null);
  useEffect(() => {
    const prev = prevRoute.current;
    prevRoute.current = routeKey;
    if (prev === null && (routeKey === "lin" || routeKey === "rain")) {
      showToast(`进入特殊分支 · ${routeKey === "lin" ? "林晚线" : "雨夜线"}`, 2600);
    }
  }, [routeKey, showToast]);

  /* 局外进度：图鉴里已有任意一个结局，就解锁林晚线 / 雨夜线两个特殊分支 */
  const specialUnlocked = album.length > 0;
  const progressCtx = useMemo<ProgressContext>(() => ({ anyEnding: specialUnlocked }), [specialUnlocked]);

  /* 挂载时读取图鉴（刷新后特殊分支解锁状态不丢）；账号同步合并后也刷新 */
  useEffect(() => {
    const refresh = () => setAlbum(readAlbum());
    refresh();
    window.addEventListener(PROGRESS_SYNCED_EVENT, refresh);
    return () => window.removeEventListener(PROGRESS_SYNCED_EVENT, refresh);
  }, []);

  useEffect(() => {
    schedulePush();
  }, [state]);

  /* 假广告倒计时 */
  useEffect(() => {
    if (modal !== "ad") return;
    setAdLeft(3);
    const id = setInterval(() => {
      setAdLeft((v) => {
        const next = Math.max(0, Math.round((v - 0.1) * 10) / 10);
        if (next <= 0) clearInterval(id);
        return next;
      });
    }, 100);
    return () => clearInterval(id);
  }, [modal, adIdx]);

  const visibleChoices = useMemo(
    () => (node.choices ?? []).filter((c) => isChoiceVisible(state, c)),
    [node, state],
  );

  function advance(next: GameState, keepToast = false) {
    setHistory((h) => [...h, state].slice(-40));
    setState(next);
    setInput("");
    /* 换场景时清掉上一个场景的提示，避免「锁开了」跟到下一个场景 */
    if (!keepToast) clearToast();
    window.scrollTo({ top: 0 });
  }

  function settle(next: GameState): GameState {
    const n = STORY[next.nodeId];
    if (n?.ending) return next;
    const fail = failureOf(next);
    if (fail) return moveTo(next, STORY, fail, { free: true });
    return next;
  }

  function pick(choice: Choice) {
    if (!isChoiceAvailable(state, choice, progressCtx)) {
      showToast(choice.lockedHint ?? "这个选项还不满足条件。");
      return;
    }
    advance(settle(choose(state, STORY, choice, progressCtx)));
  }

  function submitPuzzle(value: string) {
    if (!node.puzzle) return;
    if (!value.trim()) {
      showToast(node.puzzle.kind === "assemble" ? "先把碎片拼起来再确认。" : "先输入答案。");
      return;
    }
    const res = solvePuzzle(state, STORY, node, value);
    if (!res.ok) {
      /* 答错留在原节点：保留失败原因，别被电量档位提示覆盖 */
      if (node.puzzle.kind === "assemble") setPlaced([]);
      showToast(res.message);
      advance(res.state, true);
      return;
    }
    advance(settle(res.state), true);
    showToast(res.message);
  }

  /* 拼合谜题：点碎片放入下一个空槽，点已放入的碎片取回 */
  function placePiece(id: string) {
    const slots = node.puzzle?.slots ?? node.puzzle?.pieces?.length ?? 0;
    setPlaced((prev) => {
      if (prev.length >= slots || prev.includes(id)) return prev;
      return [...prev, id];
    });
  }

  function removePlaced(index: number) {
    setPlaced((prev) => prev.filter((_, i) => i !== index));
  }

  function undo() {
    if (!history.length) {
      showToast("已经没有上一步了");
      return;
    }
    const prev = history[history.length - 1];
    const next: GameState = { ...prev, undoCount: (prev.undoCount || 0) + 1 };
    setHistory(history.slice(0, -1));
    setState(next);
    setInput("");
    if (next.undoCount === 3) showToast("……你刚才，是不是往回退了一步？", 2600);
    if (next.undoCount === 6) showToast("别试了。我记得你每一次。", 2600);
  }

  function restart() {
    dropSlot("auto");
    prevPowerLevel.current = null;
    clearToast();
    setState(createState());
    setHistory([]);
    setInput("");
    setModal(null);
    window.scrollTo({ top: 0 });
  }

  function openAd() {
    if (ending) return;
    setAdIdx((i) => (i + 1) % AD_LIST.length);
    setModal("ad");
  }

  function finishAd() {
    const next = applyAd(state);
    setState(next);
    setHint(buildHint(next, node));
    setModal("hint");
    if (next.ads === 5) showToast("检测到异常行为：已解锁隐藏剧情", 3000);
  }

  function openSave(mode: "save" | "load") {
    setSaveMode(mode);
    setSaves(readSaves());
    setConfirmSlot(null);
    setModal("save");
  }

  function slotClick(id: string) {
    if (saveMode === "save") {
      if (id === "auto") {
        showToast("自动存档会自己更新，不用手动存");
        return;
      }
      if (ending) {
        showToast("这一局已经结束了");
        return;
      }
      if (saves[id] && confirmSlot !== id) {
        setConfirmSlot(id);
        setTimeout(() => setConfirmSlot((c) => (c === id ? null : c)), 4000);
        return;
      }
      writeSlot(id, state);
      setConfirmSlot(null);
      setSaves(readSaves());
      schedulePush();
      showToast(`已存档到「存档位 ${id.slice(1)}」`);
    } else {
      const slot = saves[id];
      if (!slot) {
        showToast("这个存档位还是空的");
        return;
      }
      prevPowerLevel.current = null;
      clearToast();
      setState(slot.state);
      setHistory([]);
      setInput("");
      setModal(null);
      window.scrollTo({ top: 0 });
      showToast(id === "auto" ? "已读取自动存档" : `已读取「存档位 ${id.slice(1)}」`);
    }
  }

  function deleteSlot(id: string) {
    dropSlot(id);
    setSaves(readSaves());
    setConfirmSlot(null);
    showToast(`已删除「存档位 ${id.slice(1)}」`);
  }

  function openCode() {
    setCodeText(exportCode());
    setModal("code");
  }

  function copyCode() {
    const ok = navigator.clipboard?.writeText(codeText);
    if (ok) {
      ok.then(
        () => showToast("已复制 · 找个地方存起来"),
        () => showToast("复制失败，请手动全选复制"),
      );
    } else {
      showToast("复制失败，请手动全选复制");
    }
  }

  function doImport() {
    const added = importCode(codeText);
    if (added === false) {
      showToast("这串码看不懂，检查一下有没有粘全");
      return;
    }
    setAlbum(readAlbum());
    setSaves(readSaves());
    schedulePush();
    showToast(added > 0 ? `导入成功 · 新增 ${added} 个结局` : "导入成功 · 进度已合并");
    setModal("save");
  }

  /* ---------------- 结局页 ---------------- */
  if (ending) {
    return (
      <main className="shell ending-screen">
        <div className="ending-inner">
          <div className="ending-code-big">{ending.code}</div>
          <h2 className="ending-title">{ending.title}</h2>
          <span className={`grade grade-${ending.grade.toLowerCase()}`}>{ending.grade} END</span>
          {ending.image ? (
            <figure className="ending-art">
              <img
                src={asset(ending.image)}
                alt={`${ending.title} 结局插画`}
                width={1280}
                height={720}
              />
            </figure>
          ) : null}
          <div className="ending-body">
            {ending.text.map((line, i) => (
              <p key={i} style={{ animationDelay: `${i * 0.12}s` }}>
                {line}
              </p>
            ))}
          </div>
          <p className="ending-album">
            图鉴 {album.length} / {ENDING_TOTAL}
            {unlockedNew ? "　·　新结局已收录" : ""}
            {specialJustUnlocked ? "　·　特殊分支已解锁：林晚线 / 雨夜线" : ""}
          </p>
          <div className="ending-actions">
            <button className="btn primary" onClick={restart}>
              从头再来
            </button>
            <button className="btn" onClick={undo}>
              回到上一步
            </button>
            <Link className="btn" href="/gallery">
              查看图鉴
            </Link>
            <Link className="btn ghost" href="/">
              返回封面
            </Link>
          </div>
        </div>
        {toast ? <div className="toast">{toast}</div> : null}
      </main>
    );
  }

  const powerPct = Math.max(0, Math.min(100, (state.power / MAX_POWER) * 100));
  const pState = powerState(state.power);
  const fxClass = powerClass(state.power);
  const puzzle = node.puzzle;

  return (
    <main className={`shell game ${fxClass}`.trim()} data-power-level={pState.level} data-power-stage={pState.stage}>
      {/* 低电量画面层：暗角 / 红色警示边 */}
      <div className="power-fx" aria-hidden="true">
        <i className="fx-vignette" />
        <i className="fx-warn" />
      </div>
      <header className="game-bar">
        <div className="bar-left">
          <span className="chip">第 {node.chapter} 章</span>
          {route ? (
            <span className={`route-chip route-${route.key}`} title={route.desc}>
              {route.key === "watch" ? "主线" : route.special ? "特殊分支" : "分支"} · {route.label}
            </span>
          ) : null}
          <span className="place">{node.place}</span>
        </div>
        <div className="bar-right">
          <span
            className={`meter ${state.power <= 20 ? "low critical" : ""}`}
            title="手机电量：每走一步 -1，做危险的事会掉得更多，归零进入「关机」结局"
          >
            <i className="meter-ico">⚡</i>
            <span className="meter-label">电量</span>
            <span className="meter-bar"><b style={{ width: `${powerPct}%` }} /></span>
            <span className="meter-num">{Math.round(state.power)}</span>
          </span>
          <button className="mini" onClick={() => setModal("clues")}>
            线索 <b>{state.clues.length}</b>
          </button>
          <button className="mini" onClick={() => openSave("save")}>
            存档
          </button>
          <Link className="mini" href="/">
            退出
          </Link>
        </div>
      </header>

      <section className="scene-head">
        <h2>{node.title}</h2>
        {node.time ? <span className="scene-time">{node.time}</span> : null}
        <span className="scene-progress">
          节点 {Math.max(1, state.visited.length)} / {NODE_TOTAL}
        </span>
      </section>

      {node.image ? (
        <figure className="scene-art">
          <img
            src={asset(node.image)}
            alt={`${node.title} 场景插画`}
            width={1280}
            height={720}
          />
        </figure>
      ) : null}

      <article className="prose">
        {node.text.map((line, i) => (
          <p key={i} className={line.startsWith("「") ? "say" : undefined}>
            {line}
          </p>
        ))}
      </article>

      {puzzle ? (
        <section className="puzzle">
          <div className="puzzle-title">
            {puzzle.kind === "input" ? "密 码 锁" : puzzle.kind === "assemble" ? "拼 合" : "判 断"}
          </div>
          <p className="puzzle-prompt">{puzzle.prompt}</p>
          {puzzle.kind === "input" ? (
            <div className="puzzle-input">
              <input
                value={input}
                inputMode="numeric"
                maxLength={puzzle.length ?? 4}
                placeholder="····"
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") submitPuzzle(input);
                }}
              />
              <button onClick={() => submitPuzzle(input)}>确 认</button>
            </div>
          ) : puzzle.kind === "assemble" ? (
            <div className="puzzle-assemble">
              <div className="assemble-slots">
                {Array.from({ length: puzzle.slots ?? puzzle.pieces?.length ?? 0 }).map((_, i) => {
                  const piece = puzzle.pieces?.find((p) => p.id === placed[i]);
                  return (
                    <button
                      key={i}
                      type="button"
                      className={`assemble-slot ${piece ? "filled" : ""}`}
                      onClick={() => piece && removePlaced(i)}
                      disabled={!piece}
                      aria-label={piece ? `第 ${i + 1} 块：${piece.text}，点击取回` : `第 ${i + 1} 块，空`}
                    >
                      {piece ? piece.text : <span className="slot-empty">{String(i + 1).padStart(2, "0")}</span>}
                    </button>
                  );
                })}
              </div>
              <div className="assemble-pool">
                {puzzle.pieces
                  ?.filter((p) => !placed.includes(p.id))
                  .map((p) => (
                    <button key={p.id} type="button" className="assemble-piece" onClick={() => placePiece(p.id)}>
                      {p.text}
                    </button>
                  ))}
              </div>
              <div className="assemble-actions">
                <button
                  type="button"
                  className="assemble-reset"
                  onClick={() => setPlaced([])}
                  disabled={placed.length === 0}
                >
                  全部取回
                </button>
                <button
                  type="button"
                  className="assemble-submit"
                  disabled={placed.length !== (puzzle.slots ?? puzzle.pieces?.length ?? 0)}
                  onClick={() => submitPuzzle(placed.join("|"))}
                >
                  确 认 拼 合
                </button>
              </div>
            </div>
          ) : (
            <div className="puzzle-quiz">
              {puzzle.options?.map((opt) => (
                <button key={opt.key} onClick={() => submitPuzzle(opt.key)}>
                  <span className="opt-key">{opt.key}</span>
                  <span>{opt.text}</span>
                </button>
              ))}
            </div>
          )}
        </section>
      ) : null}

      {visibleChoices.length > 0 ? (
        <section className="choices">
          {visibleChoices.map((choice, i) => {
            const ok = isChoiceAvailable(state, choice, progressCtx);
            return (
              <button
                key={choice.label}
                className={`choice ${ok ? "" : "locked"} ${choice.branch ? "is-branch" : ""} ${choice.special ? "is-special" : ""}`}
                onClick={() => pick(choice)}
              >
                <span className="c-idx">{String(i + 1).padStart(2, "0")}</span>
                <span className="c-main">
                  {choice.branch ? (
                    <span className="c-branch">
                      {choice.special ? "特殊分支" : "分支"} · {choice.branch}
                      {choice.special ? (ok ? " · 已解锁" : " · 未解锁") : ""}
                    </span>
                  ) : null}
                  <span className="c-label">
                    {choice.label}
                    {choice.tag ? <span className="c-tag">{choice.tag}</span> : null}
                  </span>
                  {choice.hint ? (
                    <span className="c-hint">
                      <em>提示</em> · {choice.hint}
                    </span>
                  ) : null}
                  {!ok ? <span className="c-lock">🔒 {choice.lockedHint ?? "还不满足条件"}</span> : null}
                </span>
              </button>
            );
          })}
        </section>
      ) : null}

      {node.next ? (
        <section className="choices">
          <button className="choice continue" onClick={() => advance(settle(moveTo(state, STORY, node.next!)))}>
            <span className="c-idx">→</span>
            <span className="c-label">继续</span>
          </button>
        </section>
      ) : null}

      <footer className="bar">
        <button className="bar-btn" onClick={openAd}>
          <span className="bar-ico">▶</span>看广告 · 获取提示
        </button>
        <button className="bar-btn ghost" onClick={() => setModal("chat")}>
          <span className="bar-ico">✦</span>问 AI
        </button>
        <button className="bar-btn ghost" onClick={undo}>
          ← 回到上一步
        </button>
      </footer>

      <ChatPanel open={modal === "chat"} state={state} node={node} onClose={() => setModal(null)} />

      {toast ? <div className="toast">{toast}</div> : null}

      {/* 线索本 */}
      {modal === "clues" ? (
        <div className="modal" onClick={(e) => e.target === e.currentTarget && setModal(null)}>
          <div className="modal-box">
            <h3 className="modal-title">线 索 本</h3>
            <div className="route-strip" aria-label="剧情路线">
              {ROUTE_LIST.map((r) => {
                const locked = !!r.special && !specialUnlocked;
                return (
                  <span
                    key={r.key}
                    className={`route-pill route-${r.key} ${route?.key === r.key ? "on" : ""} ${locked ? "locked" : ""}`}
                    title={locked ? "特殊分支：完成任意一个结局后解锁" : r.desc}
                  >
                    {locked ? "🔒 " : ""}
                    {r.label}
                  </span>
                );
              })}
            </div>
            <p className="route-desc">
              {route
                ? `当前：${route.label}。${route.desc}`
                : specialUnlocked
                  ? "还没选分支：带「特殊分支」标记的选项会走进完全不同的路线与结局。"
                  : "还没选分支：带「特殊分支」标记的选项需先完成任意一个结局后解锁。"}
            </p>
            {state.clues.length === 0 ? (
              <p className="modal-sub">还没有任何线索。多看看，多问问。</p>
            ) : (
              <div className="clue-list">
                {state.clues.map((id) => (
                  <div key={id} className="clue-card">
                    <h4>{CLUES[id].title}</h4>
                    <p>
                      {CLUES[id].body.split("\n").map((line, i) => (
                        <span key={i}>
                          {line}
                          <br />
                        </span>
                      ))}
                    </p>
                  </div>
                ))}
              </div>
            )}
            <div className="modal-actions">
              <button className="modal-btn" onClick={() => setModal(null)}>
                关闭
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {/* 存档 / 读档 */}
      {modal === "save" ? (
        <div className="modal" onClick={(e) => e.target === e.currentTarget && setModal(null)}>
          <div className="modal-box">
            <h3 className="modal-title">{saveMode === "save" ? "存 档" : "读 取 存 档"}</h3>
            <p className="modal-sub">
              {saveMode === "save"
                ? "选择要写入的存档位 · 自动存档每走一步都会更新"
                : "选择一个存档继续 · 自动存档是刚才那一局的进度"}
            </p>
            <div className="slot-list">
              {(["auto", ...MANUAL_SLOTS] as const).map((id) => {
                const slot: SaveSlot | undefined = saves[id];
                const n = slot ? STORY[slot.state.nodeId] : null;
                const title = n ? (n.ending ? `结局 · ${ENDINGS[n.ending].title}` : n.title) : "";
                const armed = confirmSlot === id;
                const isAuto = id === "auto";
                return (
                  <div
                    key={id}
                    className={`slot-item ${slot ? "" : "empty"} ${isAuto ? "is-auto" : ""} ${armed ? "armed" : ""}`}
                    onClick={() => slotClick(id)}
                  >
                    <div className="slot-main">
                      <div className="slot-name">
                        {isAuto ? "自动存档" : `存档位 ${id.slice(1)}`}
                        {armed ? (
                          <span className="slot-tag danger">再点一次覆盖</span>
                        ) : slot ? (
                          <span className="slot-tag got">{title}</span>
                        ) : (
                          <span className="slot-tag">空</span>
                        )}
                      </div>
                      <div className="slot-meta">
                        {slot && n
                          ? `第 ${n.chapter} 章 · ${n.place}　电量 ${Math.round(slot.state.power)}%　线索 ${slot.state.clues.length}${
                              slot.state.clues.length
                                ? `（${CLUES[slot.state.clues[0]]?.title.replace(/[《》]/g, "")}${slot.state.clues.length > 1 ? " 等" : ""}）`
                                : ""
                            }`
                          : isAuto
                            ? "开始游戏后自动记录每一步"
                            : "还没有存档"}
                      </div>
                    </div>
                    <div className="slot-side">
                      <span className="slot-time">{slot ? formatTime(slot.at) : "--:--"}</span>
                      {slot && !isAuto ? (
                        <button
                          className="slot-del"
                          onClick={(e) => {
                            e.stopPropagation();
                            deleteSlot(id);
                          }}
                        >
                          删除
                        </button>
                      ) : null}
                    </div>
                  </div>
                );
              })}
            </div>
            <div className="modal-actions">
              <button className="modal-btn" onClick={() => setSaveMode(saveMode === "save" ? "load" : "save")}>
                切到{saveMode === "save" ? "读档" : "存档"}
              </button>
              <button className="modal-btn" onClick={openCode}>
                进度码
              </button>
              <button
                className="modal-btn"
                onClick={() => {
                  if (!ending) writeSlot("auto", state);
                  setModal(null);
                  router.push("/");
                }}
              >
                返回封面
              </button>
              <button className="modal-btn" onClick={() => setModal(null)}>
                关闭
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {/* 假广告 */}
      {modal === "ad" ? (
        <div className="modal">
          <div className="modal-box ad-box">
            <div className="ad-top">
              <span>广告 · ADVERTISEMENT</span>
              <span className="ad-flag">非会员</span>
            </div>
            <div className="ad-body">
              <span className="ad-emoji">{AD_LIST[adIdx].icon}</span>
              <div className="ad-title">{AD_LIST[adIdx].title}</div>
              <div className="ad-desc" dangerouslySetInnerHTML={{ __html: AD_LIST[adIdx].desc }} />
            </div>
            <div className="ad-marquee">
              <span>{AD_LIST[adIdx].tail}　·　{AD_LIST[adIdx].tail}　·　</span>
            </div>
            <div className="ad-progress">
              <i style={{ width: `${Math.min(100, ((3 - adLeft) / 3) * 100)}%` }} />
            </div>
            <div className="ad-actions">
              <button className={`ad-skip ${adLeft <= 0 ? "ready" : ""}`} disabled={adLeft > 0} onClick={finishAd}>
                {adLeft > 0 ? `广告剩余 ${Math.ceil(adLeft)} 秒` : "关闭广告 · 领取提示"}
              </button>
              <button className="ad-vip" onClick={() => showToast("会员开通失败：余额 0.00 元，还差 18 元")}>
                会员免广告
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {/* 提示卡 */}
      {modal === "hint" ? (
        <div className="modal">
          <div className="modal-box">
            <h3 className="hint-title">广告播放完毕 · 提示已到账</h3>
            {hint ? (
              <div className="hint-text">
                <p className="hint-row">
                  <span className="hint-label">结论</span>
                  <span>{hint.conclusion}</span>
                </p>
                <p className="hint-row">
                  <span className="hint-label">依据</span>
                  <span>{hint.basis}</span>
                </p>
              </div>
            ) : null}
            <p className="hint-source">
              {hint?.source === "scene"
                ? "来源：当前场景"
                : hint?.source === "clue"
                  ? "来源：线索本检索"
                  : "来源：没有可用线索"}
              {" · "}只检索已获得的线索，不会剧透未获得的内容
            </p>
            <p className="hint-meta">
              电量 +{AD_GAIN}%　已观看广告 {state.ads} 次　（其实你根本没看）
            </p>
            <div className="modal-actions">
              <button className="modal-btn" onClick={() => setModal(null)}>
                继续
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {/* 进度码 */}
      {modal === "code" ? (
        <div className="modal" onClick={(e) => e.target === e.currentTarget && setModal(null)}>
          <div className="modal-box">
            <h3 className="modal-title">进 度 码</h3>
            <p className="modal-sub">
              复制这串字符，换电脑、换浏览器或换了地址后粘回来，图鉴和 3 个存档位都能带走。
            </p>
            <textarea
              className="code-box"
              spellCheck={false}
              value={codeText}
              onChange={(e) => setCodeText(e.target.value)}
              onFocus={(e) => e.target.select()}
            />
            <div className="modal-actions">
              <button className="modal-btn" onClick={copyCode}>
                复 制
              </button>
              <button className="modal-btn" onClick={doImport}>
                导入这段
              </button>
              <button className="modal-btn" onClick={() => setModal("save")}>
                返 回
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </main>
  );
}

export default function GamePage() {
  return (
    <Suspense
      fallback={
        <main className="shell game">
          <p className="lede">正在打开值班室的门…</p>
        </main>
      }
    >
      <GameBody />
    </Suspense>
  );
}
