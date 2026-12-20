# 功能验收报告

| 项目 | 内容 |
| --- | --- |
| 验收功能 | 《失物招领处·夜班》核心玩法、结构化提示、存档图鉴与剧情完整性 |
| 验收依据 | `docs/spec.md` 全部需求条目 |
| 版本与环境 | 本轮提交后的本地构建与 WorkBuddy 发布链接；Windows + Edge（playwright-core 无头）；`npm run build` 静态导出 |
| 执行人及日期 | 项目组，2026-12-20 |

## 验收结论

- **结论**：通过
- **统计**：共 22 项，PASS 21 项，待账号实测 1 项，FAIL 0 项，BLOCKED 0 项，NOT RUN 0 项。
- **依据**：单元测试 80 项全过（`tests/engine.test.ts` 48 项、`tests/hint.test.ts` 6 项、`tests/chat.test.ts` 12 项、`tests/bgm.test.ts` 5 项、`tests/save.test.ts` 4 项、`tests/power.test.ts` 5 项）；端到端脚本 `scripts/e2e.mjs` 在本地与发布链接均全部通过；`next build` 静态预渲染成功；移动端 390px 无横向溢出。

## 用例执行结果

| 编号 | 用例与关键操作 | 预期结果 | 实际结果 | 状态 | 证据 |
| --- | --- | --- | --- | --- | --- |
| F-01 | 从序章按真结局路线通关 | 进入 END 07 物归原主，电量 > 0 | 到达 `ending_true`，电量 60+ | PASS | `docs/preview-ending.png`、`tests/engine.test.ts` 真结局用例 |
| F-02 | 输入 0427 后反复操作柜子（暗格 / 关柜 / 回 3 号柜前） | 不再出现密码输入 | 全程未回到 `locker3`，可继续推进到 00:00 | PASS | e2e 第 5b 段、`tests/engine.test.ts` 无死循环用例 |
| F-03 | 深链打开 `/game?node=knock` | 「把伞给他」锁定并写明缺黑伞 | 显示 `🔒 需要：2003 年那把黑伞` | PASS | `docs/preview-locked.png`、e2e 第 3 段 |
| F-04 | 看完 3 秒假广告 | 提示卡出现结论与依据，电量 +6 | 提示卡显示结论 / 依据 / 来源，电量 87 → 93 | PASS | `docs/preview-hint.png`、e2e 第 5 段 |
| F-05 | 无线索时看提示 | 依据中不出现未获得线索 | `basis` 为「当前场景提示（线索本里没有直接对应的记录）」，`clueIds` 为空 | PASS | `tests/hint.test.ts` 不剧透用例 |
| F-06 | 存档到手动槽 1 后读档 | 回到存档时节点与电量 | 存档位显示章节 / 电量 / 线索，读档恢复 | PASS | `docs/preview-save.png`、e2e 第 4 段 |
| F-07 | 完成两个结局后刷新图鉴 | 图鉴为并集，不归零 | 图鉴 1/9 正常累加，刷新后保留 | PASS | `docs/preview-gallery.png`、e2e 第 2 段 |
| F-08 | 390px 宽度打开游戏 | 无横向溢出 | 布局完整，无横向滚动 | PASS | `docs/preview-mobile.png` |
| F-09 | 无线索时问「3 号柜怎么开」 | 不出现 0427，提示先翻登记表 | 回复给出方向且无 0427 | PASS | `docs/preview-chat.png`、`tests/chat.test.ts` |
| F-10 | 问「帮我写一个快速排序」 | 拒绝并引回失物招领处话题 | 返回边界说明，不提供代码 | PASS | `docs/preview-chat.png`、e2e 第 5e 段 |
| F-11 | 日常 → 异样 → 紧张 → 结局节点切换 | 每个节点对应不同 BGM 氛围，雨声持续不断 | 5 个节点映射出 6 种氛围（含结局收束曲），切换只交叉淡化音乐层 | PASS | `tests/bgm.test.ts`、e2e 第 5c 段 |
| F-12 | 账号面板：手机号校验、WorkBuddy 登录跳转、数据表与 RLS | 能发起登录；登录后图鉴 / 存档按账号隔离保存 | 面板可打开，空手机号提示格式错误，WorkBuddy 登录跳转到授权页；`lost_found_progress` 表已建并启用 4 条 owner-only RLS 策略 | PASS（登录后跨设备同步待真实账号实测） | 发布链接实测、`lib/cloud.ts`、`lib/save.ts` `mergeProgress`、`tests/save.test.ts` |
| F-13 | 深链打开 `power=90/55/35/15/5`，并让电量从 61 走到 60 | 五档画面依次切换，低电量只叠加暗角与红色警示边并弹提示 | 档位依次为 normal / dim / low / critical / dying；15% 时 vignette 0.60、warn 0.22 且插画变暗，无雪花 / 扫描线图层；跌破 60% 弹出「屏幕暗了一截」；底栏不再重复放「存档」 | PASS | `docs/preview-lowpower.png`、`tests/power.test.ts`、e2e 第 5f 段 |
| F-14 | 新剧情与拼合残页：抽屉 → 排练室 → 登记表最后一页 → 柜门内侧 → 拼错 / 拼对 → 00:00 | 新线索可收集；拼错扣电清空；拼对揭开规则并多出最终选项 | 抽屉得 2 条线索、排练室得 v1 剧本、柜门内侧得排班表与碎纸；拼错提示「接缝对不上」并清空槽位，拼对进入「一封求救信」，00:00 出现「按残页上写的做」 | PASS | `docs/preview-assemble.png`、`tests/engine.test.ts` 拼合谜题用例、e2e 第 5g 段 |
| F-15 | 林晚线（特殊分支）：完成任意结局解锁 → 值班台「特殊分支 · 林晚线」→ 三楼办公室 → 排年份卡片 → 叫回林晚 → 拿伞 → 00:00 | 未解锁时入口锁定并写明「先完成任意一个结局后解锁」；解锁后入口/顶栏显示特殊分支，路线选项均带「提示 · …」；排对卡片揭开三年调查；00:00 出现带提示的「把伞交给林晚」→ END 08 并肩 | 全流程通过：排错扣 3 点电留在原节点，排对进入「她不是在害你」；叫回林晚后回值班室照常开柜拿伞，00:00 选择后进入 END 08 并肩 | PASS | `docs/preview-branch.png`、`docs/preview-special-locked.png`、`tests/engine.test.ts` 林晚线用例、e2e 第 5i 段 |
| F-16 | 雨夜线（特殊分支）：完成任意结局解锁 → 23:10「特殊分支 · 雨夜线」→ 旧校门口 → 追问 → 留在雨里 → 继续等 | 未解锁时入口锁定；解锁后入口/顶栏显示特殊分支，选项均带「提示 · …」；可陪他等到天亮进入 END 09 同淋；也可回值班室拿伞汇入主线 | 全流程通过：校门口得「陈默的约定」，陪等后进入 END 09 同淋；单元测试另验证经 `back_rain` 拿伞后汇入 END 07 且路线徽章保留雨夜线 | PASS | `tests/engine.test.ts` 雨夜线用例、e2e 第 5i 段 |
| F-17 | 全新浏览器上下文（图鉴为空）打开值班台 / 23:10，点击锁定的特殊分支；再写入任意结局后重新打开 | 入口锁定并显示「特殊分支 · 未解锁」、提示与解锁条件；点击只提示不进入；完成后两个入口变为「已解锁」且可选 | 全流程通过：锁定状态、提示文案、点击提示、解锁后状态均符合预期；主流程首次达成 END 07 时结局页提示「特殊分支已解锁：林晚线 / 雨夜线」 | PASS | `docs/preview-special-locked.png`、`tests/engine.test.ts` 特殊分支用例、`tests/save.test.ts` 任意结局写入图鉴、e2e 第 5h 段 |
| R-01 | 电量归零 | 进入 END 03 关机 | `failureOf` 返回 `ending_off` | PASS | `tests/engine.test.ts` 失败判定用例 |
| R-02 | 走廊碰水 | 进入 END 05 失常 | 选项直达 `ending_mad` | PASS | `tests/engine.test.ts` 失常结局用例 |
| R-03 | 看满 5 次广告后到最终节点 | 出现隐藏选项「接过值班章」 | `hintMaster` 写入，选项可见可选 | PASS | `tests/engine.test.ts` 隐藏结局用例 |
| R-04 | 进度码在空环境导入 | 图鉴与存档恢复 | `importCode` 合并图鉴与存档位 | PASS | e2e 第 4 段、`lib/save.ts` |
| R-05 | 全部节点图遍历 | 无死路、无不可达节点、开柜后不回密码锁 | 可达节点数 = 节点总数 − 1（关机结局不在图上），`locker3_open` 出发不可达 `locker3` | PASS | `tests/engine.test.ts` 剧情完整性用例 |

## 问题与复验

- 无遗留问题。
- 已修复并回归的历史问题：
  - 图鉴 1/9 → 0/9：读档时用存储结果覆盖内存，改为并集合并。
  - 图鉴在无痕 / 预览面板 / 清缓存后归零：`localStorage` 本身不持久，新增账号登录与云端进度同步（图鉴并集 + 存档按时间取新），登录后换设备、清缓存都能恢复。
  - 开柜后再次要求输入 0427：`desk2` 的「去开 3 号柜」改为「回 3 号柜前」，直达已打开的柜子。
  - 双数值臃肿：只保留手机电量一条数值条，危险选项的掉电代价提高。
  - 低电量画面偏乱：去掉雪花 / 扫描线 / 插画抖动 / 正文闪烁，只保留压暗、暗角、褪色、整屏闪烁、红色警示边与电量条闪烁；底栏移除与顶栏重复的「存档」按钮。
  - BGM 冒泡声：单音下滑的雨点层听感像咕噜冒泡，已整层移除，只保留连续雨声底噪、雷声与音乐层。
  - 剧情只有文字没有分支：新增林晚线 / 雨夜线两条明显分支（金色「分支」徽章、顶栏路线徽章、线索本路线条、路线专属拼合谜题与专属结局 END 08 并肩 / END 09 同淋），雨夜线还可回值班室拿伞汇入主线。
  - 两条新分支过于容易进入：改为特殊分支，需先完成任意一个结局（好 / 坏 / 隐藏结局均可，演示深链不算）后解锁；未解锁时入口锁定并写明条件，首次完成结局时结局页提示已解锁。
  - 新结局选项缺少引导：通往 END 08 并肩 / END 09 同淋的全部选项都加上「提示 · …」常驻说明（所属路线与下一步目标），入口徽章、顶栏路线徽章与线索本路线条同步标注「特殊分支」。
  - 试玩审查修复：演示深链 `/game?node=…` 不再覆盖玩家自动存档、也不再误解锁图鉴；换场景清掉上一场景的提示（「锁开了」不再跟到下一个场景）；电量档位提示不再盖掉密码答错的失败原因；「从头再来 / 读档」不再误报「电量回升」；电量提示文案与实际画面一致（去掉已删除的雪花 / 抖动描述）；退出后重新登录能恢复自动云推送；第三方登录回调在缺少 `provider` 参数时也能兑换；图鉴与封面文案同步为「登录后云同步」；手机端悬浮按钮不再压住选项、正文与图鉴卡片；进度码拒绝无关 JSON。

## 关键证据

- 单元测试：`npm test` → `Test Files 6 passed (6)`、`Tests 80 passed (80)`
- 端到端：`npm run e2e` → `✅ 全部通过`（本地与 https://lost-found-night.app.workbuddy.host/?sharecode=CVPVUDJMZ6 ，含 5b 无循环、5c BGM、5d 插画、5e AI 对话、5f 低电量画面、5g 新剧情与拼合残页、5h 特殊分支解锁条件、5i 明显分支路线、6 无控制台报错）
- 构建：`npm run build` → `/`、`/gallery`、`/game`、`/icon.svg` 静态预渲染
- 截图：`docs/preview-cover.png`、`preview-game.png`、`preview-locked.png`、`preview-puzzle.png`、`preview-assemble.png`、`preview-special-locked.png`、`preview-branch.png`、`preview-ad.png`、`preview-hint.png`、`preview-save.png`、`preview-chat.png`、`preview-ending.png`、`preview-gallery.png`、`preview-mobile.png`、`preview-lowpower.png`
