import { describe, expect, it } from "vitest";
import { RECOVER_NOTE, powerClass, powerLevel, powerNote, powerStage, powerState } from "@/lib/power";
import { MAX_POWER, START_POWER } from "@/lib/engine";

describe("电量 → 画面状态", () => {
  it("按阈值分五档：>60 正常，<=60 变暗，<=40 发灰，<=20 告急，<=10 濒临关机", () => {
    expect(powerLevel(100)).toBe(0);
    expect(powerLevel(61)).toBe(0);
    expect(powerLevel(60)).toBe(1);
    expect(powerLevel(41)).toBe(1);
    expect(powerLevel(40)).toBe(2);
    expect(powerLevel(21)).toBe(2);
    expect(powerLevel(20)).toBe(3);
    expect(powerLevel(11)).toBe(3);
    expect(powerLevel(10)).toBe(4);
    expect(powerLevel(0)).toBe(4);
  });

  it("开局电量与上限不会触发画面变化", () => {
    expect(powerState(START_POWER)).toEqual({ level: 0, stage: "normal" });
    expect(powerState(MAX_POWER).stage).toBe("normal");
    expect(powerClass(START_POWER)).toBe("");
  });

  it("档位名与 class 对应", () => {
    expect(powerStage(80)).toBe("normal");
    expect(powerStage(55)).toBe("dim");
    expect(powerStage(35)).toBe("low");
    expect(powerStage(15)).toBe("critical");
    expect(powerStage(5)).toBe("dying");
    expect(powerClass(55)).toBe("power-dim");
    expect(powerClass(35)).toBe("power-low");
    expect(powerClass(15)).toBe("power-critical");
    expect(powerClass(5)).toBe("power-dying");
  });

  it("每档都有进入提示，normal 没有；非法电量按满电处理", () => {
    expect(powerNote(0)).toBeNull();
    for (const lv of [1, 2, 3, 4] as const) {
      const note = powerNote(lv);
      expect(note).toBeTruthy();
    }
    expect(RECOVER_NOTE.length).toBeGreaterThan(0);
    expect(powerState(Number.NaN).level).toBe(0);
  });

  it("电量单调递减时档位只升不降，最多五档", () => {
    const seen: number[] = [];
    for (let p = 100; p >= 0; p -= 1) {
      const lv = powerLevel(p);
      if (seen[seen.length - 1] !== lv) seen.push(lv);
    }
    expect(seen).toEqual([0, 1, 2, 3, 4]);
  });
});
