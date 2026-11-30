import { useEffect, useRef, useState, type CSSProperties, type KeyboardEvent } from 'react';
import type { StudioMode, StudioPage } from '../lib/studioLocation';

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function rgb(channels: [number, number, number]): string {
  return `rgb(${channels.map(Math.round).join(', ')})`;
}

const PAPER_RGB: [number, number, number] = [238, 235, 229]; // #eeebe5
const INK_RGB: [number, number, number] = [14, 14, 14]; // #0e0e0e
const RED_RGB: [number, number, number] = [255, 61, 23]; // #ff3d17

const WORDMARK = [...'make!'];
const CHAOTIC_TITLE = [...'Chaotic!'];
const CHOOSER_SHAPES = [
  ['circle', '15%'], ['square', '56%'], ['tri', '26%'],
  ['ring', '64%'], ['pill', '17%'], ['star', '44%'],
] as const;

function glyphStyles(index: number, order: readonly number[]): CSSProperties {
  return {
    '--i': index,
    '--fall-order': order[index],
    '--fall-angle': `${[-28, 37, -47, 21, 62, -34, 42, -53][index]}deg`,
  } as CSSProperties;
}

export function EntryExperience({
  chooseMode,
  reducedMotion,
  scenePrepared,
  onComplete,
}: {
  chooseMode: boolean;
  reducedMotion: boolean;
  scenePrepared: boolean;
  onComplete: (mode?: StudioMode) => void;
}) {
  const [phase, setPhase] = useState<'loading' | 'releasing' | 'choosing'>('loading');
  const [lean, setLean] = useState<StudioMode>();
  const [picked, setPicked] = useState<StudioMode>();
  const chooserRef = useRef<HTMLDivElement>(null);
  const quietRef = useRef<HTMLButtonElement>(null);
  const playRef = useRef<HTMLButtonElement>(null);
  const orbRef = useRef<HTMLSpanElement>(null);
  const countRef = useRef<HTMLSpanElement>(null);
  const preparedRef = useRef(scenePrepared);
  preparedRef.current = scenePrepared;

  useEffect(() => {
    let fontsReady = !document.fonts;
    let stopped = false;
    let frame = 0;
    let displayed = 0;
    const start = performance.now();
    const minimum = reducedMotion ? 200 : 1100;
    void document.fonts?.ready.then(() => { fontsReady = true; });

    function update(now: number) {
      if (stopped) return;
      const elapsed = now - start;
      const ready = (fontsReady && preparedRef.current && elapsed >= minimum) || elapsed >= 5000;
      const target = ready ? 100 : preparedRef.current ? 92 : fontsReady ? 45 : 12;
      displayed += (target - displayed) * (ready ? 0.24 : 0.07);
      const number = ready && displayed > 99.45 ? 100 : Math.min(99, Math.round(displayed));
      if (countRef.current) countRef.current.textContent = String(number).padStart(3, '0');
      if (number === 100) {
        setPhase('releasing');
        return;
      }
      frame = requestAnimationFrame(update);
    }

    frame = requestAnimationFrame(update);
    return () => {
      stopped = true;
      cancelAnimationFrame(frame);
    };
  }, [reducedMotion]);

  function finishLoading() {
    if (chooseMode) setPhase('choosing');
    else onComplete();
  }

  useEffect(() => {
    if (phase === 'choosing') chooserRef.current?.focus({ preventScroll: true });
  }, [phase]);

  function select(next: StudioMode) {
    if (phase !== 'choosing' || picked) return;
    setPicked(next);
    setLean(next);
  }

  function moveFocus(event: KeyboardEvent<HTMLDivElement>) {
    if (phase !== 'choosing' || picked) return;
    if (['ArrowLeft', 'ArrowUp', 'ArrowRight', 'ArrowDown'].includes(event.key)) {
      event.preventDefault();
      const minimal = event.key === 'ArrowLeft' || event.key === 'ArrowUp';
      (minimal ? quietRef : playRef).current?.focus({ preventScroll: true });
    } else if (event.key === 'Tab') {
      const active = document.activeElement;
      if (event.shiftKey ? active !== playRef.current : active !== quietRef.current) {
        event.preventDefault();
        (event.shiftKey ? playRef : quietRef).current?.focus({ preventScroll: true });
      }
    }
  }

  const locked = phase !== 'choosing' || Boolean(picked);

  return (
    <>
      {phase !== 'choosing' && (
        <div
          className="preloader"
          data-stage={phase}
          aria-hidden="true"
          onAnimationEnd={(event) => {
            if (event.target === event.currentTarget && phase === 'releasing') finishLoading();
          }}
        >
          <div className="preloader__word">
            {WORDMARK.map((letter, index) => (
              <span key={letter} style={glyphStyles(index, [2, 0, 3, 1, 4])}>
                <i className={letter === '!' ? 'bang' : undefined}>{letter}</i>
              </span>
            ))}
          </div>
          <div className="preloader__meta">
            <span>正在装载作品与物理引擎</span>
            <span className="preloader__count" ref={countRef}>000</span>
          </div>
        </div>
      )}

      {chooseMode && (
        <div
          ref={chooserRef}
          className="choose"
          data-stage={phase}
          data-lean={lean}
          data-picked={picked}
          role="dialog"
          aria-modal="true"
          aria-labelledby="choose-q"
          aria-hidden={phase === 'loading' || undefined}
          tabIndex={-1}
          onPointerLeave={() => {
            if (!picked) setLean(undefined);
          }}
          onKeyDown={moveFocus}
          onAnimationEnd={(event) => {
            if (event.target === event.currentTarget && picked) onComplete(picked);
          }}
        >
          <p className="choose__q" id="choose-q">
            <span>Continuing Studio</span>
            选择浏览方式
          </p>

          <button
            ref={quietRef}
            className="choose__side choose__side--minimal"
            type="button"
            data-cursor="Minimal"
            disabled={locked}
            onPointerEnter={(event) => {
              if (!locked && event.pointerType !== 'touch') setLean('quiet');
            }}
            onPointerMove={(event) => {
              if (locked || reducedMotion || event.pointerType === 'touch') return;
              const rect = event.currentTarget.getBoundingClientRect();
              const x = ((event.clientX - rect.left) / rect.width - 0.5) * 18;
              const y = ((event.clientY - rect.top) / rect.height - 0.5) * 18;
              if (orbRef.current) orbRef.current.style.translate = `${x}% ${y}%`;
            }}
            onPointerLeave={() => {
              if (orbRef.current) orbRef.current.style.translate = '';
            }}
            onFocus={(event) => {
              if (event.currentTarget.matches(':focus-visible')) setLean('quiet');
            }}
            onClick={() => select('quiet')}
          >
            <span className="choose__orb" ref={orbRef} aria-hidden="true"><i /></span>
            <span className="choose__rules" aria-hidden="true" />
            <span className="choose__copy">
              <span className="choose__n">01</span>
              <span className="choose__word">Minimal</span>
              <span className="choose__line">克制、干净，把注意力留给作品与文字。</span>
              <span className="choose__go">Enter <i aria-hidden="true">→</i></span>
            </span>
          </button>

          <button
            ref={playRef}
            className="choose__side choose__side--chaotic"
            type="button"
            data-cursor="Chaotic!"
            disabled={locked}
            onPointerEnter={(event) => {
              if (!locked && event.pointerType !== 'touch') setLean('play');
            }}
            onFocus={(event) => {
              if (event.currentTarget.matches(':focus-visible')) setLean('play');
            }}
            onClick={() => select('play')}
          >
            <span className="choose__shapes" aria-hidden="true">
              {CHOOSER_SHAPES.map(([shape, y], index) => (
                <i key={shape} className={`shape shape--${shape}`} style={{ '--i': index, '--y': y } as CSSProperties} />
              ))}
            </span>
            <span className="choose__copy">
              <span className="choose__n">02</span>
              <span className="choose__word" aria-label="Chaotic!">
                {CHAOTIC_TITLE.map((letter, index) => (
                  <b key={index} style={glyphStyles(index, [1, 4, 0, 6, 2, 7, 3, 5])}>
                    <i className={letter === '!' ? 'bang' : undefined}>{letter}</i>
                  </b>
                ))}
              </span>
              <span className="choose__line">可拖拽的 3D 字母、物理碰撞与滚动实验。</span>
              <span className="choose__go">Enter <i aria-hidden="true">→</i></span>
            </span>
          </button>

          <p className="choose__note">随时可在顶部栏切换浏览模式</p>
        </div>
      )}
    </>
  );
}

export function CustomCursor({ disabled }: { disabled: boolean }) {
  const rootRef = useRef<HTMLDivElement>(null);
  const dotRef = useRef<HTMLDivElement>(null);
  const ringRef = useRef<HTMLDivElement>(null);
  const labelRef = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const finePointer = window.matchMedia('(pointer: fine)').matches;
    if (!finePointer || disabled) {
      document.documentElement.classList.remove('has-cursor');
      return;
    }

    const root = rootRef.current;
    const dot = dotRef.current;
    const ring = ringRef.current;
    const labelEl = labelRef.current;
    if (!root || !dot || !ring || !labelEl) return;

    document.documentElement.classList.add('has-cursor');

    let targetX = window.innerWidth / 2;
    let targetY = window.innerHeight / 2;
    let dotX = targetX;
    let dotY = targetY;
    let ringX = targetX;
    let ringY = targetY;
    let visible = false;
    let raf = 0;
    let currentLabel = '';
    let pointedAt: EventTarget | null = null;
    let lastStageLabel: string | undefined;

    const updateLabel = (target: EventTarget | null) => {
      if (document.querySelector('dialog[open]')) {
        document.documentElement.classList.remove('has-cursor');
        root.classList.add('is-hidden');
        return;
      }
      document.documentElement.classList.add('has-cursor');

      let nextLabel = '';
      if (target instanceof Element) {
        const cursorAttr = target.closest('[data-cursor]')?.getAttribute('data-cursor');
        if (cursorAttr) {
          nextLabel = cursorAttr;
        } else if (!target.closest('a, button, input, textarea, select, summary, .nav')) {
          nextLabel = document.documentElement.dataset.stageCursor ?? '';
        }
      }

      if (nextLabel !== currentLabel) {
        currentLabel = nextLabel;
        if (nextLabel) {
          labelEl.textContent = nextLabel;
          root.classList.add('has-label');
        } else {
          root.classList.remove('has-label');
        }
      }
    };

    const onMove = (event: PointerEvent) => {
      if (event.pointerType === 'touch') return;
      targetX = event.clientX;
      targetY = event.clientY;
      if (!visible) {
        visible = true;
        dotX = targetX;
        dotY = targetY;
        ringX = targetX;
        ringY = targetY;
        root.classList.remove('is-hidden');
      }
      pointedAt = event.target;
      updateLabel(pointedAt);
    };

    const onDown = () => root.classList.add('is-down');
    const onUp = () => {
      root.classList.remove('is-down');
      updateLabel(pointedAt);
    };
    const onLeave = () => {
      visible = false;
      root.classList.add('is-hidden');
    };

    const animate = () => {
      raf = requestAnimationFrame(animate);
      dotX = targetX;
      dotY = targetY;
      ringX += (targetX - ringX) * 0.19;
      ringY += (targetY - ringY) * 0.19;

      dot.style.transform = `translate3d(${dotX.toFixed(1)}px, ${dotY.toFixed(1)}px, 0)`;
      const dx = targetX - ringX;
      const dy = targetY - ringY;
      const stretch = Math.min(0.23, Math.hypot(dx, dy) * 0.0028);
      const angle = Math.atan2(dy, dx);
      const shape = currentLabel ? '' : ` rotate(${angle}rad) scale(${1 + stretch}, ${1 - stretch * 0.55})`;
      ring.style.transform = `translate3d(${ringX.toFixed(1)}px, ${ringY.toFixed(1)}px, 0)${shape}`;
      if (!visible) return;
      const { stageCursor, stageGrabbing } = document.documentElement.dataset;
      if (stageCursor !== lastStageLabel) {
        lastStageLabel = stageCursor;
        updateLabel(stageGrabbing === '1' ? document.body : pointedAt);
      }
      if (pointedAt instanceof Node && !pointedAt.isConnected) {
        pointedAt = document.elementFromPoint(targetX, targetY);
        updateLabel(pointedAt);
      }
    };

    const onScrollSync = () => {
      if (!visible) return;
      pointedAt = document.elementFromPoint(targetX, targetY);
      updateLabel(pointedAt);
    };

    raf = requestAnimationFrame(animate);
    window.addEventListener('pointermove', onMove, { passive: true });
    window.addEventListener('pointerdown', onDown, { passive: true });
    window.addEventListener('pointerup', onUp, { passive: true });
    window.addEventListener('pointercancel', onUp, { passive: true });
    window.addEventListener('scroll', onScrollSync, { passive: true });
    document.addEventListener('mouseleave', onLeave);

    return () => {
      cancelAnimationFrame(raf);
      document.documentElement.classList.remove('has-cursor');
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerdown', onDown);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
      window.removeEventListener('scroll', onScrollSync);
      document.removeEventListener('mouseleave', onLeave);
    };
  }, [disabled]);

  return (
    <div ref={rootRef} className="cursor is-hidden" aria-hidden="true">
      <div ref={ringRef} className="cursor__ring">
        <span ref={labelRef} className="cursor__label" />
      </div>
      <div ref={dotRef} className="cursor__dot" />
    </div>
  );
}

export function useOopsScrollRuntime({
  mode,
  reducedMotion,
  dualityProgress,
  page,
}: {
  mode: StudioMode;
  reducedMotion: boolean;
  dualityProgress: number;
  page: StudioPage;
}) {
  const progressRef = useRef(dualityProgress);
  progressRef.current = dualityProgress;

  useEffect(() => {
    const root = document.documentElement;
    root.style.setProperty('--chaos', mode === 'play' ? '1' : '0');
    const sections = [...document.querySelectorAll<HTMLElement>('[data-tone]')];
    let raf = 0;
    let background = [...PAPER_RGB] as typeof PAPER_RGB;
    let foreground = [...INK_RGB] as typeof INK_RGB;
    let energy = 0;
    let lastScroll = window.scrollY;
    let last = performance.now();

    function syncTone(now: number, immediate = false) {
      raf = 0;
      const dt = Math.max(12, Math.min(48, now - last));
      last = now;
      const probeY = window.innerHeight * 0.45;
      const tone = sections.find((section) => {
        const rect = section.getBoundingClientRect();
        return rect.top <= probeY && rect.bottom > probeY;
      })?.dataset.tone ?? 'paper';
      root.dataset.activeTone = tone;
      const paper: typeof PAPER_RGB = mode === 'quiet' ? [246, 244, 239] : PAPER_RGB;
      let targetBg = tone === 'red' ? RED_RGB : tone === 'ink' ? INK_RGB : paper;
      let targetFg = tone === 'ink' ? PAPER_RGB : INK_RGB;
      if (tone === 'duality') {
        const p = Math.max(0, Math.min(1, (progressRef.current - 0.45) / 0.23));
        targetBg = PAPER_RGB.map((color, index) => lerp(color, INK_RGB[index], p)) as typeof PAPER_RGB;
        targetFg = INK_RGB.map((color, index) => lerp(color, PAPER_RGB[index], p)) as typeof PAPER_RGB;
      }
      const weight = reducedMotion || immediate ? 1 : (1 - Math.exp(-dt / 82));
      background = background.map((color, index) => lerp(color, targetBg[index], weight)) as typeof PAPER_RGB;
      foreground = foreground.map((color, index) => lerp(color, targetFg[index], weight)) as typeof INK_RGB;
      root.style.setProperty('--bg', rgb(background));
      root.style.setProperty('--fg', rgb(foreground));

      const speed = Math.abs(window.scrollY - lastScroll) / dt;
      lastScroll = window.scrollY;
      energy = lerp(energy, mode === 'play' && !reducedMotion ? Math.min(1, speed * 0.36) : 0, 1 - Math.exp(-dt / 118));
      root.style.setProperty('--scroll-energy', energy.toFixed(3));
      const isSettling = background.some((value, index) => Math.abs(value - targetBg[index]) > 0.45)
        || foreground.some((value, index) => Math.abs(value - targetFg[index]) > 0.45);
      if (energy > 0.01 || isSettling) raf = requestAnimationFrame(syncTone);
    }

    const schedule = () => { if (!raf) raf = requestAnimationFrame(syncTone); };
    syncTone(performance.now(), true);
    window.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('resize', schedule);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('scroll', schedule);
      window.removeEventListener('resize', schedule);
    };
  }, [mode, page, reducedMotion]);

  // 2. Word-by-word scroll illumination ([data-words] .w -> .w.on) & [data-reveal]
  useEffect(() => {
    let raf = 0;
    const updateWordsAndReveals = () => {
      raf = 0;
      const vh = window.innerHeight;

      const wordBlocks = document.querySelectorAll<HTMLElement>('[data-words]');
      for (const block of wordBlocks) {
        const words = block.querySelectorAll<HTMLElement>('.w');
        if (!words.length) continue;
        if (reducedMotion) {
          words.forEach((w) => w.classList.add('on'));
          continue;
        }
        const rect = block.getBoundingClientRect();
        if (rect.bottom < -120 || rect.top > vh + 120) continue;

        // Drive each word from the section’s current scroll position.
        const startY = vh * 0.84;
        const endY = vh * 0.26;
        const span = Math.max(120, startY - endY + rect.height * 0.52);
        const rawProgress = (startY - rect.top) / span;
        const activeCount = Math.floor(Math.max(0, Math.min(1, rawProgress)) * (words.length + 1));

        words.forEach((w, idx) => {
          w.classList.toggle('on', idx < activeCount);
        });
      }

      const reveals = document.querySelectorAll<HTMLElement>('[data-reveal]:not(.is-in)');
      for (const el of reveals) {
        const rect = el.getBoundingClientRect();
        if (rect.top < vh * 0.88) {
          el.classList.add('is-in');
        }
      }
    };

    const schedule = () => {
      if (!raf) raf = requestAnimationFrame(updateWordsAndReveals);
    };

    updateWordsAndReveals();
    window.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('resize', schedule);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('scroll', schedule);
      window.removeEventListener('resize', schedule);
    };
  }, [reducedMotion, mode, page]);

  // 3. Smooth Wheel Momentum (Lenis-style smooth wheel interpolation for fine-pointer desktop)
  useEffect(() => {
    const finePointer = window.matchMedia('(pointer: fine)').matches;
    if (!finePointer || reducedMotion) return;

    document.documentElement.classList.add('lenis', 'lenis-smooth');

    let targetY = window.scrollY;
    let currentY = window.scrollY;
    let animating = false;
    let raf = 0;

    const tick = () => {
      if (document.documentElement.matches('.entry-locked, .menu-open')) {
        animating = false;
        return;
      }
      const diff = targetY - currentY;
      if (Math.abs(diff) < 0.45) {
        currentY = targetY;
        window.scrollTo(0, currentY);
        animating = false;
        return;
      }
      currentY += diff * 0.135;
      window.scrollTo(0, currentY);
      raf = requestAnimationFrame(tick);
    };

    const onWheel = (event: WheelEvent) => {
      if (event.ctrlKey || event.metaKey) return;
      if (document.documentElement.matches('.entry-locked, .menu-open')) return;
      if (document.querySelector('dialog[open]')) return;

      // Yield to any nested scrollable container (e.g. code blocks, drift canvas)
      if (event.target instanceof Element) {
        const nested = event.target.closest('.canvas-viewport, pre, textarea, .note-dialog-shell, .craft-preview-dialog-shell');
        if (nested) return;
      }

      // Only hijack standard pixel/line wheel deltas cleanly
      event.preventDefault();
      const deltaMultiplier = event.deltaMode === 1 ? 32 : event.deltaMode === 2 ? window.innerHeight : 1;
      const maxScroll = Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
      if (!animating) {
        currentY = window.scrollY;
        targetY = window.scrollY;
      }
      targetY = Math.max(0, Math.min(maxScroll, targetY + event.deltaY * deltaMultiplier));
      if (!animating) {
        animating = true;
        raf = requestAnimationFrame(tick);
      }
    };

    const onNativeScroll = () => {
      if (!animating) {
        currentY = window.scrollY;
        targetY = window.scrollY;
      }
    };

    window.addEventListener('wheel', onWheel, { passive: false });
    window.addEventListener('scroll', onNativeScroll, { passive: true });
    return () => {
      cancelAnimationFrame(raf);
      document.documentElement.classList.remove('lenis', 'lenis-smooth');
      window.removeEventListener('wheel', onWheel);
      window.removeEventListener('scroll', onNativeScroll);
    };
  }, [reducedMotion]);
}
