import { describe, expect, it } from "vitest";
import { buildHint, retrieveClues } from "@/lib/hint";
import { CLUES, STORY } from "@/lib/story";
import { createState } from "@/lib/engine";
import type { GameState, StoryNode } from "@/lib/types";

const bareNode: StoryNode = {
  id: "bare",
  chapter: 1,
  place: "值班台",
  title: "没有提示的场景",
  text: ["桌上放着一本值班手册。"],
};

describe("结构化提示：结论 + 依据", () => {
  it("无线索且节点有 hint：结论取场景提示，依据如实说明无线索", () => {
    const s = createState();
    const h = buildHint(s, STORY.start);
    expect(h.conclusion).toBe(STORY.start.hint);
    expect(h.basis).toContain("线索本里没有");
    expect(h.clueIds).toEqual([]);
    expect(h.source).toBe("scene");
  });

  it("只检索已获得的线索，未获得的线索不会出现在依据里", () => {
    const s = createState();
    const h = buildHint(s, STORY.oldlog);
    expect(h.clueIds).not.toContain("oldlog");
    expect(h.basis).not.toContain(CLUES.oldlog.title);
  });

  it("获得线索后，依据会引用线索本命中的线索", () => {
    const s: GameState = { ...createState(), clues: ["oldlog"] };
    const h = buildHint(s, STORY.oldlog);
    expect(h.clueIds).toContain("oldlog");
    expect(h.basis).toContain(CLUES.oldlog.title);
    expect(h.source).toBe("scene");
  });

  it("节点没有 hint 但命中已获得线索时，结论指向该线索", () => {
    const s: GameState = { ...createState(), clues: ["manual"] };
    const h = buildHint(s, bareNode);
    expect(h.source).toBe("clue");
    expect(h.clueIds).toContain("manual");
    expect(h.conclusion).toContain(CLUES.manual.title);
    expect(h.basis).toContain("线索本命中");
  });

  it("节点没有 hint 且没有命中线索时，明确说明没有可用依据，不编造", () => {
    const none = buildHint(createState(), bareNode);
    expect(none.source).toBe("none");
    expect(none.clueIds).toEqual([]);
    expect(none.basis).toContain("还没有任何记录");

    const withOther: GameState = { ...createState(), clues: ["script"] };
    const other = buildHint(withOther, bareNode);
    expect(other.source).toBe("none");
    expect(other.clueIds).toEqual([]);
    expect(other.basis).toContain("没有一条");
  });

  it("retrieveClues 不会返回未获得的线索", () => {
    const s: GameState = { ...createState(), clues: ["card"] };
    const hits = retrieveClues(s, STORY.oldlog);
    expect(hits.every((id) => s.clues.includes(id))).toBe(true);
    expect(hits).not.toContain("oldlog");
  });
});
