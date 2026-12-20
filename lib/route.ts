import type { GameState } from "./types";

/**
 * 三条剧情路线：
 * - 守夜线：留在值班室，照手册把夜班值完（默认主线）
 * - 林晚线：上三楼查林晚三年的调查，把她叫回来，解锁「并肩」结局
 * - 雨夜线：跟着陈默走进雨里，解锁「同淋」结局
 */
export type RouteKey = "watch" | "lin" | "rain";

export interface RouteInfo {
  key: RouteKey;
  label: string;
  desc: string;
}

const ROUTES: Record<RouteKey, RouteInfo> = {
  watch: {
    key: "watch",
    label: "守夜线",
    desc: "留在值班室，照手册把夜班值完。主线结局都在这一条路上。",
  },
  lin: {
    key: "lin",
    label: "林晚线",
    desc: "上三楼查清林晚三年的调查。把她叫回来，00:00 会多出「并肩」的选择。",
  },
  rain: {
    key: "rain",
    label: "雨夜线",
    desc: "跟着陈默走进雨里，弄清他到底在等谁。可以陪他等到天亮，也可以回去拿伞。",
  },
};

export const ROUTE_LIST: RouteInfo[] = [ROUTES.watch, ROUTES.lin, ROUTES.rain];

/** 当前所在路线；还没做出分支选择时返回 null */
export function routeOf(state: GameState): RouteInfo | null {
  if (state.flags.rain_route) return ROUTES.rain;
  if (state.flags.lin_route) return ROUTES.lin;
  if (state.flags.met_chen || state.flags.saw_script || state.flags.gave_umbrella || state.flags.rule_assembled) {
    return ROUTES.watch;
  }
  return null;
}
