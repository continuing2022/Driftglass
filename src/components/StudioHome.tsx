import { useEffect, useRef, useState, type CSSProperties } from 'react';
import type { OopsStageController } from './oopsStage';

import type { StudioMode } from '../lib/studioLocation';
export type { StudioMode } from '../lib/studioLocation';

function Wordmark({ className }: { className: string }) {
  return (
    <span className={className} aria-hidden="true">
      <span>m</span>
      <span>a</span>
      <span>k</span>
      <span>e</span>
      <span className="bang">!</span>
    </span>
  );
}

function ParticleWord({ reducedMotion }: { reducedMotion: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const [painted, setPainted] = useState(false);
  const [energy, setEnergy] = useState(0);
  const energyRef = useRef(0);
  energyRef.current = energy;

  useEffect(() => {
    const canvas = ref.current;
    const context = canvas?.getContext('2d');
    const sample = document.createElement('canvas');
    const mask = sample.getContext('2d', { willReadFrequently: true });
    if (!canvas || !context || !mask) return;

    const points: { x: number; y: number; dx: number; dy: number; radius: number; red: boolean }[] = [];
    const pointer = { x: -1000, y: -1000 };
    const burst = { x: 0, y: 0, force: 0 };
    let visible = false;
    let active = true;
    let frame = 0;
    let width = 0;
    let height = 0;

    function draw() {
      frame = 0;
      let moving = false;
      const energy = energyRef.current;
      const time = performance.now() * 0.001;
      burst.force *= 0.89;
      context!.clearRect(0, 0, width, height);
      for (const p of points) {
        const x = p.x - pointer.x;
        const y = p.y - pointer.y;
        const distance = Math.max(1, Math.hypot(x, y));
        const push = reducedMotion ? 0 : Math.max(0, 68 + energy * 30 - distance) * (0.56 + energy * 0.14);
        const fromBurstX = p.x - burst.x;
        const fromBurstY = p.y - burst.y;
        const burstDistance = Math.max(4, Math.hypot(fromBurstX, fromBurstY));
        const blast = burst.force * Math.max(0, 1 - burstDistance / 180);
        const dx = (x / distance) * push + fromBurstX / burstDistance * blast - p.dx;
        const dy = (y / distance) * push + fromBurstY / burstDistance * blast - p.dy;
        p.dx += dx * (0.16 + energy * 0.055);
        p.dy += dy * (0.16 + energy * 0.055);
        if (Math.abs(dx) + Math.abs(dy) > 0.14) moving = true;
        const jitter = reducedMotion ? 0 : energy * energy * 1.35;
        context!.fillStyle = p.red ? '#ff3d17' : energy === 2 && p.radius > 1.17 ? '#6d4c9f' : '#0e0e0e';
        context!.beginPath();
        context!.arc(p.x + p.dx + Math.sin(time * 4 + p.x * 0.08) * jitter,
          p.y + p.dy + Math.cos(time * 3 + p.y * 0.08) * jitter, p.radius, 0, Math.PI * 2);
        context!.fill();
      }
      if (moving || energy > 0 || burst.force > 0.1) schedule();
    }

    function schedule() {
      if (!frame && visible && !reducedMotion) frame = requestAnimationFrame(draw);
    }

    function resize() {
      if (!canvas || !mask || !context) return;
      width = canvas.clientWidth;
      height = canvas.clientHeight;
      if (!width || !height) return;
      const pixelRatio = Math.min(window.devicePixelRatio, 2);
      canvas.width = width * pixelRatio;
      canvas.height = height * pixelRatio;
      context.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
      sample.width = width;
      sample.height = height;
      mask.clearRect(0, 0, width, height);
      mask.font = '900 100px "Figtree Variable", system-ui';
      const fontSize = Math.floor((width * 82) / mask.measureText('make!').width);
      mask.font = `900 ${fontSize}px "Figtree Variable", system-ui`;
      const full = mask.measureText('make!');
      const textX = (width - full.width) / 2;
      const textY = (height + full.actualBoundingBoxAscent - full.actualBoundingBoxDescent) / 2;
      mask.fillStyle = '#000';
      mask.fillText('make', textX, textY);
      mask.fillStyle = '#f00';
      mask.fillText('!', textX + mask.measureText('make').width, textY);
      const pixels = mask.getImageData(0, 0, width, height).data;
      points.length = 0;
      for (let y = 0; y < height; y += 4) {
        for (let x = 0; x < width; x += 4) {
          const index = (y * width + x) * 4;
          if (pixels[index + 3] > 150) {
            points.push({
              x: x + Math.sin(x * 7 + y * 3) * 1.1,
              y: y + Math.cos(y * 7 + x) * 1.1,
              dx: 0,
              dy: 0,
              radius: 0.8 + ((x + y * 19) % 11) / 20,
              red: pixels[index] > 100,
            });
          }
        }
      }
      cancelAnimationFrame(frame);
      draw();
      setPainted(true);
    }

    const track = (event: PointerEvent) => {
      const rect = canvas.getBoundingClientRect();
      pointer.x = event.clientX - rect.left;
      pointer.y = event.clientY - rect.top;
      schedule();
    };
    const clear = () => {
      pointer.x = -1000;
      pointer.y = -1000;
      schedule();
    };

    function scatter(event: MouseEvent) {
      if (!canvas) return;
      const rect = canvas.getBoundingClientRect();
      burst.x = event.clientX - rect.left;
      burst.y = event.clientY - rect.top;
      burst.force = 82 + energyRef.current * 28;
      schedule();
    }

    canvas.addEventListener('click', scatter);
    canvas.addEventListener('pointermove', track);
    canvas.addEventListener('pointerleave', clear);
    const observer = new ResizeObserver(resize);
    observer.observe(canvas);
    const visibility = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      cancelAnimationFrame(frame);
      frame = 0;
      if (visible) draw();
    });
    visibility.observe(canvas);
    void document.fonts.ready.then(() => {
      if (active) resize();
    });

    return () => {
      active = false;
      observer.disconnect();
      visibility.disconnect();
      cancelAnimationFrame(frame);
      canvas.removeEventListener('click', scatter);
      canvas.removeEventListener('pointermove', track);
      canvas.removeEventListener('pointerleave', clear);
    };
  }, [energy, reducedMotion]);

  return (
    <>
    <div className="quiet-art" role="img" aria-label="make! 点阵字样" data-painted={painted}>
      <span className="quiet-art__orb" aria-hidden="true" />
      <Wordmark className="quiet-word" />
      <canvas className="particle-word" ref={ref} aria-hidden="true" />
    </div>
    {!reducedMotion && (
      <div className="quiet-particle-settings" role="group" aria-label="点阵活动强度">
        {['Calm', 'Balanced', 'Chaos'].map((label, index) => (
          <button className="chip" type="button" key={label} aria-pressed={energy === index}
            onClick={() => setEnergy(index)}>{label}</button>
        ))}
      </div>
    )}
    </>
  );
}

export function OopsWebGLCanvas({
  active,
  gravity,
  dualityProgress,
  stageRef,
  onAccident,
  onReadyChange,
}: {
  active: boolean;
  gravity: boolean;
  dualityProgress: number;
  stageRef: React.MutableRefObject<OopsStageController | null>;
  onAccident: () => void;
  onReadyChange: (ready: boolean, unavailable: boolean) => void;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const sceneSettings = useRef({ gravity, dualityProgress });
  sceneSettings.current = { gravity, dualityProgress };
  const callbacksRef = useRef({ onAccident, onReadyChange });
  callbacksRef.current = { onAccident, onReadyChange };

  useEffect(() => {
    if (!active) {
      document.documentElement.classList.remove('gl');
      document.documentElement.classList.add('no-gl');
      callbacksRef.current.onReadyChange(false, false);
      return;
    }

    const canvas = canvasRef.current;
    if (!canvas) return;
    let mounted = true;

    void import('./oopsStage')
      .then(({ createOopsStage }) => {
        if (!mounted) return;
        const controller = createOopsStage(canvas, {
          onAccident: () => callbacksRef.current.onAccident(),
          onReady: () => {
            if (!mounted) return;
            document.documentElement.classList.add('gl');
            document.documentElement.classList.remove('no-gl');
            callbacksRef.current.onReadyChange(true, false);
          },
          onLost: () => {
            if (!mounted) return;
            document.documentElement.classList.remove('gl');
            document.documentElement.classList.add('no-gl');
            callbacksRef.current.onReadyChange(false, true);
          },
        });
        stageRef.current = controller;
        controller.setGravity(sceneSettings.current.gravity);
        controller.setDualityProgress(sceneSettings.current.dualityProgress);
      })
      .catch(() => {
        if (!mounted) return;
        document.documentElement.classList.remove('gl');
        document.documentElement.classList.add('no-gl');
        callbacksRef.current.onReadyChange(false, true);
      });

    return () => {
      mounted = false;
      stageRef.current?.dispose();
      stageRef.current = null;
      document.documentElement.classList.remove('gl');
    };
  }, [active, stageRef]);

  useEffect(() => {
    stageRef.current?.setGravity(gravity);
  }, [gravity, stageRef]);

  useEffect(() => {
    stageRef.current?.setDualityProgress(dualityProgress);
  }, [dualityProgress, stageRef]);

  if (!active) return null;
  return <canvas ref={canvasRef} className="gl" aria-hidden="true" />;
}

export function StudioHome({
  mode,
  reducedMotion,
  stageReady,
  stageUnavailable,
  gravity,
  accidents,
  onToggleGravity,
  onTidyUp,
  onDropPiece,
}: {
  mode: StudioMode;
  reducedMotion: boolean;
  stageReady: boolean;
  stageUnavailable: boolean;
  gravity: boolean;
  accidents: number;
  onToggleGravity: () => void;
  onTidyUp: () => void;
  onDropPiece: () => void;
}) {
  if (mode === 'quiet') {
    return (
      <section id="home" className="quiet-hero tone-paper" data-tone="paper" aria-labelledby="home-title">
        <div className="quiet-hero__inner quiet-intro">
          <div className="quiet-copy">
            <p className="label">(00) Continuing · Independent Maker</p>
            <h1 id="home-title" tabIndex={-1}>
              把想法做出来，
              <span>把过程写清楚。</span>
            </h1>
            <p className="quiet-lede">
              这里收录六个可以亲手试玩的独立开发作品，以及围绕 AI Agent、跨端架构与界面工程写下的实战手记。
            </p>
            <div className="quiet-actions">
              <a className="btn" href="#work" data-cursor="查看">
                浏览代表作品 <i>→</i>
              </a>
              <a className="btn btn--ghost" href="#notes" data-cursor="阅读">
                阅读工作手记 <i>→</i>
              </a>
            </div>
          </div>
          <figure className="quiet-figure">
            <ParticleWord reducedMotion={reducedMotion} />
            <figcaption>
              {reducedMotion ? 'make! · Continuing Studio' : '移动指针穿过字样，观察点阵如何呼吸避让。'}
            </figcaption>
          </figure>
        </div>
      </section>
    );
  }

  return (
    <section
      id="home"
      className="hero tone-paper"
      data-tone="paper"
      data-hero=""
      aria-labelledby="home-title"
    >
      <div className="hero__floor" aria-hidden="true">
        <i />
      </div>

      <div className="hero__stage" data-ready={stageReady}>
        <Wordmark className="hero__fallback-word" />

        <h1 id="home-title" tabIndex={-1} className="hero__tagline">
          好的意外，往往发生在动手之后。
        </h1>

        <div className="hero__bottom">
          <p className="hero__lede">
            我做看得见质感、摸得着细节的数字产品——从知识库 AI 助手、原生本机应用到程序化像素游戏。
          </p>

          <a className="hero__scroll" href="#about">
            <span>Scroll to fall · 向下坠落</span>
            <i aria-hidden="true" />
          </a>

          <div className="hero__tools">
            <p className="hero__hint label">
              {reducedMotion ? (
                '当前已启用系统减少动态效果。'
              ) : stageUnavailable ? (
                '当前环境已切换为静态立体字预览。'
              ) : (
                <>
                  <span className="only-fine">拖拽立体字母，或点击任意空白处投放物件。</span>
                  <span className="only-coarse">拖动立体字母，或点击下方按钮投放物件。</span>
                </>
              )}
            </p>
            <div className="hero__buttons" role="group" aria-label="物理舞台控制">
              <button
                className="chip"
                type="button"
                disabled={!stageReady}
                aria-pressed={gravity}
                onClick={onToggleGravity}
              >
                Gravity <b>{gravity ? 'on' : 'off'}</b>
              </button>
              <button
                className="chip only-coarse"
                type="button"
                disabled={!stageReady}
                onClick={onDropPiece}
              >
                Drop +1
              </button>
              <button
                className="chip"
                type="button"
                disabled={!stageReady}
                onClick={onTidyUp}
              >
                Tidy up
              </button>
              <span className="chip chip--ghost" aria-live="polite">
                Accidents <b>{String(accidents).padStart(3, '0')}</b>
              </span>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

const MANIFESTO_MAIN_WORDS = [
  'Continuing',
  '是一间',
  '单人运转的',
  '独立造物室，',
  '专注打磨',
  '好看、',
  '顺手、',
  '而且偶尔',
  '会给你一点',
  '意外惊喜的',
  '数字作品。',
];

const MANIFESTO_SUB_BEFORE = [
  '从安静克制的',
  '本机日常工具，',
  '到肆意鲜活的',
  '三维物理与像素游戏，',
  '我把前端内核、',
  '跨端工程、',
  'AI Agent',
  '与一点点',
];

const MANIFESTO_SUB_EM = '不守规矩的好奇心';

const MANIFESTO_SUB_AFTER = ['揉进每一次', '值得反复把玩的', '构建里。'];

export function ManifestoSection() {
  return (
    <section id="about" className="manifesto tone-ink" data-tone="ink" aria-label="关于与理念">
      <p className="label">(01) The idea · 关于与理念</p>
      <p className="manifesto__text" data-words="">
        {MANIFESTO_MAIN_WORDS.map((word, idx) => (
          <span key={idx}>
            <span className="w">{word}</span>{' '}
          </span>
        ))}
      </p>
      <p className="manifesto__text manifesto__text--small" data-words="">
        {MANIFESTO_SUB_BEFORE.map((word, idx) => (
          <span key={`b-${idx}`}>
            <span className="w">{word}</span>{' '}
          </span>
        ))}
        <em>
          <span className="w">{MANIFESTO_SUB_EM}</span>
        </em>{' '}
        {MANIFESTO_SUB_AFTER.map((word, idx) => (
          <span key={`a-${idx}`}>
            <span className="w">{word}</span>{' '}
          </span>
        ))}
      </p>
    </section>
  );
}

const MARQUEE_ITEMS = ['作品 CRAFT', '手记 NOTES', '理念 ABOUT', '联系 CONTACT', 'MAKE', 'BREAK', 'REPEAT'];
const MARQUEE_ROW = [...MARQUEE_ITEMS, ...MARQUEE_ITEMS];

export function MinimalMarquee() {
  return (
    <div className="minimal-marquee" aria-hidden="true">
      <div className="minimal-marquee__track">
        {[0, 1].map((copy) => (
          <div className="minimal-marquee__row" key={copy}>
            {MARQUEE_ROW.map((item, index) => (
              <span className="minimal-marquee__item" key={index}>
                <span className="minimal-marquee__star">✶</span>
                {item}
              </span>
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}

export function DualitySection({
  reducedMotion,
  stageReady,
  progress,
  onProgress,
  onMode,
}: {
  reducedMotion: boolean;
  stageReady: boolean;
  progress: number;
  onProgress: (p: number) => void;
  onMode: (mode: StudioMode) => void;
}) {
  const sectionRef = useRef<HTMLElement>(null);
  const stickyActive = !reducedMotion;

  useEffect(() => {
    if (!stickyActive) {
      onProgress(0.85);
      return;
    }

    let raf = 0;
    const measure = () => {
      raf = 0;
      const el = sectionRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const scrollable = Math.max(1, rect.height - window.innerHeight);
      const next = Math.max(0, Math.min(1, -rect.top / scrollable));
      onProgress(next);
    };

    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(measure);
    };

    measure();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
    };
  }, [stickyActive, onProgress]);

  const p = progress;
  const transition = stickyActive ? Math.max(0, Math.min(1, (p - 0.15) / 0.7)) : p;
  const blend = transition * transition * (3 - 2 * transition);
  const calmOpacity = 1 - blend * 0.84;
  const calmScale = 1 - blend * 0.14;
  const chaosOpacity = 0.15 + blend * 0.85;
  const chaosScale = 0.86 + blend * 0.14;
  const chaosRotate = -blend * 4.1;
  const showCssBlob = !stageReady || reducedMotion;

  return (
    <section
      ref={sectionRef}
      className={`duality ${stickyActive ? 'duality--sticky' : 'duality--static'} tone-paper`}
      data-tone={stickyActive ? 'duality' : 'paper'}
      aria-label="两种造物状态"
    >
      <div className="duality__sticky" style={{ '--duality-p': p } as CSSProperties}>
        <p className="label duality__label">(02) Two ways to say wow · 两种造物状态</p>

        <div className="duality__stage">
          <h2
            className="duality__word duality__word--calm"
            style={{
              opacity: calmOpacity,
              transform: `scale(${calmScale.toFixed(4)})`,
            }}
          >
            Calm<span>.</span>
          </h2>

          <div
            className="duality__blob"
            data-anchor="blob"
            data-fallback={showCssBlob ? '1' : '0'}
            onPointerMove={
              !stickyActive
                ? (e) => {
                    const r = e.currentTarget.getBoundingClientRect();
                    const nx = Math.max(0, Math.min(1, (e.clientX - r.left) / r.width));
                    onProgress(nx);
                  }
                : undefined
            }
          >
            {showCssBlob && (
              <div className="duality__css-sphere" aria-hidden="true">
                <i className="duality__css-orbit orbit-a" />
                <i className="duality__css-orbit orbit-b" />
                <i className="duality__css-core" />
              </div>
            )}
          </div>

          <h2
            className="duality__word duality__word--chaos"
            style={{
              opacity: chaosOpacity,
              transform: `translateY(${(1 - blend) * 22}px) rotate(${chaosRotate.toFixed(2)}deg) scale(${chaosScale.toFixed(4)})`,
            }}
          >
            Chaos<span>!</span>
          </h2>
        </div>

        <div className="duality__copies">
          <div className="duality__copy duality__copy--calm" style={{ opacity: 1 - blend * 0.7 }}>
            <h3>Beautifully minimal · 克制耐读</h3>
            <p>
              干净的网格、考究的字距与零打扰的本机响应。像 Dailo 与 Feishu Blocks，把克制做到极致同样令人惊喜。
            </p>
          </div>

          <div className="duality__copy duality__copy--chaos" style={{ opacity: 0.28 + blend * 0.72 }}>
            <h3>Wildly interactive · 肆意鲜活</h3>
            <p>
              3D 物理碰撞、实时着色器、SSE 流式编排与程序化游戏。像 Stomplike 与这座实验室，好玩到忍不住动手把玩。
            </p>
          </div>
        </div>

        <div className="duality__meter">
          <button
            type="button"
            className="duality__mode-btn"
            onClick={() => {
              onProgress(0);
              onMode('quiet');
            }}
          >
            Calm
          </button>
          <div
            className="meter"
            role={!stickyActive ? 'slider' : undefined}
            aria-valuemin={!stickyActive ? 0 : undefined}
            aria-valuemax={!stickyActive ? 100 : undefined}
            aria-label={!stickyActive ? '造物状态强度' : undefined}
            aria-valuenow={!stickyActive ? Math.round(p * 100) : undefined}
            tabIndex={!stickyActive ? 0 : undefined}
            onKeyDown={(event) => {
              if (stickyActive) return;
              const delta = { ArrowRight: 0.05, ArrowUp: 0.05, ArrowLeft: -0.05, ArrowDown: -0.05 }[event.key];
              if (delta === undefined) return;
              event.preventDefault();
              onProgress(Math.max(0, Math.min(1, p + delta)));
            }}
            onClick={(e) => {
              if (stickyActive) return;
              const r = e.currentTarget.getBoundingClientRect();
              onProgress(Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)));
            }}
          >
            <i style={{ transform: `scaleX(${p.toFixed(4)})` }} />
          </div>
          <button
            type="button"
            className="duality__mode-btn"
            onClick={() => {
              onProgress(1);
              onMode('play');
            }}
          >
            Chaos
          </button>
          <output className="duality__value">{Math.round(p * 100)}%</output>
        </div>
      </div>
    </section>
  );
}

const CAPABILITY_ITEMS = [
  {
    n: '01',
    title: 'AI Agent 与流式工作台',
    desc: '多模型对话编排 · SSE 断流恢复 · 双路 RAG',
    projectId: 'foliora',
  },
  {
    n: '02',
    title: '交互式 3D 与创意网页',
    desc: 'Three.js 物理世界 · 实时变形着色器 · 微交互',
    href: '#home',
  },
  {
    n: '03',
    title: '原生 iOS 与微信小程序',
    desc: 'Local-First 隐私架构 · WidgetKit · 异步图像管线',
    projectId: 'dailo',
  },
  {
    n: '04',
    title: '编辑器内核与研发工具链',
    desc: 'CodeMirror 6 装饰器 · 影响面定位与回归用例生成',
    projectId: 'feishu-blocks',
  },
  {
    n: '05',
    title: '程序化网页游戏与声学实验',
    desc: '零美术资产像素渲染 · Web Audio 合成 · 自动关卡验证',
    projectId: 'stomplike',
  },
] as const;

export function CapabilitiesSection({ onOpenProject }: { onOpenProject: (id: string) => void }) {
  return (
    <section id="capabilities" className="services tone-paper" data-tone="paper" aria-labelledby="services-title">
      <div className="services__head" data-reveal="">
        <p className="label">(04) What I make · 技术栈与造物清单</p>
        <h2 id="services-title" className="services__title">
          挑一件 <em>趁手的.</em>
        </h2>
      </div>

      <ul className="services__list">
        {CAPABILITY_ITEMS.map((item) => (
          <li key={item.n}>
            {'projectId' in item ? (
              <button
                type="button"
                className="services__row"
                onClick={() => onOpenProject(item.projectId)}
              >
                <span className="services__n">{item.n}</span>
                <span className="services__t">{item.title}</span>
                <span className="services__d">{item.desc}</span>
              </button>
            ) : (
              <a className="services__row" href={item.href}>
                <span className="services__n">{item.n}</span>
                <span className="services__t">{item.title}</span>
                <span className="services__d">{item.desc}</span>
              </a>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}

export function StatementSection() {
  return (
    <section className="statement tone-ink" data-tone="ink" aria-label="造物宣言">
      <p className="statement__text" data-words="">
        <span className="w">有人称之为</span>{' '}
        <span className="w">死磕细节，</span>{' '}
        <span className="w">我称之为</span>{' '}
        <em className="red">
          <span className="w">造物之乐!</span>
        </em>
      </p>
    </section>
  );
}
