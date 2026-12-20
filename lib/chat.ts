import { buildHint, retrieveClues } from "./hint";
import { CLUES } from "./story";
import type { ClueId, GameState, StoryNode } from "./types";

/**
 * 离线值班助手「小失」。
 * 回答规则参考课程里写提示词的方法：
 * 1. 只回答今晚失物招领处相关的问题，越界一律拒绝；
 * 2. 先给结论，再给依据；
 * 3. 依据只能来自当前场景与「已获得」的线索，检索不到就如实说没有；
 * 4. 不编造，也不提前泄露未获得的线索。
 */
export type ChatSource = "scene" | "clue" | "rule" | "refuse" | "none";

export interface ChatReply {
  text: string;
  source: ChatSource;
  clueIds?: ClueId[];
}

export const BOT_NAME = "小失";

const REFUSE_WORDS = [
  "写代码",
  "编程",
  "代码",
  "翻译",
  "天气",
  "作业",
  "数学题",
  "算数",
  "股票",
  "新闻",
  "政治",
  "讲笑话",
  "写文章",
  "推荐游戏",
  "帮我写",
  "写个",
];

function has(text: string, words: string[]): boolean {
  return words.some((w) => text.includes(w));
}

export function chatReply(raw: string, state: GameState, node: StoryNode): ChatReply {
  const text = raw.trim().toLowerCase();
  if (!text) {
    return {
      text: "你还没输入内容。可以问我：3 号柜、值班手册、林晚，或者「我现在该做什么」。",
      source: "none",
    };
  }
  const t = text.replace(/\s+/g, "");
  const hasClue = (id: ClueId) => state.clues.includes(id);

  if (has(t, REFUSE_WORDS)) {
    return {
      text: "抱歉，我只负责今晚失物招领处的事，写代码、翻译、天气这类问题帮不上忙。你可以问我：3 号柜怎么开、值班手册写了什么、现在该做什么。",
      source: "refuse",
    };
  }

  if (has(t, ["你是谁", "能做什么", "帮助", "怎么用", "你能"])) {
    return {
      text: "我是值班助手「小失」，只负责今晚失物招领处的事。你可以问我：3 号柜、借书卡、值班手册、林晚、老陈、黑伞、电量，或者「我现在该做什么」。我只依据你已获得的线索回答，不会剧透。",
      source: "rule",
    };
  }

  if (has(t, ["3号柜", "三号柜", "密码", "0427", "开柜", "柜子"])) {
    if (hasClue("oldlog")) {
      return {
        text: "结论：3 号柜的四位密码是 0427。依据：2003 年登记表第 13 行写着学号 20030427，后四位就是 0427。",
        source: "clue",
        clueIds: ["oldlog"],
      };
    }
    return {
      text: "结论：3 号柜是四位数字密码，我现在不能替你说出答案。依据：线索本里还没有 2003 年登记表那一页，先回值班台翻翻旧登记表。",
      source: "none",
    };
  }

  if (has(t, ["手册", "规矩", "规则", "23:30", "2330"])) {
    if (hasClue("manual")) {
      const rules = CLUES.manual.body.split("\n").slice(0, 3).join(" ");
      return {
        text: `结论：今晚有三条规矩。依据：《值班手册》写着——${rules}`,
        source: "clue",
        clueIds: ["manual"],
      };
    }
    return {
      text: "结论：《值班手册》就在值班台桌上。依据：你还没翻开过它，线索本里没有记录。",
      source: "none",
    };
  }

  if (has(t, ["借书卡", "第13件", "13件", "信封"])) {
    if (hasClue("card")) {
      return {
        text: `结论：那张借书卡属于你，但日期不对。依据：${CLUES.card.body.replace(/\n/g, " ")}`,
        source: "clue",
        clueIds: ["card"],
      };
    }
    return {
      text: "结论：值班台清点失物时，柜子最里面有个没有编号的牛皮纸信封。依据：你还没打开过它。",
      source: "none",
    };
  }

  if (has(t, ["林晚", "学姐"])) {
    if (hasClue("script")) {
      return {
        text: "结论：林晚不只是学姐。依据：《夜间剧本 v3》的演员表里写着「值班员——林晚」。",
        source: "clue",
        clueIds: ["script"],
      };
    }
    return {
      text: "结论：林晚是让你今晚代班的学姐，说好 00:00 回来。依据：她走之前只交代了这一句，别的线索本里还没有。",
      source: "rule",
    };
  }

  if (has(t, ["老陈", "保安"])) {
    if (hasClue("guard")) {
      return {
        text: `结论：老陈知道那把伞的来历。依据：${CLUES.guard.body.replace(/\n/g, " ")}`,
        source: "clue",
        clueIds: ["guard"],
      };
    }
    return {
      text: "结论：保安室在一楼走廊尽头，老陈今晚值班。依据：你还没去问过他，线索本里没有记录。",
      source: "none",
    };
  }

  if (has(t, ["黑伞", "伞", "陈默", "失主"])) {
    if (hasClue("umbrella")) {
      return {
        text: `结论：3 号柜暗格里的黑伞是陈默的。依据：${CLUES.umbrella.body.replace(/\n/g, " ")}`,
        source: "clue",
        clueIds: ["umbrella"],
      };
    }
    if (hasClue("oldlog")) {
      return {
        text: "结论：2003 年登记表记着一把黑伞，失主未领。依据：第 13 行写着「失物：一把黑伞」。",
        source: "clue",
        clueIds: ["oldlog"],
      };
    }
    return {
      text: "结论：3 号柜里似乎放着旧东西，但线索本里还没有记录。依据：先看看 2003 年登记表。",
      source: "none",
    };
  }

  if (has(t, ["结局", "通关", "真结局", "怎么赢", "怎么结束"])) {
    if (hasClue("umbrella")) {
      return {
        text: "结论：00:00 把黑伞还给他，通向真结局 END 07。依据：你已经在暗格里拿到了黑伞。",
        source: "clue",
        clueIds: ["umbrella"],
      };
    }
    return {
      text: "结论：真结局的钥匙在 3 号柜里。依据：先打开 3 号柜、拿到里面的东西，再等到 00:00。",
      source: "rule",
    };
  }

  if (has(t, ["线索本", "线索"])) {
    if (!state.clues.length) {
      return { text: "结论：线索本还是空的。依据：你还没有获得任何线索。", source: "none" };
    }
    return {
      text: `结论：你目前有 ${state.clues.length} 条线索：${state.clues.map((id) => CLUES[id].title).join("、")}。`,
      source: "clue",
      clueIds: [...state.clues],
    };
  }

  if (has(t, ["广告", "会员"])) {
    return {
      text: "结论：底栏「看广告」是整活，3 秒后直接给提示并补 6% 电，看满 5 次还会多一段隐藏剧情。依据：提示只依据你已获得的线索，不会剧透。",
      source: "rule",
    };
  }

  if (has(t, ["电量", "省电", "没电", "关机"])) {
    return {
      text: "结论：手机电量每走一步扣 1 点，危险选项额外扣 6–10 点，归零进入「关机」结局。依据：看广告每次 +6，上限 100。",
      source: "rule",
    };
  }

  if (has(t, ["存档", "读档", "进度码"])) {
    return {
      text: "结论：底栏「存档」里有自动存档和 3 个手动槽，还能导出进度码。依据：自动存档每走一步更新，手动槽覆盖要再点一次确认。",
      source: "rule",
    };
  }

  if (has(t, ["该做什么", "下一步", "怎么办", "卡住", "提示", "怎么走"])) {
    const h = buildHint(state, node);
    return {
      text: `结论：${h.conclusion} 依据：${h.basis}`,
      source: h.source === "scene" ? "scene" : h.source === "clue" ? "clue" : "none",
      clueIds: h.clueIds,
    };
  }

  const hits = retrieveClues(state, node);
  if (hits.length) {
    const id = hits[0];
    return {
      text: `结论：线索本里有一条相关的记录。依据：《${CLUES[id].title}》——${CLUES[id].body.split("\n")[0]}`,
      source: "clue",
      clueIds: [id],
    };
  }

  return {
    text: "资料里没有这条记录。你可以问我：3 号柜、借书卡、值班手册、林晚，或者「我现在该做什么」。",
    source: "none",
  };
}
