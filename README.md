# 失物招领处 · 夜班

> LOST & FOUND
> 今晚，你捡到了明天的东西。

一款校园怪谈分支解谜游戏。Next.js 16 + React 19 + TypeScript + Vitest，纯前端、无后端、无数据库，本地运行。

---

## 一、这是什么

20:00，你替学姐林晚值夜班。桌上摊着一本《值班手册》，旁边是一摞今天没人领走的失物。柜子最里面压着一个没有编号的信封——里面是一张借书卡：照片是你，姓名是你，学号也是你的，只有办卡日期写着**明天**。

| 项目 | 数量 |
| --- | --- |
| 剧情节点 | 36 |
| 结局 | 7（TRUE × 1 / HIDDEN × 1 / NORMAL × 1 / FALSE × 1 / BAD × 3） |
| 线索 | 6 |
| 谜题 | 2（密码锁 1 + 判断 1） |
| 单周目时长 | 约 15 分钟 |

## 二、这个项目融合了什么

小组两位成员的方案各取长处，重新写了一个全新的故事，所有数据、界面、测试均为新写：

| 来源 | 取过来的优点 | 在本项目中的落点 |
| --- | --- | --- |
| 《闭馆之后》 | 多层反转的叙事、9→7 个结局与结局图鉴、多层条件门控 | 三层反转、7 个结局、图鉴页 |
| 《闭馆之后》 | 「看广告」整活提示（假广告 + 直接给提示 + 补数值） | 底栏「看广告 · 获取提示」 |
| 《闭馆之后》 | 第四面墙的「回到上一步」、自动存档 + 3 手动存档位 + 进度码 | 底栏回退 / 存档面板 / 进度码 |
| 《第十三层》 | 不可选选项**明确说明缺什么** | 每个锁定选项下方显示 `🔒 需要：……` |
| 《第十三层》 | 线索 → 密码 → 结局的因果链 | 4 条线索指向同一串数字 0427；线索同时参与选项门控 |
| 《第十三层》 | Next.js + React + TypeScript + Vitest 工程化、纯函数引擎 | 本项目的技术栈与 `lib/engine.ts` |
| 《第十三层》 | 演示深链（`?node=...`） | `/game?node=locker3&clues=oldlog` 直接跳到任意节点 |

## 三、玩法与机制

- **单数值：手机电量**：每走一步 −1；做「看起来就有问题」的事会额外掉一大截电（撕登记表 −10、登记第 13 件 −10、在走廊盯着人影走过去 −10、去门口 −6、拍照发给林晚 −8、给林晚发消息 −5、谜题答错 −6）。电量归零 → END 03 关机，可以用看广告补电。
- **条件门控**：选项分三种状态——可选、锁定（灰色虚线框 + `🔒 需要：2003 年那把黑伞`）、隐藏（满足条件才出现，例如看过 5 次广告后的隐藏结局）。
- **线索本**：6 条线索随剧情自动记录，右上角「线索」随时翻。
- **谜题**：3 号柜四位密码锁（答案由 2003 年登记表、值班表上的日期与你的学号共同指向）；「第四条规矩」判断题。
- **提示系统（整活）**：底栏「看广告 · 获取提示」。点开是一段 3 秒的假广告（老陈泡面、失物招领处招夜班、会员卡余额不足……），倒计时结束后**直接给提示**并补 6% 电量。「会员免广告」会提示余额不足 ¥0.00。
- **隐藏结局**：连续看 5 次广告后，最终选择会多出一项「接过值班章」→ END 06 代班。
- **回退（第四面墙）**：随时「回到上一步」。退回 3 次，NPC 会问「你刚才，是不是往回退了一步？」；退回 6 次，他会说「别试了。我记得你每一次。」
- **存档系统**：自动存档（每步覆盖，走到结局清空）+ 3 个手动存档位（二次确认覆盖、可单独删除）+ **进度码**（base64 导出/导入图鉴与存档，跨浏览器/跨地址带走进度）。

### 七个结局

| 编号 | 名称 | 类型 | 触发条件 |
| --- | --- | --- | --- |
| END 01 | 交班 | NORMAL | 00:00 把借书卡放回信封，等林晚来交接 |
| END 02 | 第十三件 | BAD | 在登记表第 13 行写下自己的名字 |
| END 03 | 关机 | BAD | 手机电量耗尽 |
| END 04 | 迎新 | FALSE | 拿着剧本等林晚（需要先拿到剧本） |
| END 05 | 失常 | BAD | 在走廊蹲下去碰那滩水 |
| END 06 | 代班 | HIDDEN | 看过 5 次广告后，最终选择「接过值班章」 |
| END 07 | 物归原主 | TRUE | 拿到黑伞，00:00 把伞还给他 |

## 四、技术栈与架构

- **Next.js 16**（App Router，全部路由静态预渲染）+ **React 19** + **TypeScript 5**（strict）
- **Vitest 5** 单元测试；**playwright-core** 端到端脚本（复用本机 Edge）
- 存储：`localStorage`，无后端、无网络依赖

```
lost-and-found/
├── app/
│   ├── page.tsx           # 封面（统计、继续上次、图鉴入口）
│   ├── game/page.tsx      # 游戏主界面（状态、谜题、选项、存档、假广告、结局）
│   ├── gallery/page.tsx   # 结局图鉴
│   ├── layout.tsx
│   └── globals.css
├── lib/
│   ├── types.ts           # 节点 / 选项 / 谜题 / 状态类型
│   ├── story.ts           # 剧情数据：CLUES / ENDINGS / STORY（纯数据）
│   ├── engine.ts          # 纯函数引擎：效果、条件、谜题、失败判定、广告
│   └── save.ts            # 存档槽、图鉴并集、进度码
├── tests/engine.test.ts   # 36 个单元测试
├── scripts/e2e.mjs        # 端到端测试（需先启动服务）
└── docs/                  # 预览截图
```

**架构要点**：剧情与引擎完全分离。`story.ts` 只是一张节点表，引擎按 `choices / next / puzzle / ending` 四种出口解释它；所有状态变化都是纯函数，可以脱离页面单独测试。

### 数据设计

- **剧情节点表**：正文、选项（含 `if` 条件 / `lockedHint` 锁定原因 / `hideIf` 隐藏 / `onlyIf` 仅条件满足时出现）、谜题、进入效果、结局标记。
- **游戏状态对象**：只记录 `nodeId / clues / flags / power / visited / ads / undoCount`。读档只需保存状态对象，新增剧情不影响旧存档。
- **交叉验证**：`tests/engine.test.ts` 会检查所有跳转目标存在、非结局节点都有出口、全部节点可达、选项引用的线索与标记都有出处，并检查打开 3 号柜后任何路径都不会再回到密码锁（无死循环）。

## 五、运行

```bash
npm install          # 首次安装依赖
npm run dev          # 开发模式 http://localhost:3200
npm run build        # 生产构建（检查 TypeScript）
npm run start        # 跑生产包 http://localhost:3200
```

### 测试

```bash
npm run test         # Vitest：36 个单元测试
npm run start        # 另开一个终端启动服务
npm run e2e          # 端到端：走完真结局、图鉴、门控、存档、广告
```

`e2e` 默认用本机 Microsoft Edge（`C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe`），可用环境变量 `EDGE_PATH` 覆盖。

### 演示深链

```text
/game?node=locker3&clues=oldlog,card,manual&power=80
/game?node=knock
/game?node=final
/game?node=ending_true
```

`node` 指定节点，`clues`（逗号分隔）、`power` 可选，用于答辩现场直接跳到某个场景。

## 六、截图

| | |
| --- | --- |
| ![封面](docs/preview-cover.png) | ![游戏](docs/preview-game.png) |
| ![锁定选项](docs/preview-locked.png) | ![密码锁](docs/preview-puzzle.png) |
| ![整活广告](docs/preview-ad.png) | ![提示卡](docs/preview-hint.png) |
| ![存档](docs/preview-save.png) | ![结局](docs/preview-ending.png) |
| ![图鉴](docs/preview-gallery.png) | ![移动端](docs/preview-mobile.png) |

## 七、一些说明

- 结局图鉴只做并集，永不覆盖；旧数据在 `localStorage`，清浏览器缓存会丢，重要进度请用「进度码」备份。
- 当前环境不允许写 `localStorage` 时静默退回内存，本局照常可玩。
- 进度码键名：`lost-found.saves.v1` / `lost-found.album.v1` / `lost-found.albumMeta.v1`。
