import { describe, expect, it } from "vitest";
import { BGM_MOODS, getBgmMood, moodForNode, setBgmMood, type BgmMood } from "@/lib/bgm";
import { ENDINGS, STORY } from "@/lib/story";

describe("BGM 氛围切换", () => {
  it("按剧情节点推导氛围：日常 / 异样 / 紧张", () => {
    expect(moodForNode("start")).toBe("calm");
    expect(moodForNode("desk")).toBe("calm");
    expect(moodForNode("photo")).toBe("unease");
    expect(moodForNode("figure")).toBe("unease");
    expect(moodForNode("locker3")).toBe("tense");
    expect(moodForNode("chase")).toBe("tense");
    expect(moodForNode("final")).toBe("tense");
  });

  it("按结局类型推导收束曲", () => {
    expect(moodForNode("ending_true", "true")).toBe("ending_warm");
    expect(moodForNode("ending_handover", "handover")).toBe("ending_warm");
    expect(moodForNode("ending_off", "off")).toBe("silence");
    expect(moodForNode("ending_thirteenth", "thirteenth")).toBe("dread");
    expect(moodForNode("ending_mad", "mad")).toBe("dread");
    expect(moodForNode("ending_false", "false")).toBe("ending_dark");
    expect(moodForNode("ending_sub", "sub")).toBe("ending_dark");
    expect(moodForNode("ending_together", "together")).toBe("ending_warm");
    expect(moodForNode("ending_rain", "rain")).toBe("ending_dark");
  });

  it("所有剧情节点与结局都能映射到已定义的氛围", () => {
    for (const node of Object.values(STORY)) {
      const mood = moodForNode(node.id, node.ending ?? null);
      expect(BGM_MOODS).toContain(mood);
    }
    for (const key of Object.keys(ENDINGS)) {
      const mood = moodForNode(`ending_${key}`, key);
      expect(BGM_MOODS).toContain(mood);
    }
  });

  it("同一类节点共享同一氛围，但不同类型之间氛围不同", () => {
    const set = new Set<BgmMood>([
      moodForNode("start"),
      moodForNode("figure"),
      moodForNode("chase"),
      moodForNode("ending_true", "true"),
      moodForNode("ending_mad", "mad"),
      moodForNode("ending_off", "off"),
    ]);
    expect(set.size).toBe(6);
  });

  it("未开始播放时切换氛围只记录目标，非法值忽略", () => {
    setBgmMood("tense");
    expect(getBgmMood()).toBe("tense");
    setBgmMood("dread");
    expect(getBgmMood()).toBe("dread");
    // @ts-expect-error 非法值应被忽略
    setBgmMood("unknown");
    expect(getBgmMood()).toBe("dread");
    setBgmMood("calm");
    expect(getBgmMood()).toBe("calm");
  });
});
