import { CLUES } from "./story";
import type { ClueId, GameState, StoryNode } from "./types";

/**
 * 结构化提示：结论 + 依据。
 * 规则参考课程里的提示词写法：
 * 1. 先给结论，再给依据；
 * 2. 依据只能来自「线索本」里已经获得的线索，检索不到就如实说没有，不编造；
 * 3. 不泄露未获得的线索。
 */
export type HintSource = "scene" | "clue" | "none";

export interface HintResult {
  /** 结论：下一步怎么做 */
  conclusion: string;
  /** 依据：场景提示，或线索本里命中的线索 */
  basis: string;
  /** 命中来源 */
  source: HintSource;
  /** 本次检索命中的已获得线索 */
  clueIds: ClueId[];
}

/** 每条线索关联的关键词，用来在「已获得线索」里做简单检索 */
const CLUE_TAGS: Record<ClueId, string[]> = {
  manual: ["手册", "规矩", "学号", "登记"],
  note: ["便签", "林晚", "十二点", "代班", "抽屉"],
  photo: ["照片", "合照", "2003", "黑伞", "老陈", "陈默", "戏剧社"],
  card: ["借书卡", "学号", "第 13 件", "13 件"],
  oldlog: ["登记表", "2003", "学号", "0427"],
  scrap: ["残页", "登记表", "20030427", "把伞还给", "最后一页"],
  script: ["剧本", "林晚", "演员表", "结局", "第四条"],
  drama: ["剧本", "v1", "陈默", "戏剧社", "活动室", "批注"],
  umbrella: ["黑伞", "伞", "3 号柜", "陈默"],
  guard: ["老陈", "保安室", "伞", "2003", "登记表"],
  roster: ["排班表", "名单", "林晚", "名字", "4 月 27"],
  shreds: ["碎纸", "碎片", "残页", "夹层", "已领", "拼起来"],
  rule: ["残页", "规则", "已领", "第十三行", "把伞还给", "求救信"],
  casefile: ["调查", "笔记", "林晚", "校报", "陈默", "2003", "0427", "办公室"],
  truth: ["调查", "卡片", "年份", "林晚", "排班", "周雨", "2023", "2024"],
  promise: ["约定", "陈默", "雨", "校门口", "公交站", "等", "打雷"],
};

function sceneText(node: StoryNode): string {
  return [node.title, node.place, ...node.text].join(" ");
}

/** 只从已经获得的线索里检索，未获得的线索不参与 */
export function retrieveClues(state: GameState, node: StoryNode): ClueId[] {
  const text = sceneText(node);
  return state.clues.filter((id) => (CLUE_TAGS[id] ?? []).some((tag) => text.includes(tag)));
}

export function buildHint(state: GameState, node: StoryNode): HintResult {
  const hits = retrieveClues(state, node);

  if (node.hint) {
    return {
      conclusion: node.hint,
      basis: hits.length
        ? `线索本命中：${hits.map((id) => CLUES[id].title).join("、")}`
        : "当前场景提示（线索本里没有直接对应的记录）",
      source: "scene",
      clueIds: hits,
    };
  }

  if (hits.length) {
    const first = hits[0];
    return {
      conclusion: `回到线索本，重新核对「${CLUES[first].title}」。`,
      basis: `线索本命中：${CLUES[first].body.split("\n")[0]}`,
      source: "clue",
      clueIds: hits,
    };
  }

  if (state.clues.length) {
    return {
      conclusion: "这个场景没有直接对应的线索。先把桌上的东西再看一遍，或者回值班台。",
      basis: `线索本里已有 ${state.clues.length} 条记录，但没有一条和「${node.title}」对得上。`,
      source: "none",
      clueIds: [],
    };
  }

  return {
    conclusion: "这间值班室里有不少能读的东西：手册、登记表、柜子里的信封。先都翻一遍。",
    basis: "线索本里还没有任何记录，无法给出更具体的依据。",
    source: "none",
    clueIds: [],
  };
}
