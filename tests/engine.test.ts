import { describe, expect, it } from "vitest";
import { CLUES, ENDINGS, STORY, START_NODE } from "@/lib/story";
import {
  AD_GAIN,
  PUZZLE_FAIL_COST,
  applyAd,
  applyEffects,
  choose,
  createState,
  failureOf,
  isChoiceAvailable,
  isChoiceVisible,
  moveTo,
  progressOf,
  solvePuzzle,
  type ProgressContext,
} from "@/lib/engine";
import type { GameState, StoryNode } from "@/lib/types";
import { routeOf } from "@/lib/route";

const UNLOCKED: ProgressContext = { anyEnding: true };

function step(s: GameState, to: string, ctx?: ProgressContext): GameState {
  const node = STORY[s.nodeId];
  const choice = (node.choices ?? []).find((c) => c.to === to);
  if (!choice) throw new Error(`节点 ${s.nodeId} 没有通向 ${to} 的选项`);
  return choose(s, STORY, choice, ctx);
}

function next(s: GameState): GameState {
  const to = STORY[s.nodeId].next;
  if (!to) throw new Error(`节点 ${s.nodeId} 没有 next`);
  return moveTo(s, STORY, to);
}

describe("状态与效果", () => {
  it("初始状态为序章、电量 87、无线索", () => {
    const s = createState();
    expect(s.nodeId).toBe(START_NODE);
    expect(s.power).toBe(87);
    expect(s.clues).toEqual([]);
    expect(s.ads).toBe(0);
  });

  it("线索去重，电量夹在 0—100", () => {
    let s = createState();
    s = applyEffects(s, { clues: ["card"], power: 10 });
    s = applyEffects(s, { clues: ["card", "manual"], power: -300 });
    expect(s.clues).toEqual(["card", "manual"]);
    expect(s.power).toBe(0);
    s = applyEffects(s, { power: 500 });
    expect(s.power).toBe(100);
  });

  it("进入节点会执行 enter 效果且 visited 不重复", () => {
    let s = createState();
    s = moveTo(s, STORY, "manual");
    expect(s.clues).toContain("manual");
    s = moveTo(s, STORY, "manual");
    expect(s.visited.filter((v) => v === "manual")).toHaveLength(1);
  });

  it("每进入一个节点扣 1 点电，结局节点不扣电", () => {
    let s = createState();
    const before = s.power;
    s = moveTo(s, STORY, "manual");
    expect(s.power).toBe(before - 1);
    const end = moveTo(s, STORY, "ending_handover");
    expect(end.power).toBe(s.power);
  });

  it("跳转到不存在的节点会抛出明确错误", () => {
    expect(() => moveTo(createState(), STORY, "not_a_node")).toThrow(/未找到剧情节点/);
  });

  it("电量扣减不会低于 0", () => {
    const s = { ...createState(), power: 0 };
    const after = moveTo(s, STORY, "manual");
    expect(after.power).toBe(0);
  });
});

describe("选项条件", () => {
  it("没有黑伞时，把伞给他 不可选", () => {
    const s = createState();
    const give = STORY.knock.choices!.find((c) => c.to === "give")!;
    expect(isChoiceAvailable(s, give)).toBe(false);
  });

  it("拿到黑伞后，把伞给他 可选", () => {
    let s = createState();
    s = moveTo(s, STORY, "locker3_deep");
    expect(s.clues).toContain("umbrella");
    const give = STORY.knock.choices!.find((c) => c.to === "give")!;
    expect(isChoiceAvailable(s, give)).toBe(true);
  });

  it("登记第 13 件后，仍可把借书卡抢回来（代价是 10 点电）", () => {
    const before = moveTo(createState(), STORY, "register13");
    expect(before.power).toBe(87 - 10 - 1);
    const back = STORY.register13.choices!.find((c) => c.to === "holdback")!;
    expect(isChoiceAvailable(before, back)).toBe(true);
  });

  it("选择不可用项时抛出异常", () => {
    const s = createState();
    const give = STORY.knock.choices!.find((c) => c.to === "give")!;
    expect(() => choose(s, STORY, give)).toThrow(/选项不可用/);
  });

  it("隐藏结局选项只在看过 5 次广告后出现", () => {
    const sub = STORY.final.choices!.find((c) => c.to === "ending_sub")!;
    let s = createState();
    expect(isChoiceVisible(s, sub)).toBe(false);
    for (let i = 0; i < 5; i += 1) s = applyAd(s);
    expect(s.flags.hintMaster).toBe(true);
    expect(isChoiceVisible(s, sub)).toBe(true);
    expect(isChoiceAvailable(s, sub)).toBe(true);
  });

  it("清点过失物后才出现 等 23:10 选项", () => {
    const wait = STORY.desk.choices!.find((c) => c.to === "knock")!;
    const s = createState();
    expect(isChoiceAvailable(s, wait)).toBe(false);
    expect(isChoiceAvailable({ ...s, flags: { stocked: true } }, wait)).toBe(true);
  });
});

describe("明显有问题的选项代价更高", () => {
  it("撕下 2003 年登记表那一页：额外扣 10 点电", () => {
    const before = moveTo(createState(), STORY, "oldlog");
    const after = step(before, "tear");
    expect(after.nodeId).toBe("tear");
    expect(after.power).toBe(before.power - 10 - 1);
  });

  it("去走廊看人影：门口 -6，走过去再 -10", () => {
    let s = moveTo(createState(), STORY, "door");
    expect(s.power).toBe(87 - 6 - 1);
    const atDoor = s.power;
    s = step(s, "figure");
    expect(s.power).toBe(atDoor - 10 - 1);
  });

  it("拍照发给林晚 -8，给林晚发消息 -5", () => {
    const s = moveTo(createState(), STORY, "photo");
    expect(s.power).toBe(87 - 8 - 1);
    const m = moveTo(createState(), STORY, "msg");
    expect(m.power).toBe(87 - 5 - 1);
  });

  it("在走廊蹲下去碰那滩水，直接进入失常结局", () => {
    let s = createState();
    s = step(s, "inventory");
    s = step(s, "envelope");
    s = step(s, "holdback");
    s = step(s, "door");
    s = step(s, "figure");
    s = step(s, "ending_mad");
    expect(STORY[s.nodeId].ending).toBe("mad");
  });
});

describe("谜题", () => {
  it("密码错误时扣电且留在原节点", () => {
    const s = moveTo(createState(), STORY, "locker3");
    const res = solvePuzzle(s, STORY, STORY.locker3, "1234");
    expect(res.ok).toBe(false);
    expect(res.state.nodeId).toBe("locker3");
    expect(res.state.power).toBe(s.power - PUZZLE_FAIL_COST);
    expect(res.message).toBe(STORY.locker3.puzzle!.failText);
  });

  it("密码 0427 解锁 3 号柜并拿到剧本线索", () => {
    const s = moveTo(createState(), STORY, "locker3");
    const res = solvePuzzle(s, STORY, STORY.locker3, " 0427 ");
    expect(res.ok).toBe(true);
    expect(res.state.nodeId).toBe("locker3_open");
    expect(res.state.clues).toContain("script");
    expect(res.state.flags.saw_script).toBe(true);
  });

  it("判断题选错扣电，选 D 进入下一节点", () => {
    const s = moveTo(createState(), STORY, "quiz_rule");
    const wrong = solvePuzzle(s, STORY, STORY.quiz_rule, "A");
    expect(wrong.ok).toBe(false);
    expect(wrong.state.power).toBe(s.power - PUZZLE_FAIL_COST);
    const right = solvePuzzle(s, STORY, STORY.quiz_rule, "d");
    expect(right.ok).toBe(true);
    expect(right.state.nodeId).toBe("quiz_ok");
  });

  it("答错导致电量归零时判定为关机结局", () => {
    const s = { ...moveTo(createState(), STORY, "locker3"), power: 3 };
    const res = solvePuzzle(s, STORY, STORY.locker3, "0000");
    expect(res.state.power).toBe(0);
    expect(failureOf(res.state)).toBe("ending_off");
  });

  it("拼合谜题：顺序不对扣电留在原节点，拼对后得到规则线索", () => {
    const s = moveTo(createState(), STORY, "assemble_rule");
    const wrong = solvePuzzle(s, STORY, STORY.assemble_rule, "p3|p1|p5|p2|p4");
    expect(wrong.ok).toBe(false);
    expect(wrong.state.nodeId).toBe("assemble_rule");
    expect(wrong.state.power).toBe(s.power - 4);

    const right = solvePuzzle(s, STORY, STORY.assemble_rule, "p1|p2|p3|p4|p5");
    expect(right.ok).toBe(true);
    expect(right.state.nodeId).toBe("assemble_ok");
    expect(right.state.clues).toContain("rule");
    expect(right.state.flags.rule_assembled).toBe(true);
  });

  it("拼出残页后，00:00 多出「按残页上写的做」的真结局选项", () => {
    const choice = STORY.final.choices!.find((c) => c.label.startsWith("按残页上写的做"))!;
    const bare = createState();
    expect(isChoiceVisible(bare, choice)).toBe(false);
    const withRule = { ...bare, clues: ["rule" as const] };
    expect(isChoiceVisible(withRule, choice)).toBe(true);
    expect(isChoiceAvailable(withRule, choice)).toBe(false);
    expect(isChoiceAvailable({ ...withRule, clues: ["rule", "umbrella"] }, choice)).toBe(true);
  });
});

describe("失败判定与广告", () => {
  it("电量归零判定为关机结局，其余情况不判失败", () => {
    expect(failureOf({ ...createState(), power: 0 })).toBe("ending_off");
    expect(failureOf(createState())).toBeNull();
    expect(failureOf({ ...createState(), power: 1 })).toBeNull();
  });

  it("看广告补电并计数，第 5 次解锁隐藏标记", () => {
    let s = createState();
    s = { ...s, power: 10 };
    s = applyAd(s);
    expect(s.power).toBe(10 + AD_GAIN);
    expect(s.ads).toBe(1);
    expect(s.flags.hintMaster).toBeUndefined();
    for (let i = 0; i < 4; i += 1) s = applyAd(s);
    expect(s.ads).toBe(5);
    expect(s.flags.hintMaster).toBe(true);
    expect(s.power).toBeLessThanOrEqual(100);
  });

  it("进度按已探索节点计算", () => {
    const s = { ...createState(), visited: ["start", "manual"] };
    expect(progressOf(s, 10)).toBe(20);
    expect(progressOf(s, 2)).toBe(100);
  });
});

describe("结局可达性", () => {
  it("真结局：拿到黑伞并在 00:00 把伞还给他", () => {
    let s = createState();
    s = step(s, "manual");
    s = next(s);
    s = step(s, "inventory");
    s = step(s, "envelope");
    s = step(s, "holdback");
    s = step(s, "oldlog");
    s = step(s, "desk");
    s = step(s, "knock");
    s = step(s, "ask");
    s = step(s, "refuse");
    s = next(s);
    s = solvePuzzle(s, STORY, STORY.locker3, "0427").state;
    s = step(s, "locker3_deep");
    s = step(s, "umbrella_take");
    s = step(s, "door2");
    s = step(s, "give");
    s = step(s, "desk2");
    s = step(s, "final");
    s = step(s, "ending_true");
    expect(s.nodeId).toBe("ending_true");
    expect(s.power).toBeGreaterThan(0);
  });

  it("坏结局：登记第 13 件", () => {
    let s = createState();
    s = step(s, "inventory");
    s = step(s, "envelope");
    s = step(s, "register13");
    s = step(s, "ending_thirteenth");
    expect(STORY[s.nodeId].ending).toBe("thirteenth");
  });

  it("假结局：拿着剧本等林晚", () => {
    let s = createState();
    s = step(s, "inventory");
    s = step(s, "envelope");
    s = step(s, "holdback");
    s = step(s, "desk");
    s = step(s, "knock");
    s = step(s, "refuse");
    s = next(s);
    s = solvePuzzle(s, STORY, STORY.locker3, "0427").state;
    s = step(s, "final");
    s = step(s, "ending_false");
    expect(STORY[s.nodeId].ending).toBe("false");
  });

  it("普通结局：交班", () => {
    let s = createState();
    s = step(s, "inventory");
    s = step(s, "desk");
    s = step(s, "knock");
    s = step(s, "refuse");
    s = next(s);
    s = solvePuzzle(s, STORY, STORY.locker3, "0427").state;
    s = step(s, "final");
    s = step(s, "ending_handover");
    expect(STORY[s.nodeId].ending).toBe("handover");
  });

  it("隐藏结局：看过 5 次广告后接过值班章", () => {
    let s = createState();
    s = step(s, "inventory");
    s = step(s, "desk");
    s = step(s, "knock");
    s = step(s, "refuse");
    s = next(s);
    s = solvePuzzle(s, STORY, STORY.locker3, "0427").state;
    s = step(s, "final");
    for (let i = 0; i < 5; i += 1) s = applyAd(s);
    s = step(s, "ending_sub");
    expect(STORY[s.nodeId].ending).toBe("sub");
  });
});

describe("剧情完整性", () => {
  const nodes = Object.values(STORY);

  it("所有节点 id 与键名一致", () => {
    nodes.forEach((n) => expect(n.id).toBe(Object.keys(STORY).find((k) => STORY[k] === n)));
  });

  it("所有跳转目标都存在", () => {
    const missing: string[] = [];
    nodes.forEach((node) => {
      (node.choices ?? []).forEach((c) => {
        if (!STORY[c.to]) missing.push(`${node.id}->${c.to}`);
      });
      if (node.next && !STORY[node.next]) missing.push(`${node.id}->${node.next}`);
      if (node.puzzle && !STORY[node.puzzle.successTo]) missing.push(`${node.id}->${node.puzzle.successTo}`);
    });
    expect(missing).toEqual([]);
  });

  it("非结局节点都有出口，不会卡死", () => {
    const dead = nodes
      .filter((n) => !n.ending)
      .filter((n) => !(n.choices && n.choices.length) && !n.next && !n.puzzle)
      .map((n) => n.id);
    expect(dead).toEqual([]);
  });

  it("所有节点都能从序章到达", () => {
    const seen = new Set<string>([START_NODE]);
    const queue: StoryNode[] = [STORY[START_NODE]];
    while (queue.length) {
      const node = queue.shift()!;
      const targets: string[] = [];
      (node.choices ?? []).forEach((c) => targets.push(c.to));
      if (node.next) targets.push(node.next);
      if (node.puzzle) targets.push(node.puzzle.successTo);
      targets.forEach((t) => {
        if (!seen.has(t) && STORY[t]) {
          seen.add(t);
          queue.push(STORY[t]);
        }
      });
    }
    // 关机结局由电量归零触发，不在剧情图的边里；失常结局由「碰那滩水」直达
    expect(seen.size).toBe(nodes.length - 1);
    expect(seen.has("ending_off")).toBe(false);
    expect(seen.has("ending_mad")).toBe(true);
  });

  it("打开 3 号柜之后，任何路径都不会再回到密码锁（无死循环）", () => {
    const seen = new Set<string>(["locker3_open"]);
    const queue: StoryNode[] = [STORY.locker3_open];
    while (queue.length) {
      const node = queue.shift()!;
      const targets: string[] = [];
      (node.choices ?? []).forEach((c) => targets.push(c.to));
      if (node.next) targets.push(node.next);
      if (node.puzzle) targets.push(node.puzzle.successTo);
      targets.forEach((t) => {
        if (!seen.has(t) && STORY[t]) {
          seen.add(t);
          queue.push(STORY[t]);
        }
      });
    }
    expect(seen.has("locker3")).toBe(false);
    expect(seen.has("final")).toBe(true);
  });

  it("拿过黑伞后不再显示暗格，核对过规矩后不再显示判断题", () => {
    const deep = STORY.locker3_open.choices!.find((c) => c.to === "locker3_deep")!;
    const quiz = STORY.locker3_open.choices!.find((c) => c.to === "quiz_rule")!;
    const s = createState();
    expect(isChoiceVisible(s, deep)).toBe(true);
    expect(isChoiceVisible(s, quiz)).toBe(true);
    expect(isChoiceVisible({ ...s, flags: { found_umbrella: true } }, deep)).toBe(false);
    expect(isChoiceVisible({ ...s, flags: { know_rule: true } }, quiz)).toBe(false);
  });

  it("23:20 值班台不再通往密码锁，只通往已打开的 3 号柜", () => {
    const targets = (STORY.desk2.choices ?? []).map((c) => c.to);
    expect(targets).not.toContain("locker3");
    expect(targets).toContain("locker3_open");
  });

  it("9 个结局均有对应节点与文案", () => {
    const keys = Object.keys(ENDINGS);
    expect(keys).toHaveLength(9);
    const nodeEndings = nodes.map((n) => n.ending).filter(Boolean) as string[];
    keys.forEach((k) => {
      expect(nodeEndings).toContain(k);
      expect(ENDINGS[k as keyof typeof ENDINGS].text.length).toBeGreaterThan(0);
    });
  });

  it("线索 16 条，且都能在剧情中获得", () => {
    expect(Object.keys(CLUES)).toHaveLength(16);
    const gained = new Set<string>();
    nodes.forEach((n) => {
      (n.enter?.clues ?? []).forEach((c) => gained.add(c));
      (n.puzzle?.successEffects?.clues ?? []).forEach((c) => gained.add(c));
      (n.choices ?? []).forEach((c) => (c.effects?.clues ?? []).forEach((x) => gained.add(x)));
    });
    Object.keys(CLUES).forEach((c) => expect(gained.has(c)).toBe(true));
  });

  it("选项引用的线索与标记都在剧情中有出处", () => {
    const clues = new Set<string>();
    const flags = new Set<string>(["hintMaster"]); // 由广告系统写入
    nodes.forEach((n) => {
      (n.enter?.clues ?? []).forEach((c) => clues.add(c));
      (n.enter?.flags ?? []).forEach((f) => flags.add(f));
      (n.choices ?? []).forEach((c) => {
        (c.effects?.clues ?? []).forEach((x) => clues.add(x));
        (c.effects?.flags ?? []).forEach((x) => flags.add(x));
      });
    });
    const bad: string[] = [];
    nodes.forEach((n) => {
      (n.choices ?? []).forEach((c) => {
        (c.if?.clues ?? []).forEach((x) => clues.has(x) || bad.push(`${n.id}: clue ${x}`));
        (c.if?.flags ?? []).forEach((x) => flags.has(x) || bad.push(`${n.id}: flag ${x}`));
        (c.hideIf?.flags ?? []).forEach((x) => flags.has(x) || bad.push(`${n.id}: hideIf ${x}`));
        (c.onlyIf?.flags ?? []).forEach((x) => flags.has(x) || bad.push(`${n.id}: onlyIf ${x}`));
      });
    });
    expect(bad).toEqual([]);
  });
});

describe("明显分支路线", () => {
  it("林晚线：排好调查卡片 → 叫回林晚 → 拿到黑伞 → 00:00 选择「并肩」结局", () => {
    let s = createState();
    s = step(s, "manual");
    s = next(s);
    s = step(s, "lin_room", UNLOCKED);
    expect(routeOf(s)?.key).toBe("lin");
    expect(s.clues).toContain("casefile");
    expect(s.clues).not.toContain("truth");

    s = step(s, "lin_sort");
    const wrong = solvePuzzle(s, STORY, STORY.lin_sort, "c1|c3|c2|c4|c5");
    expect(wrong.ok).toBe(false);
    expect(wrong.state.power).toBe(s.power - 3);
    s = solvePuzzle(s, STORY, STORY.lin_sort, "c1|c2|c3|c4|c5").state;
    expect(s.nodeId).toBe("lin_truth");
    expect(s.clues).toContain("truth");
    expect(s.flags.lin_done).toBe(true);

    s = step(s, "lin_call");
    expect(s.flags.lin_ally).toBe(true);
    s = next(s);
    expect(s.nodeId).toBe("desk");

    // 回到值班室后照常清点、开门、拿伞
    s = step(s, "inventory");
    s = step(s, "envelope");
    s = step(s, "holdback");
    s = step(s, "desk");
    s = step(s, "knock");
    s = step(s, "refuse");
    s = next(s);
    s = solvePuzzle(s, STORY, STORY.locker3, "0427").state;
    s = step(s, "locker3_deep");
    s = step(s, "umbrella_take");
    s = step(s, "desk2");
    s = step(s, "final");
    s = step(s, "ending_together");
    expect(STORY[s.nodeId].ending).toBe("together");
    expect(s.power).toBeGreaterThan(0);
  });

  it("没把林晚叫回来时，00:00 不会出现「并肩」选项", () => {
    const together = STORY.final.choices!.find((c) => c.to === "ending_together")!;
    const s = { ...createState(), clues: ["umbrella" as const] };
    expect(isChoiceVisible(s, together)).toBe(false);
    expect(isChoiceVisible({ ...s, flags: { lin_ally: true } }, together)).toBe(true);
    expect(isChoiceAvailable({ ...s, flags: { lin_ally: true } }, together)).toBe(true);
  });

  it("雨夜线：跟着陈默走进雨里 → 陪他等 → 同淋结局", () => {
    let s = createState();
    s = step(s, "inventory");
    s = step(s, "envelope");
    s = step(s, "holdback");
    s = step(s, "desk");
    s = step(s, "knock");
    s = step(s, "rain_trail", UNLOCKED);
    expect(routeOf(s)?.key).toBe("rain");
    expect(s.clues).toContain("promise");
    expect(s.flags.rain_route).toBe(true);

    s = step(s, "rain_talk");
    expect(s.flags.rain_talked).toBe(true);
    s = step(s, "rain_stay");
    s = step(s, "ending_rain");
    expect(STORY[s.nodeId].ending).toBe("rain");
  });

  it("雨夜线可以中途回值班室拿伞，重新汇入主线真结局", () => {
    let s = createState();
    s = step(s, "inventory");
    s = step(s, "envelope");
    s = step(s, "holdback");
    s = step(s, "desk");
    s = step(s, "knock");
    s = step(s, "rain_trail", UNLOCKED);
    s = step(s, "back_rain");
    s = step(s, "locker3");
    s = solvePuzzle(s, STORY, STORY.locker3, "0427").state;
    s = step(s, "locker3_deep");
    s = step(s, "umbrella_take");
    s = step(s, "desk2");
    s = step(s, "final");
    s = step(s, "ending_true");
    expect(STORY[s.nodeId].ending).toBe("true");
    // 走回主线后路线标记仍保留雨夜线，玩家知道自己是从哪条分支汇入的
    expect(routeOf(s)?.key).toBe("rain");
  });

  it("分支选项都带「分支」标记并指向对应路线的入口", () => {
    const branches: string[] = [];
    Object.values(STORY).forEach((n) => {
      (n.choices ?? []).forEach((c) => {
        if (c.branch) {
          branches.push(`${n.id}->${c.to}:${c.branch}`);
          expect(STORY[c.to]).toBeTruthy();
        }
      });
    });
    expect(branches).toEqual(
      expect.arrayContaining([
        "desk->lin_room:林晚线",
        "holdback->lin_room:林晚线",
        "knock->rain_trail:雨夜线",
        "figure->rain_trail:雨夜线",
      ]),
    );
  });

  it("两个新分支是特殊分支：未完成任意结局时锁定，完成后解锁", () => {
    const entries = [
      ["desk", "lin_room"],
      ["holdback", "lin_room"],
      ["knock", "rain_trail"],
      ["figure", "rain_trail"],
    ] as const;
    for (const [from, to] of entries) {
      const choice = (STORY[from].choices ?? []).find((c) => c.to === to)!;
      expect(choice.special).toBe(true);
      expect(choice.branch).toBeTruthy();
      expect(choice.if?.anyEnding).toBe(true);
      expect(choice.lockedHint).toContain("完成任意一个结局");
      expect(choice.hint).toBeTruthy();
      // 未解锁时仍可见（能看到锁定原因），但不可选
      expect(isChoiceVisible(createState(), choice)).toBe(true);
      expect(isChoiceAvailable(createState(), choice)).toBe(false);
      expect(isChoiceAvailable(createState(), choice, { anyEnding: false })).toBe(false);
      expect(() => choose(createState(), STORY, choice)).toThrow(/选项不可用/);
      // 完成过任意结局后可选
      expect(isChoiceAvailable(createState(), choice, UNLOCKED)).toBe(true);
      expect(choose(createState(), STORY, choice, UNLOCKED).nodeId).toBe(to);
    }
  });

  it("两个新结局路线上的所有选项都带提示", () => {
    const routeNodes = ["lin_room", "lin_truth", "rain_trail", "rain_talk", "rain_stay", "back_rain"];
    for (const id of routeNodes) {
      const choices = STORY[id].choices ?? [];
      expect(choices.length).toBeGreaterThan(0);
      for (const c of choices) {
        expect(c.hint, `${id} -> ${c.to} 缺少提示`).toBeTruthy();
      }
    }
    const together = (STORY.final.choices ?? []).find((c) => c.to === "ending_together")!;
    expect(together.hint).toContain("并肩");
    const rainEnd = (STORY.rain_stay.choices ?? []).find((c) => c.to === "ending_rain")!;
    expect(rainEnd.hint).toContain("同淋");
  });

  it("routeOf：未分支返回 null，进入主线/林晚线/雨夜线后返回对应路线", () => {
    expect(routeOf(createState())).toBeNull();
    expect(routeOf({ ...createState(), flags: { met_chen: true } })?.key).toBe("watch");
    expect(routeOf({ ...createState(), flags: { lin_route: true } })?.key).toBe("lin");
    expect(routeOf({ ...createState(), flags: { lin_route: true, met_chen: true } })?.key).toBe("lin");
    expect(routeOf({ ...createState(), flags: { rain_route: true, met_chen: true } })?.key).toBe("rain");
  });
});
