import { useEffect, useRef, useState, type CSSProperties } from 'react';
import type { StudioMode } from './StudioHome';

const ENTRY_SESSION_KEY = 'continuing-oops-entry-seen';

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function mixHex(hexA: [number, number, number], hexB: [number, number, number], t: number): string {
  const clamped = Math.max(0, Math.min(1, t));
  const r = Math.round(lerp(hexA[0], hexB[0], clamped));
  const g = Math.round(lerp(hexA[1], hexB[1], clamped));
  const b = Math.round(lerp(hexA[2], hexB[2], clamped));
  return `rgb(${r}, ${g}, ${b})`;
}

const PAPER_RGB: [number, number, number] = [238, 235, 229]; // #eeebe5
const INK_RGB: [number, number, number] = [14, 14, 14]; // #0e0e0e
const RED_RGB: [number, number, number] = [255, 61, 23]; // #ff3d17

export function EntryExperience({
  reducedMotion,
  onSelectMode,
}: {
  reducedMotion: boolean;
  onSelectMode: (mode: StudioMode) => void;
}) {
  const [alreadySeen] = useState(() => {
    try {
      return sessionStorage.getItem(ENTRY_SESSION_KEY) === '1' || Boolean(window.location.hash && window.location.hash !== '#home');
    } catch {
      return false;
    }
  });

  const [count, setCount] = useState(alreadySeen || reducedMotion ? 100 : 0);
  const [preloaderDone, setPreloaderDone] = useState(alreadySeen || reducedMotion);
  const [chooserOpen, setChooserOpen] = useState(!alreadySeen);
  const [orbOffset, setOrbOffset] = useState({ x: 0, y: 0 });

  useEffect(() => {
    if (preloaderDone) {
      document.documentElement.classList.add('is-ready');
      return;
    }
    let raf = 0;
    const start = performance.now();
    const duration = 920;

    const step = (now: number) => {
      const elapsed = now - start;
      const p = Math.min(1, elapsed / duration);
      const eased = 1 - Math.pow(1 - p, 3);
      setCount(Math.round(eased * 100));
      if (p < 1) {
        raf = requestAnimationFrame(step);
      } else {
        window.setTimeout(() => {
          setPreloaderDone(true);
          document.documentElement.classList.add('is-ready');
        }, 160);
      }
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [preloaderDone]);

  useEffect(() => {
    const locked = !preloaderDone || chooserOpen;
    document.documentElement.classList.toggle('lenis-stopped', locked);
    if (!chooserOpen) return;

    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        dismissChooser();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
      document.documentElement.classList.remove('lenis-stopped');
    };
  }, [preloaderDone, chooserOpen]);

  function dismissChooser(chosenMode?: StudioMode) {
    try {
      sessionStorage.setItem(ENTRY_SESSION_KEY, '1');
    } catch {
      // Ignore sessionStorage errors
    }
    if (chosenMode) {
      onSelectMode(chosenMode);
    }
    setChooserOpen(false);
  }

  const chaoticChars = ['C', 'h', 'a', 'o', 't', 'i', 'c', '!'];

  return (
    <>
      {!preloaderDone && (
        <div className="preloader" aria-hidden="true">
          <div className="preloader__word" style={{ '--load-p': count / 100 } as CSSProperties}>
            <span style={{ '--i': 0 } as CSSProperties}>m</span>
            <span style={{ '--i': 1 } as CSSProperties}>a</span>
            <span style={{ '--i': 2 } as CSSProperties}>k</span>
            <span style={{ '--i': 3 } as CSSProperties}>e</span>
            <span className="bang" style={{ '--i': 4 } as CSSProperties}>!</span>
          </div>
          <div className="preloader__meta">
            <span>Loading the good stuff · 正在装载作品与物理引擎</span>
            <span className="preloader__count">{String(count).padStart(3, '0')}</span>
          </div>
        </div>
      )}

      {chooserOpen && (
        <div
          className={`choose ${preloaderDone ? 'is-visible' : ''}`}
          role="dialog"
          aria-modal="true"
          aria-labelledby="choose-q"
        >
          <p className="choose__q" id="choose-q">
            <span>Welcome to continuing!</span>
            How do you like it?
          </p>

          <button
            className="choose__side choose__side--minimal"
            type="button"
            data-cursor="Minimal"
            onPointerMove={(event) => {
              const rect = event.currentTarget.getBoundingClientRect();
              const nx = ((event.clientX - rect.left) / rect.width - 0.5) * 18;
              const ny = ((event.clientY - rect.top) / rect.height - 0.5) * 18;
              setOrbOffset({ x: nx, y: ny });
            }}
            onPointerLeave={() => setOrbOffset({ x: 0, y: 0 })}
            onClick={() => dismissChooser('quiet')}
          >
            <span
              className="choose__orb"
              aria-hidden="true"
              style={{ transform: `translate3d(${orbOffset.x}%, ${orbOffset.y}%, 0)` }}
            />
            <span className="choose__rules" aria-hidden="true" />
            <span className="choose__copy">
              <span className="choose__n">01</span>
              <span className="choose__word">Minimal</span>
              <span className="choose__line">克制、干净，把注意力留给作品与文字。</span>
              <span className="choose__go">
                Enter <i>→</i>
              </span>
            </span>
          </button>

          <button
            className="choose__side choose__side--chaotic"
            type="button"
            data-cursor="Chaotic!"
            onClick={() => dismissChooser('play')}
          >
            <span className="choose__shapes" aria-hidden="true">
              <i className="shape shape--circle" style={{ '--i': 0, '--y': '15%' } as CSSProperties} />
              <i className="shape shape--square" style={{ '--i': 1, '--y': '56%' } as CSSProperties} />
              <i className="shape shape--tri" style={{ '--i': 2, '--y': '26%' } as CSSProperties} />
              <i className="shape shape--ring" style={{ '--i': 3, '--y': '64%' } as CSSProperties} />
              <i className="shape shape--pill" style={{ '--i': 4, '--y': '17%' } as CSSProperties} />
              <i className="shape shape--star" style={{ '--i': 5, '--y': '44%' } as CSSProperties} />
            </span>
            <span className="choose__copy">
              <span className="choose__n">02</span>
              <span className="choose__word" aria-label="Chaotic!">
                {chaoticChars.map((ch, idx) => (
                  <b
                    key={idx}
                    className={ch === '!' ? 'bang' : undefined}
                    style={{ '--i': idx } as CSSProperties}
                  >
                    {ch}
                  </b>
                ))}
              </span>
              <span className="choose__line">3D 物理世界、实时着色器与满屏掉落的意外。</span>
              <span className="choose__go">
                Enter <i>→</i>
              </span>
            </span>
          </button>

          <p className="choose__note">随时可在顶部栏切换 Minimal / Chaotic 模式</p>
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
      updateLabel(event.target);
    };

    const onDown = () => root.classList.add('is-down');
    const onUp = () => root.classList.remove('is-down');
    const onLeave = () => {
      visible = false;
      root.classList.add('is-hidden');
    };

    const animate = () => {
      raf = requestAnimationFrame(animate);
      dotX += (targetX - dotX) * 0.65;
      dotY += (targetY - dotY) * 0.65;
      ringX += (targetX - ringX) * 0.19;
      ringY += (targetY - ringY) * 0.19;

      dot.style.transform = `translate3d(${dotX.toFixed(1)}px, ${dotY.toFixed(1)}px, 0)`;
      ring.style.transform = `translate3d(${ringX.toFixed(1)}px, ${ringY.toFixed(1)}px, 0)`;

      // Keep stageCursor synced even while dragging without changing hovered DOM element
      const stageGrabbing = document.documentElement.dataset.stageGrabbing === '1';
      if (stageGrabbing && currentLabel !== '拖拽') {
        currentLabel = '拖拽';
        labelEl.textContent = '拖拽';
        root.classList.add('has-label');
      }
    };

    const onScrollSync = () => {
      if (!visible) return;
      updateLabel(document.elementFromPoint(targetX, targetY));
    };

    raf = requestAnimationFrame(animate);
    window.addEventListener('pointermove', onMove, { passive: true });
    window.addEventListener('pointerdown', onDown, { passive: true });
    window.addEventListener('pointerup', onUp, { passive: true });
    window.addEventListener('scroll', onScrollSync, { passive: true });
    document.addEventListener('mouseleave', onLeave);

    return () => {
      cancelAnimationFrame(raf);
      document.documentElement.classList.remove('has-cursor');
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerdown', onDown);
      window.removeEventListener('pointerup', onUp);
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
}: {
  mode: StudioMode;
  reducedMotion: boolean;
  dualityProgress: number;
}) {
  // 1. Dynamic --bg / --fg / --chaos CSS variable synchronization across [data-tone] sections
  useEffect(() => {
    const root = document.documentElement;
    root.style.setProperty('--chaos', mode === 'play' ? '1' : '0');

    let raf = 0;
    const syncTone = () => {
      raf = 0;
      const probeY = window.innerHeight * 0.42;
      const sections = document.querySelectorAll<HTMLElement>('[data-tone]');
      let activeTone = 'paper';

      for (const sec of sections) {
        const rect = sec.getBoundingClientRect();
        if (rect.top <= probeY && rect.bottom >= probeY) {
          activeTone = sec.dataset.tone || 'paper';
          break;
        }
      }

      root.dataset.activeTone = activeTone;
      if (activeTone === 'duality') {
        const t = Math.max(0, Math.min(1, (dualityProgress - 0.46) / 0.28));
        root.style.setProperty('--bg', mixHex(PAPER_RGB, INK_RGB, t));
        root.style.setProperty('--fg', mixHex(INK_RGB, PAPER_RGB, t));
      } else if (activeTone === 'ink') {
        root.style.setProperty('--bg', '#0e0e0e');
        root.style.setProperty('--fg', '#eeebe5');
      } else if (activeTone === 'red') {
        root.style.setProperty('--bg', '#ff3d17');
        root.style.setProperty('--fg', '#0e0e0e');
      } else {
        root.style.setProperty('--bg', mode === 'quiet' ? '#f6f4ef' : '#eeebe5');
        root.style.setProperty('--fg', '#0e0e0e');
      }
    };

    const scheduleSync = () => {
      if (!raf) raf = requestAnimationFrame(syncTone);
    };

    syncTone();
    window.addEventListener('scroll', scheduleSync, { passive: true });
    window.addEventListener('resize', scheduleSync);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('scroll', scheduleSync);
      window.removeEventListener('resize', scheduleSync);
    };
  }, [mode, dualityProgress]);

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

        // Calculate continuous progress across the block so words illuminate sequentially 1:1 with oopsweb.co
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
  }, [reducedMotion, mode]);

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
      if (document.documentElement.classList.contains('lenis-stopped')) return;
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
