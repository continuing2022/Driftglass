import React, { useState, useEffect, useCallback, useMemo, useRef, lazy, Suspense } from 'react';
import { AnimatePresence, motion, MotionConfig, useReducedMotion } from 'framer-motion';
import type {
  KnowledgeCard,
  SpaceCard,
  ActiveSpaceView,
  CardCategory,
  AmbientMood,
  CityFootprint,
  WorkoutRecord,
} from './types/space';
import { OBSIDIAN_SEED_CARDS } from './data/generatedCards';
import { CURATED_EXTRA_CARDS } from './data/curatedData';
import { LiquidGlassDefs } from './components/LiquidGlassDefs';
import { FloatingDock } from './components/FloatingDock';
import { DriftCanvas } from './components/DriftCanvas';
import { DEFAULT_PERSISTED, STORAGE_KEY, loadSpaceState, parseSpaceSnapshot } from './lib/spaceStorage';
import { localDateKey } from './lib/localDate';

const CraftView = lazy(() => import('./components/CraftView').then(({ CraftView }) => ({ default: CraftView })));
const PulseView = lazy(() => import('./components/PulseView').then(({ PulseView }) => ({ default: PulseView })));
const CardDetailModal = lazy(() => import('./components/CardDetailModal').then(
  ({ CardDetailModal }) => ({ default: CardDetailModal })
));
const BUILT_IN_CARDS = [...CURATED_EXTRA_CARDS, ...OBSIDIAN_SEED_CARDS];
const BUILT_IN_IDS = new Set(BUILT_IN_CARDS.map((card) => card.id));

const MOOD_PALETTES: Record<
  AmbientMood,
  { blob1: string; blob2: string; blob3: string }
> = {
  aurora: {
    blob1: 'radial-gradient(circle, rgba(34,211,238,0.24) 0%, rgba(56,189,248,0.06) 52%, transparent 75%)',
    blob2: 'radial-gradient(circle, rgba(168,85,247,0.22) 0%, rgba(99,102,241,0.06) 55%, transparent 75%)',
    blob3: 'radial-gradient(circle, rgba(45,212,191,0.16) 0%, transparent 70%)',
  },
  vitality: {
    blob1: 'radial-gradient(circle, rgba(251,146,60,0.24) 0%, rgba(244,63,94,0.08) 52%, transparent 75%)',
    blob2: 'radial-gradient(circle, rgba(236,72,153,0.20) 0%, rgba(168,85,247,0.06) 55%, transparent 75%)',
    blob3: 'radial-gradient(circle, rgba(250,204,21,0.15) 0%, transparent 70%)',
  },
  wander: {
    blob1: 'radial-gradient(circle, rgba(52,211,153,0.24) 0%, rgba(20,184,166,0.07) 52%, transparent 75%)',
    blob2: 'radial-gradient(circle, rgba(56,189,248,0.20) 0%, rgba(59,130,246,0.06) 55%, transparent 75%)',
    blob3: 'radial-gradient(circle, rgba(163,230,53,0.13) 0%, transparent 70%)',
  },
  deepnight: {
    blob1: 'radial-gradient(circle, rgba(99,102,241,0.20) 0%, rgba(30,58,138,0.08) 52%, transparent 75%)',
    blob2: 'radial-gradient(circle, rgba(56,189,248,0.14) 0%, transparent 68%)',
    blob3: 'radial-gradient(circle, rgba(148,163,184,0.10) 0%, transparent 70%)',
  },
};

export const App: React.FC = () => {
  const [initialSpace] = useState(loadSpaceState);
  const [persisted, setPersisted] = useState(initialSpace.state);
  const lastSaved = useRef(initialSpace.state);
  const [storageError, setStorageError] = useState(initialSpace.error);
  const [backupMessage, setBackupMessage] = useState('');
  const reduceMotion = useReducedMotion();
  const [activeView, setActiveView] = useState<ActiveSpaceView>('drift');
  const [activeCategory, setActiveCategory] = useState<CardCategory | 'all'>('all');
  const [searchQuery, setSearchQuery] = useState('');

  const [selectedCardId, setSelectedCardId] = useState<string | null>(null);
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);

  // Affinity tracker for dynamic 5~8 recommendation engine
  const affinityRef = useRef<Record<string, number>>({});
  const [recPulseSeed, setRecPulseSeed] = useState<number>(() => Date.now());

  // Save persisted state
  useEffect(() => {
    if (lastSaved.current === persisted) return;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(persisted));
      lastSaved.current = persisted;
      setStorageError('');
    } catch {
      setStorageError('无法写入浏览器存储，请导出空间快照以保留本次修改。');
    }
  }, [persisted]);

  // Merge built-in seed cards + user overrides/additions - deleted cards
  const allCards = useMemo<SpaceCard[]>(() => {
    const deletedSet = new Set(persisted.deletedCardIds);
    const mergedMap = new Map<string, SpaceCard>();

    for (const c of BUILT_IN_CARDS) {
      if (!deletedSet.has(c.id)) {
        mergedMap.set(c.id, c);
      }
    }
    for (const [id, customCard] of Object.entries(persisted.customOrEditedCards)) {
      if (!deletedSet.has(id)) {
        mergedMap.set(id, customCard);
      }
    }
    return Array.from(mergedMap.values());
  }, [persisted.customOrEditedCards, persisted.deletedCardIds]);

  const cardsById = useMemo(() => new Map(allCards.map((card) => [card.id, card])), [allCards]);
  const selectedCard = selectedCardId ? cardsById.get(selectedCardId) ?? null : null;
  const modalOpen = Boolean(selectedCard) || isCreateModalOpen;
  const closeModal = useCallback(() => {
    setSelectedCardId(null);
    setIsCreateModalOpen(false);
  }, []);

  const readIdsSet = useMemo(() => new Set(persisted.readCardIds), [persisted.readCardIds]);

  // Compute 5~8 Dynamic Recommended Cards across the space
  const recommendedIds = useMemo<Set<string>>(() => {
    if (allCards.length === 0) return new Set();
    const targetCount = Math.min(7, Math.max(5, Math.round(allCards.length * 0.12)));
    const affinity = affinityRef.current;

    const day = 86_400_000;
    const seed = recPulseSeed % 10_000;
    const scored = allCards.map((card, idx) => {
      let score = 0;
      if (card.featuredSeed) score += 4.2;
      if (!readIdsSet.has(card.id)) score += 3.0; // boost unread knowledge

      // Boost based on user's real-time hover & reading affinity
      score += (affinity[`cat:${card.category}`] || 0) * 1.4;
      for (const t of card.tags) {
        score += (affinity[`tag:${t}`] || 0) * 1.8;
      }
      score += (affinity[`link:${card.id}`] || 0) * 3.5;

      // Serendipity wave tied to recPulseSeed so every reshuffle / visit feels alive
      const age = Math.max(0, (recPulseSeed - Date.parse(card.updatedAt)) / day);
      if (Number.isFinite(age)) score += 2 * Math.exp(-age / 30);
      const wave = Math.sin(seed * 0.017 + idx * 1.93) * 2.8;
      score += wave;

      return { card, score };
    });

    scored.sort((a, b) => Number(Boolean(b.card.pinnedRecommend)) - Number(Boolean(a.card.pinnedRecommend)) || b.score - a.score);

    // Ensure spatial & category diversity among the 6~7 recommended cards
    const chosen: SpaceCard[] = [];
    const catCount: Record<string, number> = {};

    for (const item of scored) {
      if (chosen.length >= targetCount) break;
      const c = item.card;
      if (!c.pinnedRecommend && (catCount[c.category] || 0) >= 2) continue;
      chosen.push(c);
      catCount[c.category] = (catCount[c.category] || 0) + 1;
    }

    // Backfill if needed
    for (const item of scored) {
      if (chosen.length >= targetCount) break;
      if (!chosen.some((x) => x.id === item.card.id)) {
        chosen.push(item.card);
      }
    }

    return new Set(chosen.map((c) => c.id));
  }, [allCards, readIdsSet, recPulseSeed]);

  // Gentle organic recommendation rotation every 45 seconds
  useEffect(() => {
    if (activeView !== 'drift' || modalOpen || reduceMotion) return;
    const timer = window.setInterval(() => {
      if (!document.hidden) setRecPulseSeed(Date.now());
    }, 40000);
    return () => window.clearInterval(timer);
  }, [activeView, modalOpen, reduceMotion]);

  const recordAffinity = useCallback((card: SpaceCard, weight: number) => {
    const aff = affinityRef.current;
    aff[`cat:${card.category}`] = Math.min(8, (aff[`cat:${card.category}`] || 0) + weight * 0.5);
    for (const t of card.tags) {
      aff[`tag:${t}`] = Math.min(8, (aff[`tag:${t}`] || 0) + weight * 0.7);
    }
    for (const rel of card.relatedIds) {
      aff[`link:${rel}`] = Math.min(10, (aff[`link:${rel}`] || 0) + weight * 1.2);
    }
  }, []);

  const handleHoverTagAffinity = useCallback(
    (card: SpaceCard) => {
      recordAffinity(card, 0.22);
    },
    [recordAffinity]
  );

  const handleSelectCard = useCallback(
    (card: SpaceCard) => {
      setSelectedCardId(card.id);
      recordAffinity(card, 1.4);
      setRecPulseSeed(Date.now());
      setPersisted((prev) => prev.readCardIds.includes(card.id) ? prev : ({
        ...prev,
        readCardIds: [...prev.readCardIds, card.id],
      }));
    },
    [recordAffinity]
  );

  const handleSaveCard = useCallback((card: KnowledgeCard, isNew: boolean) => {
    setPersisted((prev) => ({
      ...prev,
      customOrEditedCards: {
        ...prev.customOrEditedCards,
        [card.id]: card,
      },
      deletedCardIds: prev.deletedCardIds.filter((id) => id !== card.id),
    }));
    if (isNew) {
      setIsCreateModalOpen(false);
      setRecPulseSeed(Date.now());
    } else {
      setSelectedCardId(card.id);
    }
  }, []);

  const handleDeleteCard = useCallback((id: string) => {
    setPersisted((prev) => {
      const customOrEditedCards = { ...prev.customOrEditedCards };
      delete customOrEditedCards[id];
      return {
        ...prev,
        customOrEditedCards,
        deletedCardIds: BUILT_IN_IDS.has(id) ? [...new Set([...prev.deletedCardIds, id])] : prev.deletedCardIds,
        readCardIds: prev.readCardIds.filter((readId) => readId !== id),
      };
    });
  }, []);

  const handleTogglePinRecommend = useCallback((card: KnowledgeCard) => {
    handleSaveCard({ ...card, pinnedRecommend: !card.pinnedRecommend }, false);
    setRecPulseSeed(Date.now());
  }, [handleSaveCard]);

  // Sync newly added Footprints & Workouts right into the floating Drift Universe!
  const handleAddFootprint = useCallback((fp: CityFootprint) => {
    const angle = Math.random() * Math.PI * 2;
    const lifeCard: KnowledgeCard = {
      id: `card-${fp.id}`,
      title: `📍 ${fp.city} · ${fp.vibeTag}`,
      summary: `${fp.lat}°, ${fp.lng}° · ${fp.weather} — ${fp.note}`,
      content: `### 📍 ${fp.city} (${fp.provinceOrCountry})\n\n- **经纬坐标**：\`${fp.lat}°, ${fp.lng}°\`\n- **时间与气候**：\`${fp.visitedAt} · ${fp.weather}\`\n\n> ${fp.note}`,
      category: 'life',
      orientation: 'vertical',
      depth: 1,
      x: Math.round(Math.cos(angle) * 260),
      y: Math.round(Math.sin(angle) * 190),
      tags: ['足迹', fp.city, fp.vibeTag],
      relatedIds: [],
      updatedAt: localDateKey(),
      source: 'pulse',
      pinnedRecommend: true,
      meta: { coordinates: `${fp.lat}° · ${fp.lng}°` },
    };

    setPersisted((prev) => ({
      ...prev,
      footprints: [fp, ...prev.footprints],
      customOrEditedCards: {
        ...prev.customOrEditedCards,
        [lifeCard.id]: lifeCard,
      },
    }));
  }, []);

  const handleDeleteFootprint = useCallback((id: string) => {
    setPersisted((prev) => {
      const cardId = `card-${id}`;
      const customOrEditedCards = { ...prev.customOrEditedCards };
      delete customOrEditedCards[cardId];
      return {
        ...prev,
        footprints: prev.footprints.filter((f) => f.id !== id),
        customOrEditedCards,
        readCardIds: prev.readCardIds.filter((readId) => readId !== cardId),
      };
    });
  }, []);

  const handleAddWorkout = useCallback((wk: WorkoutRecord) => {
    const angle = Math.random() * Math.PI * 2;
    const prefix = wk.type === 'strength' ? '🏋️' : wk.type === 'run' ? '🏃' : '⚡';
    const wkCard: KnowledgeCard = {
      id: `card-${wk.id}`,
      title: `${prefix} ${wk.title}`,
      summary: `${wk.primaryMetric} · ${wk.durationMin}min (${wk.calories} kcal) — ${wk.feeling}`,
      content: `### ${prefix} ${wk.title}\n\n- **核心表现**：\`${wk.primaryMetric}\`\n- **时长 / 消耗**：\`${wk.durationMin} min · ${wk.calories} kcal\`\n- **日期**：\`${wk.date}\`\n\n${wk.feeling}`,
      category: 'life',
      orientation: 'horizontal',
      depth: 1,
      x: Math.round(Math.cos(angle) * 280),
      y: Math.round(Math.sin(angle) * 200),
      tags: ['运动脉冲', wk.type === 'strength' ? '健身' : '有氧'],
      relatedIds: [],
      updatedAt: wk.date,
      source: 'pulse',
      pinnedRecommend: true,
      meta: { metric: wk.primaryMetric },
    };

    setPersisted((prev) => ({
      ...prev,
      workouts: [wk, ...prev.workouts],
      customOrEditedCards: {
        ...prev.customOrEditedCards,
        [wkCard.id]: wkCard,
      },
    }));
  }, []);

  const handleDeleteWorkout = useCallback((id: string) => {
    setPersisted((prev) => {
      const cardId = `card-${id}`;
      const customOrEditedCards = { ...prev.customOrEditedCards };
      delete customOrEditedCards[cardId];
      return {
        ...prev,
        workouts: prev.workouts.filter((w) => w.id !== id),
        customOrEditedCards,
        readCardIds: prev.readCardIds.filter((readId) => readId !== cardId),
      };
    });
  }, []);

  const handleCycleMood = useCallback(() => {
    const order: AmbientMood[] = ['aurora', 'vitality', 'wander', 'deepnight'];
    setPersisted((prev) => {
      const next = order[(order.indexOf(prev.mood) + 1) % order.length];
      return { ...prev, mood: next };
    });
  }, []);

  const handleExportData = useCallback(() => {
    const blob = new Blob([JSON.stringify(persisted, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `continuing-space-backup-${localDateKey()}.json`;
    a.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }, [persisted]);

  const handleImportData = useCallback(async (file: File) => {
    try {
      const next = parseSpaceSnapshot(await file.text());
      setPersisted(next);
      closeModal();
      setBackupMessage('空间快照已导入。');
    } catch {
      setBackupMessage('导入失败，请选择有效的空间快照 JSON 文件。');
    }
  }, [closeModal]);

  const handleResetSpace = useCallback(() => {
    if (!window.confirm('重置会清除本浏览器中的自定义卡片、足迹、训练和阅读记录。确定重置？')) return;
    setPersisted({ ...DEFAULT_PERSISTED });
    closeModal();
    affinityRef.current = {};
    setRecPulseSeed(Date.now());
    setBackupMessage('空间已恢复初始数据。');
  }, [closeModal]);

  const palette = MOOD_PALETTES[persisted.mood];

  return (
    <MotionConfig reducedMotion="user">
    <div className="relative min-h-screen w-full overflow-x-hidden bg-[#060911] text-white">
      {/* SVG Optical Refraction & Chromatic Dispersion Filter Primitives */}
      <LiquidGlassDefs />

      {/* Dynamic Ambient Fluid Light Aura Background */}
      <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-0 overflow-hidden">
        <div
          className="aura-blob absolute -top-[18%] -left-[10%] h-[68vw] w-[68vw] max-h-[780px] max-w-[780px] rounded-full transition-all duration-1000"
          style={{ background: palette.blob1, filter: 'blur(65px)' }}
        />
        <div
          className="aura-blob-delayed absolute -bottom-[20%] -right-[10%] h-[65vw] w-[65vw] max-h-[760px] max-w-[760px] rounded-full transition-all duration-1000"
          style={{ background: palette.blob2, filter: 'blur(70px)' }}
        />
        <div
          className="aura-blob absolute top-[28%] left-[32%] h-[44vw] w-[44vw] max-h-[520px] max-w-[520px] rounded-full transition-all duration-1000"
          style={{ background: palette.blob3, filter: 'blur(60px)' }}
        />
      </div>

      {/* Top visionOS Liquid Glass Dynamic Island Dock */}
      <FloatingDock
        activeView={activeView}
        onChangeView={setActiveView}
        activeCategory={activeCategory}
        onChangeCategory={setActiveCategory}
        searchQuery={searchQuery}
        onChangeSearch={setSearchQuery}
        mood={persisted.mood}
        onCycleMood={handleCycleMood}
        onOpenCreateModal={() => {
          setSelectedCardId(null);
          setIsCreateModalOpen(true);
        }}
        onExportData={handleExportData}
        onImportData={handleImportData}
        onResetSpace={handleResetSpace}
        modalOpen={modalOpen}
      />

      {/* Main Spatial Views */}
      {(storageError || backupMessage) && (
        <div role="status" className="fixed bottom-20 left-1/2 z-[100] flex w-max max-w-[calc(100%-2rem)] -translate-x-1/2 items-center gap-3 rounded-xl border border-white/20 bg-slate-900 px-4 py-3 text-sm text-white">
          {storageError || backupMessage}
          {!storageError && <button type="button" onClick={() => setBackupMessage('')} aria-label="关闭提示">×</button>}
        </div>
      )}
      <main className="relative z-10">
        <Suspense fallback={<p role="status" className="px-6 pt-44 text-center text-sm text-white/70">正在载入空间…</p>}>
        <AnimatePresence mode="wait">
          {activeView === 'drift' && (
            <motion.div
              key="drift-view"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.28 }}
            >
              <DriftCanvas
                cards={allCards}
                suspended={modalOpen}
                recommendedIds={recommendedIds}
                activeCategoryFilter={activeCategory}
                searchQuery={searchQuery}
                readIds={readIdsSet}
                onSelectCard={handleSelectCard}
                onHoverTagAffinity={handleHoverTagAffinity}
                onReshuffleRecommendations={() => setRecPulseSeed(Date.now())}
              />
            </motion.div>
          )}

          {activeView === 'craft' && (
            <motion.div
              key="craft-view"
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -12 }}
              transition={{ duration: 0.28 }}
            >
              <CraftView />
            </motion.div>
          )}

          {activeView === 'pulse' && (
            <motion.div
              key="pulse-view"
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -12 }}
              transition={{ duration: 0.28 }}
            >
              <PulseView
                footprints={persisted.footprints}
                workouts={persisted.workouts}
                onAddFootprint={handleAddFootprint}
                onDeleteFootprint={handleDeleteFootprint}
                onAddWorkout={handleAddWorkout}
                onDeleteWorkout={handleDeleteWorkout}
              />
            </motion.div>
          )}
        </AnimatePresence>
        </Suspense>
      </main>

      {/* Card Reading & Creation Liquid Glass Cabin */}
      {modalOpen && (
        <Suspense fallback={<p role="status" className="fixed inset-x-0 top-1/2 z-[120] text-center">正在载入卡片…</p>}>
          <CardDetailModal
            card={selectedCard}
            isCreateMode={isCreateModalOpen}
            allCards={cardsById}
            isRecommended={selectedCard ? recommendedIds.has(selectedCard.id) : false}
            onClose={closeModal}
            onSaveCard={handleSaveCard}
            onDeleteCard={handleDeleteCard}
            onTogglePinRecommend={handleTogglePinRecommend}
            onJumpToCard={handleSelectCard}
          />
        </Suspense>
      )}
    </div>
    </MotionConfig>
  );
};
