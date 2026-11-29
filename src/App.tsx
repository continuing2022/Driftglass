import React, { useState, useEffect, useCallback, useMemo, useRef, useSyncExternalStore, lazy, Suspense } from 'react';
import type {
  KnowledgeCard,
  SpaceCard,
  CityFootprint,
  WorkoutRecord,
} from './types/space';
import { OBSIDIAN_SEED_CARDS } from './data/generatedCards';
import { CRAFT_PROJECTS, CURATED_EXTRA_CARDS } from './data/curatedData';
import { FloatingDock } from './components/FloatingDock';
import { NotesView } from './components/NotesView';
import { PosterHome } from './components/PosterHome';
import { NowBoard } from './components/NowBoard';
import { Marquee } from './components/ChapterOpener';
import { ArrowUp, ArrowUpRight } from 'lucide-react';
import { DEFAULT_PERSISTED, STORAGE_KEY, loadSpaceState, parseSpaceSnapshot } from './lib/spaceStorage';
import { localDateKey } from './lib/localDate';

import { CraftView } from './components/CraftView';
import { TravelJournal } from './components/TravelJournal';
import { WorkoutLog } from './components/WorkoutLog';

const CardDetailModal = lazy(() =>
  import('./components/CardDetailModal').then(({ CardDetailModal }) => ({
    default: CardDetailModal,
  }))
);

const BUILT_IN_CARDS = [...CURATED_EXTRA_CARDS, ...OBSIDIAN_SEED_CARDS];
const BUILT_IN_IDS = new Set(BUILT_IN_CARDS.map((card) => card.id));

function readLegacyLink() {
  const [section, encodedId] = window.location.hash.slice(1).split('/');
  if (!encodedId) return;
  try {
    return { section, id: decodeURIComponent(encodedId) };
  } catch {
    return;
  }
}

const motionPreference = window.matchMedia('(prefers-reduced-motion: reduce)');
function subscribeToMotionPreference(onChange: () => void) {
  motionPreference.addEventListener('change', onChange);
  return () => motionPreference.removeEventListener('change', onChange);
}
function prefersReducedMotion() {
  return motionPreference.matches;
}

export const App: React.FC = () => {
  const [initialSpace] = useState(loadSpaceState);
  const [persisted, setPersisted] = useState(initialSpace.state);
  const lastSaved = useRef(initialSpace.state);
  const [storageError, setStorageError] = useState(initialSpace.error);
  const [backupMessage, setBackupMessage] = useState('');
  const reduceMotion = useSyncExternalStore(subscribeToMotionPreference, prefersReducedMotion);
  const [linkedFootprint, setLinkedFootprint] = useState<{ id: string }>();

  useEffect(() => {
    function followLegacyLink() {
      const link = readLegacyLink();
      if (link?.section === 'work') {
        document.getElementById(`project-${link.id}`)?.scrollIntoView();
      } else if (link?.section === 'life') {
        document.getElementById('life')?.scrollIntoView();
        setLinkedFootprint({ id: link.id });
      }
    }
    const initialScroll = requestAnimationFrame(() => {
      if (readLegacyLink()) {
        followLegacyLink();
        return;
      }
      const target = document.getElementById(window.location.hash.slice(1));
      target?.scrollIntoView({ behavior: 'instant' });
    });
    window.addEventListener('hashchange', followLegacyLink);
    return () => {
      cancelAnimationFrame(initialScroll);
      window.removeEventListener('hashchange', followLegacyLink);
    };
  }, []);

  const [focusSearch, setFocusSearch] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  const [selectedCardId, setSelectedCardId] = useState<string | null>(null);
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);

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

  const recentNotes = useMemo(
    () => [...allCards].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)),
    [allCards]
  );
  const archivedNotes = useMemo(
    () =>
      [...recentNotes].sort(
        (a, b) =>
          Number(Boolean(b.pinnedRecommend)) - Number(Boolean(a.pinnedRecommend)) ||
          Number(Boolean(b.featuredSeed)) - Number(Boolean(a.featuredSeed))
      ),
    [recentNotes]
  );
  const readIds = useMemo(() => new Set(persisted.readCardIds), [persisted.readCardIds]);
  const latestNote = useMemo(
    () => recentNotes.find((card) => card.category !== 'life') ?? recentNotes[0],
    [recentNotes]
  );
  const latestFootprint = useMemo(
    () => [...persisted.footprints].sort((a, b) => b.visitedAt.localeCompare(a.visitedAt))[0],
    [persisted.footprints]
  );
  const latestWorkout = useMemo(
    () => [...persisted.workouts].sort((a, b) => b.date.localeCompare(a.date))[0],
    [persisted.workouts]
  );
  const siteCounts = useMemo(
    () => ({
      projects: CRAFT_PROJECTS.length,
      notes: allCards.filter((card) => card.category !== 'life').length,
      cities: new Set(persisted.footprints.map((fp) => fp.city)).size,
      workouts: persisted.workouts.length,
    }),
    [allCards, persisted.footprints, persisted.workouts]
  );

  const handleSelectCard = useCallback((card: SpaceCard) => {
    setSelectedCardId(card.id);
    setPersisted((prev) =>
      prev.readCardIds.includes(card.id)
        ? prev
        : {
            ...prev,
            readCardIds: [...prev.readCardIds, card.id],
          }
    );
  }, []);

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
        deletedCardIds: BUILT_IN_IDS.has(id)
          ? [...new Set([...prev.deletedCardIds, id])]
          : prev.deletedCardIds,
        readCardIds: prev.readCardIds.filter((readId) => readId !== id),
      };
    });
  }, []);

  const handleTogglePinRecommend = useCallback(
    (card: KnowledgeCard) => {
      handleSaveCard({ ...card, pinnedRecommend: !card.pinnedRecommend }, false);
    },
    [handleSaveCard]
  );

  const handleSaveFootprint = useCallback(
    (fp: CityFootprint) => {
      const existing = persisted.footprints.some((item) => item.id === fp.id);
      const id = `card-${fp.id}`;
      const oldCard = persisted.customOrEditedCards[id];
      const footprints = existing
        ? persisted.footprints.map((item) => (item.id === fp.id ? fp : item))
        : [fp, ...persisted.footprints];
      const next = { ...persisted, footprints };
      if (!existing || oldCard) {
        const coordinates = `${fp.lat}°, ${fp.lng}°`;
        const angle = Math.random() * Math.PI * 2;
        const lifeCard: KnowledgeCard = {
          ...(oldCard ?? {
            id,
            category: 'life',
            depth: 1,
            x: Math.round(Math.cos(angle) * 260),
            y: Math.round(Math.sin(angle) * 190),
            relatedIds: [],
            source: 'pulse',
            pinnedRecommend: true,
          }),
          title: `📍 ${fp.city} · ${fp.vibeTag}`,
          summary: [coordinates, fp.weather, fp.note].filter(Boolean).join(' · '),
          content: fp.note,
          tags: ['足迹', fp.city, fp.vibeTag],
          updatedAt: localDateKey(),
          meta: { ...oldCard?.meta, coordinates },
        };
        next.customOrEditedCards = { ...persisted.customOrEditedCards, [id]: lifeCard };
      }
      localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      lastSaved.current = next;
      setStorageError('');
      setPersisted(next);
    },
    [persisted]
  );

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

  const handleImportData = useCallback(
    async (file: File) => {
      try {
        const next = parseSpaceSnapshot(await file.text(), true);
        setPersisted(next);
        closeModal();
        setBackupMessage('空间快照已导入。');
      } catch {
        setBackupMessage('导入失败，请选择有效的空间快照 JSON 文件。');
      }
    },
    [closeModal]
  );

  const handleResetSpace = useCallback(() => {
    setPersisted({ ...DEFAULT_PERSISTED });
    closeModal();
    setBackupMessage('空间已恢复初始数据。');
  }, [closeModal]);

  const jumpToSearch = useCallback(() => {
    document.getElementById('notes')?.scrollIntoView();
    setFocusSearch(true);
  }, []);

  useEffect(() => {
    const handleSearchShortcut = (event: KeyboardEvent) => {
      if (!(event.metaKey || event.ctrlKey) || event.key.toLowerCase() !== 'k') return;
      if (selectedCard || isCreateModalOpen) return;
      event.preventDefault();
      jumpToSearch();
    };
    window.addEventListener('keydown', handleSearchShortcut);
    return () => window.removeEventListener('keydown', handleSearchShortcut);
  }, [selectedCard, isCreateModalOpen, jumpToSearch]);

  const acknowledgeSearchFocus = useCallback(() => setFocusSearch(false), []);
  const openCreateNote = () => {
    setSelectedCardId(null);
    setIsCreateModalOpen(true);
  };

  const handlePickRandomNote = useCallback(() => {
    const pool = archivedNotes.filter((card) => card.category !== 'life');
    const source = pool.length ? pool : archivedNotes;
    if (!source.length) return;
    handleSelectCard(source[Math.floor(Math.random() * source.length)]);
  }, [archivedNotes, handleSelectCard]);

  return (
    <div className="site-shell">
      <FloatingDock
        onExportData={handleExportData}
        onImportData={handleImportData}
        onResetSpace={handleResetSpace}
        onOpenSearch={jumpToSearch}
      />

      {(storageError || backupMessage) && (
        <div role="status" className="site-toast">
          <span>{storageError || backupMessage}</span>
          {!storageError && (
            <button type="button" onClick={() => setBackupMessage('')} aria-label="关闭提示">
              ×
            </button>
          )}
        </div>
      )}

      <main>
        <PosterHome />
        <NowBoard
          latestNote={latestNote}
          latestFootprint={latestFootprint}
          latestWorkout={latestWorkout}
          counts={siteCounts}
          onOpenNote={handleSelectCard}
          onPickRandomNote={handlePickRandomNote}
        />
        <Marquee items={['MAKE', 'BREAK', 'REPEAT', '作品 CRAFT', '笔记 NOTES', '旅行 ATLAS', '总结 ALMANAC']} />
        <CraftView reduceMotion={reduceMotion} />
        <NotesView
          cards={archivedNotes}
          readIds={readIds}
          modalOpen={modalOpen}
          reduceMotion={reduceMotion}
          focusSearch={focusSearch}
          onSearchFocused={acknowledgeSearchFocus}
          searchQuery={searchQuery}
          onChangeSearch={setSearchQuery}
          onSelectCard={handleSelectCard}
          onCreateNote={openCreateNote}
        />
        <TravelJournal
          footprints={persisted.footprints}
          linkedFootprint={linkedFootprint}
          reduceMotion={reduceMotion}
          onSave={handleSaveFootprint}
          onDelete={handleDeleteFootprint}
        />
        <WorkoutLog
          workouts={persisted.workouts}
          counts={siteCounts}
          onAddWorkout={handleAddWorkout}
          onDeleteWorkout={handleDeleteWorkout}
        />
      </main>

      <Marquee
        tone="pink"
        items={['THANKS FOR SCROLLING', '下次见', 'KEEP CONTINUING', '保持好奇']}
      />
      <footer className="site-footer">
        <div className="page-width site-footer-poster">
          <div className="site-footer-hero">
            <p className="site-footer-display" aria-hidden="true">
              <span>KEEP</span>
              <span>CONTINUING.</span>
            </p>
            <p className="site-footer-lead">
              还在做、还在写、还在路上。想聊聊项目或一起折腾点什么，GitHub 上见。
            </p>
            <a
              href="https://github.com/continuing2022"
              target="_blank"
              rel="noreferrer"
              className="site-footer-gh"
            >
              @continuing2022 <ArrowUpRight size={16} aria-hidden="true" />
            </a>
          </div>

          <nav className="site-footer-index" aria-label="页脚章节导航">
            <span className="site-footer-label">INDEX // 目录</span>
            <a href="#work"><b>01</b> 作品 <em>CRAFT</em></a>
            <a href="#notes"><b>02</b> 笔记 <em>NOTES</em></a>
            <a href="#life"><b>03</b> 旅行 <em>ATLAS</em></a>
            <a href="#pulse"><b>04</b> 总结 <em>ALMANAC &amp; PULSE</em></a>
          </nav>
        </div>

        <div className="page-width site-footer-inner">
          <div className="site-footer-brand">
            <a href="#home" className="site-brand" aria-label="Continuing 首页">
              CONTINUING.
            </a>
            <span className="site-footer-colophon">
              EDITION 2026 // PRINTED WITH REACT · VITE · LOTS OF COFFEE
            </span>
          </div>
          <a href="#home" className="site-footer-top">
            BACK TO TOP <ArrowUp size={13} aria-hidden="true" />
          </a>
        </div>
      </footer>

      {modalOpen && (
        <Suspense
          fallback={
            <p role="status" className="site-loading-toast">
              正在载入笔记…
            </p>
          }
        >
          <CardDetailModal
            card={selectedCard}
            isCreateMode={isCreateModalOpen}
            allCards={cardsById}
            isRecommended={Boolean(selectedCard?.pinnedRecommend)}
            onClose={closeModal}
            onSaveCard={handleSaveCard}
            onDeleteCard={handleDeleteCard}
            onTogglePinRecommend={handleTogglePinRecommend}
            onJumpToCard={handleSelectCard}
          />
        </Suspense>
      )}
    </div>
  );
};
