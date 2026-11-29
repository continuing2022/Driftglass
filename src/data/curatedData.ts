import type {
  KnowledgeCard,
  CraftProject,
  CityFootprint,
  WorkoutRecord,
  CardCategory,
} from '../types/space';

export const CATEGORY_META: Record<
  CardCategory,
  { label: string; shortLabel: string; dotColor: string; badgeTint: string; glowColor: string }
> = {
  agent: {
    label: 'AI Agent & RAG',
    shortLabel: 'Agent',
    dotColor: '#67e8f9',
    badgeTint: 'rgba(103, 232, 249, 0.16)',
    glowColor: 'rgba(103, 232, 249, 0.42)',
  },
  frontend: {
    label: '前端内核与渲染',
    shortLabel: '前端',
    dotColor: '#a5b4fc',
    badgeTint: 'rgba(165, 180, 252, 0.16)',
    glowColor: 'rgba(165, 180, 252, 0.4)',
  },
  engineering: {
    label: '实战排障与工程化',
    shortLabel: '实战',
    dotColor: '#fcd34d',
    badgeTint: 'rgba(252, 211, 77, 0.15)',
    glowColor: 'rgba(252, 211, 77, 0.38)',
  },
  architecture: {
    label: '架构与造物切片',
    shortLabel: '造物',
    dotColor: '#c084fc',
    badgeTint: 'rgba(192, 132, 252, 0.16)',
    glowColor: 'rgba(192, 132, 252, 0.4)',
  },
  question: {
    label: '待解之问',
    shortLabel: '问题',
    dotColor: '#fb7185',
    badgeTint: 'rgba(251, 113, 133, 0.18)',
    glowColor: 'rgba(251, 113, 133, 0.45)',
  },
  inspiration: {
    label: '个人灵感与随想',
    shortLabel: '灵感',
    dotColor: '#5eead4',
    badgeTint: 'rgba(94, 234, 212, 0.16)',
    glowColor: 'rgba(94, 234, 212, 0.4)',
  },
  life: {
    label: '足迹与运动脉冲',
    shortLabel: '生活',
    dotColor: '#fdba74',
    badgeTint: 'rgba(253, 186, 116, 0.18)',
    glowColor: 'rgba(253, 186, 116, 0.42)',
  },
};

export const CURATED_EXTRA_CARDS: KnowledgeCard[] = [
  {
    id: 'cur-q1',
    title: '问题 · 多 Agent 协同的记忆边界在哪？',
    summary: '当子 Agent 拥有独立上下文，全局摘要何时压缩才不丢失关键推理锚点？',
    content: `### 待探索的核心矛盾

在做 **CuproAgent** 的长对话中间件与 **Agent Skills** 编排时反复遇到的一个开放问题：

1. **全量共享上下文**：Token 呈平方级膨胀，注意力被历史工具输出稀释。
2. **激进摘要压缩（Summarization Middleware）**：虽然守住了上下文窗口，但一旦涉及跨多轮的代码行号、精确参数或边界条件，摘要极易产生“有损幻觉”。

#### 目前正在试验的折中思路
- **双轨记忆**：将「不可压缩的精确事实槽（Artifact / KV Ledger）」与「可滚动压缩的对话叙事流」彻底解耦。
- **按需检索引用的 Episodic Memory**：历史步骤只留指针，真正需要回溯细节时再定点展开。`,
    category: 'question',
    depth: 1,
    x: -145,
    y: -65,
    tags: ['待解之问', 'AI Agent', '上下文工程'],
    relatedIds: ['obs-1', 'cur-arch-1'],
    updatedAt: '2026-11-24',
    source: 'curated',
    featuredSeed: true,
  },
  {
    id: 'cur-q2',
    title: '问题 · 混合容器里的合成事件为何总背刺？',
    summary: '从 iOS 27 搜索框键盘失灵看 WebKit isTrusted 与历史垫片层的世代冲突。',
    content: `### 从一次真实线上排障引出的追问

在排查 **iOS 27 点击搜索框无法唤起软键盘** 时发现：罪魁祸首竟然是十年前为了消除 300ms 延迟留下的 \`FastClick\`。

- 现代 iOS WebKit 对用户真实手势有着严格的 \`event.isTrusted === true\` 安全校验（尤其涉及聚焦唤起系统输入法、文件选择器拉起）。
- 而历史垫片层拦截原生事件后 \`dispatchEvent\` 派发的合成点击 \`isTrusted\` 永远是 \`false\`，甚至还会误拦紧随其后的隐藏上传节点点击。

> **值得深思**：我们项目里还有多少“当年为了兼容旧时代而写，如今却成为新系统毒药”的幽灵垫片？`,
    category: 'question',
    depth: 1,
    x: 118,
    y: 105,
    tags: ['待解之问', 'WebKit', '实战排障'],
    relatedIds: ['cur-insp-2'],
    updatedAt: '2026-11-23',
    source: 'curated',
    featuredSeed: true,
  },
  {
    id: 'cur-q3',
    title: '问题 · RAG 召回精度与首字延迟如何兼得？',
    summary: '加上 BM25 双路召回与 Cross-Encoder Rerank 后，TTFT 预算该如何分配？',
    content: `### 精度与速度的跷跷板

在 **CuproExpress** 本地私有知识库里接入 **向量检索 + BM25 词法召回 + 融合去重 + Rerank** 后，专业术语（如特定牌号铜合金参数）命中率大幅提升，但首包延迟（TTFT）也随之上涨。

#### 待验证方案
- **投机式流式预热**：先用轻量检索顶起 SSE 连接与检索状态微反馈，降低体感等待。
- **查询路由分级（Query Router）**：闲聊与跟进追问直接跳过重型 Rerank，仅在实体密集查询时拉满双路重排。`,
    category: 'question',
    depth: 0,
    x: -360,
    y: -140,
    tags: ['待解之问', 'RAG', '性能优化'],
    relatedIds: ['cur-arch-1', 'obs-1'],
    updatedAt: '2026-11-22',
    source: 'curated',
  },
  {
    id: 'cur-q4',
    title: '问题 · 无云端纯本机 App 的体验上限在哪？',
    summary: '不注册账号、不传服务器，仅靠 JSON 快照与小组件容器能走多远？',
    content: `### Local-First 的克制美学

写 **Dailo** 时定下一条铁律：**零账号、零服务器、所有打卡与统计只存在手机本地 \`group.com.dailo.app\` 容器内**。

带来的惊喜：
- 零隐私焦虑，冷启动与点圆打卡毫秒级响应，永远不会因为后端挂掉而无法记录生活。

待解决的边界：
- iOS 免费个人签名每 7 天重签与 App Group 权限限制；
- 系统对本地通知最多 60 条的预算上限，逼着调度器必须在每次回前台与后台刷新时动态滚动补齐未来 7 天的提醒窗口。`,
    category: 'question',
    depth: 0,
    x: 350,
    y: -160,
    tags: ['待解之问', 'Local-First', 'iOS'],
    relatedIds: ['cur-insp-1'],
    updatedAt: '2026-11-20',
    source: 'curated',
  },
  {
    id: 'cur-q5',
    title: '问题 · 空间化界面如何避免沦为视觉噪音？',
    summary: '自由散落与高信噪比阅读之间，景深与阻尼该如何平衡？',
    content: `### 杂乱与秩序的临界点

传统网格太像货架，缺少偶遇感；但如果只是把卡片乱扔在屏幕上乱飞，三秒钟就会让人眼花。

这次做个人知识空间的实验答案：
1. **Z 轴光学衰减**：底层与远景卡片自动降低对比度并施加微景深模糊，把视觉焦点让给推荐态与光标附近。
2. **极低速微重力漂移**：速度控制在每秒几像素的呼吸级别，悬停即刻定格清透。
3. **横竖节奏交错**：横向卡片承载摘要，竖排细签像夹在书页里的书签条，形成疏密呼吸感。`,
    category: 'question',
    depth: 1,
    x: -45,
    y: 230,
    tags: ['待解之问', '空间交互', '设计工程'],
    relatedIds: ['cur-insp-3'],
    updatedAt: '2026-11-25',
    source: 'curated',
    featuredSeed: true,
  },
  {
    id: 'cur-arch-1',
    title: '混合 RAG 编排：CuproAgent 全栈闭环笔记',
    summary: 'Express + LangGraph 多模型路由 + Python FastAPI 双路召回与 SSE 半包缓冲处理。',
    content: `### 为什么拆成 Node 业务层 + Python 检索层？

在 **CuproAgent / CuproExpress** 中，前后端与 AI 检索采用了双引擎协作：

- **Express 层**：负责 JWT + HttpOnly Refresh Cookie 无感续签、多轮会话分页、管理员审计以及 SSE 流式网关。
- **FastAPI + LlamaIndex 层**：专注文档切片、DashScope Embedding 向量库、BM25 稀疏检索与 Rerank 重排。
- **前端 Vue 3 层**：处理 \`ReadableStream\` TCP 半包拼接（按 \`\\n\\n\` 切帧保留残余缓冲区）、DOMPurify 安全渲染与随时中断生成（\`AbortController\`）。`,
    category: 'architecture',
    depth: 1,
    x: -290,
    y: 120,
    tags: ['CuproAgent', 'LangGraph', '全栈架构'],
    relatedIds: ['obs-1', 'cur-q1', 'cur-q3'],
    updatedAt: '2026-11-24',
    source: 'curated',
    featuredSeed: true,
    meta: { projectSlug: 'cupro' },
  },
  {
    id: 'cur-arch-2',
    title: '零美术素材造游戏：Stomplike 的程序化像素与声学',
    summary: '纯 TypeScript + Canvas 2D 实时绘制像素世界，并用固定步长物理模拟自动校验 30 张随机地图可通关性。',
    content: `### 用代码生成一切视听资产

《跃迁王国 · 星辉闯关》（**Stomplike**）没有依赖外部图片包与音频文件：

1. **程序化像素与粒子**：角色动作帧、青苔菌谷与水晶工坊地形、遗物特效全部由 Canvas 2D 绘制原语生成。
2. **Web Audio 合成音效**：跳跃、踩踏连击、砖块碎裂与星币拾取均由振荡器包络实时合成。
3. **自动化关卡可解性验证（\`check:levels\`）**：用固定种子批量生成 30 张带精英词条的地图，跑固定步长碰撞寻路模拟，确保每张随机地图从起点到旗杆在物理上 100% 可跳跃抵达。`,
    category: 'architecture',
    depth: 0,
    x: 280,
    y: 235,
    tags: ['Stomplike', 'Canvas 2D', '游戏工程'],
    relatedIds: ['cur-insp-3'],
    updatedAt: '2026-11-19',
    source: 'curated',
    meta: { projectSlug: 'stomplike' },
  },
  {
    id: 'cur-arch-3',
    title: 'CodeMirror 6 行内装饰器：把飞书块体验带进 Obsidian',
    summary: '在不破坏本地纯 Markdown 文件的前提下，实现悬浮「+」号与「/」快捷块插入工具栏。',
    content: `### Feishu-Lite-Blocks 的设计取舍

很多块级编辑器一旦引入自定义块，就会把底层文件变成专有 JSON；但我依然希望笔记在任何文本编辑器里都是干净的 Markdown。

- 利用 **CodeMirror 6** 的 \`ViewPlugin\` 与行级装饰器，在 Live Preview 光标行左侧挂载轻盈的 \`+\` 触发器并监听空行 \`/\` 指令。
- 将段落间距（Enter）与紧凑换行（Shift+Enter）在视觉排版层拉开层次，既保留飞书文档的呼吸感，又 100% 兼容原生 Obsidian 语法。`,
    category: 'architecture',
    depth: 0,
    x: -480,
    y: 45,
    tags: ['Obsidian插件', 'CodeMirror 6', '编辑器'],
    relatedIds: ['cur-insp-3'],
    updatedAt: '2026-11-18',
    source: 'curated',
    meta: { projectSlug: 'feishu-blocks' },
  },
  {
    id: 'cur-insp-1',
    title: '凌晨 04:00 作为一天的分界线',
    summary: '给熬夜留一点温柔容错：Dailo 里不按午夜零点清零连续打卡的细节思考。',
    content: `### 工具应该顺应人的真实作息，而不是机械对齐时钟

做习惯打卡软件 **Dailo** 时，我把「日界线（Day Boundary）」设在了本地时间 **凌晨 04:00**，而不是 00:00。

很多时候加班、改完最后一个 Bug 或者夜跑回来洗完澡已经是 00:25。如果零点一过就把「连续坚持 28 天」无情断签，那种挫败感会让人直接放弃记录。只要在入睡前完成，它就依然属于你的「今天」。`,
    category: 'inspiration',
    depth: 1,
    x: 420,
    y: 35,
    tags: ['产品直觉', 'Dailo', '个人灵感'],
    relatedIds: ['cur-q4'],
    updatedAt: '2026-11-21',
    source: 'curated',
    featuredSeed: true,
  },
  {
    id: 'cur-insp-2',
    title: '半成品也是活着的思维标本',
    summary: '为什么我喜欢保留那些只写了一半的原型仓库。',
    content: `### 关于造物与「半成品」

有些项目写到完整闭环（如 **Dailo**、**CuproAgent**、**Stomplike**），有些停留在验证完最核心交互骨架的 MVP（如跨端记账 **Ledger_AI**、餐食风格化小程序 **食光日记**）。

但回看每一个半成品，当时为了打通 **微信小程序异步防陈旧回写** 或 **Expo + NestJS 鉴权链路** 所画的草图与单测，后来都在新项目里长出了意想不到的枝桠。造物本身就是最好的学习笔记。`,
    category: 'inspiration',
    depth: -1,
    x: -540,
    y: -210,
    tags: ['造物观', '个人灵感'],
    relatedIds: ['cur-q2'],
    updatedAt: '2026-11-16',
    source: 'curated',
  },
  {
    id: 'cur-insp-3',
    title: '光学质感源于对物理规律的诚实模拟',
    summary: '毛玻璃不是简单糊一层 backdrop-filter，而是边缘曲率折射与顶光源高光的叠加。',
    content: `### 液态玻璃（Liquid Glass）为什么耐看？

普通半透明卡片只做了高斯模糊，看久了像蒙了一层灰塑料。真正通透的玻璃感来自三个细节：
1. **边缘透镜位移（Refraction）**：光线穿过圆角边缘斜率变化处产生的微小像素偏折与色散。
2. **法线方向高光（Specular Rim）**：迎着光源或指针方向的 1px 锐利内发光，背光侧自然消隐。
3. **层间阴影分离**：上层玻璃投射在下层玻璃上的柔和漫反射暗部。`,
    category: 'inspiration',
    depth: 0,
    x: 65,
    y: -195,
    tags: ['视觉工程', 'Liquid Glass', '灵感'],
    relatedIds: ['cur-q5', 'cur-arch-2', 'cur-arch-3'],
    updatedAt: '2026-11-25',
    source: 'curated',
  },
  {
    id: 'cur-life-1',
    title: '📍 杭州 · 北山街夜跑与西湖薄雾',
    summary: '30.26°N, 120.15°E · 晚风 16°C，绕北山街—白堤慢跑 6.4 公里，湖面灯影碎成金色。',
    content: `### 📍 杭州 · 西湖北线夜跑

- **坐标**：\`30.2592° N, 120.1485° E\`
- **距离 / 配速**：\`6.4 km · 5'08"/km\`
- **体感记录**：深秋夜晚 16°C 的空气对心肺太友好了。耳机里没放音乐，只听脚步落在梧桐落叶上的沙沙声，脑子里卡了一下午的组件重渲染边界问题跑到断桥边突然通了。`,
    category: 'life',
    depth: 1,
    x: 245,
    y: -290,
    tags: ['足迹', '夜跑', '杭州'],
    relatedIds: ['cur-life-3'],
    updatedAt: '2026-11-18',
    source: 'pulse',
    meta: { coordinates: '30.26°N · 120.15°E', metric: '6.4 km' },
  },
  {
    id: 'cur-life-2',
    title: '📍 深圳 · 深圳湾海风骑行与日落',
    summary: '22.50°N, 113.95°E · 沿着红树林海岸线一路向西，看晚霞把对岸天际线染成琥珀色。',
    content: `### 📍 深圳 · 深圳湾公园海岸线

- **坐标**：\`22.5024° N, 113.9512° E\`
- **项目**：傍晚海岸线有氧骑行 \`24.5 km\`
- **随记**：海风带着微咸的湿度，右边是高密度运转的科技园写字楼灯火，左边是低空掠过水面的白鹭。很喜欢这种硬核城市效率与自然旷野并存的反差感。`,
    category: 'life',
    depth: 0,
    x: -215,
    y: 310,
    tags: ['足迹', '骑行', '深圳'],
    relatedIds: ['cur-life-1'],
    updatedAt: '2026-10-29',
    source: 'pulse',
    meta: { coordinates: '22.50°N · 113.95°E', metric: '24.5 km' },
  },
  {
    id: 'cur-life-3',
    title: '⚡ 上肢推拉日 · 杠铃卧推与引体容量突破',
    summary: '总训练容量 6,480 kg · 卧推 82.5kg × 5 × 4 组稳健推起，自重宽距引体 48 次完成。',
    content: `### 🏋️ 力量训练日志 · 推拉复合日

- **时长 / 消耗**：\`68 min · 465 kcal\`
- **核心动作组**：
  1. 平板杠铃卧推：\`82.5 kg × 5 reps × 4 sets\`（RPE 8.5，离心控制 2 秒）
  2. 负重/自重宽距引体向上：\`12 / 12 / 12 / 12\`
  3. 上斜哑铃卧推 + 坐姿划船超级组：\`4 sets\`
- **状态复盘**：写代码久坐后肩胛骨容易前引，把背部水平拉与面拉放在每次推类动作后面，体态和专注力都会清爽很多。`,
    category: 'life',
    depth: 0,
    x: 495,
    y: -85,
    tags: ['健身', '力量训练', 'PR记录'],
    relatedIds: ['cur-life-1'],
    updatedAt: '2026-11-23',
    source: 'pulse',
    meta: { metric: '6.48 t 容量 · 68m' },
  },
  {
    id: 'cur-life-4',
    title: '📍 成都 · 玉林路雨夜与山野徒步',
    summary: '30.65°N, 104.06°E · 青城后山吸满负氧离子，下山一顿红油抄手把疲惫全部清零。',
    content: `### 📍 成都 · 青城后山徒步

- **坐标**：\`30.6586° N, 104.0648° E\`
- **爬升 / 步数**：累计爬升 \`680 m · 23,400 步\`
- **随记**：石阶覆着青苔，溪水声一直跟在脚边（后来做 **Stomplike** 第一世界「青苔菌谷」的配色灵感其实就藏在这天的雾气里）。`,
    category: 'life',
    depth: -1,
    x: -610,
    y: 195,
    tags: ['足迹', '徒步', '成都'],
    relatedIds: ['cur-arch-2'],
    updatedAt: '2026-09-15',
    source: 'pulse',
    meta: { coordinates: '30.66°N · 104.06°E', metric: '+680m 爬升' },
  },
];

export const CRAFT_PROJECTS: CraftProject[] = [
  {
    id: 'cupro',
    title: 'CuproAgent & CuproExpress',
    subtitle: '多模型流式编排与混合 RAG 全栈知识问答平台',
    tier: 'flagship',
    statusBadge: 'Shipped · Full-Stack AI',
    domain: 'AI Agent / Hybrid RAG',
    description:
      '面向专业材料科学（铜及铜合金）垂直领域的全栈对话系统。前端基于 Vue 3 实现丝滑 SSE 流式渲染与自动双 Token 续签；后端通过 Express + LangGraph 调度 Qwen/Kimi/DeepSeek，并联动本地 FastAPI + LlamaIndex 服务完成向量 + BM25 混合检索重排与联网搜索。',
    highlights: [
      '向量召回 + BM25 词法检索 + Rerank 融合去重私有知识库管线',
      'SSE 流式半包缓冲解析、会话历史摘要压缩（Summarization Middleware）与随时中断',
      '完整双 Token（JWT + HttpOnly Cookie）无感刷新、密码找回与管理员权限审计',
    ],
    techStack: ['Vue 3', 'Node.js / Express', 'LangGraph', 'FastAPI', 'LlamaIndex', 'MySQL'],
    repoUrls: [
      { label: 'CuproAgent (Frontend)', url: 'https://github.com/continuing2022/CuproAgent' },
      { label: 'CuproExpress (Backend & RAG)', url: 'https://github.com/continuing2022/CuproExpress' },
    ],
    interactiveDemo: 'cupro-rag',
    accentGradient: 'from-cyan-400/25 via-sky-500/10 to-indigo-500/20',
  },
  {
    id: 'dailo',
    title: 'Dailo',
    subtitle: '零云端隐私优先的 iOS 原生每日打卡与桌面小组件',
    tier: 'flagship',
    statusBadge: 'Shipped · Native iOS 18+',
    domain: 'SwiftUI / WidgetKit',
    description:
      '完全运行在本机沙盒内的每日事项提醒与连续习惯追踪 App。零第三方依赖，支持多时间点预算调度、凌晨 04:00 人性化日界线、连续天数（Streak）统计、JSON 损坏自愈备份，以及小/中/大三种尺寸可交互桌面小组件。',
    highlights: [
      'App Group 共享容器快照同步 + 三尺寸 WidgetKit Timeline 原生小组件',
      '60 条系统通知预算内的 7 天动态滚动重排调度器与每日总结推送',
      '参数化工程签名脚本，支持免费个人 Team 真机一键编译、覆盖安装与数据保留',
    ],
    techStack: ['Swift', 'SwiftUI', 'WidgetKit', 'UserNotifications', 'Local-First JSON'],
    repoUrls: [{ label: 'GitHub Repository', url: 'https://github.com/continuing2022/Dailo' }],
    interactiveDemo: 'dailo-widget',
    accentGradient: 'from-emerald-400/25 via-teal-500/10 to-cyan-500/20',
  },
  {
    id: 'chart-the-map',
    title: '食光日记',
    subtitle: 'AI 餐食照片风格化手账与温和营养记录小程序',
    tier: 'flagship',
    statusBadge: 'Shipped · WeChat MiniProgram',
    domain: 'WeChat MiniProgram / AIGC',
    description:
      '围绕早、午、晚、夜宵四个固定卡位设计的饮食手账微信小程序。接入腾讯云私有 COS 与混元多模态能力，实现餐食原图异步风格化插画绘制、份量修正与日历食光收藏回顾，内置任务 ID 防陈旧回写保护与完整单元测试。',
    highlights: [
      '早 / 午 / 晚 / 夜宵四餐固定卡位手账与日历时间轴温暖回顾体验',
      '腾讯云私有 COS + 混元多模态驱动餐食照片异步风格化绘制与温和营养估算',
      '本地模拟与云端双模式切换，异步任务独立轮询、防陈旧脏写保护与单测覆盖',
    ],
    techStack: ['微信小程序', 'Node.js', '腾讯云 COS', '混元大模型', 'AIGC 手账'],
    repoUrls: [{ label: 'chart-the-map Repo', url: 'https://github.com/continuing2022/chart-the-map' }],
    interactiveDemo: 'shiguang-journal',
    accentGradient: 'from-amber-400/20 via-orange-500/10 to-rose-400/20',
  },
  {
    id: 'stomplike',
    title: 'Stomplike · 跃迁王国',
    subtitle: '纯代码生成视听资产的像素横版动作肉鸽游戏',
    tier: 'flagship',
    statusBadge: 'Playable · Procedural Game',
    domain: 'Canvas 2D / Game Engine',
    description:
      '原创像素风横版动作 Roguelike《HopRealm: Starlight Run》。穿梭于青苔菌谷、幽光水晶工坊与云端星辉堡垒三大世界，组合踩踏、砖块、火球龟壳与金币四类遗物羁绊。所有画面像素与音效均由纯代码实时生成。',
    highlights: [
      '零外部美术/音频资源包，纯 TypeScript + Canvas 2D 渲染与程序化合成音效',
      '内置固定步长物理碰撞寻路校验器，自动模拟验证 30 张随机种子地图 100% 可通关',
      '同时适配桌面键盘连招（高弹踩踏/疾跑/下砸）与移动端自适应触屏手柄',
    ],
    techStack: ['TypeScript', 'Canvas 2D', 'Web Audio', 'Procedural Gen', 'Vite'],
    repoUrls: [{ label: 'Stomplike Repo', url: 'https://github.com/continuing2022/Stomplike' }],
    interactiveDemo: 'stomplike-canvas',
    accentGradient: 'from-violet-400/25 via-fuchsia-500/10 to-amber-400/20',
  },
  {
    id: 'feishu-blocks',
    title: 'Feishu-Lite-Blocks',
    subtitle: '为 Obsidian 注入飞书级段落呼吸感与快捷块插入栏',
    tier: 'flagship',
    statusBadge: 'Shipped · Obsidian Plugin',
    domain: 'Editor / CodeMirror 6',
    description:
      '专为 Obsidian 桌面端打造的编辑器增强插件。在不改变底层纯正 Markdown 语法的前提下，带来飞书文档般舒适的段落间距控制（Enter 分段 / Shift+Enter 紧凑换行）以及行首悬浮「+」与空行「/」快捷插入菜单。',
    highlights: [
      '深度定制 CodeMirror 6 状态与视图装饰器，完美兼容 Live Preview 与阅读视图',
      '丝滑唤起标题、任务列表、代码块、Callout、表格及本地图片/附件选择器',
      '可自由微调行高、段距与双快捷键开关的轻量化插件配置面板',
    ],
    techStack: ['TypeScript', 'Obsidian API', 'CodeMirror 6', 'esbuild'],
    repoUrls: [
      { label: 'Feishu-Lite-Blocks Repo', url: 'https://github.com/continuing2022/Feishu-Lite-Blocks' },
    ],
    interactiveDemo: 'feishu-slash',
    accentGradient: 'from-blue-400/25 via-indigo-500/10 to-teal-400/20',
  },
  {
    id: 'ledger-ai',
    title: 'Ledger_AI',
    subtitle: '跨平台 AI 智能个人记账应用骨架',
    tier: 'wip',
    statusBadge: 'WIP · 架构孵化中',
    domain: 'Cross-Platform / FinTech',
    description:
      '基于 Expo + React Native 19 + NestJS 构建的一体化跨端（iOS / Android / Web）智能记账实验工程，集成 Supabase 认证与 Prisma 数据层，探索自然语言账单解析与多端同构体验。',
    highlights: ['Expo + React Native Web 三端同构客户端', 'NestJS + Prisma + Supabase 模块化后端'],
    techStack: ['Expo', 'React Native', 'React 19', 'NestJS', 'Prisma', 'Supabase'],
    repoUrls: [{ label: 'Ledger_AI Repo', url: 'https://github.com/continuing2022/Ledger_AI' }],
    accentGradient: 'from-cyan-400/20 via-emerald-500/10 to-blue-500/20',
  },
  {
    id: 'agent-skills',
    title: 'Engineering Agent Skills',
    subtitle: '面向跨端迁移与自动化质量保障的专属 Agent 技能集',
    tier: 'wip',
    statusBadge: 'Toolkit · 持续演进',
    domain: 'Agentic Workflow / QA',
    description:
      '沉淀自真实研发流的可复用 AI Agent 技能包：涵盖 Kuikly / H5App-JS 跨端移植规范、测试影响面分析（Impact Analysis）、结构化测试用例设计、Excel 用例生成与 Web 自动化回归。',
    highlights: ['port-kuikly-h5app-js 跨端移植技能', 'test-impact-analysis & web-auto-test 工程闭环'],
    techStack: ['Agent Skills', 'JavaScript', 'Playwright', 'AST / QA Design'],
    repoUrls: [{ label: 'skills Repo', url: 'https://github.com/continuing2022/skills' }],
    accentGradient: 'from-purple-400/20 via-pink-500/10 to-indigo-400/20',
  },
  {
    id: 'continuing-zine',
    title: 'Continuing · Zine OS',
    subtitle: '本地优先的复古印刷数字花园与离线漫游地图册',
    tier: 'wip',
    statusBadge: 'Live · 本站架构',
    domain: 'Design Engineering / Local-First',
    description:
      '也就是你正在翻阅的这座个人空间：以 Risograph 孔版印刷海报为统一视觉母语，支持 Obsidian 双链笔记同步、离线 Natural Earth 矢量地图渲染与空间快照导入导出。',
    highlights: ['零后端本地快照存储与 Obsidian Markdown 自动同步管线', '离线矢量地图投影、双链画布漫游与多模态实机交互展台'],
    techStack: ['React 19', 'TypeScript', 'Tailwind v4', 'Canvas 2D', 'Local-First'],
    repoUrls: [{ label: 'GitHub Profile', url: 'https://github.com/continuing2022' }],
    accentGradient: 'from-rose-400/20 via-amber-500/10 to-indigo-400/20',
  },
];

const DOMESTIC_FOOTPRINTS: CityFootprint[] = [
  {
    id: 'fp-hz',
    city: '杭州',
    provinceOrCountry: '浙江',
    lat: 30.26,
    lng: 120.15,
    visitedAt: '2026-11',
    weather: '16°C · 薄雾微风',
    note: '北山街梧桐落叶下的 6.4km 夜跑，断桥边想通了组件缓存边界。',
    vibeTag: '夜跑与湖风',
    accent: '#67e8f9',
  },
  {
    id: 'fp-sz',
    city: '深圳',
    provinceOrCountry: '广东',
    lat: 22.54,
    lng: 114.05,
    visitedAt: '2026-10',
    weather: '25°C · 晚霞海风',
    note: '深圳湾红树林海岸线 24.5km 骑行，科技园灯火与白鹭同框。',
    vibeTag: '海岸骑行',
    accent: '#38bdf8',
  },
  {
    id: 'fp-gz',
    city: '广州',
    provinceOrCountry: '广东',
    lat: 23.13,
    lng: 113.26,
    visitedAt: '2026-08',
    weather: '29°C · 夏夜江风',
    note: '珠江夜色散步与老城区糖水铺，记录下最早一批工程排障手记。',
    vibeTag: '江风与烟火',
    accent: '#fcd34d',
  },
  {
    id: 'fp-cd',
    city: '成都',
    provinceOrCountry: '四川',
    lat: 30.66,
    lng: 104.06,
    visitedAt: '2026-09',
    weather: '19°C · 山间细雨',
    note: '青城后山雨中徒步爬升 680m，青苔石阶成了 Stomplike 第一关的配色灵感。',
    vibeTag: '山野徒步',
    accent: '#5eead4',
  },
  {
    id: 'fp-sh',
    city: '上海',
    provinceOrCountry: '上海',
    lat: 31.23,
    lng: 121.47,
    visitedAt: '2026-06',
    weather: '23°C · 晴朗',
    note: '徐汇滨江滑板场旁喝冰美式，看黄浦江货轮缓慢驶过日落。',
    vibeTag: '滨江漫步',
    accent: '#c084fc',
  },
  {
    id: 'fp-bj',
    city: '北京',
    provinceOrCountry: '北京',
    lat: 39.9,
    lng: 116.4,
    visitedAt: '2026-04',
    weather: '18°C · 干爽秋晴',
    note: '亮马河畔傍晚散步到胡同深处，聊了一整晚 Agent 工具链的未来。',
    vibeTag: '胡同与夜谈',
    accent: '#fb7185',
  },
];

export const INITIAL_FOOTPRINTS: CityFootprint[] = [
  ...DOMESTIC_FOOTPRINTS.map((entry) => ({ ...entry, countryCode: 'CN' })),
  {
    id: 'fp-kyoto',
    city: '京都',
    provinceOrCountry: '京都府',
    countryCode: 'JP',
    lat: 35.01,
    lng: 135.77,
    visitedAt: '2025-11-19',
    weather: '12°C · 小雨',
    note: '雨断断续续地下。傍晚绕到祇园后街，沿水渠走了一段。木门里的灯一盏盏亮起来，我把伞压低，站在桥上等水面安静下来。',
    vibeTag: '雨中的祇园',
    accent: '#f5bc78',
  },
  {
    id: 'fp-tokyo',
    city: '东京',
    provinceOrCountry: '东京都',
    countryCode: 'JP',
    lat: 35.68,
    lng: 139.76,
    visitedAt: '2025-11-22',
    weather: '15°C · 入夜转晴',
    note: '从涩谷站出来时刚巧遇上一阵雨。路口的屏幕倒映在人行道上，等了两个绿灯才拍到这张照片，后来又跟着人流拐进了一家深夜咖啡馆。',
    vibeTag: '蓝调时刻',
    accent: '#a4bde4',
  },
  {
    id: 'fp-singapore',
    city: '新加坡',
    provinceOrCountry: '',
    countryCode: 'SG',
    lat: 1.29,
    lng: 103.85,
    visitedAt: '2024-07-08',
    weather: '28°C · 雷阵雨后',
    note: '午后那场雨下得很急，空气里全是树叶的味道。晚一点沿滨海湾散步，隔着树影看见对岸亮起灯，想起白天没能走完的那一段海滨步道。',
    vibeTag: '雨后的滨海湾',
    accent: '#b7cf91',
  },
];

// Preset city coordinates so the user can add any new city in 1 click without looking up lat/lng!
export const PRESET_CITY_COORDS: Record<string, { province: string; lat: number; lng: number; countryCode?: string }> = {
  厦门: { province: '福建', lat: 24.48, lng: 118.09 },
  重庆: { province: '重庆', lat: 29.56, lng: 106.55 },
  南京: { province: '江苏', lat: 32.06, lng: 118.8 },
  苏州: { province: '江苏', lat: 31.3, lng: 120.58 },
  武汉: { province: '湖北', lat: 30.59, lng: 114.3 },
  长沙: { province: '湖南', lat: 28.23, lng: 112.94 },
  西安: { province: '陕西', lat: 34.34, lng: 108.94 },
  大理: { province: '云南', lat: 25.6, lng: 100.27 },
  昆明: { province: '云南', lat: 24.88, lng: 102.83 },
  青岛: { province: '山东', lat: 36.07, lng: 120.38 },
  三亚: { province: '海南', lat: 18.25, lng: 109.51 },
  香港: { province: '中国香港', lat: 22.32, lng: 114.17, countryCode: 'CN' },
  杭州: { province: '浙江', lat: 30.26, lng: 120.15 },
  北京: { province: '北京', lat: 39.9, lng: 116.4 },
  上海: { province: '上海', lat: 31.23, lng: 121.47 },
  成都: { province: '四川', lat: 30.66, lng: 104.06 },
  广州: { province: '广东', lat: 23.13, lng: 113.26 },
  深圳: { province: '广东', lat: 22.54, lng: 114.05 },
  京都: { province: '京都府', lat: 35.01, lng: 135.77, countryCode: 'JP' },
  东京: { province: '东京都', lat: 35.68, lng: 139.76, countryCode: 'JP' },
  首尔: { province: '首尔特别市', lat: 37.57, lng: 126.98, countryCode: 'KR' },
  新加坡: { province: '', lat: 1.29, lng: 103.85, countryCode: 'SG' },
};

export const INITIAL_WORKOUTS: WorkoutRecord[] = [
  {
    id: 'wk-1',
    type: 'strength',
    title: '上肢推拉复合日 · 卧推与宽距引体',
    date: '2026-11-28',
    durationMin: 68,
    calories: 465,
    primaryMetric: '6.48 t 容量 · 卧推 82.5kg×5',
    feeling: '肩胛稳定感极佳，最后一组面拉泵感拉满，写代码久坐的僵硬感一扫而空。',
    intensity: 4,
  },
  {
    id: 'wk-2',
    type: 'run',
    title: '北山街梧桐夜跑 · 二区有氧',
    date: '2026-11-26',
    durationMin: 36,
    calories: 395,
    primaryMetric: '6.80 km · 配速 5\'06"/km',
    feeling: '心率稳在二区上限 154 bpm，呼吸像节拍器一样顺畅，顺手理清了状态同步边界。',
    intensity: 3,
  },
  {
    id: 'wk-3',
    type: 'strength',
    title: '下肢深蹲与罗马尼亚硬拉',
    date: '2026-11-23',
    durationMin: 62,
    calories: 510,
    primaryMetric: '7.85 t 容量 · 深蹲 105kg×5',
    feeling: '核心腹压绷得很紧，练完多巴胺分泌直接拉满整晚专注度。',
    intensity: 4,
  },
  {
    id: 'wk-4',
    type: 'sport',
    title: '海岸线公路骑行',
    date: '2026-11-19',
    durationMin: 75,
    calories: 540,
    primaryMetric: '24.5 km · 均速 21.8 km/h',
    feeling: '迎着晚霞海风巡航，最舒服的动态冥想。',
    intensity: 3,
  },
  {
    id: 'wk-5',
    type: 'sport',
    title: '双打羽毛球高强度对抗',
    date: '2026-11-15',
    durationMin: 90,
    calories: 620,
    primaryMetric: '90 min · 峰值心率 176 bpm',
    feeling: '网前封网反应很快，暴汗之后神清气爽。',
    intensity: 4,
  },
  {
    id: 'wk-6',
    type: 'run',
    title: '周末 10K 门槛节奏跑',
    date: '2026-11-11',
    durationMin: 49,
    calories: 560,
    primaryMetric: '10.0 km · 配速 4\'54"/km',
    feeling: '后半程负配速巡航，步频稳定在 182 spm。',
    intensity: 4,
  },
  {
    id: 'wk-7',
    type: 'strength',
    title: '肩背厚度与核心抗旋训练',
    date: '2026-11-08',
    durationMin: 58,
    calories: 410,
    primaryMetric: '5.92 t 容量 · 负重引体 +15kg',
    feeling: '背部发力孤立感明显提升，斜方肌不再代偿。',
    intensity: 3,
  },
  {
    id: 'wk-8',
    type: 'run',
    title: '晨间轻松恢复跑',
    date: '2026-11-04',
    durationMin: 28,
    calories: 290,
    primaryMetric: '5.10 km · 配速 5\'28"/km',
    feeling: '秋晨空气清冽，跑完冲个热水澡开始写代码。',
    intensity: 2,
  },
  {
    id: 'wk-9',
    type: 'strength',
    title: '胸肩三头推举容量日',
    date: '2026-10-31',
    durationMin: 64,
    calories: 445,
    primaryMetric: '6.20 t 容量 · 哑铃上斜 30kg',
    feeling: '控制离心 3 秒节奏，胸肌上沿募集感扎实。',
    intensity: 4,
  },
  {
    id: 'wk-10',
    type: 'sport',
    title: '深圳湾红树林日落骑行',
    date: '2026-10-26',
    durationMin: 82,
    calories: 585,
    primaryMetric: '28.2 km · 均速 22.4 km/h',
    feeling: '海风微咸，沿途拍到了很喜欢的蓝调时刻。',
    intensity: 3,
  },
  {
    id: 'wk-11',
    type: 'strength',
    title: '传统硬拉与单腿保加利亚蹲',
    date: '2026-10-21',
    durationMin: 60,
    calories: 495,
    primaryMetric: '7.40 t 容量 · 硬拉 125kg×3',
    feeling: '握力与后链协同很稳，单腿蹲酸爽到位。',
    intensity: 4,
  },
  {
    id: 'wk-12',
    type: 'run',
    title: '江畔间歇跑 400m×6',
    date: '2026-10-16',
    durationMin: 42,
    calories: 450,
    primaryMetric: '7.20 km · 间歇 4\'12"/km',
    feeling: '心肺刺激拉满，最大摄氧量区间久违的通透感。',
    intensity: 4,
  },
  {
    id: 'wk-13',
    type: 'strength',
    title: '全身复合力量唤醒',
    date: '2026-10-11',
    durationMin: 52,
    calories: 375,
    primaryMetric: '5.30 t 容量 · 三大项轻负荷',
    feeling: '节后恢复训练，重新找回本体感觉。',
    intensity: 2,
  },
  {
    id: 'wk-14',
    type: 'sport',
    title: '山野步道徒步爬升',
    date: '2026-10-05',
    durationMin: 115,
    calories: 690,
    primaryMetric: '9.6 km · 累计爬升 540m',
    feeling: '树荫与溪流声是最好的降噪耳机。',
    intensity: 3,
  },
  {
    id: 'wk-15',
    type: 'run',
    title: '雨后塑胶跑道有氧巡航',
    date: '2026-09-28',
    durationMin: 35,
    calories: 370,
    primaryMetric: '6.50 km · 配速 5\'20"/km',
    feeling: '雨后地面微湿，配速克制不贪快。',
    intensity: 2,
  },
  {
    id: 'wk-16',
    type: 'strength',
    title: '上肢推拉均衡训练',
    date: '2026-09-21',
    durationMin: 60,
    calories: 430,
    primaryMetric: '6.05 t 容量 · 划船 70kg×8',
    feeling: '动作轨迹干净利落，收工拉伸 15 分钟。',
    intensity: 3,
  },
];
