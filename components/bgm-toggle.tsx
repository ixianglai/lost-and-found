"use client";

import { useEffect, useState } from "react";
import { isBgmEnabled, startBgm, toggleBgm } from "@/lib/bgm";

export default function BgmToggle() {
  const [on, setOn] = useState(true);

  useEffect(() => {
    setOn(isBgmEnabled());
    const kick = () => startBgm();
    window.addEventListener("pointerdown", kick, { once: true, passive: true });
    window.addEventListener("keydown", kick, { once: true });
    return () => {
      window.removeEventListener("pointerdown", kick);
      window.removeEventListener("keydown", kick);
    };
  }, []);

  return (
    <button
      type="button"
      className={`bgm-toggle ${on ? "on" : ""}`}
      onClick={() => setOn(toggleBgm())}
      title={on ? "背景音乐：开（点击静音）" : "背景音乐：关（点击开启）"}
      aria-label={on ? "关闭背景音乐" : "开启背景音乐"}
      aria-pressed={on}
    >
      {on ? "♫" : "♪"}
    </button>
  );
}
