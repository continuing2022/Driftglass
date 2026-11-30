import React, { useState, useEffect, useCallback, useMemo, useRef, useSyncExternalStore, lazy, Suspense } from 'react';
import type {
  KnowledgeCard,
  SpaceCard,
} from './types/space';
import { FloatingDock } from './components/FloatingDock';
import { NotesView } from './components/NotesView';
import { Marquee } from './components/ChapterOpener';
import { resolveProjectAnchor } from './data/projects';
import { ArrowUp, ArrowUpRight } from 'lucide-react';
import { DEFAULT_PERSISTED, STORAGE_KEY, loadSpaceState, parseSpaceSnapshot } from './lib/spaceStorage';
import { localDateKey } from './lib/localDate';
import { BUILT_IN_CARDS, BUILT_IN_IDS, isLegacyTravelNote, isLocalLifeCard } from './lib/noteMigration';
import { useCloudNotes } from './lib/useCloudNotes';
import type { NoteVisibility } from './lib/cloudNotes';
import { NotesAdminDialog } from './components/NotesAdminDialog';

import { CraftView } from './components/CraftView';

const CardDetailModal = lazy(() =>
  import('./components/CardDetailModal').then(({ CardDetailModal }) => ({
    default: CardDetailModal,
  }))
);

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
  const cloud = useCloudNotes();
  const [adminOpen, setAdminOpen] = useState(false);

  useEffect(() => {
    function followLegacyLink() {
      const link = readLegacyLink();
      if (link?.section === 'work') {
        document.getElementById(resolveProjectAnchor(`project-${link.id}`))?.scrollIntoView();
      } else {
        const anchor = window.location.hash.slice(1);
        const target = resolveProjectAnchor(anchor);
        if (anchor !== target) document.getElementById(target)?.scrollIntoView();
      }
    }
    const initialScroll = requestAnimationFrame(() => {
      if (readLegacyLink()) {
        followLegacyLink();
        return;
      }
      const target = document.getElementById(resolveProjectAnchor(window.location.hash.slice(1)));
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

    if (cloud.enabled) {
      for (const { card, status } of cloud.records.values()) {
        if (status === 'published') mergedMap.set(card.id, card);
      }
    } else {
      for (const card of BUILT_IN_CARDS) {
        if (!deletedSet.has(card.id)) mergedMap.set(card.id, card);
      }
    }
    for (const [id, customCard] of Object.entries(persisted.customOrEditedCards)) {
      if ((!cloud.enabled || isLocalLifeCard(customCard)) && !deletedSet.has(id) &&
          (!cloud.enabled || !cloud.records.has(id))) {
        mergedMap.set(id, customCard);
      }
    }
    const legacyWorkoutCards = new Set(persisted.workouts.map((workout) => `card-${workout.id}`));
    return Array.from(mergedMap.values()).filter((card) =>
      !isLegacyTravelNote(card) && !legacyWorkoutCards.has(card.id)
    );
  }, [cloud.enabled, cloud.records, persisted.customOrEditedCards, persisted.deletedCardIds, persisted.workouts]);

  const cardsById = useMemo(() => new Map(allCards.map((card) => [card.id, card])), [allCards]);
  const drafts = useMemo(() => [...cloud.records.values()]
    .filter((note) => note.status === 'draft')
    .map((note) => note.card)
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)), [cloud.records]);
  const ownerCardsById = useMemo(() => {
    const cards = new Map(cardsById);
    for (const draft of drafts) cards.set(draft.id, draft);
    return cards;
  }, [cardsById, drafts]);
  const selectedNote = selectedCardId ? cloud.records.get(selectedCardId) : undefined;
  const selectedCard = selectedNote?.card ?? (selectedCardId ? cardsById.get(selectedCardId) ?? null : null);
  const canCreateNote = !cloud.enabled || cloud.isOwner;
  const createModalOpen = isCreateModalOpen && canCreateNote;
  const modalOpen = Boolean(selectedCard) || createModalOpen;
  const closeModal = useCallback(() => {
    setSelectedCardId(null);
    setIsCreateModalOpen(false);
  }, []);
  useEffect(closeModal, [cloud.userId, closeModal]);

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

  async function saveNote(card: KnowledgeCard, isNew: boolean, status?: NoteVisibility) {
    if (!cloud.enabled || (!isNew && !cloud.records.has(card.id))) {
      handleSaveCard(card, isNew);
      return;
    }
    await cloud.save(card, status ?? selectedNote?.status ?? 'draft', isNew);
    if (isNew) {
      setIsCreateModalOpen(false);
      setSelectedCardId(card.id);
    }
  }

  async function deleteNote(id: string) {
    if (cloud.records.has(id)) {
      await cloud.remove(id);
    } else {
      handleDeleteCard(id);
    }
  }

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
      if (selectedCard || isCreateModalOpen || document.querySelector('dialog[open]')) return;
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

  return (
    <div className="site-shell">
      <FloatingDock
        onExportData={handleExportData}
        onImportData={handleImportData}
        onResetSpace={handleResetSpace}
        onOpenSearch={jumpToSearch}
        onManageNotes={cloud.enabled ? () => setAdminOpen(true) : undefined}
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
        <CraftView reduceMotion={reduceMotion} />
        <NotesView
          cards={archivedNotes}
          drafts={drafts}
          loading={cloud.loading}
          loadError={cloud.error}
          onRetry={cloud.retry}
          readIds={readIds}
          modalOpen={modalOpen}
          reduceMotion={reduceMotion}
          focusSearch={focusSearch}
          onSearchFocused={acknowledgeSearchFocus}
          searchQuery={searchQuery}
          onChangeSearch={setSearchQuery}
          onSelectCard={handleSelectCard}
          onCreateNote={canCreateNote ? openCreateNote : undefined}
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
              还在做，也还在写。想聊聊项目或一起做点什么，GitHub 上见。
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

      {adminOpen && <NotesAdminDialog cloud={cloud} localSnapshot={persisted} onClose={() => setAdminOpen(false)} />}

      {modalOpen && (
        <Suspense
          fallback={
            <p role="status" className="site-loading-toast">
              正在载入笔记…
            </p>
          }
        >
          <CardDetailModal
            key={selectedCard?.id ?? 'create-note'}
            card={selectedCard}
            isCreateMode={createModalOpen}
            canEdit={!selectedNote || cloud.isOwner}
            cloudNote={Boolean(selectedNote || (createModalOpen && cloud.enabled))}
            visibility={selectedNote?.status}
            allCards={selectedNote?.status === 'draft' ? ownerCardsById : cardsById}
            isRecommended={Boolean(selectedCard?.pinnedRecommend)}
            onClose={closeModal}
            onSaveCard={saveNote}
            onDeleteCard={deleteNote}
            onTogglePinRecommend={(card) => saveNote({ ...card, pinnedRecommend: !card.pinnedRecommend }, false)}
            onJumpToCard={handleSelectCard}
          />
        </Suspense>
      )}
    </div>
  );
};
