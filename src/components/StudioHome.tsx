import { useCallback, useEffect, useRef, useState, type CSSProperties } from 'react';
import { clamp } from '../lib/motion';
import type { OopsStageController } from './oopsStage';

import { CAPABILITY_ITEMS } from '../data/capabilities';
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

const PARTICLE_MODES = [
  { wobble: 0, swirl: 0, spring: .06, damp: .82, push: 1, click: 10, preset: 0 },
  { wobble: 2.2, swirl: .6, spring: .045, damp: .86, push: 1.4, click: 18, preset: 12 },
  { wobble: 7, swirl: 2.4, spring: .03, damp: .9, push: 2.2, click: 34, preset: 26 },
] as const;

const PARTICLE_COLORS = ['#ff8a66', '#ff8bd1', '#6f7dff', '#ffd84d', '#3ddc97', '#0e0e0e'];
const PARTICLE_FONT = '"Figtree Variable", system-ui, sans-serif';

export function ParticleWord({ reducedMotion }: { reducedMotion: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const [painted, setPainted] = useState(false);
  const [energy, setEnergy] = useState(0);
  const energyRef = useRef(0);
  const reducedRef = useRef(reducedMotion);
  const wakeRef = useRef<(burst?: number) => void>(() => {});
  useEffect(() => {
    reducedRef.current = reducedMotion;
    wakeRef.current();
  }, [reducedMotion]);

  useEffect(() => {
    const canvas = ref.current;
    const context = canvas?.getContext('2d');
    const sample = document.createElement('canvas');
    const mask = sample.getContext('2d', { willReadFrequently: true });
    if (!canvas || !context || !mask) return;

    type Point = { hx: number; hy: number; x: number; y: number; vx: number; vy: number; radius: number; red: boolean; seed: number; candy: string };
    let points: Point[] = [];
    const pointer = { x: 0, y: 0, on: false };
    let visible = false;
    let active = true;
    let fontsReady = !document.fonts;
    let frame = 0;
    let width = 0;
    let height = 0;

    function burst(x: number, y: number, force: number) {
      for (const point of points) {
        const dx = point.x - x;
        const dy = point.y - y;
        const distance = Math.hypot(dx, dy) || 1;
        const strength = force * Math.max(0, 1 - distance / (width * .6));
        point.vx += dx / distance * strength * (.6 + Math.random());
        point.vy += dy / distance * strength * (.6 + Math.random());
      }
    }

    function draw(now: number) {
      frame = 0;
      const reduced = reducedRef.current;
      const time = now / 1000;
      const mode = PARTICLE_MODES[energyRef.current];
      const radius = Math.max(70, width * .13) * mode.push;
      context!.clearRect(0, 0, width, height);
      const paths = new Map<string, Path2D>();
      for (const point of points) {
        if (reduced) {
          point.x = point.hx;
          point.y = point.hy;
          point.vx = point.vy = 0;
        } else {
          const homeX = point.hx + Math.sin(time * 1.3 + point.seed) * mode.wobble
            + Math.cos(time * .6 + point.hy * .02) * mode.swirl * 6;
          const homeY = point.hy + Math.cos(time * 1.1 + point.seed) * mode.wobble
            + Math.sin(time * .7 + point.hx * .02) * mode.swirl * 4;
          point.vx += (homeX - point.x) * mode.spring;
          point.vy += (homeY - point.y) * mode.spring;
          if (pointer.on) {
            const dx = point.x - pointer.x;
            const dy = point.y - pointer.y;
            const squared = dx * dx + dy * dy;
            if (squared < radius * radius) {
              const distance = Math.sqrt(squared) || 1;
              const force = (1 - distance / radius) * 2.4 / distance;
              point.vx += dx * force;
              point.vy += dy * force;
            }
          }
          point.vx *= mode.damp;
          point.vy *= mode.damp;
          point.x += point.vx;
          point.y += point.vy;
        }
        const size = point.radius + Math.min(3, Math.hypot(point.vx, point.vy) * .25) * .4;
        const color = !reduced && energyRef.current === 2 ? point.candy : point.red ? '#ff3d17' : '#0e0e0e';
        let path = paths.get(color);
        if (!path) paths.set(color, path = new Path2D());
        path.moveTo(point.x + size, point.y);
        path.arc(point.x, point.y, size, 0, Math.PI * 2);
      }
      for (const [color, path] of paths) {
        context!.fillStyle = color;
        context!.fill(path);
      }
      schedule();
    }

    function schedule() {
      if (!frame && visible && !reducedRef.current && !document.hidden) frame = requestAnimationFrame(draw);
    }

    function pause() {
      cancelAnimationFrame(frame);
      frame = 0;
      pointer.on = false;
    }

    let sampleKey = '';
    function resize() {
      if (!canvas || !mask || !context || !fontsReady) return;
      const bounds = canvas.getBoundingClientRect();
      width = bounds.width;
      height = bounds.height;
      if (!width || !height) return;
      const pixelRatio = Math.min(2, window.devicePixelRatio || 1);
      const nextKey = `${width}:${height}:${pixelRatio}`;
      if (sampleKey === nextKey) return;
      sampleKey = nextKey;
      canvas.width = Math.round(width * pixelRatio);
      canvas.height = Math.round(height * pixelRatio);
      context.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);

      sample.width = Math.round(width);
      sample.height = Math.round(height);
      mask.textAlign = 'left';
      mask.textBaseline = 'middle';

      const measureWordmark = (size: number) => {
        mask.font = `800 ${size}px ${PARTICLE_FONT}`;
        mask.letterSpacing = `${-size * .045}px`;
        const word = mask.measureText('make');
        const bang = mask.measureText('!');
        const left = Math.min(-word.actualBoundingBoxLeft, word.width - bang.actualBoundingBoxLeft);
        const right = Math.max(word.actualBoundingBoxRight, word.width + bang.actualBoundingBoxRight);
        return { left, width: right - left, bangOffset: word.width };
      };

      let fontSize = Math.min(width / 2.75, height / 1.45);
      const maxWordmarkWidth = width * .84;
      let wordmark = measureWordmark(fontSize);
      if (wordmark.width > maxWordmarkWidth) {
        fontSize *= maxWordmarkWidth / wordmark.width;
        wordmark = measureWordmark(fontSize);
      }
      const start = (width - wordmark.width) / 2 - wordmark.left;
      const bangStart = start + wordmark.bangOffset;
      mask.fillText('make', start, height * .5);
      mask.fillText('!', bangStart, height * .5);
      const pixels = mask.getImageData(0, 0, sample.width, sample.height).data;
      const grid = Math.max(3, Math.round(fontSize / 40));
      const previous = points;
      points = [];
      for (let y = 0; y < sample.height; y += grid) {
        for (let x = 0; x < sample.width; x += grid) {
          if (pixels[(y * sample.width + x) * 4 + 3] <= 140) continue;
          const hx = x + (Math.random() - .5) * grid * .6;
          const hy = y + (Math.random() - .5) * grid * .6;
          const index = points.length;
          points.push({
            hx, hy,
            x: previous[index]?.x ?? (reducedRef.current ? hx : width / 2 + (Math.random() - .5) * width * 1.2),
            y: previous[index]?.y ?? (reducedRef.current ? hy : height / 2 + (Math.random() - .5) * height * 1.4),
            vx: 0, vy: 0,
            radius: grid * (.22 + Math.random() * .16),
            red: x >= bangStart - grid * .5,
            seed: Math.random() * Math.PI * 2,
            candy: PARTICLE_COLORS[index % PARTICLE_COLORS.length],
          });
        }
      }
      cancelAnimationFrame(frame);
      draw(performance.now());
      setPainted(true);
    }

    function locate(event: PointerEvent) {
      const bounds = canvas!.getBoundingClientRect();
      pointer.x = event.clientX - bounds.left;
      pointer.y = event.clientY - bounds.top;
    }

    function track(event: PointerEvent) {
      if (reducedRef.current) return;
      locate(event);
      pointer.on = true;
      schedule();
    }

    function clear() {
      pointer.on = false;
    }

    function scatter(event: PointerEvent) {
      if (reducedRef.current) return;
      locate(event);
      burst(pointer.x, pointer.y, PARTICLE_MODES[energyRef.current].click);
      schedule();
    }

    function syncVisibility() {
      if (document.hidden) pause();
      else schedule();
    }
    const observer = new ResizeObserver(resize);
    observer.observe(canvas);
    window.addEventListener('resize', resize, { passive: true });
    const onFonts = () => {
      if (!active) return;
      fontsReady = true;
      resize();
    };
    void document.fonts?.load(`800 100px ${PARTICLE_FONT}`, 'make!').then(onFonts, onFonts);
    const visibility = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      if (visible) schedule();
      else pause();
    });
    wakeRef.current = (force = 0) => {
      if (reducedRef.current) {
        pause();
        draw(performance.now());
      } else {
        if (force) burst(width / 2, height / 2, force);
        schedule();
      }
    };
    visibility.observe(canvas);
    canvas.addEventListener('pointerdown', scatter, { passive: true });
    canvas.addEventListener('pointermove', track, { passive: true });
    canvas.addEventListener('pointerleave', clear);
    canvas.addEventListener('pointercancel', clear);
    window.addEventListener('blur', clear);
    document.addEventListener('visibilitychange', syncVisibility);
    resize();

    return () => {
      active = false;
      wakeRef.current = () => {};
      observer.disconnect();
      visibility.disconnect();
      pause();
      window.removeEventListener('resize', resize);
      canvas.removeEventListener('pointerdown', scatter);
      canvas.removeEventListener('pointermove', track);
      canvas.removeEventListener('pointerleave', clear);
      canvas.removeEventListener('pointercancel', clear);
      window.removeEventListener('blur', clear);
      document.removeEventListener('visibilitychange', syncVisibility);
    };
  }, []);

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
            onClick={() => {
              energyRef.current = index;
              setEnergy(index);
              wakeRef.current(PARTICLE_MODES[index].preset);
            }}>{label}</button>
        ))}
      </div>
    )}
    </>
  );
}

export function OopsWebGLCanvas({
  active,
  playIntroOnMount,
  gravity,
  dualityProgress,
  stageRef,
  onAccident,
  onReadyChange,
}: {
  active: boolean;
  playIntroOnMount: boolean;
  gravity: boolean;
  dualityProgress: React.RefObject<number>;
  stageRef: React.MutableRefObject<OopsStageController | null>;
  onAccident: () => void;
  onReadyChange: (ready: boolean, unavailable: boolean) => void;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const playIntroRef = useRef(playIntroOnMount);
  playIntroRef.current = playIntroOnMount;
  const gravityRef = useRef(gravity);
  gravityRef.current = gravity;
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
    const playIntro = playIntroRef.current;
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
        controller.setGravity(gravityRef.current);
        controller.setDualityProgress(dualityProgress.current);
        if (playIntro) controller.playHeroIntro(true);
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
  }, [active, dualityProgress, stageRef]);

  useEffect(() => {
    stageRef.current?.setGravity(gravity);
  }, [gravity, stageRef]);

  if (!active) return null;
  return <canvas ref={canvasRef} className="gl" aria-hidden="true" />;
}

export function StudioHome({
  reducedMotion,
  stageReady,
  stageUnavailable,
  gravity,
  accidents,
  onToggleGravity,
  onTidyUp,
  onDropPiece,
}: {
  reducedMotion: boolean;
  stageReady: boolean;
  stageUnavailable: boolean;
  gravity: boolean;
  accidents: number;
  onToggleGravity: () => void;
  onTidyUp: () => void;
  onDropPiece: () => void;
}) {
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

          <a className="hero__scroll" href="#manifesto">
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
    <section id="manifesto" className="manifesto tone-ink" data-tone="ink" aria-label="造物理念">
      <p className="label">(01) The idea · 造物理念</p>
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

const DIAL_PRESETS = [
  { value: 0, label: 'Calm' },
  { value: 55, label: 'Balanced' },
  { value: 100, label: 'Chaos' },
] as const;

export function DualitySection({
  reducedMotion,
  stageReady,
  onProgress,
}: {
  reducedMotion: boolean;
  stageReady: boolean;
  onProgress: (p: number) => void;
}) {
  const sectionRef = useRef<HTMLElement>(null);
  const scrollValue = useRef(0);
  const current = useRef(0);
  const frame = useRef(0);
  const manualRef = useRef(false);
  const [manual, setManual] = useState(false);
  const [progress, setProgress] = useState(0);

  const paint = useCallback((next: number) => {
    current.current = next;
    setProgress(next);
    onProgress(next);
  }, [onProgress]);

  const stop = useCallback(() => {
    cancelAnimationFrame(frame.current);
    frame.current = 0;
  }, []);

  function moveToPreset(value: number) {
    takeControl();
    const next = value / 100;
    if (reducedMotion) {
      paint(next);
      return;
    }
    const from = current.current;
    const start = performance.now();
    function step(now: number) {
      const time = clamp((now - start) / 900);
      const remaining = 1 - time;
      const eased = 1 - (2 ** (-10 * time) * remaining + remaining ** 6 * time);
      paint(Math.round((from + (next - from) * eased) * 100) / 100);
      frame.current = time < 1 ? requestAnimationFrame(step) : 0;
    }
    frame.current = requestAnimationFrame(step);
  }

  useEffect(() => {
    if (reducedMotion) {
      stop();
      return;
    }
    const section = sectionRef.current;
    if (!section) return;
    let scrollFrame = 0;
    function measure() {
      scrollFrame = 0;
      const bounds = section!.getBoundingClientRect();
      scrollValue.current = clamp(-bounds.top / Math.max(1, bounds.height - window.innerHeight));
      if (!manualRef.current) paint(scrollValue.current);
    }
    function schedule() {
      if (!scrollFrame) scrollFrame = requestAnimationFrame(measure);
    }
    const layout = new ResizeObserver(schedule);
    layout.observe(section);
    if (section.parentElement) layout.observe(section.parentElement);
    measure();
    window.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('resize', schedule, { passive: true });
    return () => {
      layout.disconnect();
      cancelAnimationFrame(scrollFrame);
      window.removeEventListener('scroll', schedule);
      window.removeEventListener('resize', schedule);
    };
  }, [paint, reducedMotion, stop]);

  useEffect(() => stop, [stop]);

  function takeControl() {
    stop();
    manualRef.current = true;
    setManual(true);
  }

  function smoothstep(value: number, start: number, end: number) {
    const t = clamp((value - start) / (end - start));
    return t * t * (3 - 2 * t);
  }

  const value = Math.round(progress * 100);
  const blend = smoothstep(progress, .15, .85);
  const showCssBlob = !stageReady || reducedMotion;
  const descriptor = value < 34 ? 'Calm' : value > 66 ? 'Chaos' : 'Balanced';

  return (
    <section
      ref={sectionRef}
      className={`duality ${reducedMotion ? 'duality--static' : 'duality--sticky'} tone-paper`}
      data-tone="paper"
      aria-label="两种造物状态"
    >
      <div className="duality__sticky" style={{
        '--duality-p': progress,
        '--duality-blend': blend,
        '--duality-copy-calm': 1 - smoothstep(blend, .35, .55),
        '--duality-copy-chaos': smoothstep(blend, .45, .65),
      } as CSSProperties}>
        <p className="label duality__label">(02) Two ways to say wow · 两种造物状态</p>

        <div className="duality__stage">
          <h2 className="duality__word duality__word--calm">
            Calm<span>.</span>
          </h2>

          <div className="duality__anchor">
            <div className="duality__blob" data-anchor="blob">
              {showCssBlob && (
                <div className="duality__css-sphere" aria-hidden="true">
                  <i className="duality__css-orbit orbit-a" />
                  <i className="duality__css-orbit orbit-b" />
                  <i className="duality__css-core" />
                </div>
              )}
            </div>
          </div>

          <h2 className="duality__word duality__word--chaos">
            Chaos<span>!</span>
          </h2>
        </div>

        <div className="duality__copies">
          <div className="duality__copy duality__copy--calm">
            <h3>Beautifully minimal · 克制耐读</h3>
            <p>
              干净的网格、考究的字距与零打扰的本机响应。像 Dailo 与 Feishu Blocks，把克制做到极致同样令人惊喜。
            </p>
          </div>

          <div className="duality__copy duality__copy--chaos">
            <h3>Wildly interactive · 肆意鲜活</h3>
            <p>
              3D 物理碰撞、实时着色器、SSE 流式编排与程序化游戏。像 Stomplike 与这座实验室，好玩到忍不住动手把玩。
            </p>
          </div>
        </div>

        <div className="duality__meter" role="group" aria-label="造物状态调节">
          <label htmlFor="duality-range">造物强度</label>
          <input
            id="duality-range"
            type="range"
            min={0}
            max={100}
            value={value}
            aria-label="造物强度"
            aria-valuetext={`${value}% · ${descriptor}`}
            onPointerDown={takeControl}
            onChange={(event) => {
              takeControl();
              paint(event.currentTarget.valueAsNumber / 100);
            }}
          />
          <span className="meter" aria-hidden="true"><i style={{ transform: `scaleX(${progress})` }} /></span>
          <output className="duality__value" htmlFor="duality-range" aria-live="off">{manual ? value : Math.round(blend * 100)}%</output>
          <div className="duality__presets">
            {DIAL_PRESETS.map((preset) => (
              <button className="chip" type="button" key={preset.value}
                aria-label={`${preset.label} · ${preset.value}%`}
                aria-pressed={value === preset.value}
                onClick={() => moveToPreset(preset.value)}>
                {preset.label}
              </button>
            ))}
          </div>
          {!reducedMotion && (
            <button type="button" className="chip chip--ghost duality__auto" aria-label="跟随滚动"
              aria-pressed={!manual}
              onClick={() => {
                if (manualRef.current) {
                  manualRef.current = false;
                  setManual(false);
                  stop();
                  paint(scrollValue.current);
                } else takeControl();
              }}>
              跟随滚动
            </button>
          )}
        </div>
      </div>
    </section>
  );
}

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
