import type { ClueId, EndingKey, StoryNode } from "./types";

export const START_NODE = "start";

export const CLUES: Record<ClueId, { title: string; body: string }> = {
  manual: {
    title: "《值班手册》",
    body: "一、每件失物都要登记，登记后放入对应柜号。\n二、23:30 以后，不要打开 3 号柜。\n三、有人来领东西，必须报出学号，核对无误才能给。\n第三条下面有一行铅笔字：「他每年都来。」",
  },
  card: {
    title: "借书卡",
    body: "照片是你，姓名是你，学号也是你的。\n只有办卡日期不对：明天。\n背面有一行手写字：「第 13 件。」",
  },
  oldlog: {
    title: "2003 年登记表",
    body: "第 13 行：学号 20030427，失物：一把黑伞。\n备注：「失主未领，保管至今。」",
  },
  script: {
    title: "《失物招领处 · 夜间剧本 v3》",
    body: "落款：校园戏剧社。\n演员表：值班员——林晚；失主——陈默；保安——老陈。\n最后一页手写：「如果他在 00:00 之后还没走，不要登记第 13 件。」\n下面一行，笔迹不同，纸被划破了：「这条不是我写的。」",
  },
  umbrella: {
    title: "黑伞与值班表",
    body: "伞柄刻着「2003 陈默」。\n伞下压着 2003 年的值班表，最后一行：「2003 年 4 月 27 日，陈默值夜班，未交接。」\n4 月 27 日，是你的生日。",
  },
  guard: {
    title: "老陈的话",
    body: "3 号柜里那把伞放了二十多年，每年都有人来领，每年都没领走。\n2003 年有个学生值夜班，把伞落在值班室，人也没再来过。",
  },
  course: {
    title: "课程失物清单",
    body: "牛皮纸袋里的东西：空气质量检测曲线图（实验 04）、清洗后的销售数据（实验 06）、图片小站后端（实验 09–12）、测试报告（实验 13–14）、产品客服 Agent（实验 15–16）。\n便签：「实验做完了，东西别落下。」",
  },
};

export const ENDINGS: Record<EndingKey, { code: string; title: string; grade: string; desc: string; text: string[] }> = {
  handover: {
    code: "END 01",
    title: "交班",
    grade: "NORMAL",
    desc: "你按手册做完了一切，准时交班。只是值班室的窗边，好像一直站着一个人。",
    text: [
      "你把借书卡放回信封，压回登记表下面，锁好 3 号柜。",
      "00:00，林晚推门进来，头发上沾着雨。",
      "「辛苦了，」她笑着说，「都正常吧？」",
      "你说都正常。",
      "走出图书馆的时候，你回头看了一眼。值班室的灯还亮着，窗边站着一个人，正低头在登记表上写着什么。",
      "你没看清他的脸。只看见他校服袖口上，印着一串学号：20030427。",
    ],
  },
  thirteenth: {
    code: "END 02",
    title: "第十三件",
    grade: "BAD",
    desc: "你在第 13 行写下了自己的名字。第二天，失物招领处多了一件失物。",
    text: [
      "你在登记表第 13 行写下自己的名字，把借书卡放进 3 号柜。",
      "柜门合上，你的手指变得透明，然后是手腕，然后是整条手臂。",
      "第二天，失物招领处多了一件无人认领的失物：一张借书卡。",
      "照片上的人笑得很普通。办卡日期写着：明天。",
    ],
  },
  off: {
    code: "END 03",
    title: "关机",
    grade: "BAD",
    desc: "手机没电了。值班室的最后一盏灯，也跟着灭了。",
    text: [
      "手机黑屏了。",
      "值班室最后一盏灯也灭了。",
      "你在黑暗里坐到了天亮，桌上的每一件失物都像在等你认领。",
      "第二天早上，林晚推开门，看见你坐在原地，手里攥着一个没有编号的信封。",
      "你什么都没说。你也不记得自己为什么在这儿。",
    ],
  },
  false: {
    code: "END 04",
    title: "迎新",
    grade: "FALSE",
    desc: "原来一切都是戏剧社的迎新整蛊。你笑了，然后想起那把伞。",
    text: [
      "00:00，林晚推门进来，看见你手里的打印稿，先是一愣，然后笑弯了腰。",
      "「被你看出来了？戏剧社迎新传统，每年都要吓一个新人。」",
      "她请你吃了夜宵。你们聊到一点半，笑得很大声。",
      "回宿舍的路上你才想起来——3 号柜里那把黑伞，剧本里根本没提过。",
      "你回头看了一眼。值班室的窗边，站着一个穿旧校服的人。",
    ],
  },
  mad: {
    code: "END 05",
    title: "失常",
    grade: "BAD",
    desc: "你碰了那滩水。后来，你开始觉得桌上每一件失物都在叫你的名字。",
    text: [
      "你蹲下去，指尖碰到那滩水。水是温的，像刚有人握过。",
      "你开始觉得，桌上每一件失物都在叫你的名字。",
      "你一件一件把它们摆整齐，摆成一条线，从值班台一直摆到 3 号柜前。",
      "第二天，老陈在 3 号柜里发现了你。",
      "你手里攥着那张借书卡，嘴里反复念着一串数字：20030427。",
    ],
  },
  sub: {
    code: "END 06",
    title: "代班",
    grade: "HIDDEN",
    desc: "你接过了值班章。2003 年那个人，也是这么留下来的。",
    text: [
      "你拿起桌上的值班章，在登记表最后一页按了下去。",
      "红印很浅，像一枚很早以前的指纹。",
      "林晚推门进来，看见你坐在值班台后面，愣了一下，然后笑着把钥匙放在桌上。",
      "「那我走了。」她说。",
      "你点点头。你忽然明白，2003 年那个人，也是这么留下来的。",
      "你低头，在登记表第 13 行写下一个新的学号。笔迹很熟练。",
    ],
  },
  true: {
    code: "END 07",
    title: "物归原主",
    grade: "TRUE",
    desc: "你把伞还给了他。雨停了，登记表第 13 行写着：已领。",
    text: [
      "你把黑伞递到他手里。",
      "他撑开伞，雨声一下子大了。你这才发现，雨一直下在他那边。",
      "「谢谢你。」他说，「我等这把伞，等了二十三年。」",
      "00:00，钟响了。走廊里的水迹、窗外的雨、桌上那叠打印稿，一样一样淡下去。",
      "你低头看登记表。第 13 行写着两个小字：「已领」。",
      "你推开门走出去。天亮了，图书馆门口的石阶是干的。",
    ],
  },
};

export const STORY: Record<string, StoryNode> = {
  start: {
    id: "start",
    chapter: 1,
    place: "旧图书馆 · 一楼失物招领处",
    title: "夜班",
    time: "20:00",
    text: [
      "20:00。你替学姐林晚值夜班。",
      "她走之前只交代了一句：「十二点我来接你。中间别开 3 号柜。」",
      "值班桌上摊着一本《值班手册》，旁边是一摞今天没人领走的失物。",
      "手机还剩 87% 电。",
    ],
    choices: [
      { label: "先翻《值班手册》", to: "manual" },
      { label: "先清点今天的失物", to: "inventory" },
      { label: "给林晚发条消息", to: "msg", tag: "耗电" },
    ],
    hint: "手册在桌上，失物也在桌上。先把两样都看一遍，再决定要不要麻烦林晚。",
  },

  manual: {
    id: "manual",
    chapter: 1,
    place: "值班台",
    title: "三条规矩",
    text: [
      "手册第一页写着三条规矩：",
      "「一、每件失物都要登记，登记后放入对应柜号。」",
      "「二、23:30 以后，不要打开 3 号柜。」",
      "「三、有人来领东西，必须报出学号，核对无误才能给。」",
      "纸页发黄，边角卷起。第三条下面有一行铅笔字：「他每年都来。」",
      "你笑了笑，觉得林晚在吓你。",
    ],
    enter: { clues: ["manual"] },
    next: "desk",
    hint: "三条规矩都要记住，尤其是「23:30」和「学号」这两个词。",
  },

  msg: {
    id: "msg",
    chapter: 1,
    place: "值班台",
    title: "已读",
    text: [
      "你给林晚发消息：「3 号柜里到底是什么？」",
      "过了很久，她回：「别问。照手册做。」",
      "你又发了一条，消息前面转起了圈。",
      "手机电量掉了 5%。",
    ],
    enter: { power: -5 },
    next: "desk",
    hint: "手机能省则省，电量归零会有一个不太好的结局。",
  },

  desk: {
    id: "desk",
    chapter: 1,
    place: "值班台",
    title: "值班台",
    text: [
      "值班台。日光灯管有一根在闪。",
      "墙上那面钟指着 20:40。",
    ],
    choices: [
      { label: "清点今天的失物", to: "inventory", hideIf: { flags: ["stocked"] } },
      { label: "翻翻以前的登记表", to: "oldlog", hideIf: { flags: ["read_oldlog"] } },
      { label: "翻翻抽屉里的课程失物", to: "course", hideIf: { flags: ["read_course"] } },
      { label: "等 23:10", to: "knock", if: { flags: ["stocked"] }, lockedHint: "先把今天的失物清点完" },
    ],
    hint: "先把失物清点完，才能名正言顺地等到 23:10。抽屉里还有一袋往届留下的课程材料。",
  },

  course: {
    id: "course",
    chapter: 1,
    place: "值班台",
    title: "课程失物",
    text: [
      "抽屉最里面压着一个牛皮纸袋，上面用马克笔写着：「课程失物 · 待认领」。",
      "你倒出来一看：一张空气质量检测曲线图、一份清洗过的销售数据、一个「图片小站」的后端压缩包、两份测试报告，还有一本产品客服 Agent 的记事本。",
      "每样东西上都贴着实验编号：04 基础、06 后端、09 到 12 全栈、13 和 14 测试、15 和 16 智能体。",
      "最底下压着一张便签：「实验做完了，东西别落下。」",
    ],
    enter: { clues: ["course"], flags: ["read_course"] },
    choices: [
      { label: "看看那个 U 盘", to: "course_usb" },
      { label: "把东西放回去", to: "desk" },
    ],
    hint: "牛皮纸袋里有个贴着「图片小站」标签的 U 盘，插上值班台的旧电脑看看。",
  },

  course_usb: {
    id: "course_usb",
    chapter: 1,
    place: "值班台",
    title: "lab16",
    text: [
      "你把 U 盘插进值班台那台旧电脑。屏幕亮起来，只有一个文件夹：「lab16」。",
      "里面有 history.py、memory_store.py、rag.py，还有一个 chroma_db 文件夹。",
      "一个产品客服 Agent 还在自动回复：「您好，Xiaomi 18 Pro 官方起售价 5999 元，请问还有什么可以帮您？」",
      "记事本里写着三条规矩：只保留最近 3 轮问答；记住用户明确说过的话；检索不到就老实说不知道。",
      "你盯着最后一条看了很久——值班手册第一条也是这么写的：每件失物都要登记。",
    ],
    next: "desk",
    hint: "U 盘看完了，回值班台继续值班。",
  },

  inventory: {
    id: "inventory",
    chapter: 1,
    place: "值班台",
    title: "十三件",
    text: [
      "你把今天的失物一件件摆上桌：三把伞、两个水杯、一副耳机、一张校园卡、一个贴着「图片小站」标签的 U 盘、一份没写名字的实验报告……",
      "登记表写到第 12 行，你停住了。",
      "柜子最里面还压着一个牛皮纸信封，上面没有编号。",
    ],
    enter: { flags: ["stocked"] },
    choices: [
      { label: "打开信封", to: "envelope" },
      { label: "先放回去", to: "desk" },
    ],
    hint: "那个没有编号的信封，就是第 13 件。",
  },

  envelope: {
    id: "envelope",
    chapter: 1,
    place: "值班台",
    title: "借书卡",
    text: [
      "信封里是一张借书卡。",
      "照片是你，姓名是你，学号也是你的。",
      "只有日期不对——办卡日期写着：明天。",
      "你把卡翻过来，背面有一行手写字：「第 13 件。」",
    ],
    enter: { clues: ["card"] },
    choices: [
      { label: "登记它", to: "register13" },
      { label: "不登记，放回信封", to: "holdback" },
      { label: "拍照发给林晚", to: "photo", tag: "耗电" },
    ],
    hint: "林晚说过「照手册做」，可手册没说第 13 件该怎么办。也许该问问她。",
  },

  photo: {
    id: "photo",
    chapter: 1,
    place: "值班台",
    title: "别登记",
    text: [
      "你把借书卡拍了张照发给林晚。",
      "这一次她回得很快：「别登记。等我。」",
      "然后是一个正在输入中，持续了很久，又消失了。",
      "手机电量掉了 8%。",
    ],
    enter: { power: -8 },
    next: "holdback",
    hint: "林晚让你别登记——那就先别登记。",
  },

  register13: {
    id: "register13",
    chapter: 2,
    place: "值班台",
    title: "第十三行",
    text: [
      "你在登记表第 13 行写下自己的名字和学号，把借书卡放进 3 号柜。",
      "柜门合上的声音很轻，像有人在你身后合上了一本书。",
      "灯闪了一下。登记表第 13 行多了一行字：「已入库。」",
      "你低头看自己的手——指尖正在变得透明。",
      "手机在口袋里疯狂震动，屏幕亮起：电量掉了 10%。",
    ],
    enter: { power: -10 },
    choices: [
      { label: "用力把借书卡抢回来", to: "holdback" },
      { label: "合上登记表", to: "ending_thirteenth" },
    ],
    hint: "趁手还能动，把卡抢回来——已经掉了一大截电，别再拖了。",
  },

  holdback: {
    id: "holdback",
    chapter: 2,
    place: "值班台",
    title: "放回去",
    text: [
      "你把借书卡塞回信封，压在登记表下面。",
      "手有点抖。你决定先等 23:30，看看 3 号柜到底会怎样。",
      "墙上那面钟，不知道什么时候走到了 22:40。",
    ],
    enter: { flags: ["held"] },
    choices: [
      { label: "翻翻以前的登记表", to: "oldlog" },
      { label: "去门口透口气", to: "door" },
      { label: "回值班台", to: "desk" },
    ],
    hint: "抽屉里那本 2003 年的旧登记表，值得翻一翻。",
  },

  oldlog: {
    id: "oldlog",
    chapter: 2,
    place: "值班台",
    title: "2003",
    text: [
      "抽屉最底下压着一本更旧的登记表，封面写着「2003」。",
      "第 13 行：学号 20030427，失物：一把黑伞。",
      "备注栏写着：「失主未领，保管至今。」",
      "你忽然想起来，自己的学号尾号也是 0427。",
    ],
    enter: { clues: ["oldlog"], flags: ["read_oldlog"] },
    choices: [
      { label: "把表放回去", to: "desk" },
      { label: "撕下那一页", to: "tear" },
    ],
    hint: "记下那个学号：20030427。后四位 0427，会用到。",
  },

  tear: {
    id: "tear",
    chapter: 2,
    place: "值班台",
    title: "撕页",
    text: [
      "纸被撕下来的声音，在空荡荡的值班室里格外响。",
      "你刚把那一页塞进口袋，就听见 3 号柜里传来一声轻响，像是有人翻了个身。",
      "等你回过神，手机屏幕自己亮了一下：电量掉了 10%。",
    ],
    enter: { flags: ["torn"], power: -10 },
    next: "desk",
    hint: "有些东西不该撕。已经撕了就继续走吧，只是电掉得有点狠。",
  },

  door: {
    id: "door",
    chapter: 2,
    place: "走廊",
    title: "门口",
    text: [
      "你推开值班室的门，走廊的声控灯没有亮。",
      "走廊尽头站着一个人影，没有打伞，衣服却在往下滴水。",
      "走廊里没有信号，手机在口袋里疯狂搜网，电量掉了 6%。",
    ],
    enter: { power: -6 },
    choices: [
      { label: "退回值班室", to: "desk" },
      { label: "走过去看看", to: "figure" },
    ],
    hint: "走廊尽头那个人影，就是 2003 年的失主。",
  },

  figure: {
    id: "figure",
    chapter: 2,
    place: "走廊",
    title: "还没到时间",
    text: [
      "你往前走了几步。那人影抬起头——是个穿旧校服的男生。",
      "「还没到时间。」他说完，走廊的灯亮了，人不见了。",
      "你低头，地上只有一滩水。手机在口袋里疯狂震动，电量掉了 10%。",
    ],
    enter: { power: -10, flags: ["saw_figure"] },
    choices: [
      { label: "蹲下去碰那滩水", to: "ending_mad" },
      { label: "退回值班室", to: "desk" },
    ],
    hint: "他说还没到时间。别碰那滩水，23:10 再回值班台等一等。",
  },

  knock: {
    id: "knock",
    chapter: 3,
    place: "值班室门口",
    title: "23:10",
    time: "23:10",
    text: [
      "23:10。有人敲了三下门。",
      "门外站着一个穿旧校服的男生，手里攥着一把断了两根伞骨的黑伞。",
      "「我来领伞。」他说，「学号 20030427。」",
      "你后背一凉：这个学号，和你的只差前面两位。",
    ],
    enter: { flags: ["met_chen"] },
    choices: [
      { label: "把伞给他", to: "give", if: { clues: ["umbrella"] }, lockedHint: "需要：2003 年那把黑伞" },
      { label: "问他是哪一级的", to: "ask" },
      { label: "不开门", to: "refuse" },
    ],
    hint: "你要先把那把黑伞拿到手，才谈得上还给他。",
  },

  ask: {
    id: "ask",
    chapter: 3,
    place: "值班室门口",
    title: "2003 级",
    text: [
      "「2003 级。」他说，「那年雨下得很大，我把伞落在值班室。回来的时候，这里已经换人了。」",
      "他指了指桌上的登记表：「第 13 行，还空着吗？」",
      "你低头一看，第 13 行确实空着——可你明明记得自己写过什么。",
    ],
    enter: { flags: ["ask_chen"] },
    choices: [
      { label: "把伞给他", to: "give", if: { clues: ["umbrella"] }, lockedHint: "需要：2003 年那把黑伞" },
      { label: "关门", to: "refuse" },
    ],
    hint: "伞在 3 号柜里。先让他等一等，你去找那把伞。",
  },

  refuse: {
    id: "refuse",
    chapter: 3,
    place: "值班室",
    title: "关门",
    text: [
      "你关上门，背靠着门板喘气。",
      "敲门声停了。过了很久，门外传来一声很轻的叹气，脚步声慢慢走远。",
      "你回到桌前，发现 3 号柜的锁，自己弹开了。",
    ],
    next: "locker3",
    hint: "3 号柜的密码是四位数字，和你自己的学号有关。",
  },

  give: {
    id: "give",
    chapter: 3,
    place: "值班室门口",
    title: "还伞",
    text: [
      "你把那把黑伞从 3 号柜里拿出来，递到他手上。",
      "他接过伞，撑开——伞面是干的，一滴水都没有。",
      "「谢谢。」他说，「你比我当年勇敢。」",
      "他转身走进雨里。你忽然发现，门外根本没有下雨。",
    ],
    enter: { flags: ["gave_umbrella"] },
    choices: [
      { label: "追出去", to: "chase" },
      { label: "回到值班台", to: "desk2" },
    ],
    hint: "追出去看看，地上会有他留下的痕迹。",
  },

  chase: {
    id: "chase",
    chapter: 3,
    place: "走廊",
    title: "脚印",
    text: [
      "你追到走廊上，空无一人。",
      "只有一串湿脚印，从门口一直延伸到 3 号柜前面。",
      "脚印是朝里的，不是朝外的。",
    ],
    next: "desk2",
    hint: "脚印通向 3 号柜。先回值班台，等 00:00。",
  },

  desk2: {
    id: "desk2",
    chapter: 3,
    place: "值班台",
    title: "23:20",
    time: "23:20",
    text: [
      "值班台。钟走到了 23:20。",
      "走廊尽头，3 号柜的柜门虚掩着，里面透出一点很淡的光。",
    ],
    choices: [
      { label: "回 3 号柜前", to: "locker3_open" },
      {
        label: "拿着伞去门口",
        to: "door2",
        if: { clues: ["umbrella"] },
        hideIf: { flags: ["gave_umbrella"] },
        lockedHint: "需要：2003 年那把黑伞",
      },
      { label: "去保安室找老陈", to: "guard" },
      { label: "等到 00:00", to: "final" },
    ],
    hint: "先去保安室问问老陈；拿到伞的话，也可以去门口看看。",
  },

  guard: {
    id: "guard",
    chapter: 3,
    place: "保安室",
    title: "保安室",
    text: [
      "保安室灯亮着，老陈在泡面。",
      "「剧本？什么剧本？」他抬起头，「小林是跟你说笑吧。」",
      "他压低声音：「不过——3 号柜里那把伞，确实放了二十多年了。每年都有人来领，每年都没领走。」",
    ],
    enter: { clues: ["guard"] },
    choices: [
      { label: "问那把伞的来历", to: "guard2", hideIf: { flags: ["asked_guard"] } },
      { label: "回值班室", to: "desk2" },
    ],
    hint: "多问一句，老陈知道的不止这些。",
  },

  guard2: {
    id: "guard2",
    chapter: 3,
    place: "保安室",
    title: "二十三年",
    text: [
      "「2003 年，有个学生值夜班，那天下大雨，他把伞落在值班室，人也没再来过。」",
      "「后来每年四月二十七，都有人来领那把伞。报了学号，谁也开不了柜。」",
      "老陈吸了口面：「小伙子，你学号尾号多少来着？」",
      "你没回答。",
    ],
    enter: { flags: ["asked_guard"] },
    next: "desk2",
    hint: "2003 年、4 月 27 日、学号 20030427——这些数字都在说同一件事。",
  },

  locker3: {
    id: "locker3",
    chapter: 4,
    place: "走廊尽头",
    title: "3 号柜",
    text: [
      "3 号柜是四位密码锁，锁面上贴着一张褪色的标签：「失主自取」。",
      "你想起登记表上的那串数字，还有值班表上的日期。",
    ],
    puzzle: {
      kind: "input",
      prompt: "输入四位密码",
      answer: "0427",
      length: 4,
      failText: "锁纹丝不动。你输错了。手机又掉了 6% 电。",
      failPower: 6,
      successText: "咔哒一声，锁开了。",
      successTo: "locker3_open",
    },
    hint: "四位数字。和你自己的学号有关——也是 2003 年那张表上那串学号的后四位。",
  },

  locker3_open: {
    id: "locker3_open",
    chapter: 4,
    place: "走廊尽头",
    title: "夜间剧本",
    time: "23:30",
    text: [
      "23:30。钟响了一声。",
      "3 号柜里没有伞，只有一叠打印稿。",
      "封面：《失物招领处 · 夜间剧本 v3》，落款：校园戏剧社。",
      "演员表：值班员——林晚；失主——陈默；保安——老陈。",
      "你笑出了声：原来是学姐搞的整蛊。你翻开最后一页。",
      "最后一页不是打印的，是手写的：「如果他在 00:00 之后还没走，不要登记第 13 件。」",
      "下面还有一行，笔迹完全不同，纸被划破了：「这条不是我写的。」",
    ],
    enter: { clues: ["script"], flags: ["saw_script"] },
    choices: [
      { label: "看看柜子最里面", to: "locker3_deep", hideIf: { flags: ["found_umbrella"] } },
      { label: "翻到手册最后一页核对", to: "quiz_rule", hideIf: { flags: ["know_rule"] } },
      { label: "拿着稿子去等林晚", to: "final" },
    ],
    hint: "柜子最里面还有一格暗格；另外，手册第一页只有三条规矩。",
  },

  locker3_deep: {
    id: "locker3_deep",
    chapter: 4,
    place: "走廊尽头",
    title: "暗格",
    text: [
      "柜子最里面还有一格暗格。",
      "里面是一把黑伞，伞柄上刻着：「2003 陈默」。",
      "伞下压着一张值班表，最后一行写着：「2003 年 4 月 27 日，陈默值夜班，未交接。」",
      "4 月 27 日。你的生日。",
    ],
    enter: { clues: ["umbrella"], flags: ["found_umbrella"] },
    choices: [
      { label: "把伞拿出来", to: "umbrella_take" },
      { label: "关上柜门", to: "desk2" },
    ],
    hint: "把伞拿出来，去找那个穿旧校服的人。",
  },

  umbrella_take: {
    id: "umbrella_take",
    chapter: 4,
    place: "走廊",
    title: "黑伞",
    text: [
      "伞很沉，伞柄被磨得发亮。",
      "你握着它站在走廊里，忽然听见门外传来雨声。",
    ],
    choices: [
      { label: "拿着伞去门口", to: "door2" },
      { label: "回值班台", to: "desk2" },
    ],
    hint: "去门口看看，雨声是从门外传来的。",
  },

  door2: {
    id: "door2",
    chapter: 4,
    place: "值班室门口",
    title: "门外",
    text: [
      "门外真的在下雨。",
      "那个穿旧校服的男生站在雨里，没有打伞，抬头看着值班室的灯。",
      "他看见你手里的伞，愣住了。",
    ],
    choices: [
      { label: "把伞递给他", to: "give" },
      { label: "把伞收回来", to: "desk2" },
    ],
    hint: "把伞递过去。",
  },

  quiz_rule: {
    id: "quiz_rule",
    chapter: 4,
    place: "值班台",
    title: "第四条",
    text: [
      "你把手册和剧本摊在一起对照。",
      "手册第一页只有三条规矩；剧本最后一页，却多出来一条手写的「四、00:00 之前不要离开值班室」。",
      "哪一条是后来加上去的？",
    ],
    puzzle: {
      kind: "quiz",
      prompt: "哪一条不在《值班手册》里？",
      options: [
        { key: "A", text: "每件失物都要登记" },
        { key: "B", text: "23:30 以后不要打开 3 号柜" },
        { key: "C", text: "有人来领东西必须报学号" },
        { key: "D", text: "00:00 之前不要离开值班室" },
      ],
      answer: "D",
      failText: "不对。再想想哪一条不在手册里。手机又掉了 6% 电。",
      failPower: 6,
      successText: "你想起来了。",
      successTo: "quiz_ok",
    },
    hint: "手册第一页只有三条规矩，第四条是剧本最后一页才出现的。",
  },

  quiz_ok: {
    id: "quiz_ok",
    chapter: 4,
    place: "值班台",
    title: "字迹很新",
    text: [
      "你想起来了：手册第一页只有三条规矩。",
      "第四条是后来才多出来的，写在剧本最后一页，铅笔，字迹很新。",
      "新得不像话。",
    ],
    enter: { flags: ["know_rule"] },
    choices: [
      { label: "回到 3 号柜前", to: "locker3_open" },
      { label: "去值班台等 00:00", to: "final" },
    ],
    hint: "去值班台，等到 00:00。",
  },

  final: {
    id: "final",
    chapter: 5,
    place: "值班台",
    title: "00:00",
    time: "00:00",
    text: [
      "00:00。钟走到十二点，停了一下。",
      "门外传来脚步声。",
      "桌上摊着：借书卡、那叠打印稿、登记表。",
      "你要怎么结束这个夜班？",
    ],
    choices: [
      { label: "把借书卡放回信封，等林晚来交接", to: "ending_handover" },
      { label: "拿着剧本等林晚", to: "ending_false", if: { flags: ["saw_script"] }, lockedHint: "需要：那叠打印稿" },
      { label: "把黑伞递给他", to: "ending_true", if: { clues: ["umbrella"] }, lockedHint: "需要：2003 年那把黑伞" },
      { label: "在登记表第 13 行写下自己的名字", to: "ending_thirteenth" },
      { label: "接过值班章", to: "ending_sub", onlyIf: { flags: ["hintMaster"] } },
    ],
    hint: "真结局需要先拿到那把黑伞。如果看过 5 次广告，还会有别的选择。",
  },

  ending_handover: {
    id: "ending_handover",
    chapter: 5,
    place: "值班台",
    title: "交班",
    text: [],
    ending: "handover",
  },

  ending_thirteenth: {
    id: "ending_thirteenth",
    chapter: 5,
    place: "值班台",
    title: "第十三件",
    text: [],
    ending: "thirteenth",
  },

  ending_off: {
    id: "ending_off",
    chapter: 5,
    place: "值班台",
    title: "关机",
    text: [],
    ending: "off",
  },

  ending_false: {
    id: "ending_false",
    chapter: 5,
    place: "值班台",
    title: "迎新",
    text: [],
    ending: "false",
  },

  ending_mad: {
    id: "ending_mad",
    chapter: 5,
    place: "值班台",
    title: "失常",
    text: [],
    ending: "mad",
  },

  ending_sub: {
    id: "ending_sub",
    chapter: 5,
    place: "值班台",
    title: "代班",
    text: [],
    ending: "sub",
  },

  ending_true: {
    id: "ending_true",
    chapter: 5,
    place: "值班台",
    title: "物归原主",
    text: [],
    ending: "true",
  },
};
