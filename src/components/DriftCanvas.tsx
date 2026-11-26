import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowUpRight, Link2, Minus, Move, Pause, Play, Plus, RotateCcw } from 'lucide-react';
import type { SpaceCard } from '../types/space';
import { CATEGORY_META } from '../data/curatedData';

interface DriftCanvasProps {
  cards: SpaceCard[];
  suspended: boolean;
  reduceMotion: boolean;
  recommendedIds: Set<string>;
  readIds: Set<string>;
  onSelectCard: (card: SpaceCard) => void;
}

const openingPositions: Record<string, { x: number; y: number; tone: string; angle: number }> = {
  'cur-arch-1': { x: -113, y: -80, tone: 'paper', angle: -6 },
  'cur-insp-1': { x: 136, y: 63, tone: 'sage', angle: 7 },
  'cur-life-1': { x: 232, y: -119, tone: 'clay', angle: 9 },
  'cur-q1': { x: -322, y: -74, tone: 'dark', angle: -10 },
  'obs-2': { x: -167, y: 135, tone: 'ink', angle: 4 },
  'obs-3': { x: 387, y: 122, tone: 'dark', angle: -8 },
};

interface NodeState {
  card: SpaceCard;
  homeX: number;
  homeY: number;
  x: number;
  y: number;
  width: number;
  height: number;
  phase: number;
  elapsed: number;
  opening?: (typeof openingPositions)[string];
}

function placeCards(cards: SpaceCard[]) {
  const radius = Math.ceil(Math.sqrt(cards.length) / 2);
  const slots: { x: number; y: number }[] = [];
  for (let row = -radius; row < radius; row++) {
    for (let column = -radius; column < radius; column++) {
      slots.push({ x: (column + 0.5) * 299, y: (row + 0.5) * 171 });
    }
  }
  slots.sort((a, b) => Math.hypot(a.x, a.y) - Math.hypot(b.x, b.y));
  const tones = ['paper', 'sage', 'clay', 'ink', 'dark'];
  return cards.map((card, index): NodeState => {
    const slot = cards.length < 3 ? { x: (index - (cards.length - 1) / 2) * 299, y: 0 } : slots[index];
    const hash = [...card.id].reduce((value, char) => (Math.imul(31, value) + char.charCodeAt(0)) >>> 0, 0);
    const homeX = slot.x + hash % 43 - 21;
    const homeY = slot.y + (hash >>> 9) % 37 - 18;
    const opening = openingPositions[card.id] ?? { x: homeX, y: homeY, tone: tones[hash % tones.length], angle: hash % 13 - 6 };
    return { card, homeX, homeY, x: homeX, y: homeY, width: 264, height: 143, phase: hash % 628 / 100, elapsed: 0, opening };
  });
}

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

export function DriftCanvas({ cards, reduceMotion, suspended, recommendedIds, readIds, onSelectCard }: DriftCanvasProps) {
  const viewportRef = useRef<HTMLDivElement>(null);
  const worldRef = useRef<HTMLDivElement>(null);
  const linkPaths = useRef(new Map<string, SVGPathElement>());
  const drawNext = useRef(() => {});
  const cardRefs = useRef(new Map<string, HTMLButtonElement>());
  const camera = useRef({ x: 0, y: 0, zoom: 1, targetX: 0, targetY: 0, targetZoom: 1, fit: 1 });
  const drag = useRef({ pointer: -1, x: 0, y: 0, startX: 0, startY: 0, moved: false, cardId: undefined as string | undefined });
  const offsets = useRef(new Map<string, { x: number; y: number }>());
  const [pauseOverride, setPauseOverride] = useState<boolean | null>(null);
  const paused = pauseOverride ?? reduceMotion;
  const [zoom, setZoom] = useState(100);
  const [hoveredId, setHoveredId] = useState<string>();
  const hoveredRef = useRef<string | undefined>(undefined);
  const pausedRef = useRef(paused);
  const nodes = useMemo(() => placeCards(cards), [cards]);
  const nodeMap = useMemo(() => new Map(nodes.map((node) => [node.card.id, node])), [nodes]);
  const panLimit = Math.max(1500, Math.ceil(Math.sqrt(cards.length) / 2) * 300 + 600);

  useEffect(() => {
    pausedRef.current = paused;
    drawNext.current();
  }, [paused]);

  useEffect(() => {
    const viewport = viewportRef.current;
    const world = worldRef.current;
    if (!viewport || !world || suspended) return;

    let viewportWidth = 0;
    let viewportHeight = 0;
    const measure = () => {
      viewportWidth = viewport.clientWidth;
      viewportHeight = viewport.clientHeight;
      camera.current.fit = Math.max(0.66, Math.min(viewportWidth / 670, viewportHeight / 430, 1.14));
      schedule();
    };
    const onWheel = (event: WheelEvent) => {
      if (!event.ctrlKey && !event.metaKey) return;
      event.preventDefault();
      const delta = event.deltaY * (event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? viewportHeight : 1);
      const nextZoom = clamp(camera.current.targetZoom - delta * 0.004, 0.55, 1.75);
      camera.current.targetZoom = nextZoom;
      setZoom(Math.round(nextZoom * 100));
      schedule();
    };
    viewport.addEventListener('wheel', onWheel, { passive: false });

    let frame = 0;
    let visible = false;
    let previousTime = 0;
    const schedule = () => {
      if (!frame && visible && !document.hidden) frame = requestAnimationFrame(draw);
    };

    const draw = (time: number) => {
      frame = 0;
      const delta = previousTime ? Math.min(time - previousTime, 40) : 0;
      previousTime = time;
      const cam = camera.current;
      const ease = reduceMotion ? 1 : 1 - Math.pow(0.83, Math.max(1, delta) / (1000 / 60));
      const approach = (value: number, target: number, threshold: number) =>
        Math.abs(value - target) < threshold ? target : value + (target - value) * ease;
      cam.x = approach(cam.x, cam.targetX, 0.1);
      cam.y = approach(cam.y, cam.targetY, 0.1);
      cam.zoom = approach(cam.zoom, cam.targetZoom, 0.0005);
      const scale = cam.fit * cam.zoom;
      const transform = `translate3d(${cam.x.toFixed(2)}px, ${cam.y.toFixed(2)}px, 0px) scale(${scale.toFixed(4)})`;
      if (world.style.transform !== transform) world.style.transform = transform;

      const hovered = hoveredRef.current ? nodeMap.get(hoveredRef.current) : undefined;
      const relatedIds = hovered?.card.relatedIds ?? [];
      for (const node of nodes) {
        const el = cardRefs.current.get(node.card.id);
        if (!el) continue;
        const isRelated = relatedIds.includes(node.card.id);
        if (!pausedRef.current && hovered !== node && !isRelated && drag.current.cardId !== node.card.id) node.elapsed += delta;
        const travel = 12;
        const offset = offsets.current.get(node.card.id);
        const progress = node.elapsed * 0.00035;
        node.x = node.homeX + (offset?.x ?? 0) + (Math.sin(progress + node.phase) - Math.sin(node.phase)) * travel;
        node.y = node.homeY + (offset?.y ?? 0) + (Math.cos(progress + node.phase) - Math.cos(node.phase)) * travel;
        const transform = `translate3d(${(node.x - node.width / 2).toFixed(2)}px, ${(node.y - node.height / 2).toFixed(2)}px, 0px)`;
        if (el.style.transform !== transform) el.style.transform = transform;
      }

      if (hovered) {
        for (const [id, path] of linkPaths.current) {
          const target = nodeMap.get(id);
          if (!target) continue;
          const midX = (hovered.x + target.x) / 2;
          const midY = (hovered.y + target.y) / 2 - 26;
          const curve = `M ${hovered.x} ${hovered.y} Q ${midX} ${midY} ${target.x} ${target.y}`;
          if (path.getAttribute('d') !== curve) path.setAttribute('d', curve);
        }
      }
      if (!pausedRef.current || cam.x !== cam.targetX || cam.y !== cam.targetY || cam.zoom !== cam.targetZoom) {
        schedule();
      } else {
        previousTime = 0;
      }
    };

    const intersection = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      if (visible) schedule();
      else previousTime = 0;
    });
    intersection.observe(viewport);
    const resize = new ResizeObserver(measure);
    resize.observe(viewport);
    drawNext.current = schedule;
    measure();
    const visibilityChanged = () => {
      previousTime = 0;
      if (document.hidden) {
        cancelAnimationFrame(frame);
        frame = 0;
      } else {
        schedule();
      }
    };
    document.addEventListener('visibilitychange', visibilityChanged);
    return () => {
      cancelAnimationFrame(frame);
      resize.disconnect();
      intersection.disconnect();
      viewport.removeEventListener('wheel', onWheel);
      document.removeEventListener('visibilitychange', visibilityChanged);
      drawNext.current = () => {};
    };
  }, [nodeMap, nodes, suspended, reduceMotion]);

  function activateCard(card: SpaceCard) {
    if (hoveredRef.current === card.id) return;
    hoveredRef.current = card.id;
    setHoveredId(card.id);
    drawNext.current();
  }

  function clearActiveCard(id: string) {
    if (hoveredRef.current !== id) return;
    hoveredRef.current = undefined;
    setHoveredId(undefined);
    drawNext.current();
  }

  function startDrag(event: React.PointerEvent<HTMLDivElement>) {
    if (!event.isPrimary || event.button !== 0) return;
    const cam = camera.current;
    const cardId = (event.target as HTMLElement).closest<HTMLElement>('[data-card-id]')?.dataset.cardId;
    const offset = cardId ? offsets.current.get(cardId) ?? { x: 0, y: 0 } : { x: cam.targetX, y: cam.targetY };
    drag.current = { pointer: event.pointerId, x: event.clientX, y: event.clientY, startX: offset.x, startY: offset.y, moved: false, cardId };
  }

  function moveDrag(event: React.PointerEvent<HTMLDivElement>) {
    const current = drag.current;
    if (current.pointer !== event.pointerId) return;
    const dx = event.clientX - current.x;
    const dy = event.clientY - current.y;
    if (!current.moved && Math.hypot(dx, dy) < 6) return;
    if (!current.moved) event.currentTarget.setPointerCapture(event.pointerId);
    current.moved = true;
    const cam = camera.current;
    const scale = cam.fit * cam.targetZoom;
    if (current.cardId) {
      offsets.current.set(current.cardId, { x: current.startX + dx / scale, y: current.startY + dy / scale });
    } else {
      cam.targetX = clamp(current.startX + dx, -panLimit * scale, panLimit * scale);
      cam.targetY = clamp(current.startY + dy, -panLimit * scale, panLimit * scale);
    }
    drawNext.current();
  }

  function endDrag() {
    drag.current.pointer = -1;
    drag.current.cardId = undefined;
  }

  function changeZoom(next: number) {
    camera.current.targetZoom = clamp(next, 0.55, 1.75);
    setZoom(Math.round(camera.current.targetZoom * 100));
    drawNext.current();
  }

  function resetView() {
    camera.current.targetX = 0;
    camera.current.targetY = 0;
    changeZoom(1);
  }

  const relatedIds = hoveredId ? nodeMap.get(hoveredId)?.card.relatedIds : undefined;

  return (
    <>
      <div className="canvas-viewport" ref={viewportRef} tabIndex={0} role="region"
        aria-label="笔记画布，使用方向键平移"
        onKeyDown={(event) => {
          if (event.target !== event.currentTarget || event.ctrlKey || event.metaKey || event.altKey) return;
          const cam = camera.current;
          const scale = cam.fit * cam.targetZoom;
          switch (event.key) {
            case 'ArrowLeft': cam.targetX = clamp(cam.targetX + 100, -panLimit * scale, panLimit * scale); break;
            case 'ArrowRight': cam.targetX = clamp(cam.targetX - 100, -panLimit * scale, panLimit * scale); break;
            case 'ArrowUp': cam.targetY = clamp(cam.targetY + 100, -panLimit * scale, panLimit * scale); break;
            case 'ArrowDown': cam.targetY = clamp(cam.targetY - 100, -panLimit * scale, panLimit * scale); break;
            default: return;
          }
          event.preventDefault();
          drawNext.current();
        }} onPointerDown={startDrag} onPointerMove={moveDrag}
        onPointerUp={endDrag} onPointerCancel={endDrag} onLostPointerCapture={endDrag}>
        <div className="canvas-world" ref={worldRef}>
          <svg className="canvas-links" aria-hidden="true">
            {relatedIds?.filter((id) => nodeMap.has(id)).map((id) => (
              <path key={id} ref={(element) => {
                if (element) linkPaths.current.set(id, element);
                else linkPaths.current.delete(id);
              }} />
            ))}
          </svg>
          {nodes.map(({ card, width, height, homeX, homeY, opening }) => {
            const isRelated = relatedIds?.includes(card.id);
            const isActive = hoveredId === card.id;
            const isRecommended = recommendedIds.has(card.id);
            return (
              <button type="button" key={card.id} className="canvas-card" data-card-id={card.id} data-tone={opening?.tone ?? 'dark'}
                data-active={isActive || undefined} data-related={isRelated || undefined}
                style={{ width, height, transform: `translate3d(${homeX - width / 2}px, ${homeY - height / 2}px, 0px)`, '--angle': `${opening?.angle ?? 0}deg`, '--depth': (opening ? 12 : 5) + card.depth * 2 } as React.CSSProperties}
                ref={(element) => { if (element) cardRefs.current.set(card.id, element); else cardRefs.current.delete(card.id); }}
                onPointerEnter={(event) => { if (event.pointerType === 'mouse') activateCard(card); }}
                onPointerLeave={() => clearActiveCard(card.id)}
                onFocus={(event) => {
                  if (!event.currentTarget.matches(':focus-visible')) return;
                  activateCard(card);
                  const viewport = viewportRef.current?.getBoundingClientRect();
                  const rect = event.currentTarget.getBoundingClientRect();
                  const node = nodeMap.get(card.id);
                  if (viewport && node && (rect.left < viewport.left || rect.right > viewport.right || rect.top < viewport.top || rect.bottom > viewport.bottom)) {
                    const cam = camera.current;
                    const scale = cam.fit * cam.targetZoom;
                    cam.targetX = -node.x * scale;
                    cam.targetY = -node.y * scale;
                  }
                }}
                onBlur={() => clearActiveCard(card.id)}
                onClick={(event) => { if (!drag.current.moved || event.detail === 0) onSelectCard(card); }}>
                <span className="canvas-note">
                  <span className="canvas-note-meta">
                    <span>{CATEGORY_META[card.category].shortLabel}</span>
                    {isRecommended && <span className="canvas-note-recommended" title="推荐笔记" />}
                    <ArrowUpRight size={15} aria-hidden="true" />
                  </span>
                  <span className="canvas-note-title">{card.title.replace(/^(问题\s*·\s*|📍\s*|⚡\s*)/, '')}</span>
                  <span className="canvas-note-summary">{card.summary}</span>
                  <span className="canvas-note-footer">
                    <time dateTime={card.updatedAt} title={card.updatedAt}>{readIds.has(card.id) ? '已读' : card.updatedAt.slice(5).replace('-', '.')}</time>
                    {card.relatedIds.length > 0 && <span title={`${card.relatedIds.length} 条关联笔记`}><Link2 size={13} /> {card.relatedIds.length}</span>}
                  </span>
                </span>
              </button>
            );
          })}
          {!nodes.length && <p className="canvas-empty">还没有笔记。</p>}
        </div>
      </div>
      <div className="canvas-footer">
        <span><Move size={14} aria-hidden="true" /> 拖动画布或卡片 <span className="canvas-count">· {cards.length} 篇笔记</span></span>
        <div className="canvas-controls" aria-label="画布控制">
          <button className="icon-button" type="button" aria-label="缩小" title="缩小" onClick={() => changeZoom(camera.current.targetZoom - 0.15)}><Minus size={15} /></button>
          <span className="canvas-zoom">{zoom}%</span>
          <button className="icon-button" type="button" aria-label="放大" title="放大" onClick={() => changeZoom(camera.current.targetZoom + 0.15)}><Plus size={15} /></button>
          <span className="control-separator" />
          <button className="icon-button" type="button" aria-label={paused ? '恢复漂移' : '暂停漂移'} title={paused ? '恢复漂移' : '暂停漂移'} onClick={() => setPauseOverride(!paused)}>{paused ? <Play size={14} /> : <Pause size={14} />}</button>
          <button className="icon-button" type="button" aria-label="画布归位" title="画布归位" onClick={resetView}><RotateCcw size={14} /></button>
        </div>
      </div>
    </>
  );
}
