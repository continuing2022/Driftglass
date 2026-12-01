import { useCallback, useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type KeyboardEvent } from 'react';
import Lenis from 'lenis';
import { clamp, frameSeconds } from '../lib/motion';
import type { StudioMode, StudioPage } from '../lib/studioLocation';

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

type Rgb = [number, number, number];

function rgb(channels: Rgb): string {
  return `rgb(${channels.map(Math.round).join(', ')})`;
}

const PAPER_RGB: Rgb = [238, 235, 229];
const QUIET_PAPER_RGB: Rgb = [246, 244, 239];
const INK_RGB: Rgb = [14, 14, 14];
const RED_RGB: Rgb = [255, 61, 23];

function luminance([r, g, b]: Rgb) {
  const linear = (channel: number) => {
    const s = Math.round(channel) / 255;
    return s <= .04045 ? s / 12.92 : ((s + .055) / 1.055) ** 2.4;
  };
  return .2126 * linear(r) + .7152 * linear(g) + .0722 * linear(b);
}

function contrastRatio(surface: number, text: Rgb) {
  const l = luminance(text);
  return (Math.max(surface, l) + .05) / (Math.min(surface, l) + .05);
}

function readableForeground(surface: number, fg: Rgb): Rgb {
  if (contrastRatio(surface, fg) >= 4.5) return fg;

  // Opposite colors cross at midtone. Prefer the palette, then use a full
  // contrast endpoint if neither palette color can meet 4.5:1.
  const endpoint = contrastRatio(surface, INK_RGB) > contrastRatio(surface, PAPER_RGB) ? INK_RGB : PAPER_RGB;
  if (contrastRatio(surface, endpoint) >= 4.5) return endpoint;
  return surface > Math.sqrt(1.05 * .05) - .05 ? [0, 0, 0] : [255, 255, 255];
}

const WORDMARK = [...'make!'];
const CHAOTIC_TITLE = [...'Chaotic!'];
const CHOOSER_SHAPES = [
  ['circle', '15%'], ['square', '56%'], ['tri', '26%'],
  ['ring', '64%'], ['pill', '17%'], ['star', '44%'],
] as const;

function studioEntryMode(mode?: StudioMode) {
  return mode === 'quiet' ? 'minimal' : mode === 'play' ? 'chaotic' : undefined;
}

function glyphSequence(length: number, angle: number): CSSProperties[] {
  const order = Array.from({ length }, (_, index) => ({ index, rank: Math.random() }))
    .sort((a, b) => a.rank - b.rank);
  return order.map((_, index) => ({
    '--i': index,
    '--fall-order': order.findIndex((letter) => letter.index === index),
    '--fall-angle': `${(Math.random() * 2 - 1) * angle}deg`,
  } as CSSProperties));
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
  const countRef = useRef<HTMLSpanElement>(null);
  const orbRef = useRef<HTMLSpanElement>(null);
  const preparedRef = useRef(scenePrepared);
  const completedRef = useRef(false);
  const onCompleteRef = useRef(onComplete);
  onCompleteRef.current = onComplete;
  const [loaderGlyphs] = useState(() => glyphSequence(WORDMARK.length, 50));
  const [chooserGlyphs] = useState(() => glyphSequence(CHAOTIC_TITLE.length, 60));
  preparedRef.current = scenePrepared;

  useEffect(() => {
    if (phase !== 'loading') return;
    let active = true;
    let fontsReady = !document.fonts;
    let frame = 0;
    let target = 12;
    let displayed = 0;
    const start = performance.now();
    const minimum = reducedMotion ? 200 : 1100;
    void document.fonts?.ready.then(() => { fontsReady = true; }, () => { fontsReady = true; });

    function update(now: number) {
      if (!active) return;
      if (fontsReady) target = Math.max(target, 45);
      if (preparedRef.current) target = Math.max(target, 92);
      // A failed or indefinitely slow scene may still hand off to the static site.
      if ((fontsReady && preparedRef.current && now - start >= minimum) || now - start >= 5000) target = 100;
      displayed = Math.min(target, displayed + (target - displayed) * .08 + .15);
      if (countRef.current) countRef.current.textContent = String(Math.round(displayed)).padStart(3, '0');
      if (displayed >= 99.5) setPhase('releasing');
      else frame = requestAnimationFrame(update);
    }

    frame = requestAnimationFrame(update);
    return () => {
      active = false;
      cancelAnimationFrame(frame);
    };
  }, [phase, reducedMotion]);

  useEffect(() => {
    if (!chooseMode || picked || reducedMotion) return;
    const orb = orbRef.current;
    const side = quietRef.current;
    if (!orb || !side) return;
    function point(event: PointerEvent) {
      const bounds = side!.getBoundingClientRect();
      if (bounds.width && bounds.height) {
        const x = (event.clientX - bounds.left) / bounds.width - .5;
        const y = (event.clientY - bounds.top) / bounds.height - .5;
        orb!.style.translate = `${x * 18}% ${y * 18}%`;
      }
    }
    window.addEventListener('pointermove', point, { passive: true });
    return () => window.removeEventListener('pointermove', point);
  }, [chooseMode, picked, reducedMotion]);

  const finish = useCallback((next?: StudioMode) => {
    if (completedRef.current) return;
    completedRef.current = true;
    onCompleteRef.current(next);
  }, []);

  function finishLoading() {
    if (chooseMode) setPhase('choosing');
    else finish();
  }

  useLayoutEffect(() => {
    const chooser = chooserRef.current;
    if (!picked || !chooser) return;
    const exitNames = ['keepEntryPanel', 'chooseCopyOut', 'entryWipe', 'entryGlyphFall', 'entryFadeAway'];
    const animations = chooser.getAnimations({ subtree: true }).filter((animation) =>
      animation instanceof CSSAnimation && exitNames.includes(animation.animationName)
      || animation instanceof CSSTransition && ['flex-grow', 'opacity'].includes(animation.transitionProperty),
    );
    const minimum = picked === 'quiet' ? 900 : reducedMotion ? 300 : 1600;
    const end = animations.reduce((latest, animation) => {
      const time = animation.effect?.getComputedTiming().endTime;
      return typeof time === 'number' && Number.isFinite(time) ? Math.max(latest, time) : latest;
    }, minimum);
    let active = true;
    let interrupted = !animations.length;
    const recoverAt = performance.now() + end + 150;

    const recover = () => {
      if (active && (interrupted || animations.some(({ playState }) => playState === 'paused'))) finish(picked);
    };
    const timer = window.setTimeout(recover, end + 150);
    if (animations.length) {
      void Promise.all(animations.map((animation) => animation.finished)).then(() => {
        if (active && !interrupted) finish(picked);
      }, () => {
        interrupted = true;
        if (performance.now() >= recoverAt) recover();
      });
    }
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [finish, picked, reducedMotion]);

  useEffect(() => {
    if (phase === 'choosing') chooserRef.current?.focus({ preventScroll: true });
  }, [phase]);

  function select(next: StudioMode) {
    if (phase !== 'choosing' || picked) return;
    if (reducedMotion && next === 'quiet') {
      finish(next);
      return;
    }
    if (next === 'play' && !reducedMotion) {
      playRef.current?.querySelectorAll<HTMLElement>('.choose__word b').forEach((letter) => {
        letter.style.setProperty('--fall-start', getComputedStyle(letter).transform);
      });
    }
    setPicked(next);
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
              <span key={letter} style={loaderGlyphs[index]}>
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
          data-lean={studioEntryMode(lean)}
          data-picked={studioEntryMode(picked)}
          role="dialog"
          aria-modal="true"
          aria-labelledby="choose-q"
          aria-hidden={phase === 'loading' || undefined}
          tabIndex={-1}
          onPointerLeave={() => {
            if (!picked) setLean(undefined);
          }}
          onKeyDown={moveFocus}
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
            onPointerEnter={() => {
              if (!locked) setLean('quiet');
            }}
            onFocus={(event) => {
              if (event.currentTarget.matches(':focus-visible')) setLean('quiet');
            }}
            onClick={() => select('quiet')}
          >
            <span ref={orbRef} className="choose__orb" aria-hidden="true"><i /></span>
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
            onPointerEnter={() => {
              if (!locked) setLean('play');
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
                  <b key={index} style={chooserGlyphs[index]}>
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
    if (disabled) return;
    const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)');
    const root = rootRef.current;
    const dot = dotRef.current;
    const ring = ringRef.current;
    const label = labelRef.current;
    if (!root || !dot || !ring || !label) return;

    const html = document.documentElement;
    let targetX = window.innerWidth / 2;
    let targetY = window.innerHeight / 2;
    let x = targetX;
    let y = targetY;
    let previousX = x;
    let previousY = y;
    let speed = 0;
    let target: Element | null = null;
    let visible = false;
    let frame = 0;
    let lastTime = 0;

    function hide() {
      visible = false;
      cancelAnimationFrame(frame);
      frame = 0;
      lastTime = 0;
      speed = 0;
      html.classList.remove('has-cursor');
      root!.classList.add('is-hidden');
      root!.classList.remove('is-down');
    }

    function blocked() {
      return !finePointer.matches || document.hidden || html.classList.contains('menu-open')
        || Boolean(document.querySelector('dialog[open]'))
        || Boolean(target?.closest('input, textarea, select, [contenteditable]'));
    }

    function syncLabel() {
      if (!visible) return;
      if (!target?.isConnected) target = document.elementFromPoint(targetX, targetY);
      if (blocked()) {
        hide();
        return;
      }
      const value = target?.closest('[data-cursor]')?.getAttribute('data-cursor')
        || html.dataset.stageCursor || '';
      if (value && label!.textContent !== value) label!.textContent = value;
      root!.classList.toggle('has-label', Boolean(value));
    }

    function update(now: number) {
      const dt = lastTime ? Math.min(.1, (now - lastTime) / 1000) : 1 / 60;
      lastTime = now;
      const follow = 1 - Math.exp(-dt * 18);
      x += (targetX - x) * follow;
      y += (targetY - y) * follow;
      const dx = targetX - previousX;
      const dy = targetY - previousY;
      previousX = targetX;
      previousY = targetY;
      speed += (Math.hypot(dx, dy) / Math.max(dt * 60, .5) - speed) * .35;
      const labeled = root!.classList.contains('has-label');
      const stretch = labeled ? 0 : Math.min(.35, speed * .01);
      const angle = labeled ? 0 : Math.atan2(dy, dx);
      ring!.style.transform = `translate3d(${x}px, ${y}px, 0) rotate(${angle}rad) scale(${1 + stretch}, ${1 - stretch * .6})`;
      frame = requestAnimationFrame(update);
    }

    function onMove(event: PointerEvent) {
      target = event.target instanceof Element ? event.target : null;
      if (event.pointerType !== 'mouse' || blocked()) {
        hide();
        return;
      }
      targetX = event.clientX;
      targetY = event.clientY;
      dot!.style.transform = `translate3d(${targetX}px, ${targetY}px, 0)`;
      if (!visible) {
        visible = true;
        html.classList.add('has-cursor');
        root!.classList.remove('is-hidden');
        frame = requestAnimationFrame(update);
      }
      syncLabel();
    }

    function onDown(event: PointerEvent) {
      if (event.pointerType !== 'mouse') hide();
      else if (!blocked()) root!.classList.add('is-down');
    }

    function onUp() {
      root!.classList.remove('is-down');
    }

    function onScroll() {
      if (!visible) return;
      target = document.elementFromPoint(targetX, targetY);
      syncLabel();
    }

    const stage = new MutationObserver(syncLabel);
    stage.observe(html, { attributes: true, attributeFilter: ['data-stage-cursor', 'data-stage-grabbing', 'class'] });
    const dialogs = new MutationObserver(syncLabel);
    dialogs.observe(document.body, { subtree: true, childList: true, attributes: true, attributeFilter: ['open'] });
    window.addEventListener('pointermove', onMove, { passive: true });
    window.addEventListener('pointerdown', onDown, { passive: true });
    window.addEventListener('pointerup', onUp, { passive: true });
    window.addEventListener('pointercancel', hide, { passive: true });
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('blur', hide);
    window.addEventListener('keydown', hide);
    document.addEventListener('pointerenter', onMove);
    document.addEventListener('pointerleave', hide);
    document.addEventListener('visibilitychange', hide);
    finePointer.addEventListener('change', hide);
    return () => {
      hide();
      stage.disconnect();
      dialogs.disconnect();
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerdown', onDown);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', hide);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('blur', hide);
      window.removeEventListener('keydown', hide);
      document.removeEventListener('pointerenter', onMove);
      document.removeEventListener('pointerleave', hide);
      document.removeEventListener('visibilitychange', hide);
      finePointer.removeEventListener('change', hide);
    };
  }, [disabled]);

  if (disabled) return null;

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
  page,
}: {
  mode: StudioMode;
  reducedMotion: boolean;
  page: StudioPage;
}) {
  useLayoutEffect(() => {
    const root = document.documentElement;
    const main = document.getElementById('main');
    if (!main) return;
    root.style.setProperty('--chaos', mode === 'play' ? '1' : '0');
    root.classList.add('motion-ready');

    const quiet = mode === 'quiet';
    const paper = quiet ? QUIET_PAPER_RGB : PAPER_RGB;
    const paperTone = { bg: paper, fg: INK_RGB };
    const inkTone = { bg: INK_RGB, fg: PAPER_RGB };
    const redTone = { bg: RED_RGB, fg: INK_RGB };
    let sections: { element: HTMLElement; top: number; bottom: number }[] = [];
    let words: { element: HTMLElement; parts: HTMLElement[]; lit: number }[] = [];
    const reveals = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        entry.target.classList.add('is-in');
        reveals.unobserve(entry.target);
      }
    }, { rootMargin: quiet ? '0px 0px -12% 0px' : '0px 0px -8% 0px' });
    let dirty = true;
    let frame = 0;
    let lastTime = 0;
    let lastScroll = window.scrollY;
    let energy = 0;
    const background: Rgb = [...paper];
    const foreground: Rgb = [...INK_RGB];

    const measure = () => {
      dirty = false;
      const top = window.scrollY;
      sections = [...document.querySelectorAll<HTMLElement>('[data-tone]')].map((element) => {
        const rect = element.getBoundingClientRect();
        return { element, top: rect.top + top, bottom: rect.bottom + top };
      });
      words = [...main!.querySelectorAll<HTMLElement>('[data-words]')].map((element) => ({
        element, parts: [...element.querySelectorAll<HTMLElement>('.w')], lit: -1,
      }));
      reveals.disconnect();
      main!.querySelectorAll('[data-reveal]:not(.is-in)').forEach((element) => {
        if (reducedMotion) element.classList.add('is-in');
        else reveals.observe(element);
      });
    };

    function palette(section: HTMLElement | undefined) {
      switch (section?.dataset.tone) {
        case 'ink': return inkTone;
        case 'red': return redTone;
        default: return paperTone;
      }
    }

    function toneAt(position: number) {
      return sections.find(({ top, bottom }) => position >= top && position < bottom);
    }

    function update(now: number) {
      frame = 0;
      if (dirty) measure();
      const y = window.scrollY;
      const height = window.innerHeight;
      const dt = frameSeconds(now, lastTime);
      const probe = y + height * 0.45;
      const weight = !lastTime || reducedMotion ? 1 : 1 - Math.exp(-dt * 18);
      lastTime = now;
      root.dataset.activeTone = toneAt(probe)?.element.dataset.tone ?? 'paper';

      const before = toneAt(probe - 40);
      const after = toneAt(probe + 40);
      const from = palette(before?.element);
      const to = palette(after?.element);
      const boundary = after?.top ?? before?.bottom ?? probe;
      const blend = from === to ? 1 : clamp((probe - boundary + 40) / 80);
      let settling = false;
      for (let i = 0; i < background.length; i++) {
        const bg = lerp(from.bg[i], to.bg[i], blend);
        const fg = lerp(from.fg[i], to.fg[i], blend);
        settling ||= Math.abs(background[i] - bg) > .45 || Math.abs(foreground[i] - fg) > .45;
        background[i] = lerp(background[i], bg, weight);
        foreground[i] = lerp(foreground[i], fg, weight);
      }
      const surface = luminance(background);
      const text = readableForeground(surface, foreground);
      const mark = root.dataset.activeTone === 'red' ? PAPER_RGB : RED_RGB;
      root.style.setProperty('--bg', rgb(background));
      root.style.setProperty('--fg', rgb(text));
      root.style.setProperty('--nav-mark', rgb(contrastRatio(surface, mark) >= 3 ? mark : text));
      const speed = Math.abs(y - lastScroll) / (dt * 1000);
      lastScroll = y;
      energy = lerp(energy, mode === 'play' && !reducedMotion ? clamp(speed * 0.36) : 0, weight);
      root.style.setProperty('--scroll-energy', energy.toFixed(3));

      for (const word of words) {
        const rect = word.element.getBoundingClientRect();
        if (!quiet && !reducedMotion && (rect.bottom < -height || rect.top > height * 2)) continue;
        const progress = clamp((height * (quiet ? .85 : .88) - rect.top) / (rect.height + height * (quiet ? .35 : .3)));
        const count = reducedMotion ? word.parts.length : Math.round(progress * word.parts.length);
        if (count === word.lit) continue;
        word.parts.forEach((part, index) => part.classList.toggle('on', index < count));
        word.lit = count;
      }
      if (settling || energy > 0.01) schedule();
    }

    function schedule() {
      if (!frame) frame = requestAnimationFrame(update);
    }

    function invalidate() {
      dirty = true;
      schedule();
    }

    const layout = new ResizeObserver(invalidate);
    layout.observe(main);
    const content = new MutationObserver((records) => {
      if (records.some((record) => record.target === main && record.attributeName === 'data-dive')) {
        invalidate();
        return;
      }
      const selector = '[data-tone], [data-words], [data-reveal]';
      if (records.some(({ addedNodes, removedNodes }) => [...addedNodes, ...removedNodes].some((node) =>
        node instanceof Element && (node.matches(selector) || node.querySelector(selector))))) invalidate();
    });
    content.observe(main, { childList: true, subtree: true, attributes: true, attributeFilter: ['data-dive'] });
    update(performance.now());
    let introFrame = 0;
    if (quiet && !reducedMotion) {
      introFrame = requestAnimationFrame(() => {
        introFrame = requestAnimationFrame(() => main.setAttribute('data-intro-ready', ''));
      });
    }
    window.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('resize', invalidate, { passive: true });
    return () => {
      cancelAnimationFrame(frame);
      cancelAnimationFrame(introFrame);
      main.removeAttribute('data-intro-ready');
      layout.disconnect();
      content.disconnect();
      reveals.disconnect();
      root.classList.remove('motion-ready');
      window.removeEventListener('scroll', schedule);
      window.removeEventListener('resize', invalidate);
    };
  }, [mode, page, reducedMotion]);
}

type ScrollDestination = number | HTMLElement;

export function useStudioScroll(mode: StudioMode, reducedMotion: boolean, locked: boolean) {
  const runtime = useRef<Lenis | null>(null);
  const anchorFrame = useRef(0);
  const lockedRef = useRef(locked);
  lockedRef.current = locked;

  useLayoutEffect(() => {
    if (reducedMotion) return;
    const root = document.documentElement;
    const lenis = new Lenis({
      ...(mode === 'quiet' ? { duration: 1.1 } : {
        duration: 1.15,
        easing: (t: number) => Math.min(1, 1.001 - 2 ** (-10 * t)),
        wheelMultiplier: .9,
        touchMultiplier: 1.4,
      }),
      smoothWheel: mode === 'play',
      autoRaf: true,
      prevent: (node) => node.matches(
        'dialog, .canvas-viewport, pre, textarea, select, input, [contenteditable], [data-native-scroll], .work-ring',
      ),
    });
    runtime.current = lenis;

    function syncLock() {
      const shouldStop = lockedRef.current || root.classList.contains('menu-open')
        || Boolean(document.querySelector('dialog[open]'));
      if (shouldStop !== lenis.isStopped) {
        if (shouldStop) lenis.stop();
        else lenis.start();
      }
    }
    function interrupt() {
      cancelAnimationFrame(anchorFrame.current);
      anchorFrame.current = 0;
      lenis.stop();
      syncLock();
    }
    const observer = new MutationObserver(syncLock);
    observer.observe(root, { attributes: true, attributeFilter: ['class'] });
    observer.observe(document.body, { subtree: true, childList: true, attributes: true, attributeFilter: ['open'] });
    window.addEventListener('popstate', interrupt);
    window.addEventListener('hashchange', interrupt);
    syncLock();
    return () => {
      cancelAnimationFrame(anchorFrame.current);
      anchorFrame.current = 0;
      runtime.current = null;
      observer.disconnect();
      window.removeEventListener('popstate', interrupt);
      window.removeEventListener('hashchange', interrupt);
      lenis.destroy();
    };
  }, [mode, reducedMotion]);

  useLayoutEffect(() => {
    const lenis = runtime.current;
    if (!lenis) return;
    if (locked) {
      cancelAnimationFrame(anchorFrame.current);
      anchorFrame.current = 0;
      lenis.stop();
    }
    else if (!document.documentElement.classList.contains('menu-open') && !document.querySelector('dialog[open]')) lenis.start();
  }, [locked]);

  return useCallback((target: ScrollDestination, immediate = false) => {
    const lenis = runtime.current;
    cancelAnimationFrame(anchorFrame.current);
    anchorFrame.current = 0;
    if (lenis) {
      if (immediate) {
        lenis.resize();
        lenis.scrollTo(target, { immediate: true, force: true });
      } else {
        // A mobile nav click can schedule an anchor while the menu is still closing.
        anchorFrame.current = requestAnimationFrame(() => {
          anchorFrame.current = 0;
          if (lenis.isStopped) return;
          lenis.stop();
          lenis.start();
          lenis.scrollTo(target, { duration: 1.6 });
        });
      }
    } else if (typeof target === 'number') {
      window.scrollTo({ top: target, behavior: 'instant' });
    } else {
      target.scrollIntoView({ behavior: 'instant' });
    }
  }, []);
}
