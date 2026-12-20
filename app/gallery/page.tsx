"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { ENDINGS } from "@/lib/story";
import { formatTime, readAlbum, readAlbumMeta } from "@/lib/save";
import { PROGRESS_SYNCED_EVENT } from "@/lib/cloud";
import { asset } from "@/lib/asset";

function GalleryBody() {
  const params = useSearchParams();
  const [unlocked, setUnlocked] = useState<string[]>([]);
  const [meta, setMeta] = useState<Record<string, number>>({});

  useEffect(() => {
    const demo = params.get("u");
    if (demo) {
      setUnlocked(demo.split(",").filter((k) => k in ENDINGS));
      setMeta({});
      return;
    }
    setUnlocked(readAlbum());
    setMeta(readAlbumMeta());
  }, [params]);

  /* 账号同步合并后刷新图鉴 */
  useEffect(() => {
    const refresh = () => {
      setUnlocked(readAlbum());
      setMeta(readAlbumMeta());
    };
    window.addEventListener(PROGRESS_SYNCED_EVENT, refresh);
    return () => window.removeEventListener(PROGRESS_SYNCED_EVENT, refresh);
  }, []);

  const total = Object.keys(ENDINGS).length;

  return (
    <main className="shell gallery">
      <header className="page-head">
        <p className="kicker">结局图鉴</p>
        <h1>
          已解锁 <span className="accent">{unlocked.length}</span> / {total}
        </h1>
        <p className="lede">登录账号后，结局图鉴与存档会同步到账号，清缓存、换设备也能找回；未登录时只保存在这台设备，也可以用进度码带走。</p>
      </header>

      <section className="gallery-grid">
        {Object.entries(ENDINGS).map(([key, value]) => {
          const open = unlocked.includes(key);
          const when = open && meta[key] ? formatTime(meta[key]) : "";
          return (
            <article key={key} className={`ending-card ${open ? "open" : "locked"}`}>
              <div className="ending-card-top">
                <span className="ending-code">{value.code}</span>
                <span className={`grade grade-${value.grade.toLowerCase()}`}>{value.grade}</span>
              </div>
              {open && value.image ? (
                <div className="ending-thumb">
                  <img src={asset(value.image)} alt={`${value.title} 结局插画`} width={1280} height={720} />
                </div>
              ) : null}
              <h3>{open ? value.title : "？？？"}</h3>
              <p>{open ? value.desc : "还有一件失物没有领走。"}</p>
              {when ? <span className="ending-when">{when} 解锁</span> : null}
            </article>
          );
        })}
      </section>

      <div className="page-actions">
        <Link className="btn" href="/">
          返回封面
        </Link>
        <Link className="btn primary" href="/game">
          再走一遍
        </Link>
      </div>
    </main>
  );
}

export default function GalleryPage() {
  return (
    <Suspense
      fallback={
        <main className="shell gallery">
          <p className="lede">正在翻开图鉴…</p>
        </main>
      }
    >
      <GalleryBody />
    </Suspense>
  );
}
