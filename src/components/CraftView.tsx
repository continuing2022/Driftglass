import React, { useState, useEffect, useRef } from 'react';
import {
  todayPreviewUrl,
  widgetPreviewUrl,
  dailoDemoVideoUrl,
  dailoPosterUrl,
  shiguangDemoVideoUrl,
  shiguangPosterUrl,
} from '../lib/siteArtwork';
import {
  ArrowUpRight,
  Check,
  Flame,
  Maximize2,
  Monitor,
  Pause,
  Plus,
  Play,
  Smartphone,
  Sparkles,
  Utensils,
  X,
} from 'lucide-react';
import { CRAFT_PROJECTS } from '../data/curatedData';
import type { CraftProject } from '../types/space';
import { ChapterOpener } from './ChapterOpener';

type PreviewModalState =
  | {
      kind: 'video';
      title: string;
      subtitle: string;
      videoUrl: string;
      posterUrl?: string;
    }
  | {
      kind: 'iframe';
      project: CraftProject;
      url: string;
    };

/* Shared Seamless Looping Phone Animation Frame (GIF-like zero-chrome video) */
const LoopingPhoneFrame: React.FC<{
  videoUrl: string;
  posterUrl?: string;
  alt: string;
  reducedMotion: boolean;
  onExpand?: () => void;
}> = ({ videoUrl, posterUrl, alt, reducedMotion, onExpand }) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [manualPaused, setManualPaused] = useState(false);
  const [inView, setInView] = useState(false);

  const shouldPlay = inView && !manualPaused && !reducedMotion;

  useEffect(() => {
    const el = videoRef.current;
    if (!el) return;
    const observer = new IntersectionObserver(
      ([entry]) => setInView(entry.isIntersecting),
      { threshold: 0.2 }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const el = videoRef.current;
    if (!el) return;
    if (shouldPlay) {
      el.play().catch(() => {});
    } else {
      el.pause();
    }
  }, [shouldPlay, videoUrl]);

  return (
    <div className="stage-phone-frame stage-phone-loop">
      <div className="stage-phone-screen-wrap">
        <video
          ref={videoRef}
          src={videoUrl}
          poster={posterUrl}
          width={540}
          height={1116}
          loop
          muted
          playsInline
          disablePictureInPicture
          preload="metadata"
          aria-label={alt}
          onClick={onExpand}
          className="stage-phone-video"
        />
        <span className="stage-loop-badge" data-paused={!shouldPlay || undefined}>
          <i aria-hidden="true" />
          <span>{shouldPlay ? 'LOOP' : 'PAUSED'}</span>
        </span>

        <div className="stage-phone-overlay-actions">
          {reducedMotion && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                const el = videoRef.current;
                if (!el) return;
                if (el.paused) {
                  setManualPaused(false);
                  el.play().catch(() => {});
                } else {
                  setManualPaused(true);
                  el.pause();
                }
              }}
              className="stage-phone-mini-btn"
              aria-label={manualPaused ? '播放循环演示' : '暂停循环演示'}
              title={manualPaused ? '播放演示' : '暂停演示'}
            >
              {manualPaused ? <Play size={11} /> : <Pause size={11} />}
            </button>
          )}
          {onExpand && (
            <button
              type="button"
              onClick={onExpand}
              className="stage-phone-mini-btn"
              aria-label={`放大查看 ${alt}`}
              title="放大查看高清循环动画"
            >
              <Maximize2 size={11} />
            </button>
          )}
        </div>
      </div>
    </div>
  );
};

/* 1. CuproAgent SSE + Hybrid RAG — Retro Print Terminal Stage */
const CuproRagDemo: React.FC = () => {
  const [model, setModel] = useState<'DeepSeek' | 'Qwen' | 'Kimi'>('DeepSeek');
  const [streamingText, setStreamingText] = useState(
    '检索命中 [BM25 0.89 + Vector 0.94]：C17200 铍铜经 315°C 固溶时效析出 γ′ 相，抗拉强度达 1380 MPa，兼顾高导电与抗应力松弛。'
  );
  const [isStreaming, setIsStreaming] = useState(false);
  const streamTimer = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearInterval(streamTimer.current), []);

  const triggerStream = () => {
    if (streamTimer.current !== undefined) return;
    setIsStreaming(true);
    const full = `[${model} · SSE STREAM] 融合向量召回与 BM25 词法索引 → 命中《铜合金热处理图谱》§42：控制冷加工率 37% 后保温时效 2h，消除晶界脆性并最大化弹性极限。`;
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
    }, 26);
  };

  return (
    <div className="stage-window stage-window-cupro">
      <div className="stage-window-bar">
        <span className="stage-window-dots" aria-hidden="true">
          <i data-dot="pink" />
          <i data-dot="yellow" />
          <i data-dot="blue" />
        </span>
        <span className="stage-window-title">CUPRO-RAG // HYBRID SSE</span>
      </div>

      <div className="stage-cupro-body">
        <div className="stage-cupro-controls">
          <div className="stage-seg-group" role="group" aria-label="切换推理模型">
            {(['DeepSeek', 'Qwen', 'Kimi'] as const).map((m) => (
              <button
                key={m}
                type="button"
                aria-pressed={model === m}
                onClick={() => setModel(m)}
                className="stage-seg-btn"
              >
                {m}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={triggerStream}
            disabled={isStreaming}
            className="stage-action-btn"
          >
            <Play size={12} aria-hidden="true" />
            <span>{isStreaming ? '流式输出中…' : '模拟检索流'}</span>
          </button>
        </div>

        <div className="stage-pipeline" aria-label="混合检索管线">
          <span className="stage-chip stage-chip-yellow">VECTOR TOP-8</span>
          <span className="stage-arrow">+</span>
          <span className="stage-chip stage-chip-blue">BM25 词法</span>
          <span className="stage-arrow">→</span>
          <span className="stage-chip stage-chip-pink">RERANK 融合</span>
        </div>

        <div className="stage-terminal-output" aria-live="polite">
          <span className="stage-prompt" aria-hidden="true">&gt;_</span>
          <p>
            {streamingText}
            {isStreaming && <span className="stage-cursor" aria-hidden="true" />}
          </p>
        </div>
      </div>
    </div>
  );
};

/* 2. Dailo — Periwinkle Halftone Stage + Paper Habit Widget + Looping Real iPhone Animation */
type DailoMediaItem =
  | { kind: 'video'; url: string; poster?: string; label: string; alt: string }
  | { kind: 'image'; url: string; label: string; alt: string };

const dailoMediaItems: DailoMediaItem[] = [
  ...(dailoDemoVideoUrl
    ? [
        {
          kind: 'video' as const,
          url: dailoDemoVideoUrl,
          poster: dailoPosterUrl ?? todayPreviewUrl,
          label: '实机动画',
          alt: 'Dailo 实机操作循环演示',
        },
      ]
    : []),
  ...(todayPreviewUrl
    ? [{ kind: 'image' as const, url: todayPreviewUrl, label: '今日页', alt: 'Dailo 今日页面实机截图' }]
    : []),
  ...(widgetPreviewUrl
    ? [{ kind: 'image' as const, url: widgetPreviewUrl, label: '小组件', alt: 'Dailo 桌面小组件实机截图' }]
    : []),
];

const DailoWidgetDemo: React.FC<{
  reducedMotion: boolean;
  onPreviewVideo: (state: PreviewModalState) => void;
}> = ({ reducedMotion, onPreviewVideo }) => {
  const [tasks, setTasks] = useState([
    { id: 't1', name: '晨间温水 500ml', time: '08:30', done: true },
    { id: 't2', name: '推拉力量训练', time: '18:30', done: true },
    { id: 't3', name: '睡前阅读 (04:00 日界)', time: '23:15', done: false },
  ]);
  const [activeMedia, setActiveMedia] = useState<DailoMediaItem | undefined>(dailoMediaItems[0]);

  const doneCount = tasks.filter((t) => t.done).length;

  return (
    <div className={`stage-dailo-layout ${activeMedia ? 'has-shot' : ''}`}>
      <div className="stage-window stage-dailo-card">
        <div className="stage-dailo-head">
          <div>
            <span className="stage-eyebrow">WIDGETKIT · LOCAL</span>
            <strong>今日 {doneCount}/{tasks.length}</strong>
          </div>
          <span className="stage-streak-stamp">
            <Flame size={13} aria-hidden="true" />
            <span>{26 + doneCount}D</span>
          </span>
        </div>

        <div className="stage-dailo-list">
          {tasks.map((t) => (
            <button
              key={t.id}
              type="button"
              aria-pressed={t.done}
              onClick={() =>
                setTasks((prev) =>
                  prev.map((x) => (x.id === t.id ? { ...x, done: !x.done } : x))
                )
              }
              className="stage-habit-row"
            >
              <span className="stage-checkbox" data-checked={t.done || undefined} aria-hidden="true">
                {t.done && <Check size={11} strokeWidth={3} />}
              </span>
              <span className="stage-habit-name" data-done={t.done || undefined}>
                {t.name}
              </span>
              <time>{t.time}</time>
            </button>
          ))}
        </div>
        <div className="stage-dailo-foot">点击事项打卡 · 右侧循环播放实机动画</div>
      </div>

      {activeMedia && (
        <div className="stage-phone-showcase">
          {dailoMediaItems.length > 1 && (
            <div className="stage-phone-tabs" role="group" aria-label="切换 Dailo 演示视图">
              {dailoMediaItems.map((item) => (
                <button
                  key={item.label}
                  type="button"
                  aria-pressed={activeMedia.label === item.label}
                  onClick={() => setActiveMedia(item)}
                >
                  {item.label}
                </button>
              ))}
            </div>
          )}

          {activeMedia.kind === 'video' ? (
            <LoopingPhoneFrame
              videoUrl={activeMedia.url}
              posterUrl={activeMedia.poster}
              alt={activeMedia.alt}
              reducedMotion={reducedMotion}
              onExpand={() =>
                onPreviewVideo({
                  kind: 'video',
                  title: 'Dailo · 实机功能循环演示',
                  subtitle: '零云端 iOS 原生打卡、分段日程与桌面小组件同步',
                  videoUrl: activeMedia.url,
                  posterUrl: activeMedia.poster,
                })
              }
            />
          ) : (
            <div className="stage-phone-frame">
              <img
                src={activeMedia.url}
                width={441}
                height={960}
                decoding="async"
                alt={activeMedia.alt}
                loading="lazy"
              />
            </div>
          )}
        </div>
      )}
    </div>
  );
};

/* 3. 食光日记 — Warm Apricot Stage + Four-Meal AI Journal Card + Looping MiniProgram Animation */
const MEAL_SLOTS = [
  {
    id: 'breakfast',
    slot: '早餐',
    time: '08:20',
    dish: '燕麦拿铁 & 太阳蛋吐司',
    styleNote: '暖阳水彩手绘卡 · 已归档食光册',
    nutrition: '约 410 kcal · 蛋白质均衡',
    recorded: true,
  },
  {
    id: 'lunch',
    slot: '午餐',
    time: '12:40',
    dish: '香煎牛肉杂粮碗',
    styleNote: '胶片插画质感 · 份量修正 1.0x',
    nutrition: '约 620 kcal · 膳食纤维充足',
    recorded: true,
  },
  {
    id: 'dinner',
    slot: '晚餐',
    time: '19:10',
    dish: '红油抄手 & 时蔬汤面',
    styleNote: '烟火气手账贴纸 · 任务防陈旧保护',
    nutrition: '约 580 kcal · 碳水温和补充',
    recorded: true,
  },
  {
    id: 'supper',
    slot: '夜宵',
    time: '22:30',
    dish: '热牛奶与两块曲奇',
    styleNote: '星夜插画卡位 · 随时补记温柔收尾',
    nutrition: '约 210 kcal · 睡前轻负担',
    recorded: false,
  },
] as const;

const ShiguangJournalDemo: React.FC<{
  reducedMotion: boolean;
  onPreviewVideo: (state: PreviewModalState) => void;
}> = ({ reducedMotion, onPreviewVideo }) => {
  const [selectedSlotId, setSelectedSlotId] = useState<(typeof MEAL_SLOTS)[number]['id']>('breakfast');
  const currentMeal = MEAL_SLOTS.find((m) => m.id === selectedSlotId) ?? MEAL_SLOTS[0];

  return (
    <div className={`stage-dailo-layout ${shiguangDemoVideoUrl ? 'has-shot' : ''}`}>
      <div className="stage-window stage-shiguang-card">
        <div className="stage-dailo-head">
          <div>
            <span className="stage-eyebrow stage-eyebrow-warm">AIGC FOOD JOURNAL</span>
            <strong>今天吃了什么 · 4 餐卡位</strong>
          </div>
          <span className="stage-streak-stamp stage-shiguang-stamp">
            <Utensils size={12} aria-hidden="true" />
            <span>食光手账</span>
          </span>
        </div>

        <div className="stage-meal-tabs" role="group" aria-label="切换四餐手账卡位">
          {MEAL_SLOTS.map((meal) => (
            <button
              key={meal.id}
              type="button"
              aria-pressed={selectedSlotId === meal.id}
              onClick={() => setSelectedSlotId(meal.id)}
              className="stage-meal-tab"
            >
              <span>{meal.slot}</span>
            </button>
          ))}
        </div>

        <div className="stage-meal-detail">
          <div className="stage-meal-title-row">
            <strong>{currentMeal.dish}</strong>
            <time>{currentMeal.time}</time>
          </div>
          <p className="stage-meal-style">✦ {currentMeal.styleNote}</p>
          <span className="stage-meal-nutri">{currentMeal.nutrition}</span>
        </div>

        <div className="stage-dailo-foot">点击四餐切换手账 · 右侧循环演示小程序</div>
      </div>

      {shiguangDemoVideoUrl && (() => {
        const videoUrl = shiguangDemoVideoUrl;
        return (
          <div className="stage-phone-showcase">
            <span className="stage-phone-kicker">实机循环演示</span>
            <LoopingPhoneFrame
              videoUrl={videoUrl}
              posterUrl={shiguangPosterUrl}
              alt="食光日记小程序实机操作循环演示"
              reducedMotion={reducedMotion}
              onExpand={() =>
                onPreviewVideo({
                  kind: 'video',
                  title: '食光日记 · 小程序实机循环演示',
                  subtitle: '四餐照片记录、AI 风格化手账生成与日历食光收藏',
                  videoUrl,
                  posterUrl: shiguangPosterUrl,
                })
              }
            />
          </div>
        );
      })()}
    </div>
  );
};

/* 4. Stomplike — Poster-Palette Procedural Pixel Jump Stage */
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
    let heroX = 52;
    let heroY = 58;
    let vy = -3.2;
    let vx = 1.4;
    const particles: { x: number; y: number; vx: number; vy: number; life: number; color: string }[] = [];

    const platforms = [
      { x: 20, y: 102, w: 74 },
      { x: 118, y: 82, w: 72 },
      { x: 214, y: 98, w: 74 },
    ];

    const spawnBurst = (bx: number, by: number, color: string) => {
      for (let i = 0; i < 10; i++) {
        particles.push({
          x: bx,
          y: by,
          vx: (Math.random() - 0.5) * 3.6,
          vy: -Math.random() * 3.2 - 0.6,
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

      ctx.fillStyle = '#22276f';
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      ctx.fillStyle = 'rgba(197, 205, 255, 0.55)';
      for (let gx = 14; gx < canvas.width; gx += 24) {
        for (let gy = 14; gy < canvas.height - 16; gy += 22) {
          ctx.fillRect(gx, gy, 2, 2);
        }
      }

      if (boostRef.current) {
        vy = -5.2;
        spawnBurst(heroX + 7, heroY + 14, '#fff090');
        boostRef.current = false;
      }

      vy += 0.21;
      heroX += vx;
      heroY += vy;

      if (heroX > canvas.width - 26) vx = -Math.abs(vx);
      if (heroX < 16) vx = Math.abs(vx);

      for (const p of platforms) {
        if (vy > 0 && heroX + 14 > p.x && heroX < p.x + p.w && heroY + 14 >= p.y && heroY + 14 <= p.y + 9) {
          heroY = p.y - 14;
          vy = -4.3;
          spawnBurst(heroX + 7, p.y, '#f47da6');
        }
      }
      if (heroY > 100) {
        heroY = 100;
        vy = -4.5;
      }

      for (const p of platforms) {
        ctx.fillStyle = '#141747';
        ctx.fillRect(p.x + 4, p.y + 4, p.w, 10);
        ctx.fillStyle = '#f785ac';
        ctx.fillRect(p.x, p.y, p.w, 10);
        ctx.fillStyle = '#fffbf1';
        ctx.fillRect(p.x, p.y, p.w, 2);
      }

      ctx.fillStyle = '#fffbf1';
      ctx.fillRect(274, 54, 3, 44);
      ctx.fillStyle = '#f47da6';
      ctx.fillRect(261, 54, 13, 9);

      const hx = Math.round(heroX);
      const hy = Math.round(heroY);
      ctx.fillStyle = '#f785ac';
      ctx.fillRect(hx + 3, hy + 3, 14, 14);
      ctx.fillStyle = '#fff090';
      ctx.fillRect(hx, hy, 14, 14);
      ctx.fillStyle = '#1a1919';
      ctx.fillRect(hx + (vx > 0 ? 9 : 3), hy + 4, 3, 3);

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
    <button
      type="button"
      onClick={() => {
        boostRef.current = true;
        setStompScore((s) => s + 1);
        requestFrame.current();
      }}
      className="stage-stomp-frame"
      title="点击画布触发高弹星辉踩踏"
    >
      <span className="stage-stomp-hud">
        <span className="stage-stomp-tag">WORLD 1-1 · 跃迁王国</span>
        <span className="stage-stomp-score">连踩 ×{stompScore} · 点击起跳 ↑</span>
      </span>
      <canvas
        ref={canvasRef}
        width={312}
        height={124}
        className="stage-stomp-canvas"
      />
    </button>
  );
}

/* 5. Feishu-Lite-Blocks — Warm Sand Grid + Paper Sheet + Cobalt '+' Menu */
const FeishuSlashDemo: React.FC = () => {
  const [blocks, setBlocks] = useState<string[]>([
    'Enter 分段呼吸感 · Shift+Enter 紧凑换行',
    '☑ 底层 100% 保持干净本地 Markdown',
  ]);
  const [menuOpen, setMenuOpen] = useState(false);

  const insertBlock = (text: string) => {
    setBlocks((prev) => [...prev.slice(-2), text]);
    setMenuOpen(false);
  };

  return (
    <div className="stage-window stage-feishu-sheet">
      <div className="stage-feishu-ruler">
        <span>OBSIDIAN · CODEMIRROR 6</span>
        <span>LIVE PREVIEW</span>
      </div>

      <div className="stage-feishu-lines">
        {blocks.map((b, i) => (
          <div key={i} className="stage-feishu-block">
            {b}
          </div>
        ))}

        <div className="stage-feishu-trigger-row">
          <button
            type="button"
            aria-expanded={menuOpen}
            onClick={() => setMenuOpen((o) => !o)}
            className="stage-plus-btn"
            aria-label="打开快捷块插入菜单"
          >
            <Plus size={16} strokeWidth={3} />
          </button>
          <button
            type="button"
            onClick={() => setMenuOpen((o) => !o)}
            className="stage-feishu-placeholder"
          >
            {menuOpen ? '选择要插入的文档块…' : '点击左侧「+」体验飞书式块插入…'}
          </button>
        </div>
      </div>

      {menuOpen && (
        <div className="stage-feishu-menu" role="group" aria-label="插入块类型">
          {[
            { code: 'H2', label: '二级标题', val: '## 架构拆解小节' },
            { code: '☑', label: '待办任务', val: '☐ 验证多端行高一致性' },
            { code: '★', label: '高亮标注', val: '> [!TIP] 段距自动映射 CSS 变量' },
            { code: '</>', label: '代码片段', val: '`ViewPlugin.fromClass(...)`' },
          ].map((item) => (
            <button
              key={item.label}
              type="button"
              onClick={() => insertBlock(item.val)}
              className="stage-feishu-menu-item"
            >
              <strong>{item.code}</strong>
              <span>{item.label}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
};

/* Theater Modal for 1:1 Looping Video Inspection & Lazy-Mounted Project Iframe Sandbox */
const CraftPreviewModal: React.FC<{
  preview: PreviewModalState;
  onClose: () => void;
}> = ({ preview, onClose }) => {
  const dialogRef = useRef<HTMLDialogElement | null>(null);
  const [viewport, setViewport] = useState<'desktop' | 'mobile'>('desktop');

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    const prevOverflow = document.body.style.overflow;
    dialog.showModal();
    document.body.style.overflow = 'hidden';
    return () => {
      dialog.close();
      document.body.style.overflow = prevOverflow;
    };
  }, []);

  return (
    <dialog
      ref={dialogRef}
      aria-label={preview.kind === 'video' ? preview.title : preview.project.title}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className={`craft-preview-dialog-shell ${
        preview.kind === 'iframe' ? 'is-sandbox' : 'is-video'
      }`}
    >
      <div className="craft-preview-dialog">
        <header className="note-dialog-head">
          <div className="note-dialog-meta">
            <span className="note-dialog-mode-title">
              {preview.kind === 'video' ? 'LOOP SHOWCASE // 实机循环演示' : 'LIVE SANDBOX // 在线沙盒'}
            </span>
            <strong className="craft-preview-head-title">
              {preview.kind === 'video' ? preview.title : preview.project.title}
            </strong>
          </div>

          <div className="note-dialog-actions">
            {preview.kind === 'iframe' && (
              <>
                <div className="stage-seg-group" role="group" aria-label="切换预览视口">
                  <button
                    type="button"
                    aria-pressed={viewport === 'desktop'}
                    onClick={() => setViewport('desktop')}
                    className="stage-seg-btn"
                  >
                    <Monitor size={12} aria-hidden="true" /> 桌面
                  </button>
                  <button
                    type="button"
                    aria-pressed={viewport === 'mobile'}
                    onClick={() => setViewport('mobile')}
                    className="stage-seg-btn"
                  >
                    <Smartphone size={12} aria-hidden="true" /> 手机
                  </button>
                </div>
                <a
                  href={preview.url}
                  target="_blank"
                  rel="noreferrer"
                  className="note-tool-btn"
                >
                  <span>新窗口打开</span>
                  <ArrowUpRight size={13} aria-hidden="true" />
                </a>
              </>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="关闭预览"
              className="note-tool-btn note-tool-close"
            >
              <X size={16} strokeWidth={2.5} />
            </button>
          </div>
        </header>

        <div className="craft-preview-body">
          {preview.kind === 'video' ? (
            <div className="craft-video-lightbox">
              <div className="stage-phone-frame craft-lightbox-phone">
                <video
                  src={preview.videoUrl}
                  poster={preview.posterUrl}
                  width={540}
                  height={1116}
                  autoPlay
                  loop
                  muted
                  playsInline
                  disablePictureInPicture
                />
              </div>
              <p className="craft-lightbox-caption">{preview.subtitle}</p>
            </div>
          ) : (
            <div className="craft-sandbox-frame-wrap" data-viewport={viewport}>
              <iframe
                src={preview.url}
                title={`${preview.project.title} 在线预览`}
                loading="lazy"
                allow="fullscreen; clipboard-read; clipboard-write"
                className="craft-sandbox-iframe"
              />
            </div>
          )}
        </div>
      </div>
    </dialog>
  );
};

type CraftFilter = 'all' | 'ai' | 'app' | 'engine';

const CRAFT_FILTERS: { id: CraftFilter; label: string }[] = [
  { id: 'all', label: '全部展品' },
  { id: 'ai', label: 'AI 与全栈' },
  { id: 'app', label: '原生与跨端' },
  { id: 'engine', label: '游戏与编辑器' },
];

function matchCraftFilter(project: CraftProject, filter: CraftFilter): boolean {
  if (filter === 'all') return true;
  if (filter === 'ai') return ['cupro', 'chart-the-map', 'agent-skills'].includes(project.id);
  if (filter === 'app') return ['dailo', 'ledger-ai'].includes(project.id);
  return ['stomplike', 'feishu-blocks', 'continuing-zine'].includes(project.id);
}

export const CraftView: React.FC<{ reduceMotion: boolean }> = ({ reduceMotion }) => {
  const [filter, setFilter] = useState<CraftFilter>('all');
  const [previewModal, setPreviewModal] = useState<PreviewModalState | null>(null);

  useEffect(() => {
    const ensureProjectVisible = () => {
      if (window.location.hash.startsWith('#project-')) {
        setFilter('all');
      }
    };
    window.addEventListener('hashchange', ensureProjectVisible);
    return () => window.removeEventListener('hashchange', ensureProjectVisible);
  }, []);

  const allFlagships = CRAFT_PROJECTS.filter((project) => project.tier === 'flagship');
  const allExperiments = CRAFT_PROJECTS.filter((project) => project.tier === 'wip');
  const flagships = allFlagships.filter((project) => matchCraftFilter(project, filter));
  const experiments = allExperiments.filter((project) => matchCraftFilter(project, filter));
  const hasOddFlagships = flagships.length % 2 === 1;

  return (
    <section id="work" aria-labelledby="work-title" className="craft-section">
      <ChapterOpener
        num="01"
        kicker="CRAFT & EXHIBITION"
        titleId="work-title"
        title="作品"
        display={['SHIP', 'IT.']}
        tone="blue"
        lead="独立开发的应用、小程序、插件和像素游戏。每张展板都能直接在页面里交互试玩，或观看实机循环演示。"
        stats={[
          { value: String(allFlagships.length).padStart(2, '0'), label: '旗舰展板' },
          { value: String(allExperiments.length).padStart(2, '0'), label: '孵化切片' },
          {
            value: String(CRAFT_PROJECTS.filter((p) => p.interactiveDemo).length).padStart(2, '0'),
            label: '实机交互',
          },
        ]}
        actions={
          <a
            className="poster-button poster-button-primary"
            href="https://github.com/continuing2022"
            target="_blank"
            rel="noreferrer"
          >
            GitHub 全部仓库 <ArrowUpRight size={16} aria-hidden="true" />
          </a>
        }
      />
      <div className="page-width content-page">
        <div className="chapter-subhead craft-toolbar-bar">
          <span>EXHIBITION // 互动作品展厅</span>
          <i />
          <div className="craft-filter-tabs" role="group" aria-label="按方向筛选作品">
            {CRAFT_FILTERS.map((item) => {
              const count = CRAFT_PROJECTS.filter((p) => matchCraftFilter(p, item.id)).length;
              return (
                <button
                  key={item.id}
                  type="button"
                  aria-pressed={filter === item.id}
                  onClick={() => setFilter(item.id)}
                  className="craft-filter-tab"
                >
                  <span>{item.label}</span>
                  <em>{String(count).padStart(2, '0')}</em>
                </button>
              );
            })}
          </div>
        </div>

        {flagships.length > 0 && (
          <div className="craft-exhibition-grid">
            {flagships.map((project, index) => (
              <article
                key={project.id}
                id={`project-${project.id}`}
                tabIndex={-1}
                className={`craft-poster-card ${
                  hasOddFlagships && index === 0 ? 'craft-poster-card-featured' : ''
                }`}
              >
                <div className="craft-poster-stage" data-stage={project.id}>
                  <div className="craft-stage-top-strip">
                    <div className="craft-stage-badge">
                      <span>NO.0{allFlagships.findIndex((p) => p.id === project.id) + 1}</span>
                      <i>·</i>
                      <span>INTERACTIVE STAGE</span>
                    </div>
                    <span className="craft-stage-domain-pill">{project.domain}</span>
                  </div>

                  {project.interactiveDemo === 'cupro-rag' && <CuproRagDemo />}
                  {project.interactiveDemo === 'dailo-widget' && (
                    <DailoWidgetDemo
                      reducedMotion={reduceMotion}
                      onPreviewVideo={setPreviewModal}
                    />
                  )}
                  {project.interactiveDemo === 'shiguang-journal' && (
                    <ShiguangJournalDemo
                      reducedMotion={reduceMotion}
                      onPreviewVideo={setPreviewModal}
                    />
                  )}
                  {project.interactiveDemo === 'stomplike-canvas' && (
                    <StomplikeCanvasDemo reducedMotion={reduceMotion} />
                  )}
                  {project.interactiveDemo === 'feishu-slash' && <FeishuSlashDemo />}
                </div>

                <div className="craft-poster-body">
                  <div className="craft-caption-head">
                    <div>
                      <span className="craft-status-kicker">{project.statusBadge}</span>
                      <h3>{project.title}</h3>
                      <p className="craft-subtitle">{project.subtitle}</p>
                    </div>
                  </div>

                  <p className="craft-description">{project.description}</p>

                  <details className="craft-highlights-drawer">
                    <summary>
                      <span>工程拆解与关键设计 ({project.highlights.length})</span>
                    </summary>
                    <ul className="craft-highlights-list">
                      {project.highlights.map((highlight) => (
                        <li key={highlight}>{highlight}</li>
                      ))}
                    </ul>
                  </details>

                  <ProjectLinks project={project} onOpenSandbox={setPreviewModal} />
                </div>
              </article>
            ))}
          </div>
        )}

        {experiments.length > 0 && (
          <section className="craft-wip-section" aria-labelledby="experiments-title">
            <div className="craft-wip-header">
              <div>
                <span className="section-eyebrow">LAB // WORK IN PROGRESS &amp; TOOLKITS</span>
                <h3 id="experiments-title">孵化与实验切片<span>.</span></h3>
              </div>
              <span className="craft-wip-note">
                <Sparkles size={14} aria-hidden="true" /> 探索中的跨端原型、自动化技能集与本站架构
              </span>
            </div>

            <div className="craft-wip-grid">
              {experiments.map((project, idx) => (
                <article
                  key={project.id}
                  id={`project-${project.id}`}
                  tabIndex={-1}
                  className="craft-wip-ticket"
                  data-tape={idx % 3}
                >
                  <div className="craft-wip-top">
                    <span className="craft-wip-num">
                      LAB · 0{allExperiments.findIndex((p) => p.id === project.id) + 1}
                    </span>
                    <span className="craft-domain-stamp">{project.domain}</span>
                  </div>
                  <h4>{project.title}</h4>
                  <p className="craft-subtitle">{project.subtitle}</p>
                  <p className="craft-description">{project.description}</p>
                  <ProjectLinks project={project} onOpenSandbox={setPreviewModal} />
                </article>
              ))}
            </div>
          </section>
        )}
      </div>

      {previewModal && (
        <CraftPreviewModal preview={previewModal} onClose={() => setPreviewModal(null)} />
      )}
    </section>
  );
};

function ProjectLinks({
  project,
  onOpenSandbox,
}: {
  project: CraftProject;
  onOpenSandbox: (state: PreviewModalState) => void;
}) {
  return (
    <footer className="craft-card-footer">
      <div className="craft-tech-tags" aria-label="技术栈">
        {project.techStack.map((tech) => (
          <span key={tech}>{tech}</span>
        ))}
      </div>
      <div className="craft-repo-links">
        {project.liveUrl && ((liveUrl) => (
          <button
            type="button"
            onClick={() =>
              onOpenSandbox({
                kind: 'iframe',
                project,
                url: liveUrl,
              })
            }
            className="craft-repo-btn craft-sandbox-btn"
          >
            <Play size={12} aria-hidden="true" />
            <span>{project.liveLabel ?? '在线试玩'}</span>
          </button>
        ))(project.liveUrl)}
        {project.repoUrls.map((repo) => (
          <a
            className="craft-repo-btn"
            key={repo.url}
            href={repo.url}
            target="_blank"
            rel="noreferrer"
          >
            <span>{repo.label}</span>
            <ArrowUpRight size={14} aria-hidden="true" />
          </a>
        ))}
      </div>
    </footer>
  );
}
