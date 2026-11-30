import type {
  KnowledgeCard,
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

在做 **Foliora** 的长对话中间件与 **Agent Skills** 编排时反复遇到的一个开放问题：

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

检索增加向量召回、BM25 和重排后，专业术语有更多机会被找回，额外的检索步骤也会占用首字延迟（TTFT）预算。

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
    title: 'Foliora 的流式对话如何处理断流与中断',
    summary: 'Vue 3 和 Express 如何用 SSE 保留半截回答，以及如何避免停止后的请求重新开始。',
    content: `### 流式请求的结束条件

Foliora 用 **Vue 3** 渲染多模型对话，用 **Express** 编排模型与账号级知识库。流式输出有三个需要单独处理的环节。

- **拆包和终态**：SSE 消息按帧解析，跨读取保留残余字节。收到完成、错误或取消事件后，只处理一次终态，并清理读取和超时。
- **主动停止**：立即释放输入框，保留已收到的回答。即使此时有共享认证刷新，刷新成功后也不会重发已取消的流式请求。
- **意外断流**：缺少终态时把回答标为未完成。后端更新原来的消息记录，重新打开会话仍能看到部分回答。`,
    category: 'architecture',
    depth: 1,
    x: -290,
    y: 120,
    tags: ['Foliora', 'SSE', '全栈架构'],
    relatedIds: ['obs-1', 'cur-q1', 'cur-q3'],
    updatedAt: '2026-11-24',
    source: 'curated',
    featuredSeed: true,
    meta: { projectSlug: 'foliora' },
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

有些项目已经能完整体验，例如 **Dailo** 和 **Stomplike**。也有些项目先用小范围原型验证最关键的流程，例如 **FoodNote** 的照片风格化。

FoodNote 里最初用本地模拟任务排查过旧结果覆盖新记录的问题。接入远端服务后，同一组测试仍能用来验证任务完成顺序。`,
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
];
