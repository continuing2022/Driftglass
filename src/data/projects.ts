import type { CraftProject } from '../types/space';
import { dailoDemoVideoUrl, shiguangDemoVideoUrl, shiguangPosterUrl } from '../lib/siteArtwork';
import foodNoteCalendar from '../assets/resource/foodnote-calendar.webp';
import foodNoteRecap from '../assets/resource/foodnote-recap.webp';
import stomplikeCover from '../assets/resource/stomplike-cover.jpg';

const dailoShot = (name: string) => `${import.meta.env.BASE_URL}shots/dailo/${name}.webp`;
const workTexture = (id: CraftProject['id']) => `${import.meta.env.BASE_URL}work/${id}.webp`;
const DEFAULT_STOMPLIKE_DEMO_URL = 'https://continuing2022.github.io/Stomplike/';

function readIframeUrl(value: string | undefined) {
  if (!value) return;
  try {
    const url = new URL(value.trim());
    if (url.username || url.password) return;
    if (url.protocol === 'https:' || (import.meta.env.DEV && url.protocol === 'http:')) {
      return url.href;
    }
  } catch {
    // An invalid deployment URL keeps the local demo available.
  }
}

export const CRAFT_PROJECTS: CraftProject[] = [
  {
    id: 'foliora',
    coverTexture: workTexture('foliora'),
    type: 'web',
    title: 'Foliora',
    subtitle: '支持个人知识库的多模型 AI 助手',
    domain: 'Web · AI 助手',
    description: '上传文档或导入网页，建立个人知识库。对话支持模型切换、按需检索、流式输出和中途停止。',
    highlights: [
      'Vue 前端解析 SSE，区分流结束、中断和超时，保留已收到的部分回答。',
      '普通请求和流式请求复用会话刷新流程，用户停止生成后不会重新发起请求。',
      'Express 后端负责对话编排和账号级知识库检索，前端可独立开启知识库与联网搜索。',
    ],
    techStack: ['Vue 3', 'Vite', 'Express', 'LangChain', 'MySQL', 'SSE'],
    repoUrls: [
      { label: '前端源码', url: 'https://github.com/continuing2022/FolioraAgent' },
      { label: '后端源码', url: 'https://github.com/continuing2022/FolioraExpress' },
    ],
    iframeUrl: readIframeUrl(import.meta.env.VITE_FOLIORA_DEMO_URL),
    experienceLabel: '体验问答',
  },
  {
    id: 'foodnote',
    coverTexture: workTexture('foodnote'),
    type: 'mobile',
    // Replace each mock with { title, src, alt } as the FoodNote captures arrive.
    // Put new captures under src/assets/resource and import their Vite URLs here.
    demoVideo: shiguangDemoVideoUrl,
    screenshots: [
      { title: '四餐记录', mock: 'journal' },
      { title: '日历补记', src: foodNoteCalendar, alt: '食光日记实机日历与每日餐次记录' },
      shiguangPosterUrl
        ? { title: '今日手账', src: shiguangPosterUrl, alt: '食光日记今日页实机截图' }
        : { title: '今日手账', mock: 'journal' },
      { title: '风格插画', mock: 'illustration' },
      { title: '每日回顾', src: foodNoteRecap, alt: '食光日记实机每日回顾' },
    ],
    title: 'FoodNote · 食光日记',
    subtitle: '把四餐照片存成一本可以回翻的手账',
    domain: '微信小程序',
    description: '照片按餐次记录，支持风格化插画、日历补记和每日回顾。小程序提供本地演示和远端服务两种模式。',
    highlights: [
      '风格化与营养分析各自轮询，替换或删除餐食后，旧任务无法回写。',
      '远端模式用微信登录换取短期会话，原图上传到自有 API，可接入私有 COS。',
    ],
    techStack: ['原生微信小程序', 'Node.js', '腾讯云 COS', '异步任务'],
    repoUrls: [{ label: '查看源码', url: 'https://github.com/continuing2022/FoodNote' }],
    experienceLabel: '试做一页手账',
  },
  {
    id: 'stomplike',
    coverTexture: workTexture('stomplike'),
    type: 'web',
    title: 'Stomplike · 跃迁王国',
    subtitle: '横跨三座失落领地的像素动作肉鸽',
    domain: 'Web · 游戏',
    description: '可选六位旅人与起步流派，跑过青苔菌谷、幽光水晶工坊与云端星辉堡垒，在关卡词条与试炼中收集遗物、点亮星辉天赋。',
    highlights: [
      '六位差异化旅人搭配火焰花、陨石重压等流派遗物，结合关卡异常词条、悬赏试炼与局外星辉天赋构成完整肉鸽循环。',
      '用 Canvas 2D 实时绘制像素角色、地形与粒子，配合 Web Audio 振荡器实时合成跳跃、踩踏连击与技能反馈音效。',
      '批量生成 30 张固定种子地图，用固定步长碰撞模拟验证起点到旗杆的基础跳跃路线。',
    ],
    techStack: ['TypeScript', 'Canvas 2D', 'Web Audio', 'Vite'],
    repoUrls: [
      { label: '在线试玩', url: DEFAULT_STOMPLIKE_DEMO_URL },
      { label: '查看源码', url: 'https://github.com/continuing2022/Stomplike' },
    ],
    iframeUrl: readIframeUrl(import.meta.env.VITE_STOMPLIKE_DEMO_URL) ?? DEFAULT_STOMPLIKE_DEMO_URL,
    coverImage: { src: stomplikeCover, alt: '跃迁王国：星辉闯关 1-1 青苔菌谷实机闯关画面' },
    experienceLabel: '开始试玩',
  },
  {
    id: 'feishu-blocks',
    coverTexture: workTexture('feishu-blocks'),
    type: 'web',
    title: 'Feishu Lite Blocks',
    subtitle: '给 Obsidian 增加段落排版和快捷块插入',
    domain: 'Obsidian 插件',
    description: '在编辑器里用 Enter 分段、Shift+Enter 紧凑换行，或用行首加号插入 Markdown 块。',
    highlights: [
      '用 CodeMirror 6 视图装饰器处理编辑态排版和工具栏，笔记仍保存为 Markdown。',
      '段落间距、行高和图片对齐可调，附件由系统选取后复制到库中。',
    ],
    techStack: ['TypeScript', 'Obsidian API', 'CodeMirror 6'],
    repoUrls: [
      { label: '下载插件', url: 'https://github.com/continuing2022/Feishu-Lite-Blocks/releases/latest' },
      { label: '查看源码', url: 'https://github.com/continuing2022/Feishu-Lite-Blocks' },
    ],
    experienceLabel: '试用编辑器',
  },
  {
    id: 'dailo',
    coverTexture: workTexture('dailo'),
    type: 'mobile',
    demoVideo: dailoDemoVideoUrl,
    screenshots: [
      { title: '小号组件', src: dailoShot('widget-small'), alt: 'Dailo 小号桌面小组件' },
      { title: '统计', src: dailoShot('stats'), alt: 'Dailo 历史统计页面' },
      { title: '今日事项', src: dailoShot('today'), alt: 'Dailo 今日事项页面' },
      { title: '中号组件', src: dailoShot('widget-medium'), alt: 'Dailo 中号桌面小组件' },
      { title: '大号组件', src: dailoShot('widget-large'), alt: 'Dailo 大号桌面小组件' },
    ],
    title: 'Dailo',
    subtitle: '在 iPhone 上记录每日事项，数据留在本机',
    domain: '原生 iOS',
    description: '支持多时间点提醒、每日打卡、连续天数与三种桌面小组件。凌晨 4 点才进入下一天。',
    highlights: [
      '用 App Group 快照在 App 和 WidgetKit 扩展间共享今日状态。',
      '按时间滚动补齐未来七天、最多 60 条提醒。JSON 备份可在本机导入和导出。',
    ],
    techStack: ['SwiftUI', 'WidgetKit', 'UserNotifications'],
    repoUrls: [{ label: '查看源码', url: 'https://github.com/continuing2022/Dailo' }],
    experienceLabel: '试试打卡',
  },
  {
    id: 'agent-skills',
    coverTexture: workTexture('agent-skills'),
    type: 'web',
    title: 'Engineering Agent Skills',
    subtitle: '把跨端迁移和测试设计整理成可复用的工作流程',
    domain: '研发工具',
    description: '把从代码改动定位影响范围、设计回归用例和生成交付物的过程写成技能，便于在不同项目间复用。',
    highlights: [
      '从改动和依赖关系定位受影响的用户路径，形成可审阅的回归范围。',
      '根据已确认的范围设计测试用例，并按模板输出 Excel。',
    ],
    techStack: ['Agent Skills', '影响面分析', '测试设计'],
    repoUrls: [{ label: '查看技能目录', url: 'https://github.com/continuing2022/skills/tree/main/skills' }],
    experienceLabel: '看测试案例',
  },
];

export function resolveProjectAnchor(anchor: string) {
  switch (anchor) {
    case 'project-cupro': return 'project-foliora';
    case 'project-chart-the-map': return 'project-foodnote';
    default: return anchor;
  }
}
