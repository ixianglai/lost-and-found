import type { Metadata } from "next";
import BgmToggle from "@/components/bgm-toggle";
import AccountButton from "@/components/account-button";
import "./globals.css";

export const metadata: Metadata = {
  title: "失物招领处 · LOST & FOUND",
  description: "校园怪谈分支剧情解谜游戏 · 今晚，你捡到了明天的东西。",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="zh-CN">
      <body>
        {children}
        <BgmToggle />
        <AccountButton />
      </body>
    </html>
  );
}
