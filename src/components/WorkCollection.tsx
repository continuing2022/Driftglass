import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type PointerEvent } from 'react';
import { CRAFT_PROJECTS } from '../data/projects';
import type { CraftProject } from '../types/space';
import type { StudioMode } from '../lib/studioLocation';
import { WorkCover } from './WorkCover';

const FILTERS = [['all', '全部'], ['web', 'Web 与工具'], ['mobile', '移动端']] as const;
const wrap = (value: number, length: number) => ((value % length) + length) % length;

export function WorkCollection({
  mode,
  reducedMotion,
  onOpen,
}: {
  mode: StudioMode;
  reducedMotion: boolean;
  onOpen: (project: CraftProject) => void;
}) {
  const [filter, setFilter] = useState<(typeof FILTERS)[number][0]>('all');
  const [selected, setSelected] = useState(0);
  const [preview, setPreview] = useState<number>();
  const ring = useRef<HTMLDivElement>(null);
  const previewRef = useRef<HTMLDivElement>(null);
  const items = useRef(new Map<string, HTMLElement>());
  const previousLayout = useRef(new Map<string, DOMRect>());
  const animations = useRef<Animation[]>([]);
  const liveAngle = useRef(-1.3);
  const targetAngle = useRef(0);
  const drag = useRef<{ id: number; start: number; x: number; time: number; velocity: number } | null>(null);
  const skipClick = useRef(false);
  const animatedRing = mode === 'play' && !reducedMotion;
  const count = CRAFT_PROJECTS.length;
  const projects = CRAFT_PROJECTS.filter((project) => filter === 'all' || project.type === filter);

  useEffect(() => {
    if (!animatedRing || !ring.current) return;
    const element = ring.current;
    const cards = [...element.querySelectorAll<HTMLElement>('.work-ring__card')];
    let frame = 0;
    let lastTime = 0;
    let previousScroll = window.scrollY;
    let nudge = 0;
    function onScroll() {
      const delta = window.scrollY - previousScroll;
      previousScroll = window.scrollY;
      const bounds = element.getBoundingClientRect();
      if (!drag.current && bounds.top < window.innerHeight && bounds.bottom > 0) {
        nudge = Math.max(-0.44, Math.min(0.44, nudge + delta / 580));
      }
    }
    window.addEventListener('scroll', onScroll, { passive: true });
    function update(now: number) {
      const dt = lastTime ? Math.min(48, now - lastTime) / 1000 : 0.016;
      lastTime = now;
      liveAngle.current += (targetAngle.current + nudge - liveAngle.current) * (1 - Math.exp(-dt * 10));
      nudge *= Math.exp(-dt * 5);
      const radius = Math.min(element.clientWidth * 0.35, 385);
      for (const [index, card] of cards.entries()) {
        const offset = wrap(index - liveAngle.current + count / 2, count) - count / 2;
        const angle = offset * (2 * Math.PI / count);
        const depth = Math.cos(angle);
        card.style.transform = `translate3d(${Math.sin(angle) * radius}px, ${(1 - depth) * 10}px, ${(depth - 1) * radius}px) rotateY(${angle}rad)`;
        card.style.opacity = String(Math.max(0.08, 0.5 + depth * 0.5));
        card.style.zIndex = String(Math.round((depth + 1) * 100));
      }
      frame = requestAnimationFrame(update);
    }
    frame = requestAnimationFrame(update);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('scroll', onScroll);
    };
  }, [animatedRing, count]);

  useLayoutEffect(() => {
    const oldPositions = previousLayout.current;
    if (!oldPositions.size || reducedMotion || animatedRing) return;
    for (const animation of animations.current.splice(0)) animation.cancel();
    let newIndex = 0;
    for (const [id, element] of items.current) {
      const old = oldPositions.get(id);
      const next = element.getBoundingClientRect();
      const frames = old
        ? [{ transform: `translate(${old.left - next.left}px, ${old.top - next.top}px)` }, { transform: 'none' }]
        : [{ opacity: 0, transform: 'translateY(22px)' }, { opacity: 1, transform: 'none' }];
      const animation = element.animate(frames, {
        duration: 460,
        delay: old ? 0 : newIndex++ * 55,
        easing: 'cubic-bezier(.16,1,.3,1)',
        fill: 'backwards',
      });
      animations.current.push(animation);
    }
    oldPositions.clear();
  }, [animatedRing, filter, reducedMotion]);

  useEffect(() => () => animations.current.forEach((animation) => animation.cancel()), []);

  function pickFilter(next: typeof filter) {
    if (next === filter) return;
    previousLayout.current = new Map(
      [...items.current].map(([id, element]) => [id, element.getBoundingClientRect()]),
    );
    setFilter(next);
  }

  function select(next: number) {
    const offset = wrap(next - Math.round(targetAngle.current) + count / 2, count) - count / 2;
    targetAngle.current = Math.round(targetAngle.current) + offset;
    setSelected(wrap(next, count));
  }

  function onDragStart(event: PointerEvent<HTMLDivElement>) {
    if (event.button !== 0) return;
    skipClick.current = false;
    drag.current = { id: event.pointerId, start: event.clientX, x: event.clientX, time: event.timeStamp, velocity: 0 };
  }

  function onDrag(event: PointerEvent<HTMLDivElement>) {
    const state = drag.current;
    if (!state || state.id !== event.pointerId) return;
    if (!skipClick.current && Math.abs(state.start - event.clientX) < 8) return;
    if (!skipClick.current) event.currentTarget.setPointerCapture(event.pointerId);
    skipClick.current = true;
    const delta = (state.x - event.clientX) / Math.max(90, event.currentTarget.clientWidth * 0.23);
    targetAngle.current += delta;
    state.velocity = delta / Math.max(12, event.timeStamp - state.time);
    state.x = event.clientX;
    state.time = event.timeStamp;
  }

  function onDragEnd(event: PointerEvent<HTMLDivElement>) {
    const state = drag.current;
    if (!state || state.id !== event.pointerId) return;
    if (skipClick.current) {
      const glide = event.type === 'pointerup' && event.timeStamp - state.time < 95
        ? Math.max(-1.4, Math.min(1.4, state.velocity * 145)) : 0;
      targetAngle.current = Math.round(targetAngle.current + glide);
      setSelected(wrap(targetAngle.current, count));
    }
    drag.current = null;
  }

  return (
    <div className="work-collection" data-mode={mode}>
      {animatedRing ? (
        <>
          <div
            className="work-ring"
            ref={ring}
            role="group"
            aria-label="作品转盘，支持左右方向键"
            tabIndex={0}
            onKeyDown={(event) => {
              if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
              event.preventDefault();
              select(selected + (event.key === 'ArrowRight' ? 1 : -1));
            }}
            onPointerDown={onDragStart}
            onPointerMove={onDrag}
            onPointerUp={onDragEnd}
            onPointerCancel={onDragEnd}
            onClickCapture={(event) => {
              if (!skipClick.current) return;
              event.stopPropagation();
              skipClick.current = false;
            }}
          >
            {CRAFT_PROJECTS.map((project, index) => (
              <div className="work-ring__card" key={project.id}>
                <button type="button" data-cursor={index === selected ? '打开' : '转动'}
                  tabIndex={index === selected ? 0 : -1}
                  aria-label={index === selected ? `打开 ${project.title}` : `转到 ${project.title}`}
                  onClick={() => index === selected ? onOpen(project) : select(index)}>
                  <WorkCover project={project} />
                </button>
              </div>
            ))}
          </div>
          <div className="work-ring__controls">
            <button type="button" className="chip" onClick={() => select(selected - 1)} aria-label="上一件作品">←</button>
            <div className="work-ring__caption" key={selected} aria-live="polite">
              <b>{CRAFT_PROJECTS[selected].title}</b>
              <span>{String(selected + 1).padStart(2, '0')} / {String(count).padStart(2, '0')}</span>
            </div>
            <button type="button" className="chip" onClick={() => select(selected + 1)} aria-label="下一件作品">→</button>
          </div>
          <ol className="work-index" onPointerLeave={() => setPreview(undefined)}>
            {CRAFT_PROJECTS.map((project, index) => (
              <li key={project.id}>
                <button type="button"
                  onPointerMove={(event) => {
                    if (event.pointerType === 'touch') return;
                    const x = Math.min(event.clientX + 27, window.innerWidth - 270);
                    const y = Math.min(Math.max(18, event.clientY - 68), window.innerHeight - 180);
                    previewRef.current?.style.setProperty('--preview-x', `${x}px`);
                    previewRef.current?.style.setProperty('--preview-y', `${y}px`);
                    setPreview(index);
                  }}
                  onClick={() => onOpen(project)}>
                  <span>{String(index + 1).padStart(2, '0')}</span><b>{project.title}</b><span>{project.domain}</span><i>↗</i>
                </button>
              </li>
            ))}
          </ol>
          <div ref={previewRef} className="work-index__preview" aria-hidden="true">
            {preview !== undefined && <WorkCover project={CRAFT_PROJECTS[preview]} />}
          </div>
        </>
      ) : (
        <>
          <div className="work-filters" role="group" aria-label="筛选作品">
            {FILTERS.map(([value, label]) => (
              <button className="chip" type="button" key={value} aria-pressed={filter === value}
                onClick={() => pickFilter(value)}>{label}</button>
            ))}
            <output>{projects.length} 件作品</output>
          </div>
          <div className="work-grid">
            {projects.map((project) => (
              <article key={project.id} ref={(element) => {
                if (element) items.current.set(project.id, element);
                else items.current.delete(project.id);
              }}>
                <button type="button" className="reel__frame" onClick={() => onOpen(project)} aria-label={`打开 ${project.title}`}
                  onPointerMove={(event) => {
                    if (reducedMotion || event.pointerType === 'touch') return;
                    const rect = event.currentTarget.getBoundingClientRect();
                    const x = (event.clientX - rect.left) / rect.width;
                    const y = (event.clientY - rect.top) / rect.height;
                    for (const [property, value] of Object.entries({
                      '--tilt-x': `${(0.5 - y) * 8}deg`, '--tilt-y': `${(x - 0.5) * 10}deg`,
                      '--light-x': `${x * 100}%`, '--light-y': `${y * 100}%`,
                    })) event.currentTarget.style.setProperty(property, value);
                  }}
                  onPointerLeave={(event) => event.currentTarget.removeAttribute('style')}>
                  <WorkCover project={project} />
                </button>
                <h3>{project.title}</h3>
                <p>{project.domain}</p>
              </article>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
