import React, { useState, useEffect, useRef } from 'react';
import { todayPreviewUrl, widgetPreviewUrl } from '../lib/siteArtwork';
import {
  ExternalLink,
  CheckCircle2,
  Circle,
  Flame,
  Plus,
  Play,
} from 'lucide-react';
import { CRAFT_PROJECTS } from '../data/curatedData';

/* 1. CuproAgent SSE + Hybrid RAG Interactive Micro-Preview */
const CuproRagDemo: React.FC = () => {
  const [model, setModel] = useState<'DeepSeek' | 'Qwen' | 'Kimi'>('DeepSeek');
  const [streamingText, setStreamingText] = useState(
    '检索示例（BM25 0.89 + Vector 0.94）：C17200 铍铜经 315°C 固溶时效析出 γ′ 相，抗拉强度可达 1380 MPa，兼顾高导电与抗应力松弛…'
  );
  const [isStreaming, setIsStreaming] = useState(false);
  const streamTimer = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearInterval(streamTimer.current), []);

  const triggerStream = () => {
    if (streamTimer.current !== undefined) return;
    setIsStreaming(true);
    const full = `[${model} · SSE Stream] 正在融合向量召回与 BM25 词法索引… 命中《铜合金热处理图谱》第 42 节：控制冷加工率 37% 后进行 2h 保温时效，可消除晶界脆性并最大化弹性极限。`;
    setStreamingText('');
    let i = 0;
    streamTimer.current = window.setInterval(() => {
      i += 3;
      setStreamingText(full.slice(0, i));
      if (i >= full.length) {
        window.clearInterval(streamTimer.current);
        streamTimer.current = undefined;
        setIsStreaming(false);
      }
    }, 28);
  };

  return (
    <div className="rounded-lg border border-white/12 bg-black/25 p-3.5 text-xs">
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
          disabled={isStreaming}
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
const dailoShots = [
  { url: widgetPreviewUrl, label: '小组件', alt: 'Dailo 桌面小组件截图' },
  { url: todayPreviewUrl, label: '今日页', alt: 'Dailo 今日页面截图' },
].flatMap(({ url, ...shot }) => url ? [{ ...shot, url }] : []);

const DailoWidgetDemo: React.FC = () => {
  const [tasks, setTasks] = useState([
    { id: 't1', name: '晨间温水 500ml', time: '08:30', done: true },
    { id: 't2', name: '推拉力量训练', time: '18:30', done: true },
    { id: 't3', name: '睡前阅读 30m (04:00 日界)', time: '23:15', done: false },
  ]);
  const [activeShot, setActiveShot] = useState<(typeof dailoShots)[number] | undefined>(dailoShots[0]);

  const doneCount = tasks.filter((t) => t.done).length;

  return (
    <div className={`grid grid-cols-1 gap-3 rounded-lg border border-white/12 bg-black/25 p-3.5 ${activeShot ? 'sm:grid-cols-2' : ''}`}>
      {/* Interactive iOS Widget Simulation */}
      <div className="flex flex-col justify-between rounded-lg bg-[#30382e] border border-white/12 p-3">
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

        <div className="text-[10px] text-white/40">点选任务切换完成状态</div>
      </div>

      {activeShot && <div className="relative flex flex-col items-center justify-between overflow-hidden rounded-lg border border-white/10 bg-[#22241f] p-2">
        <div className="mb-1.5 flex w-full items-center justify-between px-1">
          <span className="text-[10px] font-mono text-white/50">Dailo 实机截图</span>
          <div className="flex gap-1">
            {dailoShots.map((shot) => (
              <button
                key={shot.label}
                type="button"
                onClick={() => setActiveShot(shot)}
                className={`rounded px-1.5 py-0.5 text-[10px] cursor-pointer ${
                  activeShot === shot ? 'bg-white/18 text-white' : 'text-white/45'
                }`}
              >
                {shot.label}
              </button>
            ))}
          </div>
        </div>
        <img
          src={activeShot.url}
          width={441}
          height={960}
          decoding="async"
          alt={activeShot.alt}
          className="h-32 w-auto rounded-xl object-contain shadow-md"
          loading="lazy"
        />
      </div>}
    </div>
  );
};

/* 3. Stomplike Procedural Pixel Physics Mini-Canvas */
function StomplikeCanvasDemo({ reducedMotion }: { reducedMotion: boolean }) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [stompScore, setStompScore] = useState(12);
  const boostRef = useRef(false);
  const requestFrame = useRef(() => {});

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

    let visible = false;
    let renderedAt = 0;
    const render = (time: number) => {
      raf = 0;
      if (!reducedMotion && renderedAt && time - renderedAt < 15) {
        schedule();
        return;
      }
      renderedAt = time;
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

      if (!reducedMotion) schedule();
    };

    const schedule = () => {
      if (visible && !document.hidden && !raf) raf = requestAnimationFrame(render);
    };
    const observer = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      if (visible) schedule();
      else {
        cancelAnimationFrame(raf);
        raf = 0;
      }
    });
    requestFrame.current = schedule;
    observer.observe(canvas);
    document.addEventListener('visibilitychange', schedule);
    return () => {
      observer.disconnect();
      document.removeEventListener('visibilitychange', schedule);
      cancelAnimationFrame(raf);
      requestFrame.current = () => {};
    };
  }, [reducedMotion]);

  return (
    <button type="button"
      onClick={() => {
        boostRef.current = true;
        setStompScore((s) => s + 1);
        requestFrame.current();
      }}
      className="group relative w-full overflow-hidden rounded-2xl border border-white/12 bg-black/50 p-3 text-left cursor-pointer"
      title="点击画布触发高弹星辉踩踏"
    >
      <span className="mb-2 flex items-center justify-between text-[11px]">
        <span className="font-mono text-violet-200">像素游戏预览</span>
        <span className="rounded-full bg-amber-300/15 px-2 py-0.5 font-mono text-[10px] text-amber-200">
          连踩 ×{stompScore} · 点击起跳
        </span>
      </span>
      <canvas
        ref={canvasRef}
        width={296}
        height={114}
        className="w-full rounded-xl border border-white/8 bg-[#090d1a]"
      />
    </button>
  );
}

/* 4. Feishu-Lite-Blocks Interactive Slash / + Menu Demo */
const FeishuSlashDemo: React.FC = () => {
  const [blocks, setBlocks] = useState<string[]>([
    '在 Obsidian 中按 Enter 新建段落',
    '☑  文件以 Markdown 保存',
  ]);
  const [menuOpen, setMenuOpen] = useState(false);

  const insertBlock = (text: string) => {
    setBlocks((prev) => [...prev.slice(-2), text]);
    setMenuOpen(false);
  };

  return (
    <div className="relative rounded-lg border border-white/12 bg-black/25 p-3.5 text-xs">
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
            选择要插入的内容…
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

export const CraftView: React.FC<{ reduceMotion: boolean }> = ({ reduceMotion }) => {
  const flagships = CRAFT_PROJECTS.filter((project) => project.tier === 'flagship');
  const experiments = CRAFT_PROJECTS.filter((project) => project.tier === 'wip');

  return (
    <section id="work" aria-labelledby="work-title" className="page-width content-page craft-page">
      <header className="content-heading">
        <div>
          <h2 id="work-title">作品<span>.</span></h2>
          <p>自己做的应用、插件和游戏。有些项目可以直接在这里试用。</p>
        </div>
        <a className="text-link" href="https://github.com/continuing2022" target="_blank" rel="noreferrer">
          GitHub <ExternalLink size={14} aria-hidden="true" />
        </a>
      </header>

      <div className="project-grid">
        {flagships.map((project) => (
          <article key={project.id} id={`project-${project.id}`} tabIndex={-1} className="project">
            <div className="project-meta">{project.domain}</div>
            <h3>{project.title}</h3>
            <p className="project-subtitle">{project.subtitle}</p>
            <p className="project-description">{project.description}</p>

            <div className="project-preview">
              {project.interactiveDemo === 'cupro-rag' && <CuproRagDemo />}
              {project.interactiveDemo === 'dailo-widget' && <DailoWidgetDemo />}
              {project.interactiveDemo === 'stomplike-canvas' && <StomplikeCanvasDemo reducedMotion={reduceMotion} />}
              {project.interactiveDemo === 'feishu-slash' && <FeishuSlashDemo />}
            </div>

            <ul className="project-highlights">
              {project.highlights.map((highlight) => <li key={highlight}>{highlight}</li>)}
            </ul>
            <ProjectLinks project={project} />
          </article>
        ))}
      </div>

      <section className="project-experiments" aria-labelledby="experiments-title">
        <h3 id="experiments-title">进行中的项目</h3>
        <div className="project-grid">
          {experiments.map((project) => (
            <article key={project.id} id={`project-${project.id}`} tabIndex={-1} className="project">
              <div className="project-meta">{project.domain}</div>
              <h4>{project.title}</h4>
              <p className="project-subtitle">{project.subtitle}</p>
              <p className="project-description">{project.description}</p>
              <ProjectLinks project={project} />
            </article>
          ))}
        </div>
      </section>
    </section>
  );
};

function ProjectLinks({ project }: { project: (typeof CRAFT_PROJECTS)[number] }) {
  return (
    <footer className="project-footer">
      <span>{project.techStack.join(' · ')}</span>
      <div>
        {project.repoUrls.map((repo) => (
          <a className="text-link" key={repo.url} href={repo.url} target="_blank" rel="noreferrer">
            {repo.label} <ExternalLink size={13} aria-hidden="true" />
          </a>
        ))}
      </div>
    </footer>
  );
}
