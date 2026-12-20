import { describe, expect, it } from "vitest";
import { chatReply } from "@/lib/chat";
import { STORY } from "@/lib/story";
import { createState } from "@/lib/engine";
import type { GameState } from "@/lib/types";

describe("值班助手「小失」", () => {
  it("没拿到登记表线索时，不剧透 0427", () => {
    const r = chatReply("3 号柜怎么开？", createState(), STORY.start);
    expect(r.text).not.toContain("0427");
    expect(r.text).toContain("登记表");
  });

  it("拿到 2003 年登记表线索后，给出密码和依据", () => {
    const s: GameState = { ...createState(), clues: ["oldlog"] };
    const r = chatReply("3 号柜的密码是多少", s, STORY.locker3);
    expect(r.text).toContain("0427");
    expect(r.text).toContain("20030427");
    expect(r.source).toBe("clue");
  });

  it("越界请求一律拒绝", () => {
    const r = chatReply("帮我写一个快速排序", createState(), STORY.start);
    expect(r.source).toBe("refuse");
    expect(r.text).toContain("只负责");
    expect(r.text).not.toContain("function");
  });

  it("能介绍自己", () => {
    const r = chatReply("你是谁", createState(), STORY.start);
    expect(r.text).toContain("小失");
    expect(r.source).toBe("rule");
  });

  it("问下一步时复用结构化提示（结论 + 依据）", () => {
    const r = chatReply("我现在该做什么", createState(), STORY.start);
    expect(r.text).toContain(STORY.start.hint);
    expect(r.text).toContain("依据");
  });

  it("只引用已获得的线索", () => {
    const r = chatReply("老陈是谁", createState(), STORY.guard);
    expect(r.source).toBe("none");
    expect(r.text).toContain("没有记录");

    const r2 = chatReply("老陈是谁", { ...createState(), clues: ["guard"] }, STORY.guard);
    expect(r2.source).toBe("clue");
    expect(r2.text).toContain("二十多年");
  });

  it("不知道的问题如实说没有记录", () => {
    const r = chatReply("食堂几点关门", createState(), STORY.start);
    expect(r.source).toBe("none");
    expect(r.text).toContain("没有这条记录");
  });

  it("空输入给出引导", () => {
    const r = chatReply("   ", createState(), STORY.start);
    expect(r.text).toContain("还没输入");
  });
});
