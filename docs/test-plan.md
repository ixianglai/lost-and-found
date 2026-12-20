# 失物招领处·夜班 测试计划

- 版本：v1.0（2026-12-20）
- 依据：`docs/spec.md`、`lib/story.ts`、`lib/engine.ts`、`lib/hint.ts`、`lib/save.ts`、`app/**`
- 范围：开局与电量、选项门控、线索、谜题、提示系统、存档与图鉴、剧情完整性与无循环、演示深链、移动端布局、BGM 雨夜氛围与事件切换、低电量画面变化、账号与云同步
- 约束：只改游戏代码与测试，不改课程原始资料

---

## 1. 需求与实现位置

| 需求（spec） | 实现位置 | 测试手段 |
| --- | --- | --- |
| 开局状态、每步耗电、电量夹在 0–100 | `lib/engine.ts`：`createState`、`enterNode`、`applyEffects`、`clamp` | 单元测试 |
| 电量归零进入关机结局 | `lib/engine.ts`：`failureOf`；`app/game/page.tsx` 失败判定 | 单元测试 |
| 电量分档与画面变化 | `lib/power.ts`：`powerState`、`powerLevel`、`powerClass`、`powerNote`；`app/game/page.tsx`、`app/globals.css` 低电量图层 | 单元测试 + 端到端 + 截图 |
| 选项门控（if / hideIf / onlyIf） | `lib/engine.ts`：`meetsCondition`、`isChoiceAvailable`、`isChoiceVisible`；`lib/story.ts` 各节点 `choices` | 单元测试 + 端到端 |
| 锁定选项展示原因 | `app/game/page.tsx`：选项渲染 `lockedHint` | 端到端 |
| 线索去重与 16 条线索可获得 | `lib/engine.ts`：`applyEffects`；`lib/story.ts`：`CLUES` | 单元测试 |
| 谜题判定与答错扣电（密码 / 判断 / 拼合 / 排年份卡片） | `lib/engine.ts`：`solvePuzzle`；`lib/story.ts`：`locker3`、`quiz_rule`、`assemble_rule`、`lin_sort`；`app/game/page.tsx` 拼合交互 | 单元测试 + 端到端 |
| 明显分支路线（入口徽章 / 路线徽章 / 专属结局 / 汇入主线） | `lib/route.ts`：`routeOf`、`ROUTE_LIST`；`lib/story.ts`：`lin_room`、`lin_sort`、`lin_truth`、`lin_call`、`rain_trail`、`rain_talk`、`rain_stay`、`back_rain` 及 `branch` 选项；`app/game/page.tsx` 徽章与路线条 | 单元测试 + 端到端 + 截图 |
| 特殊分支解锁（完成任意一个结局后解锁）与选项提示 | `lib/engine.ts`：`meetsCondition` / `isChoiceAvailable` / `choose` 的 `anyEnding` 上下文；`lib/story.ts`：`if.anyEnding`、`special`、`hint`、`lockedHint`；`app/game/page.tsx` 图鉴读取、解锁提示、选项提示渲染 | 单元测试 + 端到端 + 截图 |
| 结构化提示（结论 + 依据、不剧透） | `lib/hint.ts`：`buildHint`、`retrieveClues`；`app/game/page.tsx` 提示卡 | 单元测试 + 端到端 |
| 值班助手对话（不剧透、越界拒绝、闲聊与线索检索） | `lib/chat.ts`：`chatReply`、`retrieveKnown`、`suggestFollowUps`；`components/chat-panel.tsx` | 单元测试 + 端到端 |
| BGM 雨夜氛围与事件切换 | `lib/bgm.ts`：`moodForNode`、`setBgmMood`、雨声 / 雷声 / 各氛围音乐层；`app/game/page.tsx` | 单元测试 + 端到端 |
| 账号登录与云端进度同步 | `lib/cloud.ts`、`components/account-button.tsx`、`lib/save.ts`：`snapshotProgress`、`mergeProgress` | 单元测试（合并逻辑）+ 线上验证 |
| 广告补电与 5 次解锁隐藏标记 | `lib/engine.ts`：`applyAd`；`app/game/page.tsx`：`finishAd` | 单元测试 + 端到端 |
| 自动存档、手动槽覆盖确认 | `lib/save.ts`：`readSaves`、`writeSlot`、`dropSlot`；`app/game/page.tsx` 存档弹窗 | 端到端 |
| 图鉴并集、进度码导入导出 | `lib/save.ts`：`readAlbum`、`unlockEnding`、`exportCode`、`importCode` | 端到端 |
| 剧情完整性、无死路、无循环 | `lib/story.ts` 全量节点 | 单元测试（图遍历） |
| 演示深链 | `app/game/page.tsx`：`useSearchParams` 初始化 | 端到端 + 手工 |
| 移动端无溢出 | `app/globals.css` 响应式规则 | 端到端 + 截图 |

---

## 2. 测试对象

### 2.1 纯逻辑层（单元测试，Vitest）

- `lib/engine.ts`：状态创建、效果叠加、条件判断、节点进入、选项选择、谜题求解、失败判定、广告、进度
- `lib/hint.ts`：线索检索、结构化提示、不剧透约束
- `lib/chat.ts`：值班助手规则对话、边界拒绝、不剧透、闲聊与已获得线索检索
- `lib/bgm.ts`：节点 / 结局到氛围的映射、氛围切换状态
- `lib/save.ts`：进度快照与合并（图鉴并集、存档按时间取新）
- `lib/story.ts`：节点完整性、可达性、线索与标记出处

### 2.2 页面与交互层（端到端，playwright-core + 本机 Edge）

- `app/page.tsx`：封面与入口
- `app/game/page.tsx`：剧情推进、锁定选项、谜题、假广告与提示、存档读档、结局与图鉴
- `app/gallery/page.tsx`：结局图鉴
- 移动端 390×844 视口

---

## 3. 测试策略

| 层级 | 工具 | 覆盖内容 | 通过标准 |
| --- | --- | --- | --- |
| 类型检查 | `npx tsc --noEmit` | 全项目 strict 类型 | 0 错误 |
| 单元测试 | `npm test`（Vitest） | 引擎、提示、对话、BGM、电量画面、剧情完整性、拼合谜题、分支路线、特殊分支解锁与提示 | 80 个用例全过 |
| 端到端 | `npm run e2e` | 真结局、图鉴、锁定原因、存档、广告提示、无循环、BGM 开关、插画、AI 对话、低电量画面、新剧情与拼合残页、特殊分支解锁与提示、明显分支路线、无控制台报错 | 全部步骤通过（本地与发布链接） |
| 构建 | `npm run build` | 静态导出 4 个路由 | 构建成功 |
| 人工验收 | 浏览器 / 手机 | 视觉、文案、移动端 | 无溢出、无错位 |

---

## 4. 关键用例设计

### 4.1 功能验收用例（F）

| 编号 | 用例 | 预期 |
| --- | --- | --- |
| F-01 | 从序章按真结局路线通关 | 进入 END 07，电量 > 0，图鉴 1/9 |
| F-02 | 输入 0427 后反复操作柜子 | 不再出现密码输入 |
| F-03 | 深链打开 `knock` 节点 | 「把伞给他」显示锁定原因 |
| F-04 | 看完假广告 | 提示卡出现结论与依据，电量 +6 |
| F-05 | 无线索时看提示 | 依据中无任何未获得线索 |
| F-06 | 存档到手动槽 1 后读档 | 回到存档时节点与电量 |
| F-07 | 完成两个结局后刷新图鉴 | 图鉴为并集，不归零 |
| F-08 | 390px 宽度打开游戏 | 无横向滚动条 |
| F-09 | 无线索时问「3 号柜怎么开」 | 回复给方向，不出现 0427 |
| F-10 | 问「帮我写一个快速排序」 | 拒绝并引回失物招领处话题 |
| F-11 | 依次进入日常 / 异样 / 紧张 / 结局节点 | 氛围依次为 calm / unease / tense / ending_warm 等，BGM 不中断地交叉淡化 |
| F-12 | 登录账号后清空本地存储再打开图鉴 | 云端进度合并回本地，图鉴与存档恢复；退出登录后本地仍保留 |
| F-13 | 深链打开 `power=90/55/35/15/5`，并让电量从 61 走到 60 | 画面档位依次为 normal / dim / low / critical / dying，暗角与红边随档位加重且无噪点层；跌破 60% 弹出变暗提示；底栏不重复放存档 |
| F-14 | 林晚线：先完成任意结局解锁 → 值班台特殊分支 → 三楼办公室 → 排年份卡片 → 叫回林晚 → 拿伞 → 00:00 | 未解锁时入口锁定并提示解锁条件；解锁后入口与顶栏显示「特殊分支 · 林晚线」，选项均带「提示 · …」，排对卡片得三年调查，00:00 多出带提示的「把伞交给林晚」→ END 08 并肩 |
| F-15 | 雨夜线：先完成任意结局解锁 → 23:10 特殊分支 → 校门口 → 追问 → 留在雨里 → 继续等 | 未解锁时入口锁定并提示解锁条件；解锁后入口与顶栏显示「特殊分支 · 雨夜线」，选项均带「提示 · …」，进入 END 09 同淋；另可回值班室拿伞汇入主线 |
| F-16 | 全新浏览器（图鉴为空）打开值班台与 23:10，再完成任意一个结局后重新打开 | 两个特殊分支入口锁定并显示「特殊分支 · 未解锁」与解锁条件；完成后变为「已解锁」且可进入；结局页首次提示特殊分支已解锁 |

### 4.2 回归用例（R）

| 编号 | 用例 | 预期 |
| --- | --- | --- |
| R-01 | 电量归零 | 进入 END 03 关机 |
| R-02 | 走廊碰水 | 进入 END 05 失常 |
| R-03 | 看满 5 次广告后到最终节点 | 出现隐藏选项「接过值班章」 |
| R-04 | 导出的进度码在空环境导入 | 图鉴与存档恢复 |
| R-05 | 全部节点图遍历 | 无死路、无不可达节点、开柜后不回密码锁 |

---

## 5. 进入与退出准则

- **进入**：`npm test` 与 `npx tsc --noEmit` 通过后，才执行端到端与构建。
- **退出**：单元测试、端到端、构建、移动端检查全部通过，且验收报告结论为「通过」。
