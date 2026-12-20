import { describe, expect, it } from "vitest";
import { chatReply, openingLine, retrieveKnown, suggestFollowUps } from "@/lib/chat";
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

  it("能接住寒暄、吐槽、害怕和闲聊，而不是只会固定问题", () => {
    const hello = chatReply("你好", createState(), STORY.start);
    expect(hello.source).toBe("rule");
    expect(hello.text.length).toBeGreaterThan(4);

    const fear = chatReply("我有点害怕", createState(), STORY.photo);
    expect(fear.source).toBe("rule");
    expect(fear.text).toMatch(/线索本|存档|手册|深呼吸/);

    const joke = chatReply("讲个笑话", createState(), STORY.desk);
    expect(joke.source).toBe("rule");

    const rain = chatReply("外面还在下雨吗", createState(), STORY.start);
    expect(rain.text).toMatch(/雨/);

    const time = chatReply("现在几点了", createState(), STORY.knock);
    expect(time.text).toContain("23:10");
  });

  it("用任意说法问已获得的线索，都能检索到对应记录", () => {
    const s: GameState = { ...createState(), clues: ["guard"] };
    const r = chatReply("每年都来是什么意思", s, STORY.desk2);
    expect(r.source).toBe("clue");
    expect(r.text).toContain("老陈的话");

    // 没获得的线索不参与检索
    expect(retrieveKnown("每年都来是什么意思", createState(), STORY.desk2)).toBeNull();
  });

  it("每次回答都会带上追问建议，且不超过 4 条", () => {
    const r = chatReply("你是谁", createState(), STORY.start);
    expect(r.suggestions && r.suggestions.length).toBeGreaterThan(0);
    expect(r.suggestions!.length).toBeLessThanOrEqual(4);
    const tips = suggestFollowUps(createState(), STORY.start);
    expect(tips).toContain("我现在该做什么？");
    expect(new Set(tips).size).toBe(tips.length);
  });

  it("开场白随场景氛围变化", () => {
    const early = openingLine(STORY.start, null);
    const late = openingLine(STORY.knock, null);
    const good = openingLine(STORY.ending_true, "true");
    expect(early).toContain("小失");
    expect(late).not.toBe(early);
    expect(good).toContain("这一班");
  });
});
