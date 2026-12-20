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
 *
 * 在此之上，小失是个有点累、有点冷的夜班助手：
 * 除了固定的几个话题，还会接住闲聊、安抚、吐槽、天气和任何关于「已获得线索」的提问。
 */
export type ChatSource = "scene" | "clue" | "rule" | "refuse" | "none";

export interface ChatReply {
  text: string;
  source: ChatSource;
  clueIds?: ClueId[];
  /** 推荐的下一条问题 */
  suggestions?: string[];
}

export const BOT_NAME = "小失";

const REFUSE_WORDS = [
  "写代码",
  "编程",
  "代码",
  "翻译",
  "作业",
  "数学题",
  "算数",
  "股票",
  "新闻",
  "政治",
  "写文章",
  "推荐游戏",
  "帮我写",
  "写个",
];

function has(text: string, words: string[]): boolean {
  return words.some((w) => text.includes(w));
}

let turn = 0;
function pick<T>(arr: T[]): T {
  const item = arr[turn % arr.length];
  turn += 1;
  return item;
}

/* ---------------- 按当前状态生成追问建议 ---------------- */

export function suggestFollowUps(state: GameState, node: StoryNode): string[] {
  const out: string[] = [];
  const add = (s: string) => {
    if (!out.includes(s) && out.length < 4) out.push(s);
  };
  if (node.puzzle || node.hint) add("我现在该做什么？");
  if (!state.clues.includes("manual")) add("值班手册写了什么？");
  if (state.clues.includes("oldlog") && !state.clues.includes("umbrella")) add("3 号柜怎么开？");
  if (state.clues.length > 0) add("我有哪些线索？");
  add("你是谁？");
  add("我有点害怕");
  add("外面雨停了吗？");
  return out;
}

/** 小失的开场白，随场景氛围变化 */
export function openingLine(node: StoryNode, endingKey?: string | null): string {
  if (endingKey === "true" || endingKey === "handover") {
    return "……天快亮了。这一班，你值完了。还想问什么，就问吧。";
  }
  if (endingKey) {
    return "……值班室又安静下来了。你还有什么想问的？";
  }
  if (node.chapter >= 4) {
    return "我是值班助手「小失」。……你那边动静不对。想问什么就问，我尽量翻线索本。";
  }
  if (node.chapter === 3) {
    return "我是值班助手「小失」。快 23:30 了，什么都可以问我——包括你不敢问的。";
  }
  return "我是值班助手「小失」，今晚值班室里的事都可以问我。没想好问什么？随便聊两句也行。";
}

/* ---------------- 线索检索（只查已获得的内容） ---------------- */

const PUNCT = /[\s，。！？、；：,.!?;:""''「」『』《》（）()【】\[\]…—\-~·]/g;

function bigrams(text: string): string[] {
  const clean = text.toLowerCase().replace(PUNCT, "");
  const out: string[] = [];
  for (let i = 0; i < clean.length - 1; i += 1) out.push(clean.slice(i, i + 2));
  return out;
}

interface Entry {
  source: "clue" | "scene";
  title: string;
  body: string;
  clueId?: ClueId;
}

function knownEntries(state: GameState, node: StoryNode): Entry[] {
  const entries: Entry[] = [];
  for (const id of state.clues) {
    const c = CLUES[id];
    entries.push({ source: "clue", title: c.title, body: c.body.replace(/\n/g, " "), clueId: id });
  }
  entries.push({ source: "scene", title: node.title, body: node.text.join(" ") });
  return entries;
}

/** 用二字切片的重合度在「已获得内容」里找最相关的一条，找不到返回 null */
export function retrieveKnown(
  query: string,
  state: GameState,
  node: StoryNode,
): { entry: Entry; score: number } | null {
  const qs = bigrams(query);
  if (qs.length === 0) return null;
  let best: { entry: Entry; score: number } | null = null;
  for (const entry of knownEntries(state, node)) {
    const hay = entry.title + " " + entry.body;
    const es = new Set(bigrams(hay));
    let hit = 0;
    for (const q of qs) if (es.has(q)) hit += 1;
    const score = hit / qs.length;
    if (hit >= 2 && score >= 0.25 && (!best || score > best.score)) best = { entry, score };
  }
  return best;
}

/* ---------------- 闲聊 / 安抚 词库 ---------------- */

const GREETINGS = [
  "晚上好。值班室里的灯还亮着，我也在。想问什么？",
  "在。雨这么大，你也跑不掉。有事就说。",
  "嗯，我在。长夜漫漫，陪你聊两句也行。",
];

const THANKS = [
  "不用谢。等 00:00 过去，再谢我也不迟。",
  "谢就免了。记得把线索本看仔细点。",
  "客气。我也只是照着线索本说话。",
];

const FAREWELL = [
  "走之前记得存档。……我是说，如果你还回得来的话。",
  "晚安。要是半夜又回来了，我还在这儿。",
  "行吧。别回头看走廊尽头就行。",
];

const COMFORT = [
  "怕就对了，不怕的人一般没看仔细。先把线索本翻一遍，知道自己在哪儿，就没那么怕了。",
  "深呼吸。你手里还有手机、还有线索本，实在不行就存个档——退回去一步不丢人。",
  "别一个人硬撑。去门口看看有没有人，或者回值班台翻翻《值班手册》，规矩写得比鬼清楚。",
  "我也怕。但我只是个助手，怕也得待在这儿。你先看看眼前有什么能做的。",
];

const IDENTITY = [
  "我是值班助手「小失」，失物招领处的夜班助手。只负责今晚这间屋子的事，也只依据你已经拿到的线索回答。",
  "小失。值班室的旧系统里翻出来的助手，知道的不多，但不会骗你。",
  "我是小失，今晚陪你值班的那个。可以问我线索、规矩、下一步，也可以随便聊两句。",
];

const PLACE = [
  "旧图书馆一楼，失物招领处。晚上八点以后，这层楼就剩你和一堆没人领的东西。",
  "旧图书馆一楼。值班台、走廊、走廊尽头的 3 号柜——今晚你大概就在这几个地方打转。",
];

const RAIN = [
  "雨没停，雷声倒是远了一些。这种天气，失物招领处总比平时热闹。",
  "外面还在下。雨声正好盖住走廊里的脚步声——你仔细听。",
  "雨点打在窗台上，一滴一滴的。今晚的雨，像是专门下给这间屋子的。",
];

const SMALL_TALK: Array<{ keys: string[]; replies: string[] }> = [
  {
    keys: ["喜欢", "爱好", "兴趣"],
    replies: [
      "我喜欢的？雨声、旧纸的味道，还有八音盒走调的那几个音。",
      "爱好是翻线索本。可惜翻来翻去，就那么几页。",
    ],
  },
  {
    keys: ["累", "困", "饿", "吃", "宵夜", "泡面"],
    replies: [
      "饿就去保安室。老陈的泡面十二块，加蛋另算。",
      "困就对了，夜班哪有不困的。撑到 00:00 再说。",
    ],
  },
  {
    keys: ["笑话", "讲个", "逗", "无聊", "好玩"],
    replies: [
      "讲个笑话：失物招领处丢了一把伞，找了二十三年。……不好笑？我也觉得。",
      "有个学生来领失物，报了个学号，人就没再走。……这算笑话还是算事故？",
    ],
  },
  {
    keys: ["唱歌", "唱首", "唱一"],
    replies: ["五音不全，怕把走廊尽头那位招来。", "我只会哼八音盒那几个音，算了吧。"],
  },
  {
    keys: ["笨", "傻", "蠢", "没用", "垃圾", "滚"],
    replies: [
      "……行，我记下了。不过你骂我，线索也不会自己多出来一页。",
      "说得对，我确实不太聪明。但至少我不会骗你。",
    ],
  },
  {
    keys: ["厉害", "聪明", "棒", "谢谢", "喜欢你"],
    replies: [
      "别夸我，我只是个照线索本说话的助手。",
      "……谢谢。你大概是今晚第一个这么说的。",
    ],
  },
  {
    keys: ["你是谁做的", "谁做的", "谁写的", "开发者", "作者"],
    replies: [
      "有人把我塞进这间值班室的系统里。至于他是谁——线索本上没写。",
      "不知道。我一睁眼就在这儿了，跟你一样。",
    ],
  },
];

/* ---------------- 主入口 ---------------- */

export function chatReply(raw: string, state: GameState, node: StoryNode): ChatReply {
  const text = raw.trim().toLowerCase();
  if (!text) {
    return {
      text: "你还没输入内容。可以问我：3 号柜、值班手册、林晚，或者「我现在该做什么」；也可以随便聊两句。",
      source: "none",
      suggestions: suggestFollowUps(state, node),
    };
  }
  const t = text.replace(/\s+/g, "");
  const hasClue = (id: ClueId) => state.clues.includes(id);
  const tips = suggestFollowUps(state, node);

  /* 越界请求 */
  if (has(t, REFUSE_WORDS)) {
    return {
      text: "抱歉，我只负责今晚失物招领处的事，写代码、翻译、作业这类问题帮不上忙。你可以问我：3 号柜怎么开、值班手册写了什么、现在该做什么。",
      source: "refuse",
      suggestions: tips,
    };
  }

  /* 寒暄 */
  if (/^(你好|您好|嗨|hi|hello|在吗|在不在|晚上好|早|早啊|哈喽)[!！。.~～]*$/.test(t) || has(t, ["你好呀", "在吗", "在不在"])) {
    return { text: pick(GREETINGS), source: "rule", suggestions: tips };
  }
  if (has(t, ["谢谢", "感谢", "多谢", "谢了"])) {
    return { text: pick(THANKS), source: "rule", suggestions: tips };
  }
  if (has(t, ["再见", "拜拜", "晚安", "先走了", "我走了"])) {
    return { text: pick(FAREWELL), source: "rule", suggestions: tips };
  }

  /* 情绪安抚 */
  if (has(t, ["害怕", "好怕", "怕", "不敢", "吓人", "恐怖", "紧张", "想走", "想回家", "不玩了", "退出", "救命"])) {
    return { text: pick(COMFORT), source: "rule", suggestions: tips };
  }

  /* 自我认知 */
  if (
    has(t, [
      "你是谁",
      "你叫什么",
      "名字",
      "小失",
      "机器人",
      "人工智能",
      "你是ai",
      "你是真人",
      "能做什么",
      "能干嘛",
      "你会什么",
      "帮助",
      "怎么用",
      "你能",
    ])
  ) {
    return { text: pick(IDENTITY), source: "rule", suggestions: tips };
  }

  /* 地点 */
  if (has(t, ["什么地方", "这是哪", "哪里", "这儿是", "图书馆", "值班室", "学校"])) {
    return { text: pick(PLACE), source: "rule", suggestions: tips };
  }

  /* 时间 */
  if (
    has(t, ["现在几点", "几点了", "什么时间", "还有多久", "多久到", "几点到", "离00:00", "离 00:00"]) ||
    /(还有|差)\s*\d+\s*(分钟|小时)/.test(t)
  ) {
    const when = node.time ?? (node.chapter >= 5 ? "00:00" : "20:00 之后");
    return {
      text: `结论：现在是 ${when}。依据：${node.time ? `场景「${node.title}」标着时间 ${node.time}` : "这一段的场景没有标具体时间，以画面为准"}。距离 00:00 交班，还有得熬。`,
      source: "scene",
      suggestions: tips,
    };
  }

  /* 雨 / 雷 */
  if (has(t, ["下雨", "雨", "打雷", "雷声", "天气怎么样"])) {
    return { text: pick(RAIN), source: "rule", suggestions: tips };
  }

  /* 闲聊词库 */
  for (const group of SMALL_TALK) {
    if (has(t, group.keys)) {
      return { text: pick(group.replies), source: "rule", suggestions: tips };
    }
  }

  /* 剧情话题 */
  if (has(t, ["3号柜", "三号柜", "密码", "0427", "开柜", "柜子"])) {
    if (hasClue("oldlog")) {
      return {
        text: "结论：3 号柜的四位密码是 0427。依据：2003 年登记表第 13 行写着学号 20030427，后四位就是 0427。",
        source: "clue",
        clueIds: ["oldlog"],
        suggestions: tips,
      };
    }
    return {
      text: pick([
        "结论：3 号柜是四位数字密码，我不能替你说出答案。依据：线索本里还没有 2003 年登记表那一页，先回值班台翻翻旧登记表。",
        "结论：还差一页纸。依据：线索本里没有 2003 年登记表的记录，密码多半就写在上面——先去值班台找它。",
      ]),
      source: "none",
      suggestions: tips,
    };
  }

  if (has(t, ["手册", "规矩", "规则", "23:30", "2330"])) {
    if (hasClue("manual")) {
      const rules = CLUES.manual.body.split("\n").slice(0, 3).join(" ");
      return {
        text: `结论：今晚有三条规矩。依据：《值班手册》写着——${rules}`,
        source: "clue",
        clueIds: ["manual"],
        suggestions: tips,
      };
    }
    return {
      text: "结论：《值班手册》就在值班台桌上。依据：你还没翻开过它，线索本里没有记录。",
      source: "none",
      suggestions: tips,
    };
  }

  if (has(t, ["借书卡", "第13件", "13件", "信封", "办卡"])) {
    if (hasClue("card")) {
      return {
        text: `结论：那张借书卡属于你，但日期不对。依据：${CLUES.card.body.replace(/\n/g, " ")}`,
        source: "clue",
        clueIds: ["card"],
        suggestions: tips,
      };
    }
    return {
      text: "结论：值班台清点失物时，柜子最里面有个没有编号的牛皮纸信封。依据：你还没打开过它，线索本里没有记录。",
      source: "none",
      suggestions: tips,
    };
  }

  if (has(t, ["林晚", "学姐"])) {
    if (hasClue("script")) {
      return {
        text: "结论：林晚不只是学姐。依据：《夜间剧本 v3》的演员表里写着「值班员——林晚」。",
        source: "clue",
        clueIds: ["script"],
        suggestions: tips,
      };
    }
    return {
      text: "结论：林晚是让你今晚代班的学姐，说好 00:00 回来。依据：她走之前只交代了这一句，别的线索本里还没有记录。",
      source: "rule",
      suggestions: tips,
    };
  }

  if (has(t, ["老陈", "保安"])) {
    if (hasClue("guard")) {
      return {
        text: `结论：老陈知道那把伞的来历。依据：${CLUES.guard.body.replace(/\n/g, " ")}`,
        source: "clue",
        clueIds: ["guard"],
        suggestions: tips,
      };
    }
    return {
      text: "结论：保安室在一楼走廊尽头，老陈今晚值班。依据：你还没去问过他，线索本里没有记录。",
      source: "none",
      suggestions: tips,
    };
  }

  if (has(t, ["排班表", "名单", "谁值过班", "我的名字", "为什么是我"])) {
    if (hasClue("roster")) {
      return {
        text: `结论：每年 4 月 27 日都有人值班，最后一行是你的名字，笔迹和林晚一样。依据：${CLUES.roster.body.replace(/\n/g, " ")}`,
        source: "clue",
        clueIds: ["roster"],
        suggestions: tips,
      };
    }
    return {
      text: "结论：线索本里还没有排班表的记录。依据：去 3 号柜门内侧看看，那里贴着东西。",
      source: "none",
      suggestions: tips,
    };
  }

  if (has(t, ["残页", "碎片", "碎纸", "拼起来", "拼图", "求救信"])) {
    if (hasClue("rule")) {
      return {
        text: `结论：残页拼出来的是一条还伞的规则，也是一封求救信。依据：${CLUES.rule.body.replace(/\n/g, " ")}`,
        source: "clue",
        clueIds: ["rule"],
        suggestions: tips,
      };
    }
    if (hasClue("scrap") || hasClue("shreds")) {
      return {
        text: "结论：残页还没拼完整。依据：旧登记表最后一页有半张，3 号柜门内侧还有几片碎纸，把两处凑齐再拼。",
        source: "clue",
        clueIds: [hasClue("scrap") ? "scrap" : "shreds"],
        suggestions: tips,
      };
    }
    return {
      text: "结论：线索本里还没有残页的记录。依据：先翻翻 2003 年登记表的最后一页。",
      source: "none",
      suggestions: tips,
    };
  }

  if (has(t, ["v1", "剧本v1", "作者", "谁写的", "排练室", "活动室"])) {
    if (hasClue("drama")) {
      return {
        text: `结论：《夜间剧本 v1》是陈默写的，v3 是林晚改的。依据：${CLUES.drama.body.replace(/\n/g, " ")}`,
        source: "clue",
        clueIds: ["drama"],
        suggestions: tips,
      };
    }
    return {
      text: "结论：线索本里还没有旧剧本的记录。依据：二楼有间戏剧社活动室，门没锁。",
      source: "none",
      suggestions: tips,
    };
  }

  if (has(t, ["黑伞", "伞", "陈默", "失主", "值班表"])) {
    if (hasClue("umbrella")) {
      return {
        text: `结论：3 号柜暗格里的黑伞是陈默的。依据：${CLUES.umbrella.body.replace(/\n/g, " ")}`,
        source: "clue",
        clueIds: ["umbrella"],
        suggestions: tips,
      };
    }
    if (hasClue("oldlog")) {
      return {
        text: "结论：2003 年登记表记着一把黑伞，失主未领。依据：第 13 行写着「失物：一把黑伞」。",
        source: "clue",
        clueIds: ["oldlog"],
        suggestions: tips,
      };
    }
    if (hasClue("drama")) {
      return {
        text: `结论：陈默是 2003 级戏剧社的成员，《夜间剧本 v1》的作者，也是照片里拎黑伞的人。依据：${CLUES.drama.body.replace(/\n/g, " ")}`,
        source: "clue",
        clueIds: ["drama"],
        suggestions: tips,
      };
    }
    return {
      text: "结论：3 号柜里似乎放着旧东西，但线索本里还没有记录。依据：先看看 2003 年登记表。",
      source: "none",
      suggestions: tips,
    };
  }

  if (has(t, ["剧本", "演员表", "戏剧社"])) {
    if (hasClue("script")) {
      return {
        text: `结论：《失物招领处 · 夜间剧本 v3》的演员表里有林晚、陈默和老陈。依据：${CLUES.script.body.replace(/\n/g, " ")}`,
        source: "clue",
        clueIds: ["script"],
        suggestions: tips,
      };
    }
    return {
      text: "结论：线索本里还没有关于剧本的记录。依据：先去 3 号柜看看，里面或许有。",
      source: "none",
      suggestions: tips,
    };
  }

  if (has(t, ["结局", "通关", "真结局", "怎么赢", "怎么结束"])) {
    if (hasClue("umbrella")) {
      return {
        text: "结论：00:00 把黑伞还给他，通向真结局 END 07。依据：你已经在暗格里拿到了黑伞。",
        source: "clue",
        clueIds: ["umbrella"],
        suggestions: tips,
      };
    }
    return {
      text: "结论：真结局的钥匙在 3 号柜里。依据：先打开 3 号柜、拿到里面的东西，再等到 00:00。",
      source: "rule",
      suggestions: tips,
    };
  }

  if (has(t, ["线索本", "线索", "有哪些线索", "记录"])) {
    if (!state.clues.length) {
      return {
        text: "结论：线索本还是空的。依据：你还没有获得任何线索。",
        source: "none",
        suggestions: tips,
      };
    }
    return {
      text: `结论：你目前有 ${state.clues.length} 条线索：${state.clues.map((id) => CLUES[id].title).join("、")}。`,
      source: "clue",
      clueIds: [...state.clues],
      suggestions: tips,
    };
  }

  if (has(t, ["广告", "会员"])) {
    return {
      text: "结论：底栏「看广告」是整活，3 秒后直接给提示并补 6% 电，看满 5 次还会多一段隐藏剧情。依据：提示只依据你已获得的线索，不会剧透。",
      source: "rule",
      suggestions: tips,
    };
  }

  if (has(t, ["电量", "省电", "没电", "关机"])) {
    return {
      text: "结论：手机电量每走一步扣 1 点，危险选项额外扣 6–10 点，归零进入「关机」结局。依据：看广告每次 +6，上限 100。",
      source: "rule",
      suggestions: tips,
    };
  }

  if (has(t, ["存档", "读档", "进度码", "保存"])) {
    return {
      text: "结论：底栏「存档」里有自动存档和 3 个手动槽，还能导出进度码。依据：自动存档每走一步更新，手动槽覆盖要再点一次确认。",
      source: "rule",
      suggestions: tips,
    };
  }

  if (has(t, ["该做什么", "下一步", "怎么办", "卡住", "提示", "怎么走", "然后呢"])) {
    const h = buildHint(state, node);
    return {
      text: `结论：${h.conclusion} 依据：${h.basis}`,
      source: h.source === "scene" ? "scene" : h.source === "clue" ? "clue" : "none",
      clueIds: h.clueIds,
      suggestions: tips,
    };
  }

  /* 通用检索：把问题拿到已获得的线索和当前场景里找 */
  const hit = retrieveKnown(raw, state, node);
  if (hit) {
    if (hit.entry.source === "clue" && hit.entry.clueId) {
      const c = CLUES[hit.entry.clueId];
      return {
        text: `结论：线索本里有一条相关的记录。依据：《${c.title}》——${c.body.split("\n")[0]}`,
        source: "clue",
        clueIds: [hit.entry.clueId],
        suggestions: tips,
      };
    }
    return {
      text: `结论：这和你眼前看到的有关。依据：场景「${hit.entry.title}」——${hit.entry.body.slice(0, 46)}…`,
      source: "scene",
      suggestions: tips,
    };
  }

  /* 场景线索兜底（保留课程里的检索逻辑） */
  const hits = retrieveClues(state, node);
  if (hits.length) {
    const id = hits[0];
    return {
      text: `结论：线索本里有一条相关的记录。依据：《${CLUES[id].title}》——${CLUES[id].body.split("\n")[0]}`,
      source: "clue",
      clueIds: [id],
      suggestions: tips,
    };
  }

  return {
    text: pick([
      "资料里没有这条记录。我只能查今晚这间值班室和你已经拿到的线索——试试问我：3 号柜、借书卡、值班手册、林晚，或者「我现在该做什么」。",
      "资料里没有这条记录。线索本翻遍了也没有对应的内容，换个说法再问一次？",
    ]),
    source: "none",
    suggestions: tips,
  };
}
