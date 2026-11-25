import React, { useEffect, useRef, useState, useCallback, useMemo } from 'react';
import { Sparkles, Compass, Pause, Play, RefreshCw, Link2, ArrowUpRight } from 'lucide-react';
import type { KnowledgeCard, CardCategory } from '../types/space';
import { CATEGORY_META } from '../data/curatedData';
import { LiquidGlassSurface } from './LiquidGlassSurface';

interface DriftCanvasProps {
  cards: KnowledgeCard[];
  recommendedIds: Set<string>;
  activeCategoryFilter: CardCategory | 'all';
  searchQuery: string;
  readIds: Set<string>;
  onSelectCard: (card: KnowledgeCard) => void;
  onHoverTagAffinity: (card: KnowledgeCard) => void;
  onReshuffleRecommendations: () => void;
}

interface SimNode {
  id: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
  phaseX: number;
  phaseY: number;
  freqX: number;
  freqY: number;
  width: number;
  height: number;
  depth: -1 | 0 | 1;
  partOffsetX: number;
  partOffsetY: number;
  currentOpacity: number;
}

const WORLD_HALF_W = 1120;
const WORLD_HALF_H = 700;

function hashCode(str: string): number {
  let h = 0;
  for (let i = 0; i < str.length; i++) {
    h = (Math.imul(31, h) + str.charCodeAt(i)) | 0;
  }
  return Math.abs(h);
}

export const DriftCanvas: React.FC<DriftCanvasProps> = ({
  cards,
  recommendedIds,
  activeCategoryFilter,
  searchQuery,
  readIds,
  onSelectCard,
  onHoverTagAffinity,
  onReshuffleRecommendations,
}) => {
  const viewportRef = useRef<HTMLDivElement | null>(null);
  const worldRef = useRef<HTMLDivElement | null>(null);
  const cardDomMap = useRef<Map<string, HTMLDivElement>>(new Map());
  const svgLinesRef = useRef<SVGSVGElement | null>(null);
  const simNodesRef = useRef<Map<string, SimNode>>(new Map());

  // Camera state stored in ref for 60fps rAF + throttled HUD readout
  const cameraRef = useRef({
    x: 0,
    y: 0,
    targetX: 0,
    targetY: 0,
    scale: 0.94,
    targetScale: 0.94,
  });

  const pointerWorldRef = useRef<{ x: number; y: number; active: boolean }>({
    x: 0,
    y: 0,
    active: false,
  });

  const dragRef = useRef<{
    isDown: boolean;
    hasMoved: boolean;
    startX: number;
    startY: number;
    camStartX: number;
    camStartY: number;
  }>({
    isDown: false,
    hasMoved: false,
    startX: 0,
    startY: 0,
    camStartX: 0,
    camStartY: 0,
  });

  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const hoveredIdRef = useRef<string | null>(null);
  const [isPaused, setIsPaused] = useState(false);
  const isPausedRef = useRef(false);
  const [hudScale, setHudScale] = useState(94);
  const [hudCoords, setHudCoords] = useState({ x: 0, y: 0 });

  useEffect(() => {
    hoveredIdRef.current = hoveredId;
  }, [hoveredId]);

  useEffect(() => {
    isPausedRef.current = isPaused;
  }, [isPaused]);

  // Matched filter set
  const matchedIds = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const set = new Set<string>();
    for (const c of cards) {
      const catOk = activeCategoryFilter === 'all' || c.category === activeCategoryFilter;
      const qOk =
        !q ||
        c.title.toLowerCase().includes(q) ||
        c.summary.toLowerCase().includes(q) ||
        c.tags.some((t) => t.toLowerCase().includes(q));
      if (catOk && qOk) set.add(c.id);
    }
    return set;
  }, [cards, activeCategoryFilter, searchQuery]);

  const matchedIdsRef = useRef(matchedIds);
  useEffect(() => {
    matchedIdsRef.current = matchedIds;
  }, [matchedIds]);

  const recommendedIdsRef = useRef(recommendedIds);
  useEffect(() => {
    recommendedIdsRef.current = recommendedIds;
  }, [recommendedIds]);

  const cardsMap = useMemo(() => new Map(cards.map((c) => [c.id, c])), [cards]);
  const cardsMapRef = useRef(cardsMap);
  useEffect(() => {
    cardsMapRef.current = cardsMap;
  }, [cardsMap]);

  // Sync simulation nodes when cards list changes
  useEffect(() => {
    const map = simNodesRef.current;
    const activeSet = new Set(cards.map((c) => c.id));
    for (const key of map.keys()) {
      if (!activeSet.has(key)) map.delete(key);
    }

    cards.forEach((card, i) => {
      const existing = map.get(card.id);
      const isVert = card.orientation === 'vertical';
      const width = isVert ? 66 : 268;
      const height = isVert ? 236 : 138;

      if (existing) {
        existing.width = width;
        existing.height = height;
        existing.depth = card.depth;
        return;
      }

      const h = hashCode(card.id + ':' + i);
      const angle = ((h % 360) * Math.PI) / 180;
      // Gentle speed: 7 ~ 16 px/sec, near layer drifts slightly faster for parallax
      const speed = (0.13 + ((h % 100) / 100) * 0.16) * (card.depth === 1 ? 1.15 : card.depth === -1 ? 0.78 : 1);

      map.set(card.id, {
        id: card.id,
        x: card.x,
        y: card.y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        phaseX: (h % 628) / 100,
        phaseY: ((h >> 3) % 628) / 100,
        freqX: 0.00035 + ((h % 40) / 100000),
        freqY: 0.00028 + (((h >> 2) % 40) / 100000),
        width,
        height,
        depth: card.depth,
        partOffsetX: 0,
        partOffsetY: 0,
        currentOpacity: 0.85,
      });
    });
  }, [cards]);

  // Center camera smoothly on Reset
  const handleResetView = useCallback(() => {
    cameraRef.current.targetX = 0;
    cameraRef.current.targetY = 0;
    cameraRef.current.targetScale = 0.94;
  }, []);

  // Main 60fps Spatial Drift & Optical Overlap Attenuation Loop
  useEffect(() => {
    let rafId = 0;
    let lastHudTick = 0;

    const step = (now: number) => {
      const cam = cameraRef.current;
      // Smooth spring-like camera interpolation
      cam.x += (cam.targetX - cam.x) * 0.12;
      cam.y += (cam.targetY - cam.y) * 0.12;
      cam.scale += (cam.targetScale - cam.scale) * 0.12;

      const viewportEl = viewportRef.current;
      const worldEl = worldRef.current;
      if (viewportEl && worldEl) {
        const vw = viewportEl.clientWidth;
        const vh = viewportEl.clientHeight;
        const tx = vw * 0.5 + cam.x;
        const ty = vh * 0.5 + cam.y;
        worldEl.style.transform = `translate3d(${tx.toFixed(1)}px, ${ty.toFixed(1)}px, 0) scale(${cam.scale.toFixed(4)})`;
      }

      if (now - lastHudTick > 180) {
        lastHudTick = now;
        const nextScale = Math.round(cam.scale * 100);
        setHudScale((prev) => (prev !== nextScale ? nextScale : prev));
        const nx = Math.round(-cam.x);
        const ny = Math.round(-cam.y);
        setHudCoords((prev) => (prev.x !== nx || prev.y !== ny ? { x: nx, y: ny } : prev));
      }

      const nodes = Array.from(simNodesRef.current.values());
      const hovered = hoveredIdRef.current;
      const paused = isPausedRef.current;
      const recs = recommendedIdsRef.current;
      const matched = matchedIdsRef.current;
      const pointer = pointerWorldRef.current;
      const hoveredCardObj = hovered ? cardsMapRef.current.get(hovered) : undefined;
      const hoveredRelatedSet = new Set(hoveredCardObj?.relatedIds || []);

      // 1. Update drift trajectories & pointer proximity parting
      for (const node of nodes) {
        const isHovered = node.id === hovered;
        const isRelatedToHovered = hoveredRelatedSet.has(node.id);

        if (!paused && !isHovered && !isRelatedToHovered) {
          const waveVx = Math.sin(now * node.freqX + node.phaseX) * 0.09;
          const waveVy = Math.cos(now * node.freqY + node.phaseY) * 0.09;
          node.x += node.vx + waveVx;
          node.y += node.vy + waveVy;

          // Soft wrap/steering at world boundaries so cards stay organically clustered
          if (node.x > WORLD_HALF_W) node.vx = -Math.abs(node.vx);
          else if (node.x < -WORLD_HALF_W) node.vx = Math.abs(node.vx);
          if (node.y > WORLD_HALF_H) node.vy = -Math.abs(node.vy);
          else if (node.y < -WORLD_HALF_H) node.vy = Math.abs(node.vy);
        }

        // Gentle proximity response when cursor moves near non-hovered cards
        let targetPartX = 0;
        let targetPartY = 0;
        if (pointer.active && !isHovered) {
          const dx = node.x - pointer.x;
          const dy = node.y - pointer.y;
          const dist = Math.hypot(dx, dy);
          if (dist > 8 && dist < 210) {
            const strength = ((210 - dist) / 210) * 14;
            targetPartX = (dx / dist) * strength;
            targetPartY = (dy / dist) * strength;
          }
        }
        node.partOffsetX += (targetPartX - node.partOffsetX) * 0.1;
        node.partOffsetY += (targetPartY - node.partOffsetY) * 0.1;
      }

      // 2. Compute pairwise overlap / occlusion count for realistic depth fading
      for (let i = 0; i < nodes.length; i++) {
        const a = nodes[i];
        const isHovered = a.id === hovered;
        const isRelated = hoveredRelatedSet.has(a.id);
        const isRec = recs.has(a.id);
        const isMatched = matched.has(a.id);

        let occludersAbove = 0;
        if (!isHovered && !isRec) {
          const ax = a.x + a.partOffsetX;
          const ay = a.y + a.partOffsetY;
          for (let j = 0; j < nodes.length; j++) {
            if (i === j) continue;
            const b = nodes[j];
            const bRank = (recs.has(b.id) ? 10 : 0) + b.depth * 3 + (j > i ? 1 : 0);
            const aRank = a.depth * 3;
            if (bRank <= aRank) continue;

            const bx = b.x + b.partOffsetX;
            const by = b.y + b.partOffsetY;
            const overlapX = Math.max(
              0,
              Math.min(ax + a.width * 0.5, bx + b.width * 0.5) -
                Math.max(ax - a.width * 0.5, bx - b.width * 0.5)
            );
            const overlapY = Math.max(
              0,
              Math.min(ay + a.height * 0.5, by + b.height * 0.5) -
                Math.max(ay - a.height * 0.5, by - b.height * 0.5)
            );
            const areaRatio = (overlapX * overlapY) / (a.width * a.height);
            if (areaRatio > 0.12) {
              occludersAbove += areaRatio;
            }
          }
        }

        // Determine target optical opacity
        let targetOpacity = a.depth === 1 ? 0.9 : a.depth === 0 ? 0.76 : 0.58;
        if (occludersAbove > 0) {
          targetOpacity = Math.max(0.32, targetOpacity - Math.min(0.36, occludersAbove * 0.28));
        }

        // Cursor proximity subtle illumination
        if (pointer.active) {
          const dist = Math.hypot(a.x - pointer.x, a.y - pointer.y);
          if (dist < 220) {
            targetOpacity = Math.min(0.98, targetOpacity + ((220 - dist) / 220) * 0.22);
          }
        }

        if (isRec) targetOpacity = 0.98;
        if (isRelated) targetOpacity = 0.96;
        if (hovered && !isHovered && !isRelated) {
          targetOpacity *= 0.62;
        }
        if (!isMatched) {
          targetOpacity = 0.12;
        }
        if (isHovered) targetOpacity = 1;

        a.currentOpacity += (targetOpacity - a.currentOpacity) * 0.14;

        const el = cardDomMap.current.get(a.id);
        if (el) {
          const drawX = a.x + a.partOffsetX - a.width * 0.5;
          const drawY = a.y + a.partOffsetY - a.height * 0.5;
          const scale = isHovered ? 1.045 : isRelated ? 1.02 : isRec ? 1.015 : a.depth === -1 ? 0.95 : 1;
          el.style.transform = `translate3d(${drawX.toFixed(1)}px, ${drawY.toFixed(1)}px, 0) scale(${scale})`;
          el.style.opacity = a.currentOpacity.toFixed(3);
        }
      }

      // 3. Draw luminous [[WikiLink]] refraction threads when hovering a card
      const svgEl = svgLinesRef.current;
      if (svgEl) {
        if (hovered && hoveredRelatedSet.size > 0) {
          const srcNode = simNodesRef.current.get(hovered);
          if (srcNode) {
            const paths: string[] = [];
            const sx = srcNode.x + srcNode.partOffsetX;
            const sy = srcNode.y + srcNode.partOffsetY;
            for (const relId of hoveredRelatedSet) {
              const dst = simNodesRef.current.get(relId);
              if (!dst) continue;
              const dx = dst.x + dst.partOffsetX;
              const dy = dst.y + dst.partOffsetY;
              const mx = (sx + dx) * 0.5;
              const my = (sy + dy) * 0.5 - 28;
              paths.push(
                `<path d="M ${sx.toFixed(1)} ${sy.toFixed(1)} Q ${mx.toFixed(1)} ${my.toFixed(1)} ${dx.toFixed(1)} ${dy.toFixed(1)}" fill="none" stroke="url(#link-thread-grad)" stroke-width="1.6" stroke-dasharray="5 5" opacity="0.88" filter="url(#chromatic-prism-glow)" />` +
                  `<circle cx="${dx.toFixed(1)}" cy="${dy.toFixed(1)}" r="4" fill="#67e8f9" opacity="0.9" />`
              );
            }
            svgEl.innerHTML =
              `<defs><linearGradient id="link-thread-grad" x1="0%" y1="0%" x2="100%" y2="0%"><stop offset="0%" stop-color="#67e8f9" /><stop offset="50%" stop-color="#ffffff" /><stop offset="100%" stop-color="#c084fc" /></linearGradient></defs>` +
              paths.join('');
          }
        } else if (svgEl.innerHTML !== '') {
          svgEl.innerHTML = '';
        }
      }

      rafId = requestAnimationFrame(step);
    };

    rafId = requestAnimationFrame(step);
    return () => cancelAnimationFrame(rafId);
  }, []);

  // Pointer & Wheel Handlers for Spatial Pan & Zoom
  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0 && e.button !== 1) return;
    dragRef.current = {
      isDown: true,
      hasMoved: false,
      startX: e.clientX,
      startY: e.clientY,
      camStartX: cameraRef.current.targetX,
      camStartY: cameraRef.current.targetY,
    };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const viewportEl = viewportRef.current;
    if (viewportEl) {
      const rect = viewportEl.getBoundingClientRect();
      const cam = cameraRef.current;
      const wx = (e.clientX - rect.left - rect.width * 0.5 - cam.x) / cam.scale;
      const wy = (e.clientY - rect.top - rect.height * 0.5 - cam.y) / cam.scale;
      pointerWorldRef.current = { x: wx, y: wy, active: true };
    }

    if (!dragRef.current.isDown) return;
    const dx = e.clientX - dragRef.current.startX;
    const dy = e.clientY - dragRef.current.startY;
    if (Math.hypot(dx, dy) > 5) {
      dragRef.current.hasMoved = true;
    }
    if (dragRef.current.hasMoved) {
      cameraRef.current.targetX = Math.max(-1250, Math.min(1250, dragRef.current.camStartX + dx));
      cameraRef.current.targetY = Math.max(-840, Math.min(840, dragRef.current.camStartY + dy));
    }
  };

  const handlePointerUp = () => {
    dragRef.current.isDown = false;
  };

  const handlePointerLeave = () => {
    dragRef.current.isDown = false;
    pointerWorldRef.current.active = false;
  };

  const handleWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    if (e.ctrlKey || e.metaKey) {
      e.preventDefault();
      const zoomFactor = -e.deltaY * 0.0022;
      cameraRef.current.targetScale = Math.max(
        0.58,
        Math.min(1.42, cameraRef.current.targetScale + zoomFactor)
      );
    } else {
      // Two-finger trackpad pan or wheel pan; hold Shift/Alt or use HUD buttons for zoom too
      cameraRef.current.targetX = Math.max(-1250, Math.min(1250, cameraRef.current.targetX - e.deltaX * 0.85));
      cameraRef.current.targetY = Math.max(-840, Math.min(840, cameraRef.current.targetY - e.deltaY * 0.85));
    }
  };

  const hoveredCard = hoveredId ? cardsMap.get(hoveredId) : null;
  const hoveredRelatedIds = useMemo(
    () => new Set(hoveredCard?.relatedIds || []),
    [hoveredCard]
  );

  return (
    <div
      ref={viewportRef}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerLeave={handlePointerLeave}
      onWheel={handleWheel}
      className="relative h-screen w-screen overflow-hidden select-none cursor-grab active:cursor-grabbing"
    >
      {/* Subtle Coordinate Grid Marks in Background */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 opacity-[0.07]"
        style={{
          backgroundImage:
            'radial-gradient(circle at 1px 1px, rgba(255,255,255,0.65) 1px, transparent 0)',
          backgroundSize: '44px 44px',
        }}
      />

      {/* Transformed 2.5D World Plane */}
      <div
        ref={worldRef}
        className="absolute top-0 left-0 will-change-transform"
        style={{ transformOrigin: '0 0' }}
      >
        {/* SVG Layer for Luminous [[WikiLink]] Optical Threads */}
        <svg
          ref={svgLinesRef}
          className="pointer-events-none overflow-visible absolute top-0 left-0"
          style={{ zIndex: 45 }}
        />

        {/* Floating Liquid Glass Knowledge Cards */}
        {cards.map((card, index) => {
          const isVert = card.orientation === 'vertical';
          const isRecommended = recommendedIds.has(card.id);
          const isHovered = hoveredId === card.id;
          const isRelated = hoveredRelatedIds.has(card.id);
          const isRead = readIds.has(card.id);
          const meta = CATEGORY_META[card.category];

          const zIndex = isHovered
            ? 90
            : isRelated
            ? 75
            : isRecommended
            ? 55 + card.depth * 3
            : 25 + card.depth * 8 + (index % 7);

          const depthBlur =
            isHovered || isRecommended || isRelated
              ? 22
              : card.depth === -1
              ? 13
              : card.depth === 0
              ? 17
              : 20;

          return (
            <LiquidGlassSurface
              key={card.id}
              ref={(node) => {
                if (node) cardDomMap.current.set(card.id, node);
                else cardDomMap.current.delete(card.id);
              }}
              recommended={isRecommended || isRelated}
              recGlowColor={meta.glowColor}
              glassBlur={depthBlur}
              style={{
                position: 'absolute',
                top: 0,
                left: 0,
                width: isVert ? 66 : 268,
                height: isVert ? 236 : 138,
                zIndex,
                willChange: 'transform, opacity',
                transition: 'box-shadow 260ms ease, filter 260ms ease',
                filter:
                  !isHovered && !isRecommended && !isRelated && card.depth === -1
                    ? 'blur(0.75px) saturate(0.88)'
                    : 'none',
              }}
              onPointerEnter={() => {
                setHoveredId(card.id);
                onHoverTagAffinity(card);
              }}
              onPointerLeave={() => {
                setHoveredId((prev) => (prev === card.id ? null : prev));
              }}
              onClick={(e) => {
                e.stopPropagation();
                if (dragRef.current.hasMoved) return;
                onSelectCard(card);
              }}
              className={`group cursor-pointer ${
                isVert ? 'rounded-[24px] px-2.5 py-3.5' : 'rounded-[24px] p-4'
              } ${!matchedIds.has(card.id) ? 'pointer-events-none' : ''}`}
            >
              {isVert ? (
                /* Vertical Tall Glass Strip (Honoring User's Sketch!) */
                <div className="relative z-10 flex h-full w-full flex-col items-center justify-between">
                  <div className="flex items-center gap-1">
                    <span
                      className="h-2 w-2 rounded-full shadow-sm"
                      style={{
                        backgroundColor: meta.dotColor,
                        boxShadow: `0 0 8px ${meta.dotColor}`,
                      }}
                    />
                    {isRecommended && (
                      <Sparkles className="h-3 w-3 text-cyan-200 animate-pulse" />
                    )}
                  </div>

                  <div className="writing-vertical my-1.5 flex-1 overflow-hidden text-[13px] font-medium tracking-widest text-white/92 group-hover:text-white">
                    {card.title}
                  </div>

                  <span className="text-[10px] font-mono text-white/45">
                    {meta.shortLabel}
                  </span>
                </div>
              ) : (
                /* Horizontal Liquid Glass Fragment Card */
                <div className="relative z-10 flex h-full flex-col justify-between">
                  <div>
                    <div className="mb-1.5 flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5 min-w-0">
                        <span
                          className="h-2 w-2 shrink-0 rounded-full"
                          style={{
                            backgroundColor: meta.dotColor,
                            boxShadow: `0 0 8px ${meta.dotColor}`,
                          }}
                        />
                        <span
                          className="rounded-full px-2 py-0.5 text-[10px] font-medium tracking-wide text-white/85"
                          style={{ backgroundColor: meta.badgeTint }}
                        >
                          {meta.shortLabel}
                        </span>
                        {card.meta?.metric && (
                          <span className="truncate font-mono text-[10px] text-amber-200/85">
                            {card.meta.metric}
                          </span>
                        )}
                      </div>

                      <div className="flex items-center gap-1 shrink-0">
                        {card.relatedIds.length > 0 && (
                          <span
                            title={`${card.relatedIds.length} 条双链共鸣`}
                            className="flex items-center gap-0.5 rounded-full bg-white/8 px-1.5 py-0.5 text-[10px] text-white/55 group-hover:text-cyan-200"
                          >
                            <Link2 className="h-2.5 w-2.5" />
                            {card.relatedIds.length}
                          </span>
                        )}
                        {isRecommended && (
                          <span className="flex items-center gap-0.5 rounded-full bg-cyan-300/20 px-1.5 py-0.5 text-[10px] font-medium text-cyan-100 border border-cyan-200/30">
                            <Sparkles className="h-2.5 w-2.5 text-cyan-200" />
                            推荐
                          </span>
                        )}
                      </div>
                    </div>

                    <h3 className="line-clamp-1 text-[14px] font-semibold tracking-tight text-white/95 group-hover:text-white">
                      {card.title}
                    </h3>
                    <p className="mt-1 line-clamp-2 text-[12px] leading-relaxed text-white/62 group-hover:text-white/82">
                      {card.summary}
                    </p>
                  </div>

                  <div className="flex items-center justify-between pt-1 text-[10px] text-white/42">
                    <div className="flex items-center gap-1.5 truncate">
                      {card.tags.slice(0, 2).map((t) => (
                        <span key={t} className="truncate">
                          #{t}
                        </span>
                      ))}
                    </div>
                    <span className="flex items-center gap-0.5 font-mono shrink-0 group-hover:text-cyan-200 transition-colors">
                      {isRead ? '已阅' : card.updatedAt.slice(5)}
                      <ArrowUpRight className="h-3 w-3 opacity-0 group-hover:opacity-100 transition-opacity" />
                    </span>
                  </div>
                </div>
              )}
            </LiquidGlassSurface>
          );
        })}
      </div>

      {/* Bottom-Left Subtle Legend & Recommendation Pulse Pill */}
      <div className="pointer-events-none fixed bottom-5 left-5 z-40 hidden sm:flex items-center gap-2.5">
        <LiquidGlassSurface
          glassBlur={24}
          className="pointer-events-auto flex items-center gap-3 rounded-full px-4 py-2 text-xs text-white/75"
        >
          <span className="flex items-center gap-1.5">
            <Sparkles className="h-3.5 w-3.5 text-cyan-300" />
            <span>
              共鸣推荐 <strong className="font-mono text-white">{recommendedIds.size}</strong> / {cards.length}
            </span>
          </span>
          <span className="h-3 w-[1px] bg-white/15" />
          <button
            type="button"
            onClick={onReshuffleRecommendations}
            className="flex items-center gap-1 text-cyan-200 hover:text-white transition-colors cursor-pointer"
            title="根据当前探索偏好重新演算推荐脉冲"
          >
            <RefreshCw className="h-3 w-3" />
            <span>重洗脉冲</span>
          </button>
        </LiquidGlassSurface>
      </div>

      {/* Bottom-Right Spatial Telemetry & Camera Controls */}
      <div className="pointer-events-none fixed bottom-5 right-5 z-40 flex items-center gap-2">
        <LiquidGlassSurface
          glassBlur={24}
          className="pointer-events-auto flex items-center gap-2 rounded-full px-3.5 py-2 text-xs text-white/75"
        >
          <span className="hidden md:inline font-mono text-[11px] text-white/50">
            XY({hudCoords.x}, {hudCoords.y})
          </span>
          <span className="hidden md:inline h-3 w-[1px] bg-white/15" />
          <button
            type="button"
            onClick={() => {
              cameraRef.current.targetScale = Math.max(0.6, cameraRef.current.targetScale - 0.14);
            }}
            className="px-1.5 text-white/70 hover:text-white cursor-pointer font-mono"
            title="拉远景深"
          >
            −
          </button>
          <span className="font-mono text-[11px] w-9 text-center text-white/85">{hudScale}%</span>
          <button
            type="button"
            onClick={() => {
              cameraRef.current.targetScale = Math.min(1.4, cameraRef.current.targetScale + 0.14);
            }}
            className="px-1.5 text-white/70 hover:text-white cursor-pointer font-mono"
            title="推近景深"
          >
            +
          </button>
          <span className="h-3 w-[1px] bg-white/15" />
          <button
            type="button"
            onClick={() => setIsPaused((p) => !p)}
            className="p-1 text-white/75 hover:text-cyan-200 transition-colors cursor-pointer"
            title={isPaused ? '恢复空间流动' : '定格当前画面'}
          >
            {isPaused ? <Play className="h-3.5 w-3.5" /> : <Pause className="h-3.5 w-3.5" />}
          </button>
          <button
            type="button"
            onClick={handleResetView}
            className="p-1 text-white/75 hover:text-cyan-200 transition-colors cursor-pointer"
            title="归位空间原点"
          >
            <Compass className="h-3.5 w-3.5" />
          </button>
        </LiquidGlassSurface>
      </div>
    </div>
  );
};
