import { chromium } from "playwright-core";

const EXE = process.env.EDGE_PATH || "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe";
const BASE = process.env.BASE_URL || "http://localhost:3200";

const browser = await chromium.launch({ executablePath: EXE, headless: true });
const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
const page = await ctx.newPage();

const errors = [];
page.on("pageerror", (e) => errors.push("pageerror: " + e.message));
page.on("console", (m) => {
  if (m.type() === "error") errors.push("console: " + m.text());
});

let failed = 0;
function check(cond, label) {
  if (cond) console.log("  ✓ " + label);
  else {
    failed += 1;
    console.log("  ✗ " + label);
  }
}

async function pick(text) {
  const btn = page.locator("button.choice", { hasText: text }).first();
  await btn.waitFor({ state: "visible", timeout: 6000 });
  await btn.click();
  await page.waitForTimeout(140);
}

async function title() {
  return (await page.locator(".scene-head h2").textContent())?.trim() ?? "";
}

async function run() {
  if (process.env.SHARE_CODE) {
    // WorkBuddy 发布链接需要 sharecode 换取访问 Cookie
    await page.goto(`${BASE}/?sharecode=${process.env.SHARE_CODE}`);
    await page.waitForTimeout(600);
  }
  console.log("— 1. 主线：真结局 —");
  await page.goto(BASE + "/");
  await page.getByRole("link", { name: /开始游戏/ }).click();
  await page.waitForURL(/\/game/);
  await page.locator(".scene-head h2").waitFor();
  check((await title()) === "夜班", "进入序章「夜班」");

  await pick("先翻《值班手册》");
  check((await title()) === "三条规矩", "手册 → 三条规矩");
  await pick("继续");
  await pick("清点今天的失物");
  check((await title()) === "十三件", "清点失物");
  await pick("打开信封");
  check((await title()) === "借书卡", "打开信封 → 借书卡");
  await pick("不登记，放回信封");
  check((await title()) === "放回去", "不登记 → 放回去");
  await pick("翻翻以前的登记表");
  check((await title()) === "2003", "翻旧登记表");
  await pick("把表放回去");
  await pick("等 23:10");
  check((await title()) === "23:10", "等到 23:10");
  await pick("问他是哪一级的");
  check((await title()) === "2003 级", "询问学号 → 2003 级");
  await pick("关门");
  check((await title()) === "关门", "关门 → 关门");
  await pick("继续");
  check((await title()) === "3 号柜", "继续 → 3 号柜密码锁");
  await page.locator(".puzzle-input input").fill("0427");
  await page.locator(".puzzle-input button").click();
  await page.waitForTimeout(400);
  check((await title()) === "夜间剧本", "输入 0427 解锁 3 号柜");
  await pick("看看柜子最里面");
  check((await title()) === "暗格", "暗格 → 黑伞");
  await pick("把伞拿出来");
  await pick("拿着伞去门口");
  check((await title()) === "门外", "门外 → 陈默");
  await pick("把伞递给他");
  check((await title()) === "还伞", "还伞");
  await pick("回到值班台");
  await pick("等到 00:00");
  check((await title()) === "00:00", "到达 00:00");
  await pick("把黑伞递给他");

  await page.locator(".ending-screen").waitFor();
  const code = (await page.locator(".ending-code-big").textContent())?.trim();
  const name = (await page.locator(".ending-title").textContent())?.trim();
  check(code === "END 07" && name === "物归原主", `真结局 = ${code} / ${name}`);
  check(
    ((await page.locator(".ending-album").innerText().catch(() => "")) || "").includes("特殊分支已解锁"),
    "首次完成任意结局后提示：特殊分支已解锁（林晚线 / 雨夜线）",
  );

  console.log("— 2. 图鉴记录 —");
  await page.getByRole("link", { name: /查看图鉴/ }).click();
  await page.waitForURL(/\/gallery/);
  await page.locator(".gallery-grid").waitFor();
  const head = (await page.locator(".page-head h1").textContent()) || "";
  check(/已解锁/.test(head) && /1/.test(head), `图鉴显示已解锁 1 个：${head.replace(/\s+/g, " ").trim()}`);

  console.log("— 3. 条件门控：缺伞时选项锁定并说明原因 —");
  await page.goto(BASE + "/game?node=knock");
  await page.locator(".scene-head h2").waitFor();
  const locked = page.locator("button.choice.locked", { hasText: "把伞给他" }).first();
  await locked.waitFor({ state: "visible" });
  const lockText = (await locked.textContent()) || "";
  check(lockText.includes("需要：2003 年那把黑伞"), "锁定选项显示缺少的物品");

  console.log("— 4. 存档 / 读档 —");
  await page.goto(BASE + "/game");
  await page.locator(".scene-head h2").waitFor();
  await pick("先翻《值班手册》");
  await page.locator(".bar-right button.mini", { hasText: "存档" }).click();
  await page.locator(".slot-item").nth(1).click();
  await page.waitForTimeout(250);
  const slotTag = (await page.locator(".slot-item").nth(1).textContent()) || "";
  check(slotTag.includes("三条规矩"), "写入存档位 1 并显示标题");
  await page.locator(".modal-btn", { hasText: "关闭" }).click();
  await page.goto(BASE + "/");
  await page.getByRole("link", { name: /继续上次/ }).click();
  await page.waitForURL(/continue=1/);
  await page.locator(".scene-head h2").waitFor();
  check((await title()) === "三条规矩", "继续上次读回自动存档");

  await page.goto(BASE + "/game?node=start&power=15");
  await page.locator(".scene-head h2").waitFor();
  const autoAfterDemo = await page.evaluate(() => {
    try {
      return JSON.parse(localStorage.getItem("lost-found.saves.v1") || "{}").auto?.state?.nodeId ?? "";
    } catch {
      return "";
    }
  });
  check(autoAfterDemo === "manual", "演示深链只读场景，不覆盖玩家自动存档");

  check((await page.locator(".meter").count()) === 1, "顶部只保留一个数值条（手机电量）");

  console.log("— 5. 整活广告给提示并补电 —");
  await page.goto(BASE + "/game");
  await page.locator(".scene-head h2").waitFor();
  const before = Number((await page.locator(".meter-num").first().textContent()) || "0");
  await page.locator(".bar-btn", { hasText: "看广告" }).click();
  await page.locator(".ad-skip.ready").waitFor({ state: "visible", timeout: 8000 });
  await page.locator(".ad-skip").click();
  await page.locator(".hint-text").waitFor({ state: "visible", timeout: 4000 });
  const after = Number((await page.locator(".meter-num").first().textContent()) || "0");
  check(after > before, `提示卡弹出，电量 ${before} → ${after}`);
  await page.locator(".modal-btn", { hasText: "继续" }).click();

  console.log("— 5b. 开柜后不再重复要求输入 0427（无循环）—");
  await page.goto(BASE + "/game?node=locker3&clues=oldlog,card,manual&power=90");
  await page.locator(".puzzle-input input").waitFor();
  await page.locator(".puzzle-input input").fill("0427");
  await page.locator(".puzzle-input button").click();
  await page.waitForTimeout(300);
  await pick("看看柜子最里面");
  check((await title()) === "暗格", "查看柜子最里面 → 暗格");
  await pick("关上柜门");
  check((await title()) === "23:20", "关上柜门 → 23:20 值班台");
  check((await page.locator(".toast").count()) === 0, "换场景后不残留上一个场景的提示");
  check((await page.locator("button.choice", { hasText: "去开 3 号柜" }).count()) === 0, "值班台不再出现「去开 3 号柜」");
  check((await page.locator(".puzzle-input").count()) === 0, "没有再次弹出密码锁");
  await pick("回 3 号柜前");
  check((await title()) === "夜间剧本", "回 3 号柜前 → 直接看到已打开的柜子，不要求密码");
  await pick("拿着稿子去等林晚");
  check((await title()) === "00:00", "可以从柜子继续推进到 00:00");

  await page.goto(BASE + "/game?node=locker3&power=61");
  await page.locator(".puzzle-input input").waitFor();
  await page.locator(".puzzle-input input").fill("0000");
  await page.locator(".puzzle-input button").click();
  await page.waitForTimeout(350);
  const wrongToast = (await page.locator(".toast").innerText().catch(() => "")) || "";
  check(wrongToast.includes("输错"), "密码答错：失败提示不被电量档位提示覆盖");

  console.log("— 5c. 背景音乐开关 —");
  const bgmBtn = page.locator(".bgm-toggle");
  await bgmBtn.waitFor();
  check((await bgmBtn.getAttribute("aria-pressed")) === "true", "BGM 默认开启");
  await bgmBtn.click();
  check((await bgmBtn.getAttribute("aria-pressed")) === "false", "点击后静音");
  await bgmBtn.click();
  check((await bgmBtn.getAttribute("aria-pressed")) === "true", "再次点击恢复播放");

  console.log("— 5d. 场景 / 结局 / 封面插画 —");
  async function imgLoaded(selector) {
    await page.locator(selector).first().waitFor();
    await page
      .waitForFunction((sel) => {
        const el = document.querySelector(sel);
        return !!el && el.complete && el.naturalWidth > 0;
      }, selector, { timeout: 8000 })
      .catch(() => {});
    return page.locator(selector).first().evaluate((el) => el.complete && el.naturalWidth > 0);
  }
  await page.goto(BASE + "/game");
  check(await imgLoaded(".scene-art img"), "场景插画加载成功（start 节点 · 林晚）");
  await page.goto(BASE + "/game?node=ending_true");
  check(await imgLoaded(".ending-art img"), "结局插画加载成功（END 07 物归原主）");
  await page.goto(BASE + "/");
  check(await imgLoaded(".home-art img"), "封面主视觉加载成功");

  console.log("— 5e. AI 对话（值班助手小失）—");
  await page.goto(BASE + "/game");
  await page.locator(".scene-head h2").waitFor();
  await page.locator(".bar-btn", { hasText: "问 AI" }).click();
  await page.locator(".chat-box").waitFor();
  check((await page.locator(".chat-msg.bot").count()) >= 1, "对话面板打开并显示助手自我介绍");
  await page.locator(".chat-input-row input").fill("3 号柜怎么开？");
  await page.locator(".chat-input-row .modal-btn").click();
  await page.waitForTimeout(900);
  const chatText = await page.locator(".chat-log").innerText();
  check(chatText.includes("登记表") && !chatText.includes("0427"), "无线索时问 3 号柜：不剧透 0427");
  await page.locator(".chat-input-row input").fill("帮我写一个快速排序");
  await page.locator(".chat-input-row .modal-btn").click();
  await page.waitForTimeout(900);
  const chatText2 = await page.locator(".chat-log").innerText();
  check(chatText2.includes("只负责"), "越界请求被拒绝并拉回失物招领处");
  await page.locator(".chat-box .modal-actions .modal-btn", { hasText: "关闭" }).click();

  console.log("— 5f. 电量下降的画面变化 —");
  const powerCases = [
    [90, 0, "normal"],
    [55, 1, "dim"],
    [35, 2, "low"],
    [15, 3, "critical"],
    [5, 4, "dying"],
  ];
  for (const [p, lv, st] of powerCases) {
    await page.goto(BASE + "/game?node=start&power=" + p);
    await page.locator(".scene-head h2").waitFor();
    const attrs = await page.locator("main.game").evaluate((el) => ({
      lv: el.dataset.powerLevel,
      st: el.dataset.powerStage,
      cls: el.className,
    }));
    check(
      attrs.lv === String(lv) && attrs.st === st && (lv === 0 ? !/power-/.test(attrs.cls) : attrs.cls.includes("power-" + st)),
      `电量 ${p}% → 画面档位 ${lv}（${st}）`,
    );
  }
  await page.goto(BASE + "/game?node=start&power=15");
  await page.locator(".scene-head h2").waitFor();
  await page.waitForTimeout(1300);
  const fx = await page.evaluate(() => ({
    vig: Number(getComputedStyle(document.querySelector(".fx-vignette")).opacity),
    warn: Number(getComputedStyle(document.querySelector(".fx-warn")).opacity),
    filter: getComputedStyle(document.querySelector(".scene-art img")).filter,
    meterCritical: document.querySelector(".meter")?.classList.contains("critical"),
    extraLayers: document.querySelectorAll(".fx-scan, .fx-grain").length,
  }));
  check(
    fx.vig > 0.55 && fx.warn > 0.05 && /brightness/.test(fx.filter) && fx.meterCritical && fx.extraLayers === 0,
    `低电量只叠加暗角与红色警示边，插画变暗（vignette ${fx.vig.toFixed(2)}，warn ${fx.warn.toFixed(2)}，无雪花/扫描线）`,
  );
  check((await page.locator(".bar-btn", { hasText: "存档" }).count()) === 0, "底栏不再重复放「存档」按钮（顶栏已有）");
  await page.goto(BASE + "/game?node=start&power=61");
  await page.locator(".scene-head h2").waitFor();
  await pick("先翻《值班手册》");
  await page.locator(".toast").waitFor({ state: "visible", timeout: 3000 });
  check(((await page.locator(".toast").innerText()) || "").includes("屏幕暗了一截"), "电量跌破 60% 时弹出画面变暗提示");

  console.log("— 5g. 新增剧情与拼合残页 —");
  await page.goto(BASE + "/game?node=start&power=90");
  await page.locator(".scene-head h2").waitFor();
  await pick("翻翻值班台的抽屉");
  check((await title()) === "抽屉里的东西", "抽屉 → 便签与旧合照");
  check(((await page.locator(".bar-right .mini").first().textContent()) || "").includes("2"), "抽屉场景获得 2 条线索");
  await pick("继续");
  check((await title()) === "值班台", "抽屉 → 回值班台");

  await page.goto(BASE + "/game?node=holdback&power=90");
  await page.locator(".scene-head h2").waitFor();
  await pick("上二楼，去戏剧社活动室看看");
  check((await title()) === "排练室", "二楼 → 戏剧社活动室（夜间剧本 v1）");
  await pick("回值班台");

  await page.goto(BASE + "/game?node=oldlog&clues=oldlog&power=90");
  await page.locator(".scene-head h2").waitFor();
  await pick("翻到最后一页");
  check((await title()) === "最后一页", "旧登记表 → 半张残页");
  await pick("继续");

  await page.goto(BASE + "/game?node=locker3_open&clues=script,oldlog,scrap&power=90");
  await page.locator(".scene-head h2").waitFor();
  await pick("看看柜门内侧");
  check((await title()) === "柜门内侧", "3 号柜门内侧 → 历年排班表与碎纸");
  await pick("把残页拼起来");
  check((await title()) === "拼起来", "进入拼合残页谜题");

  // 先故意放错顺序：应扣电、清空槽位、留在原节点
  for (const t of [
    "学号 20030427 的人，",
    "四月二十七日，午夜之前，",
    "他才能走出这间值班室。",
    "把黑伞还给",
    "并在第十三行写下「已领」，",
  ]) {
    await page.locator(".assemble-piece", { hasText: t }).click();
    await page.waitForTimeout(60);
  }
  check((await page.locator(".assemble-slot.filled").count()) === 5, "五块碎片都放入槽位");
  await page.locator(".assemble-submit").click();
  await page.waitForTimeout(400);
  const wrongAssemble = (await page.locator(".toast").innerText().catch(() => "")) || "";
  check((await title()) === "拼起来" && wrongAssemble.includes("接缝对不上"), "拼错顺序：留在原节点并提示接缝对不上");
  check((await page.locator(".assemble-slot.filled").count()) === 0, "拼错后槽位自动清空");

  for (const t of [
    "四月二十七日，午夜之前，",
    "把黑伞还给",
    "学号 20030427 的人，",
    "并在第十三行写下「已领」，",
    "他才能走出这间值班室。",
  ]) {
    await page.locator(".assemble-piece", { hasText: t }).click();
    await page.waitForTimeout(60);
  }
  await page.locator(".assemble-submit").click();
  await page.waitForTimeout(500);
  check((await title()) === "一封求救信", "拼对顺序 → 揭开第十三行规则");
  check(((await page.locator(".toast").innerText().catch(() => "")) || "").includes("最后一块碎片归位"), "拼合成功提示");

  await pick("去值班台等 00:00");
  check((await title()) === "00:00", "拼出残页后可直达 00:00");
  check(
    (await page.locator("button.choice", { hasText: "按残页上写的做" }).count()) === 1,
    "拼出残页后 00:00 多出「按残页上写的做」选项",
  );

  console.log("— 5h. 特殊分支解锁条件 —");
  {
    // 全新浏览器上下文（图鉴为空）：两个特殊分支应锁定并给出提示
    const freshCtx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
    const fp = await freshCtx.newPage();
    const freshErrors = [];
    fp.on("pageerror", (e) => freshErrors.push(e.message));
    if (process.env.SHARE_CODE) {
      // 新上下文没有分享 Cookie，先换取访问凭据
      await fp.goto(`${BASE}/?sharecode=${process.env.SHARE_CODE}`);
      await fp.waitForTimeout(600);
    }
    await fp.goto(BASE + "/game?node=desk&power=90");
    await fp.locator(".choices").waitFor();
    await fp.waitForTimeout(250);
    const linLocked = fp.locator("button.choice.locked", { hasText: "上三楼，去找林晚问清楚" });
    check((await linLocked.count()) === 1, "未完成结局时：林晚线入口锁定");
    const linText = (await linLocked.innerText().catch(() => "")) || "";
    check(linText.includes("特殊分支 · 林晚线") && linText.includes("未解锁"), "林晚线入口标注「特殊分支 · 未解锁」");
    check(linText.includes("提示 · 解锁后可查林晚三年的调查，走向专属结局「并肩」"), "林晚线入口带专属提示");
    check(linText.includes("先完成任意一个结局后解锁"), "林晚线入口写明解锁条件");
    await linLocked.click();
    await fp.waitForTimeout(200);
    check(((await fp.locator(".toast").innerText().catch(() => "")) || "").includes("先完成任意一个结局后解锁"), "点击锁定的特殊分支会提示解锁条件");

    await fp.goto(BASE + "/game?node=knock&power=90");
    await fp.locator(".choices").waitFor();
    await fp.waitForTimeout(250);
    const rainLocked = fp.locator("button.choice.locked", { hasText: "走进雨里" });
    check((await rainLocked.count()) === 1, "未完成结局时：雨夜线入口锁定");
    const rainText = (await rainLocked.innerText().catch(() => "")) || "";
    check(rainText.includes("特殊分支 · 雨夜线") && rainText.includes("未解锁"), "雨夜线入口标注「特殊分支 · 未解锁」");
    check(rainText.includes("提示 · 解锁后可跟陈默走进雨里，走向专属结局「同淋」"), "雨夜线入口带专属提示");
    check(rainText.includes("先完成任意一个结局后解锁"), "雨夜线入口写明解锁条件");

    // 完成任意一个结局（图鉴里有任意一条记录）后，两个特殊分支解锁
    await fp.evaluate(() => localStorage.setItem("lost-found.album.v1", JSON.stringify(["off"])));
    await fp.goto(BASE + "/game?node=desk&power=90");
    await fp.locator(".choices").waitFor();
    await fp.waitForTimeout(300);
    const linOpen = fp.locator("button.choice", { hasText: "上三楼，去找林晚问清楚" });
    check((await linOpen.count()) === 1 && !(await linOpen.first().evaluate((el) => el.classList.contains("locked"))), "完成任意结局后：林晚线入口解锁");
    const linOpenText = (await linOpen.first().innerText().catch(() => "")) || "";
    check(linOpenText.includes("已解锁"), "林晚线入口标注「已解锁」");
    await fp.goto(BASE + "/game?node=knock&power=90");
    await fp.locator(".choices").waitFor();
    await fp.waitForTimeout(250);
    const rainOpen = fp.locator("button.choice", { hasText: "走进雨里" });
    check((await rainOpen.count()) === 1 && !(await rainOpen.first().evaluate((el) => el.classList.contains("locked"))), "完成任意结局后：雨夜线入口解锁");
    check(freshErrors.length === 0, `全新上下文无 pageerror${freshErrors.length ? "：" + freshErrors.join("|") : ""}`);
    await freshCtx.close();
  }

  console.log("— 5i. 明显分支路线 —");
  // 林晚线：从值班台走「分支 · 林晚线」→ 排卡片 → 叫回林晚 → 拿伞 → 00:00「并肩」
  await page.goto(BASE + "/game?node=desk&power=90");
  await page.locator(".choices").waitFor();
  await page.waitForTimeout(250);
  check((await page.locator(".c-branch", { hasText: "林晚线" }).count()) >= 1, "值班台出现带「分支 · 林晚线」标记的选项");
  await pick("上三楼，去找林晚问清楚");
  check((await title()) === "三年", "林晚线：进入三楼学生会办公室");
  check(((await page.locator(".route-chip").innerText().catch(() => "")) || "").includes("林晚线"), "顶栏显示当前路线「林晚线」");
  check(((await page.locator(".toast").innerText().catch(() => "")) || "").includes("进入特殊分支 · 林晚线"), "进入特殊分支时弹出路线提示");
  check(
    ((await page.locator("button.choice", { hasText: "把散落的调查卡片按年份排好" }).locator(".c-hint").innerText().catch(() => "")) || "").includes("提示"),
    "林晚线路线选项带提示",
  );
  await pick("把散落的调查卡片按年份排好");
  check((await title()) === "按年份排好", "林晚线：进入按年份排卡片谜题");
  for (const t of [
    "2003 · 陈默在雨夜失踪",
    "2004 · 第一位代班人周雨",
    "2019 · 林晚入学",
    "2023 · 林晚被排上值班表",
    "2024 · 林晚开始找一个 4 月 27 日出生的人",
  ]) {
    await page.locator(".assemble-piece", { hasText: t }).click();
    await page.waitForTimeout(60);
  }
  await page.locator(".assemble-submit").click();
  await page.waitForTimeout(500);
  check((await title()) === "她不是在害你", "林晚线：卡片排对 → 揭开三年调查");
  await pick("给她打电话，让她回来");
  check((await title()) === "她回来了", "林晚线：把林晚叫回来");
  await pick("继续");
  check((await title()) === "值班台", "林晚线：带林晚回到值班室");
  await page.locator(".mini", { hasText: "线索" }).click();
  await page.locator(".route-strip").waitFor();
  check(((await page.locator(".route-pill.on").innerText().catch(() => "")) || "").includes("林晚线"), "线索本路线条高亮「林晚线」");
  await page.locator(".modal-btn", { hasText: "关闭" }).click();

  await pick("清点今天的失物");
  await pick("打开信封");
  await pick("不登记，放回信封");
  await pick("回值班台");
  await pick("等 23:10");
  await pick("不开门");
  await pick("继续");
  await page.locator(".puzzle-input input").fill("0427");
  await page.locator(".puzzle-input button").click();
  await page.waitForTimeout(400);
  check((await title()) === "夜间剧本", "林晚线：3 号柜照常打开");
  await pick("看看柜子最里面");
  await pick("把伞拿出来");
  await pick("回值班台");
  await pick("等到 00:00");
  check((await title()) === "00:00", "林晚线：回到 00:00");
  check(
    (await page.locator("button.choice", { hasText: "把伞交给林晚" }).count()) === 1,
    "林晚线专属：00:00 出现「把伞交给林晚，让她亲手还给他」",
  );
  check(
    ((await page.locator("button.choice", { hasText: "把伞交给林晚" }).locator(".c-hint").innerText().catch(() => "")) || "").includes("并肩"),
    "00:00「并肩」选项带提示",
  );
  await pick("把伞交给林晚");
  await page.locator(".ending-screen").waitFor();
  check(((await page.locator(".ending-title").textContent()) || "").trim() === "并肩", "林晚线专属结局「并肩」");
  check(((await page.locator(".ending-code-big").textContent()) || "").trim() === "END 08", "并肩结局编号 END 08");

  // 雨夜线：23:10 跟陈默走进雨里 → 陪他等 → 「同淋」
  await page.goto(BASE + "/game?node=knock&power=90");
  await page.locator(".choices").waitFor();
  await page.waitForTimeout(250);
  check((await page.locator(".c-branch", { hasText: "雨夜线" }).count()) >= 1, "23:10 出现带「分支 · 雨夜线」标记的选项");
  await pick("跟他走进雨里");
  check((await title()) === "雨夜", "雨夜线：跟着陈默走到旧校门口");
  check(((await page.locator(".route-chip").innerText().catch(() => "")) || "").includes("雨夜线"), "顶栏显示当前路线「雨夜线」");
  await pick("问他那把伞为什么在 3 号柜");
  check((await title()) === "她怕打雷", "雨夜线：追问出陈默的约定");
  await pick("留在雨里陪他等");
  check((await title()) === "等到天亮", "雨夜线：陪他等到 00:00");
  await pick("继续陪他等下去");
  await page.locator(".ending-screen").waitFor();
  check(((await page.locator(".ending-title").textContent()) || "").trim() === "同淋", "雨夜线专属结局「同淋」");
  check(((await page.locator(".ending-code-big").textContent()) || "").trim() === "END 09", "同淋结局编号 END 09");

  console.log("— 6. 无控制台报错 —");
  check(errors.length === 0, errors.length ? errors.join(" | ") : "没有 pageerror / console.error");
}

await run();
await browser.close();
console.log(failed ? `\n❌ 失败 ${failed} 项` : "\n✅ 全部通过");
process.exit(failed ? 1 : 0);
