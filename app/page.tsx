"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { CLUES, ENDINGS, STORY } from "@/lib/story";
import { readAlbum, readSaves } from "@/lib/save";
import { setBgmMood } from "@/lib/bgm";
import { PROGRESS_SYNCED_EVENT } from "@/lib/cloud";
import { asset } from "@/lib/asset";

const NODE_TOTAL = Object.keys(STORY).length;
const CLUE_TOTAL = Object.keys(CLUES).length;
const ENDING_TOTAL = Object.keys(ENDINGS).length;
const PUZZLE_TOTAL = Object.values(STORY).filter((n) => n.puzzle).length;

export default function HomePage() {
  const [unlocked, setUnlocked] = useState(0);
  const [hasSave, setHasSave] = useState(false);

  useEffect(() => {
    setUnlocked(readAlbum().length);
    setHasSave(!!readSaves().auto);
    setBgmMood("calm");
    const refresh = () => {
      setUnlocked(readAlbum().length);
      setHasSave(!!readSaves().auto);
    };
    window.addEventListener(PROGRESS_SYNCED_EVENT, refresh);
    return () => window.removeEventListener(PROGRESS_SYNCED_EVENT, refresh);
  }, []);

  return (
    <main className="shell home">
      <div className="home-bg" aria-hidden />
      <header className="home-head">
        <p className="kicker">C1 · 校园怪谈 / 分支解谜</p>
        <h1>
          失物招领处<span className="accent">· 夜班</span>
        </h1>
        <div className="home-en">L O S T &nbsp; &amp; &nbsp; F O U N D</div>
        <p className="lede">
          20:00，你替学姐值夜班。桌上摊着一摞没人领走的失物，柜子最里面压着一个没有编号的信封。
          信封里是一张借书卡——照片是你，姓名是你，只有日期写着：明天。
        </p>
        <figure className="home-art">
          <img
            src={asset("/images/cover.webp")}
            alt="雨夜里的失物招领处门口，墙边靠着一把黑伞"
            width={1280}
            height={720}
          />
        </figure>
        <div className="home-actions">
          <Link className="btn primary" href="/game">
            开始游戏
          </Link>
          <Link className={`btn ${hasSave ? "" : "dim"}`} href="/game?continue=1">
            继续上次
          </Link>
          <Link className="btn ghost" href="/gallery">
            结局图鉴 <em>{unlocked}/{ENDING_TOTAL}</em>
          </Link>
        </div>
        <ul className="home-stats">
          <li><b>{NODE_TOTAL}</b> 个剧情节点</li>
          <li><b>{CLUE_TOTAL}</b> 条线索</li>
          <li><b>{PUZZLE_TOTAL}</b> 道谜题</li>
          <li><b>{ENDING_TOTAL}</b> 个结局</li>
        </ul>
      </header>

      <section className="home-foot">
        <p>文字向分支叙事 · 手机电量单数值 · 自动存档 + 3 个手动存档位 · 离线可玩，登录后图鉴云同步</p>
        <p className="home-tip">提示：底栏的「看广告」是整活，点完真的给提示。</p>
      </section>
    </main>
  );
}
