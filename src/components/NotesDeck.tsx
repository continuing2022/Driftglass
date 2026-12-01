import { useCallback, useLayoutEffect, useRef, useState, type CSSProperties } from 'react';
import { CATEGORY_META } from '../data/curatedData';
import { clamp, frameSeconds } from '../lib/motion';
import type { SpaceCard } from '../types/space';
import './notesDeck.css';

const DECK_LIMIT = 10;
const STILL_LIMIT = 3;
const SNAP_DELAY = 140;
const formatNumber = (number: number) => String(number).padStart(2, '0');

interface NotesDeckProps {
  cards: SpaceCard[];
  interactive: boolean;
  suspended: boolean;
  loading: boolean;
  loadError: string;
  onRetry: () => void;
  onScrollTo: (top: number) => void;
  onSelectCard: (card: SpaceCard) => void;
}

function PaperNote({ card, index, active, stacked, onClick }: {
  card: SpaceCard;
  index: number;
  active: boolean;
  stacked?: boolean;
  onClick: () => void;
}) {
  const category = CATEGORY_META[card.category];
  return (
    <button
      className="notes-deck__card"
      type="button"
      style={{ '--note-accent': category.accent } as CSSProperties}
      data-current={active}
      data-cursor={active ? '阅读' : '翻到'}
      tabIndex={stacked && !active ? -1 : undefined}
      aria-label={`${active ? '阅读' : '翻到'} ${card.title}`}
      aria-haspopup={active ? 'dialog' : undefined}
      onClick={onClick}
    >
      <span className="notes-deck__card-head">
        <span>{category.label}</span>
        <b>{formatNumber(index + 1)}</b>
      </span>
      <span className="notes-deck__copy">
        <strong>{card.title}</strong>
        <span>{card.summary}</span>
      </span>
      <span className="notes-deck__card-foot">
        <time dateTime={card.updatedAt}>{card.updatedAt.slice(0, 10)}</time>
        {card.tags.length > 0 && (
          <span className="notes-deck__tags">
            {card.tags.slice(0, 3).map((tag, position) => <span key={`${tag}-${position}`}>#{tag}</span>)}
          </span>
        )}
      </span>
    </button>
  );
}

function DeckHeading({ count, interactive }: { count: number; interactive: boolean }) {
  return (
    <header className="notes-deck__head">
      <h1 id="notes-deck-title">手记<sup>({count})</sup></h1>
      {interactive && (
        <p className="label notes-deck__hint">
          <span>滚动潜入</span><span>上滑潜入</span>
        </p>
      )}
    </header>
  );
}

function ScrollDeck({ cards, total, suspended, onScrollTo, onSelectCard }: {
  cards: SpaceCard[];
  total: number;
  suspended: boolean;
  onScrollTo: NotesDeckProps['onScrollTo'];
  onSelectCard: NotesDeckProps['onSelectCard'];
}) {
  const rootRef = useRef<HTMLElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const stackRef = useRef<HTMLDivElement>(null);
  const currentRef = useRef(0);
  const requestedIndex = useRef<number | null>(null);
  const suspendedRef = useRef(suspended);
  suspendedRef.current = suspended;
  const [current, setCurrent] = useState(0);
  const count = cards.length;

  const goTo = useCallback((index: number) => {
    const root = rootRef.current;
    const stage = stageRef.current;
    if (!root || !stage || suspendedRef.current) return;
    const next = clamp(index, 0, count - 1);
    const step = (root.offsetHeight - stage.offsetHeight) / count;
    requestedIndex.current = next;
    onScrollTo(root.offsetTop + next * step);
  }, [count, onScrollTo]);

  const stepBy = useCallback((delta: number) => {
    const next = (requestedIndex.current ?? currentRef.current) + delta;
    if (next >= 0 && next < count) goTo(next);
  }, [count, goTo]);

  useLayoutEffect(() => {
    const root = rootRef.current;
    const stage = stageRef.current;
    const stack = stackRef.current;
    const camera = stack?.parentElement;
    if (!root || !stage || !stack || !camera) return;
    const papers = Array.from(stack.querySelectorAll<HTMLButtonElement>('.notes-deck__card'));
    const narrow = window.matchMedia('(max-width: 820px)');
    const angles = papers.map((_, index) => (((index + 1) * 137 % 101) / 100 * 2 - 1) * 1.6);
    let compact = false;
    let cardWidth = 0;
    let cardHeight = 0;
    let lens = 0;
    let originY = 0;
    let rise = 0;
    let top = root.offsetTop;
    let travel = root.offsetHeight - stage.offsetHeight;
    let step = travel / count;
    const readProgress = () => clamp((window.scrollY - top) / Math.max(step, 1), 0, count - 1);
    let progress = readProgress();
    let target = progress;
    let lastScroll = -Infinity;
    let lastFrame = 0;
    let frame = 0;
    let pointerX = 0;
    let pointerY = 0;
    let tiltX = 0;
    let tiltY = 0;

    function measureCamera() {
      const style = getComputedStyle(camera!);
      compact = narrow.matches;
      cardWidth = camera!.offsetWidth;
      cardHeight = camera!.offsetHeight;
      lens = parseFloat(style.perspective);
      originY = parseFloat(style.perspectiveOrigin.split(' ')[1]);
      const clearance = Math.max(0, camera!.offsetTop - parseFloat(getComputedStyle(stage!).paddingTop));
      rise = Math.min(cardHeight * (compact ? .60 : .47), clearance);
    }

    function paint(now: number) {
      frame = 0;
      const seconds = frameSeconds(now, lastFrame);
      lastFrame = now;
      const scrolling = now - lastScroll < SNAP_DELAY;
      const destination = scrolling ? target : Math.round(target);
      progress += (destination - progress) * (1 - Math.exp(-seconds * 8));
      if (Math.abs(destination - progress) < .002) progress = destination;

      const currentIndex = Math.round(progress);
      if (currentIndex !== currentRef.current) {
        const transferFocus = document.activeElement === papers[currentRef.current];
        currentRef.current = currentIndex;
        setCurrent(currentIndex);
        if (transferFocus) papers[currentIndex].focus({ preventScroll: true });
      }
      tiltX += (pointerX - tiltX) * (1 - Math.exp(-seconds * 12));
      tiltY += (pointerY - tiltY) * (1 - Math.exp(-seconds * 12));
      const tilt = compact ? 1.25 : 2.6;
      stack!.style.transform = `rotateX(${-tiltY * tilt}deg) rotateY(${tiltX * tilt}deg)`;

      for (const [index, paper] of papers.entries()) {
        const d = index - progress;
        const depth = Math.max(d, 0);
        const exit = clamp(-d);
        const opacity = d < 0
          ? 1 - clamp((exit - .2) / .72) ** 1.45
          : 1 - clamp((depth - 4) / 1.9) ** 1.15;
        const visible = opacity > .01;
        paper.style.visibility = visible ? '' : 'hidden';
        paper.style.pointerEvents = opacity > .12 && (d >= 0 || index === currentIndex) ? '' : 'none';
        paper.style.willChange = visible ? 'transform, opacity' : '';
        if (!visible) continue;
        const fly = exit ** 2;
        const x = depth * cardWidth * .05 - fly * cardWidth * .32;
        const z = -depth * (compact ? 110 : 150) + lens * (.84 * fly + .035 * exit);
        const scale = 1 - depth * .025 + fly * .26;
        const projection = lens / (lens - z);
        // Position the top edge after projection so the exposed strips taper toward the vanishing point.
        const lift = rise * (1 - .56 ** depth);
        const y = d < 0
          ? cardHeight * (.10 * exit + .63 * fly)
          : (-lift - originY * (1 - projection)) / projection - cardHeight * (1 - scale) / 2;
        const angle = angles[index] * clamp(depth) - (compact ? 12 : 17) * fly;
        paper.style.transform = `translate3d(${x}px, ${y}px, ${z}px) rotate(${angle}deg) scale(${scale})`;
        paper.style.opacity = String(opacity);
        paper.style.setProperty('--paper-shade', String(depth * .13));
      }

      if (scrolling || progress !== destination || Math.abs(pointerX - tiltX) > .002
        || Math.abs(pointerY - tiltY) > .002) {
        schedule();
      } else {
        lastFrame = 0;
      }
    }

    function schedule() {
      if (!frame) frame = requestAnimationFrame(paint);
    }

    function onScroll() {
      const next = readProgress();
      if (requestedIndex.current !== null && Math.abs(next - requestedIndex.current) < .015) {
        requestedIndex.current = null;
      }
      if (next === target) return;
      target = next;
      lastScroll = performance.now();
      schedule();
    }

    function onResize() {
      measureCamera();
      top = root!.offsetTop;
      travel = root!.offsetHeight - stage!.offsetHeight;
      step = travel / count;
      onScroll();
      schedule();
    }

    function onPointerMove(event: PointerEvent) {
      if (event.pointerType !== 'mouse' || suspendedRef.current) return;
      const bounds = stage!.getBoundingClientRect();
      pointerX = clamp((event.clientX - bounds.left) / bounds.width * 2 - 1, -1, 1);
      pointerY = clamp((event.clientY - bounds.top) / bounds.height * 2 - 1, -1, 1);
      const cardBounds = stack!.getBoundingClientRect();
      stack!.style.setProperty('--light-x', `${clamp((event.clientX - cardBounds.left) / cardBounds.width) * 100}%`);
      stack!.style.setProperty('--light-y', `${clamp((event.clientY - cardBounds.top) / cardBounds.height) * 100}%`);
      stack!.dataset.lit = 'true';
      schedule();
    }

    function onPointerLeave() {
      pointerX = 0;
      pointerY = 0;
      delete stack!.dataset.lit;
      schedule();
    }

    function onManualScroll() {
      requestedIndex.current = null;
    }

    function onKeyDown(event: KeyboardEvent) {
      if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey
        || suspendedRef.current || window.scrollY < top - 1 || window.scrollY > top + travel
        || document.documentElement.classList.contains('menu-open') || document.querySelector('dialog[open]')
        || (event.target instanceof Element
          && event.target.closest('input, textarea, select, [contenteditable]'))) return;
      const delta = ['ArrowDown', 'ArrowRight'].includes(event.key) ? 1
        : ['ArrowUp', 'ArrowLeft'].includes(event.key) ? -1 : 0;
      if (!delta) return;
      const next = (requestedIndex.current ?? currentRef.current) + delta;
      if (next < 0 || next >= count) return;
      event.preventDefault();
      stepBy(delta);
    }

    measureCamera();
    paint(performance.now());
    const size = new ResizeObserver(onResize);
    size.observe(root);
    size.observe(camera);
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onResize);
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('wheel', onManualScroll, { passive: true });
    window.addEventListener('touchstart', onManualScroll, { passive: true });
    stage.addEventListener('pointermove', onPointerMove, { passive: true });
    stage.addEventListener('pointerleave', onPointerLeave);
    return () => {
      cancelAnimationFrame(frame);
      size.disconnect();
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onResize);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('wheel', onManualScroll);
      window.removeEventListener('touchstart', onManualScroll);
      stage.removeEventListener('pointermove', onPointerMove);
      stage.removeEventListener('pointerleave', onPointerLeave);
    };
  }, [count, stepBy]);

  return (
    <section ref={rootRef} className="notes-deck notes-deck--dive tone-ink" data-tone="ink"
      aria-labelledby="notes-deck-title" style={{ '--deck-travel': `${count * 38}vh` } as CSSProperties}>
      <div ref={stageRef} className="notes-deck__stage">
        <DeckHeading count={total} interactive />
        <div className="notes-deck__perspective">
          <div ref={stackRef} className="notes-deck__stack">
            {cards.map((card, index) => (
              <PaperNote key={card.id} card={card} index={index} active={index === current} stacked
                onClick={() => {
                  if (suspendedRef.current) return;
                  if (index === currentRef.current) onSelectCard(card);
                  else if (index > currentRef.current) goTo(index);
                }} />
            ))}
          </div>
        </div>
        <div className="notes-deck__foot">
          <div className="notes-deck__controls" role="group" aria-label="翻阅手记">
            <button type="button" className="ring-ui__btn" aria-label="上一篇手记"
              aria-disabled={current === 0} onClick={() => stepBy(-1)}>←</button>
            <span aria-live="polite" aria-atomic="true">{formatNumber(current + 1)} / {formatNumber(count)}</span>
            <button type="button" className="ring-ui__btn" aria-label="下一篇手记"
              aria-disabled={current === count - 1} onClick={() => stepBy(1)}>→</button>
          </div>
          <a href="#notes-index" className="notes-deck__index label">完整索引 ↓</a>
        </div>
      </div>
    </section>
  );
}

export function NotesDeck({
  cards, interactive, suspended, loading, loadError, onRetry, onScrollTo, onSelectCard,
}: NotesDeckProps) {
  if (interactive && cards.length > 0 && !loading && !loadError) {
    const deck = cards.slice(0, DECK_LIMIT);
    return <ScrollDeck key={JSON.stringify(deck.map((card) => card.id))} cards={deck} total={cards.length}
      suspended={suspended} onScrollTo={onScrollTo} onSelectCard={onSelectCard} />;
  }

  return (
    <section className="notes-deck notes-deck--still tone-paper" data-tone="paper" aria-labelledby="notes-deck-title">
      <DeckHeading count={cards.length} interactive={false} />
      {(loading || loadError || !cards.length) && (
        <div className="notes-deck__status">
          {loading ? <p role="status">正在加载手记…</p> : loadError ? (
            <>
              <p role="alert">{loadError}</p>
              <button type="button" className="chip" onClick={onRetry}>重新加载</button>
            </>
          ) : <p>手记还没有公开。</p>}
        </div>
      )}
      {cards.length > 0 && (
        <div className="notes-deck__grid">
          {cards.slice(0, STILL_LIMIT).map((card, index) => (
            <PaperNote key={card.id} card={card} index={index} active onClick={() => onSelectCard(card)} />
          ))}
        </div>
      )}
    </section>
  );
}
