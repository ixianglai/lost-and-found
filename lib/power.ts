/* 电量 → 画面状态：电量越低，画面越暗、越灰、越不稳定。
 * 纯函数，供页面加 class、弹提示和单元测试使用。 */

export type PowerLevel = 0 | 1 | 2 | 3 | 4;
export type PowerStage = "normal" | "dim" | "low" | "critical" | "dying";

export interface PowerState {
  level: PowerLevel;
  stage: PowerStage;
}

/** 各档位的上限（含）：<=10 dying，<=20 critical，<=40 low，<=60 dim，其余 normal */
const THRESHOLDS: { level: PowerLevel; stage: PowerStage; max: number; note: string }[] = [
  { level: 4, stage: "dying", max: 10, note: "只剩最后一点电了……屏幕随时会黑。" },
  { level: 3, stage: "critical", max: 20, note: "电量告急！画面在闪、在抖，快想办法补电。" },
  { level: 2, stage: "low", max: 40, note: "电量不足 40%，画面发灰，边缘开始出现雪花。" },
  { level: 1, stage: "dim", max: 60, note: "电量降到 60% 以下，屏幕暗了一截。" },
];

export const RECOVER_NOTE = "电量回升，屏幕稳了一些。";

export function powerState(power: number): PowerState {
  const p = Number.isFinite(power) ? power : 100;
  for (const t of THRESHOLDS) {
    if (p <= t.max) return { level: t.level, stage: t.stage };
  }
  return { level: 0, stage: "normal" };
}

export function powerLevel(power: number): PowerLevel {
  return powerState(power).level;
}

export function powerStage(power: number): PowerStage {
  return powerState(power).stage;
}

/** 进入某一档位时的提示文案；normal 没有提示 */
export function powerNote(level: PowerLevel): string | null {
  const hit = THRESHOLDS.find((t) => t.level === level);
  return hit ? hit.note : null;
}

/** 给 <main> 用的 class：normal 时为空字符串 */
export function powerClass(power: number): string {
  const { stage } = powerState(power);
  return stage === "normal" ? "" : `power-${stage}`;
}
