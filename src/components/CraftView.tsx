import React, { useState, useEffect, useRef } from 'react';
import { motion } from 'framer-motion';
import {
  ExternalLink,
  Sparkles,
  CheckCircle2,
  Circle,
  Flame,
  Plus,
  Play,
  FlaskConical,
  Cpu,
  Layers,
} from 'lucide-react';
import { CRAFT_PROJECTS } from '../data/curatedData';
import { LiquidGlassSurface } from './LiquidGlassSurface';

/* 1. CuproAgent SSE + Hybrid RAG Interactive Micro-Preview */
const CuproRagDemo: React.FC = () => {
  const [model, setModel] = useState<'DeepSeek' | 'Qwen' | 'Kimi'>('DeepSeek');
  const [streamingText, setStreamingText] = useState(
    '已命中本地知识库 3 篇文献（BM25 0.89 + Vector 0.94 → Rerank Top-1）：C17200 铍铜经 315°C 固溶时效析出 γ′ 相，抗拉强度可达 1380 MPa，兼顾高导电与抗应力松弛…'
  );
  const [isStreaming, setIsStreaming] = useState(false);

  const triggerStream = () => {
    if (isStreaming) return;
    setIsStreaming(true);
    const full = `[${model} · SSE Stream] 正在融合向量召回与 BM25 词法索引… 命中《铜合金热处理图谱》第 42 节：控制冷加工率 37% 后进行 2h 保温时效，可消除晶界脆性并最大化弹性极限。`;
    setStreamingText('');
    let i = 0;
    const timer = window.setInterval(() => {
      i += 3;
      setStreamingText(full.slice(0, i));
      if (i >= full.length) {
        window.clearInterval(timer);
        setIsStreaming(false);
      }
    }, 28);
  };

  return (
    <div className="rounded-2xl border border-white/12 bg-black/40 p-3.5 text-xs">
      <div className="mb-2.5 flex items-center justify-between gap-2">
        <div className="flex items-center gap-1">
          {(['DeepSeek', 'Qwen', 'Kimi'] as const).map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => setModel(m)}
              className={`rounded-lg px-2 py-0.5 text-[11px] transition cursor-pointer ${
                model === m
                  ? 'bg-cyan-400/25 text-cyan-100 border border-cyan-300/40'
                  : 'text-white/50 hover:text-white/80'
              }`}
            >
              {m}
            </button>
          ))}
        </div>
        <button
          type="button"
          onClick={triggerStream}
          className="flex items-center gap-1 rounded-lg bg-white/10 px-2.5 py-1 text-[11px] text-cyan-200 hover:bg-white/18 transition cursor-pointer"
        >
          <Play className="h-2.5 w-2.5" />
          <span>模拟 SSE 检索流</span>
        </button>
      </div>

      <div className="mb-2 flex items-center gap-2 text-[10px] font-mono text-emerald-300/85">
        <span className="rounded bg-emerald-400/15 px-1.5 py-0.5">Vector Top-8</span>
        <span>+</span>
        <span className="rounded bg-sky-400/15 px-1.5 py-0.5">BM25 召回</span>
        <span>→</span>
        <span className="rounded bg-purple-400/15 px-1.5 py-0.5 text-purple-200">Rerank 融合</span>
      </div>

      <p className="min-h-[52px] font-mono text-[11px] leading-relaxed text-white/80">
        {streamingText}
        {isStreaming && <span className="ml-0.5 inline-block h-3 w-1.5 animate-pulse bg-cyan-300" />}
      </p>
    </div>
  );
};

/* 2. Dailo Real Screenshots + Interactive WidgetKit Micro-Preview */
const DailoWidgetDemo: React.FC = () => {
  const [tasks, setTasks] = useState([
    { id: 't1', name: '晨间温水 500ml', time: '08:30', done: true },
    { id: 't2', name: '推拉力量训练', time: '18:30', done: true },
    { id: 't3', name: '睡前阅读 30m (04:00 日界)', time: '23:15', done: false },
  ]);
  const [activeShot, setActiveShot] = useState<'widget' | 'today'>('widget');

  const doneCount = tasks.filter((t) => t.done).length;

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 rounded-2xl border border-white/12 bg-black/40 p-3.5">
      {/* Interactive iOS Widget Simulation */}
      <div className="flex flex-col justify-between rounded-2xl bg-gradient-to-br from-emerald-950/70 via-slate-900/90 to-black/80 border border-emerald-300/20 p-3">
        <div className="flex items-center justify-between">
          <div>
            <div className="text-[10px] uppercase tracking-wider text-emerald-300/80 font-mono">
              WidgetKit · Local
            </div>
            <div className="text-sm font-semibold text-white">
              今日 {doneCount}/{tasks.length}
            </div>
          </div>
          <div className="flex items-center gap-1 rounded-full bg-amber-400/15 px-2 py-0.5 text-[11px] font-mono text-amber-200 border border-amber-300/25">
            <Flame className="h-3 w-3 text-amber-300" />
            <span>{26 + doneCount}d</span>
          </div>
        </div>

        <div className="my-2.5 space-y-1.5">
          {tasks.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() =>
                setTasks((prev) =>
                  prev.map((x) => (x.id === t.id ? { ...x, done: !x.done } : x))
                )
              }
              className="flex w-full items-center justify-between rounded-xl bg-white/[0.05] px-2.5 py-1.5 text-left text-[11px] hover:bg-white/10 transition cursor-pointer"
            >
              <span className="flex items-center gap-1.5 truncate">
                {t.done ? (
                  <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
                ) : (
                  <Circle className="h-3.5 w-3.5 shrink-0 text-white/35" />
                )}
                <span className={t.done ? 'line-through text-white/45' : 'text-white/90'}>
                  {t.name}
                </span>
              </span>
              <span className="font-mono text-[10px] text-white/40">{t.time}</span>
            </button>
          ))}
        </div>

        <div className="text-[10px] text-white/40">点击圆环直接体验本机点圆打卡</div>
      </div>

      {/* Real Simulator Screenshots from /public/shots/dailo */}
      <div className="relative flex flex-col items-center justify-between overflow-hidden rounded-2xl border border-white/10 bg-slate-950/80 p-2">
        <div className="mb-1.5 flex w-full items-center justify-between px-1">
          <span className="text-[10px] font-mono text-white/50">Xcode 真机快照</span>
          <div className="flex gap-1">
            <button
              type="button"
              onClick={() => setActiveShot('widget')}
              className={`rounded px-1.5 py-0.5 text-[10px] cursor-pointer ${
                activeShot === 'widget' ? 'bg-white/18 text-white' : 'text-white/45'
              }`}
            >
              小组件
            </button>
            <button
              type="button"
              onClick={() => setActiveShot('today')}
              className={`rounded px-1.5 py-0.5 text-[10px] cursor-pointer ${
                activeShot === 'today' ? 'bg-white/18 text-white' : 'text-white/45'
              }`}
            >
              今日页
            </button>
          </div>
        </div>
        <img
          src={activeShot === 'widget' ? '/shots/dailo/widget-medium.png' : '/shots/dailo/today.png'}
          alt="Dailo iOS Screenshot"
          className="h-32 w-auto rounded-xl object-contain shadow-md"
          loading="lazy"
        />
      </div>
    </div>
  );
};

/* 3. Stomplike Procedural Pixel Physics Mini-Canvas */
const StomplikeCanvasDemo: React.FC = () => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [stompScore, setStompScore] = useState(12);
  const boostRef = useRef(false);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let raf = 0;
    let heroX = 48;
    let heroY = 60;
    let vy = -3.2;
    let vx = 1.35;
    const particles: { x: number; y: number; vx: number; vy: number; life: number; color: string }[] = [];

    const platforms = [
      { x: 18, y: 98, w: 72 },
      { x: 112, y: 84, w: 68 },
      { x: 202, y: 96, w: 76 },
    ];

    const spawnBurst = (bx: number, by: number, color: string) => {
      for (let i = 0; i < 10; i++) {
        particles.push({
          x: bx,
          y: by,
          vx: (Math.random() - 0.5) * 3.4,
          vy: -Math.random() * 3 - 0.6,
          life: 24,
          color,
        });
      }
    };

    const render = () => {
      ctx.fillStyle = '#090d1a';
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      // Starlight pixels
      ctx.fillStyle = 'rgba(165, 243, 252, 0.35)';
      for (let i = 0; i < 14; i++) {
        ctx.fillRect((i * 23) % canvas.width, (i * 17 + 9) % 72, 2, 2);
      }

      if (boostRef.current) {
        vy = -5.1;
        spawnBurst(heroX + 6, heroY + 12, '#fcd34d');
        boostRef.current = false;
      }

      vy += 0.21;
      heroX += vx;
      heroY += vy;

      if (heroX > canvas.width - 24) vx = -Math.abs(vx);
      if (heroX < 16) vx = Math.abs(vx);

      // Platform collision + procedural bounce
      for (const p of platforms) {
        if (vy > 0 && heroX + 12 > p.x && heroX < p.x + p.w && heroY + 14 >= p.y && heroY + 14 <= p.y + 9) {
          heroY = p.y - 14;
          vy = -4.2;
          spawnBurst(heroX + 6, p.y, '#67e8f9');
        }
      }
      if (heroY > 96) {
        heroY = 96;
        vy = -4.4;
      }

      // Draw moss-crystal pixel platforms
      for (const p of platforms) {
        ctx.fillStyle = '#1e293b';
        ctx.fillRect(p.x, p.y, p.w, 8);
        ctx.fillStyle = '#34d399';
        ctx.fillRect(p.x, p.y, p.w, 3);
      }

      // Flagpole on right
      ctx.fillStyle = '#cbd5e1';
      ctx.fillRect(264, 58, 2, 38);
      ctx.fillStyle = '#f472b6';
      ctx.fillRect(254, 58, 10, 7);

      // Pixel Hero (Artisan Leo)
      ctx.fillStyle = '#38bdf8';
      ctx.fillRect(Math.round(heroX), Math.round(heroY), 12, 14);
      ctx.fillStyle = '#fde047';
      ctx.fillRect(Math.round(heroX) + 2, Math.round(heroY) - 3, 8, 4);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(Math.round(heroX) + (vx > 0 ? 8 : 2), Math.round(heroY) + 3, 2, 2);

      // Particles
      for (let i = particles.length - 1; i >= 0; i--) {
        const pt = particles[i];
        pt.x += pt.vx;
        pt.y += pt.vy;
        pt.vy += 0.12;
        pt.life--;
        ctx.fillStyle = pt.color;
        ctx.fillRect(Math.round(pt.x), Math.round(pt.y), 3, 3);
        if (pt.life <= 0) particles.splice(i, 1);
      }

      raf = requestAnimationFrame(render);
    };

    raf = requestAnimationFrame(render);
    return () => cancelAnimationFrame(raf);
  }, []);

  return (
    <div
      onClick={() => {
        boostRef.current = true;
        setStompScore((s) => s + 1);
      }}
      className="group relative overflow-hidden rounded-2xl border border-white/12 bg-black/50 p-3 cursor-pointer"
      title="点击画布触发高弹星辉踩踏"
    >
      <div className="mb-2 flex items-center justify-between text-[11px]">
        <span className="font-mono text-violet-200">Canvas 2D · 零外部贴图实时生成</span>
        <span className="rounded-full bg-amber-300/15 px-2 py-0.5 font-mono text-[10px] text-amber-200">
          ★ 连踩 ×{stompScore}（点击起跳）
        </span>
      </div>
      <canvas
        ref={canvasRef}
        width={296}
        height={114}
        className="w-full rounded-xl border border-white/8 bg-[#090d1a]"
      />
    </div>
  );
};

/* 4. Feishu-Lite-Blocks Interactive Slash / + Menu Demo */
const FeishuSlashDemo: React.FC = () => {
  const [blocks, setBlocks] = useState<string[]>([
    '在 Live Preview 按 Enter 保持飞书级呼吸段距',
    '☑ 已兼容原生纯文本 Markdown 存储',
  ]);
  const [menuOpen, setMenuOpen] = useState(false);

  const insertBlock = (text: string) => {
    setBlocks((prev) => [...prev.slice(-2), text]);
    setMenuOpen(false);
  };

  return (
    <div className="relative rounded-2xl border border-white/12 bg-black/40 p-3.5 text-xs">
      <div className="mb-2 flex items-center justify-between text-[10px] font-mono text-white/45">
        <span>Obsidian Live Preview · CodeMirror 6</span>
        <span>点击「+」体验快捷块插入</span>
      </div>

      <div className="space-y-2">
        {blocks.map((b, i) => (
          <div
            key={i}
            className="rounded-lg bg-white/[0.04] px-3 py-1.5 text-[12px] text-white/85 border border-white/6"
          >
            {b}
          </div>
        ))}

        <div className="flex items-center gap-2 pt-0.5">
          <button
            type="button"
            onClick={() => setMenuOpen((o) => !o)}
            className="flex h-6 w-6 items-center justify-center rounded-lg bg-blue-400/20 text-blue-200 border border-blue-300/30 hover:bg-blue-400/35 transition cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5" />
          </button>
          <span
            onClick={() => setMenuOpen(true)}
            className="text-white/40 text-[11px] cursor-text"
          >
            输入 `/` 或点左侧加号唤起飞书块工具栏…
          </span>
        </div>
      </div>

      {menuOpen && (
        <div className="mt-2.5 grid grid-cols-2 gap-1.5 rounded-xl border border-white/15 bg-[#0e1629]/95 p-2 shadow-xl">
          {[
            { label: 'H2 二级标题', val: '## 架构拆解小节' },
            { label: '☑ 待办任务', val: '☐ 验证多端行高一致性' },
            { label: '💡 高亮 Callout', val: '> [!TIP] 段落间距自动映射 CSS 变量' },
            { label: '</> 代码片段', val: '`ViewPlugin.fromClass(...)`' },
          ].map((item) => (
            <button
              key={item.label}
              type="button"
              onClick={() => insertBlock(item.val)}
              className="rounded-lg bg-white/[0.05] px-2.5 py-1.5 text-left text-[11px] text-white/85 hover:bg-blue-400/20 hover:text-white transition cursor-pointer"
            >
              {item.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
};

export const CraftView: React.FC = () => {
  const flagships = CRAFT_PROJECTS.filter((p) => p.tier === 'flagship');
  const wips = CRAFT_PROJECTS.filter((p) => p.tier === 'wip');

  return (
    <div className="mx-auto min-h-screen max-w-6xl px-4 pt-28 pb-24 sm:px-8">
      {/* Section Header */}
      <motion.div
        initial={{ opacity: 0, y: 14 }}
        animate={{ opacity: 1, y: 0 }}
        className="mb-10 flex flex-col justify-between gap-4 sm:flex-row sm:items-end"
      >
        <div>
          <div className="mb-2 inline-flex items-center gap-1.5 rounded-full border border-white/12 bg-white/[0.06] px-3 py-1 text-xs text-cyan-200">
            <Cpu className="h-3.5 w-3.5" />
            <span>Craft & Prototypes · 造物集</span>
          </div>
          <h1 className="text-3xl font-bold tracking-tight text-white sm:text-4xl">
            把想法编译成可触摸的器物
          </h1>
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-white/62">
            横跨全栈 AI Agent、原生 iOS 小组件、纯代码像素肉鸽与编辑器内核插件。既有打磨闭环的交付物，也坦诚保留正在生长的实验半成品。
          </p>
        </div>

        <a
          href="https://github.com/continuing2022"
          target="_blank"
          rel="noreferrer"
          className="inline-flex items-center gap-1.5 self-start rounded-full border border-white/15 bg-white/[0.07] px-4 py-2 text-xs font-medium text-white/85 hover:bg-white/15 hover:text-white transition"
        >
          <span>GitHub @continuing2022</span>
          <ExternalLink className="h-3.5 w-3.5" />
        </a>
      </motion.div>

      {/* Flagship 2x2 Bento Grid */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {flagships.map((proj, idx) => (
          <motion.div
            key={proj.id}
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: idx * 0.06 }}
          >
            <LiquidGlassSurface
              recommended={idx === 0}
              glassBlur={26}
              className="flex h-full flex-col justify-between rounded-[28px] p-6"
            >
              <div
                aria-hidden="true"
                className={`pointer-events-none absolute inset-0 rounded-[28px] bg-gradient-to-br ${proj.accentGradient} opacity-45`}
              />

              <div className="relative z-10 space-y-4">
                {/* Top Meta */}
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/10 px-3 py-1 text-[11px] font-medium text-white">
                    <Sparkles className="h-3 w-3 text-cyan-200" />
                    {proj.statusBadge}
                  </span>
                  <span className="font-mono text-xs text-white/50">{proj.domain}</span>
                </div>

                {/* Title & Desc */}
                <div>
                  <h2 className="text-xl font-bold tracking-tight text-white">{proj.title}</h2>
                  <p className="mt-0.5 text-xs font-medium text-cyan-100/80">{proj.subtitle}</p>
                  <p className="mt-2.5 text-xs sm:text-sm leading-relaxed text-white/72">
                    {proj.description}
                  </p>
                </div>

                {/* Interactive Micro-Preview */}
                {proj.interactiveDemo === 'cupro-rag' && <CuproRagDemo />}
                {proj.interactiveDemo === 'dailo-widget' && <DailoWidgetDemo />}
                {proj.interactiveDemo === 'stomplike-canvas' && <StomplikeCanvasDemo />}
                {proj.interactiveDemo === 'feishu-slash' && <FeishuSlashDemo />}

                {/* Key Highlights */}
                <ul className="space-y-1.5 pt-1 text-xs text-white/75">
                  {proj.highlights.map((hl, i) => (
                    <li key={i} className="flex items-start gap-2">
                      <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-cyan-300/80" />
                      <span>{hl}</span>
                    </li>
                  ))}
                </ul>
              </div>

              {/* Footer Stack & Links */}
              <div className="relative z-10 mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-white/10 pt-4">
                <div className="flex flex-wrap gap-1.5">
                  {proj.techStack.map((tech) => (
                    <span
                      key={tech}
                      className="rounded-lg bg-white/[0.07] px-2 py-0.5 font-mono text-[11px] text-white/75 border border-white/8"
                    >
                      {tech}
                    </span>
                  ))}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {proj.repoUrls.map((repo) => (
                    <a
                      key={repo.url}
                      href={repo.url}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 rounded-full bg-white/12 px-3 py-1.5 text-xs font-medium text-white hover:bg-white/22 transition"
                    >
                      <span>{repo.label}</span>
                      <ExternalLink className="h-3 w-3" />
                    </a>
                  ))}
                </div>
              </div>
            </LiquidGlassSurface>
          </motion.div>
        ))}
      </div>

      {/* WIP / Incubation Lab Row */}
      <div className="mt-12">
        <div className="mb-4 flex items-center gap-2 text-sm font-semibold text-white/85">
          <FlaskConical className="h-4 w-4 text-amber-300" />
          <span>孵化实验与工程工具链（WIP · Living Experiments）</span>
        </div>

        <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
          {wips.map((proj, idx) => (
            <motion.div
              key={proj.id}
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.22 + idx * 0.06 }}
            >
              <LiquidGlassSurface
                glassBlur={22}
                className="flex h-full flex-col justify-between rounded-[24px] p-5"
              >
                <div
                  aria-hidden="true"
                  className={`pointer-events-none absolute inset-0 rounded-[24px] bg-gradient-to-br ${proj.accentGradient} opacity-35`}
                />
                <div className="relative z-10 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="rounded-full border border-amber-300/30 bg-amber-300/12 px-2.5 py-0.5 text-[10px] font-medium text-amber-200">
                      {proj.statusBadge}
                    </span>
                    <Layers className="h-3.5 w-3.5 text-white/40" />
                  </div>

                  <div>
                    <h3 className="text-base font-bold text-white">{proj.title}</h3>
                    <p className="mt-0.5 text-xs text-white/60">{proj.subtitle}</p>
                  </div>

                  <p className="text-xs leading-relaxed text-white/70">{proj.description}</p>
                </div>

                <div className="relative z-10 mt-5 space-y-3 border-t border-white/10 pt-3.5">
                  <div className="flex flex-wrap gap-1">
                    {proj.techStack.map((t) => (
                      <span
                        key={t}
                        className="rounded-md bg-white/[0.06] px-1.5 py-0.5 font-mono text-[10px] text-white/65"
                      >
                        {t}
                      </span>
                    ))}
                  </div>

                  <div className="flex items-center justify-end">
                    {proj.repoUrls.map((r) => (
                      <a
                        key={r.url}
                        href={r.url}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 text-xs font-medium text-cyan-200 hover:text-white transition"
                      >
                        <span>查看源码仓库</span>
                        <ExternalLink className="h-3 w-3" />
                      </a>
                    ))}
                  </div>
                </div>
              </LiquidGlassSurface>
            </motion.div>
          ))}
        </div>
      </div>
    </div>
  );
};
