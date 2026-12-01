import React, {
  type CSSProperties,
  useState,
  useEffect,
  useLayoutEffect,
  useCallback,
  useMemo,
  useRef,
  useSyncExternalStore,
  lazy,
  Suspense,
} from 'react';
import type { KnowledgeCard, SpaceCard } from './types/space';
import { MinimalHome } from './components/MinimalHome';
import { NotesDeck } from './components/NotesDeck';
import { NotesPreview } from './components/NotesPreview';
import { NotesView } from './components/NotesView';
import { resolveProjectAnchor } from './data/projects';
import {
  CapabilitiesSection,
  DualitySection,
  ManifestoSection,
  OopsWebGLCanvas,
  StatementSection,
  StudioHome,
  type StudioMode,
} from './components/StudioHome';
import { isStudioLinkClick, StudioFooter, StudioNavigation } from './components/StudioNavigation';
import { CustomCursor, EntryExperience, useOopsScrollRuntime, useStudioScroll } from './components/EntryAndRuntime';
import type { OopsStageController } from './components/oopsStage';
import { DEFAULT_PERSISTED, STORAGE_KEY, loadSpaceState, parseSpaceSnapshot } from './lib/spaceStorage';
import { localDateKey } from './lib/localDate';
import { BUILT_IN_CARDS, BUILT_IN_IDS, isLegacyTravelNote, isLocalLifeCard } from './lib/noteMigration';
import { useCloudNotes } from './lib/useCloudNotes';
import type { NoteVisibility } from './lib/cloudNotes';
import { NotesAdminDialog } from './components/NotesAdminDialog';
import { CraftView } from './components/CraftView';
import { NextStudioPage } from './components/StudioPages';
import {
  normalizeStudioLocation,
  readLegacyLink,
  readStudioLocation,
  studioHref,
  STUDIO_PAGE_LABELS,
  type StudioPage,
} from './lib/studioLocation';

const CardDetailModal = lazy(() =>
  import('./components/CardDetailModal').then(({ CardDetailModal }) => ({
    default: CardDetailModal,
  })),
);

const CoverCapture = import.meta.env.DEV ? lazy(() => import('./components/CoverCapture')) : null;

const motionPreference = window.matchMedia('(prefers-reduced-motion: reduce)');
function subscribeToMotionPreference(onChange: () => void) {
  motionPreference.addEventListener('change', onChange);
  return () => motionPreference.removeEventListener('change', onChange);
}
function prefersReducedMotion() {
  return motionPreference.matches;
}

const PAGE_ORDER: StudioPage[] = ['home', 'work', 'notes'];

type PageMotion = {
  target: StudioPage;
  hash: string;
  direction: 1 | -1;
  origin: number;
  phase: 'out' | 'in';
  push: boolean;
};

function writeStudioLocation(page: StudioPage, mode: StudioMode, hash = '') {
  const href = studioHref(page, mode, hash);
  if (href !== window.location.pathname + window.location.search + window.location.hash) {
    window.history.pushState(null, '', href);
  }
}

function atHero() {
  const hero = document.querySelector<HTMLElement>('[data-hero]');
  return Boolean(hero && hero.getBoundingClientRect().top >= -hero.offsetHeight * 0.14);
}

export const App: React.FC = () => {
  if (import.meta.env.DEV && CoverCapture && new URLSearchParams(window.location.search).get('capture') === 'covers') {
    return <Suspense fallback={null}><CoverCapture /></Suspense>;
  }
  return <StudioApp />;
};

const StudioApp: React.FC = () => {
  const [mode, setMode] = useState(() => readStudioLocation().mode);
  const [page, setPage] = useState(() => readStudioLocation().page);
  const [pageMotion, setPageMotion] = useState<PageMotion | null>(null);
  const [entryOpen, setEntryOpen] = useState(() =>
    readStudioLocation().mode === 'play' && readStudioLocation().page === 'home'
      && ['', '#home'].includes(window.location.hash),
  );
  const [modeWipe, setModeWipe] = useState<StudioMode | null>(null);
  const modeWipeRef = useRef<HTMLDivElement>(null);
  const introPending = useRef(true);
  const needsMainFocus = useRef(false);
  const pendingAnnouncement = useRef(false);
  const [modeAnnouncement, setModeAnnouncement] = useState('');
  const entryLocked = entryOpen || modeWipe !== null || pageMotion !== null;
  const [initialSpace] = useState(loadSpaceState);
  const [persisted, setPersisted] = useState(initialSpace.state);
  const lastSaved = useRef(initialSpace.state);
  const [storageError, setStorageError] = useState(initialSpace.error);
  const [backupMessage, setBackupMessage] = useState('');
  const [modeToast, setModeToast] = useState('');
  const toastTimerRef = useRef(0);

  const reduceMotion = useSyncExternalStore(subscribeToMotionPreference, prefersReducedMotion);
  const cloud = useCloudNotes();
  const [adminOpen, setAdminOpen] = useState(false);
  const scrollTo = useStudioScroll(mode, reduceMotion, entryLocked || adminOpen);

  // Oops 3D Stage & Scroll Duality state
  const stageActive = page === 'home' && mode === 'play' && !reduceMotion;
  const stageRef = useRef<OopsStageController | null>(null);
  const [stageReady, setStageReady] = useState(false);
  const [stageUnavailable, setStageUnavailable] = useState(false);
  const [gravity, setGravity] = useState(true);
  const [accidents, setAccidents] = useState(0);
  const dualityProgress = useRef(0);
  const setDualityProgress = useCallback((progress: number) => {
    dualityProgress.current = progress;
    stageRef.current?.setDualityProgress(progress);
  }, []);
  const [requestedProjectId, setRequestedProjectId] = useState<string | null>(null);

  const showToast = useCallback((msg: string) => {
    window.clearTimeout(toastTimerRef.current);
    setModeToast(msg);
    toastTimerRef.current = window.setTimeout(() => {
      setModeToast('');
    }, 2600);
  }, []);

  useEffect(() => () => window.clearTimeout(toastTimerRef.current), []);

  const completeEntry = (chosen?: StudioMode) => {
    needsMainFocus.current = true;
    if (chosen) {
      pendingAnnouncement.current = true;
      scrollTo(0, true);
      writeStudioLocation(page, chosen, window.location.hash);
      introPending.current = chosen === 'play';
      setMode(chosen);
    }
    setEntryOpen(false);
  };

  const applyMode = useCallback((next: StudioMode) => {
    writeStudioLocation(page, next);
    introPending.current = false;
    if (page === 'home' && next === 'play') setGravity(true);
    setDualityProgress(0);
    scrollTo(0, true);
    needsMainFocus.current = true;
    pendingAnnouncement.current = true;
    setMode(next);
  }, [page, scrollTo, setDualityProgress]);

  const changeMode = useCallback((next: StudioMode) => {
    if (entryLocked || next === mode) return;
    if (reduceMotion) applyMode(next);
    else setModeWipe(next);
  }, [applyMode, entryLocked, mode, reduceMotion]);

  useLayoutEffect(() => {
    document.documentElement.classList.toggle('entry-locked', entryLocked);
    return () => document.documentElement.classList.remove('entry-locked');
  }, [entryLocked]);

  useEffect(() => {
    if (!modeWipe || modeWipe === mode) return;
    if (reduceMotion) {
      applyMode(modeWipe);
      return;
    }
    const wipe = modeWipeRef.current;
    const frame = requestAnimationFrame(() => wipe?.classList.add('is-in'));
    const timer = window.setTimeout(() => applyMode(modeWipe), 650);
    return () => {
      cancelAnimationFrame(frame);
      window.clearTimeout(timer);
    };
  }, [applyMode, mode, modeWipe, reduceMotion]);

  useEffect(() => {
    if (!modeWipe || modeWipe !== mode) return;
    if (!stageActive || stageReady || stageUnavailable) {
      setModeWipe(null);
      return;
    }
    // Like the entry loader, release to the static hero if the scene stalls.
    const timer = window.setTimeout(() => setModeWipe(null), 5000);
    return () => window.clearTimeout(timer);
  }, [mode, modeWipe, stageActive, stageReady, stageUnavailable]);

  useLayoutEffect(() => {
    if (entryLocked || !needsMainFocus.current) return;
    needsMainFocus.current = false;
    document.getElementById('main')?.focus({ preventScroll: true });
    if (pendingAnnouncement.current) {
      pendingAnnouncement.current = false;
      setModeAnnouncement(`已切换到 ${mode === 'quiet' ? 'Minimal' : 'Chaotic'} 模式`);
    }
  }, [entryLocked, mode]);

  useEffect(() => {
    if (entryOpen || modeWipe || pageMotion?.phase === 'out' || mode !== 'play' || !stageReady || !introPending.current) return;
    introPending.current = false;
    if (atHero()) stageRef.current?.playHeroIntro(true);
  }, [entryOpen, mode, modeWipe, pageMotion, stageReady]);

  const startPageMotion = useCallback((target: StudioPage, hash: string, push: boolean) => {
    const direction = PAGE_ORDER.indexOf(target) >= PAGE_ORDER.indexOf(page) ? 1 : -1;
    setPageMotion({
      target, hash, push, direction,
      origin: window.scrollY + window.innerHeight / 2,
      phase: 'out',
    });
  }, [page]);

  const navigate = useCallback((target: StudioPage, hash = '') => {
    if (entryLocked) return;
    if (target !== page) {
      startPageMotion(target, hash, true);
      return;
    }
    writeStudioLocation(target, mode, hash);
    if (hash) {
      const anchor = document.getElementById(hash.slice(1));
      if (anchor) {
        scrollTo(anchor);
        anchor.tabIndex = -1;
        anchor.focus({ preventScroll: true });
      }
    } else {
      if (target === 'home' && mode === 'play' && atHero()) stageRef.current?.playHeroIntro();
      scrollTo(0);
    }
  }, [entryLocked, mode, page, scrollTo, startPageMotion]);

  useLayoutEffect(() => {
    if (pageMotion?.phase !== 'in') return;
    const main = document.getElementById('main');
    const anchor = pageMotion.hash && document.getElementById(pageMotion.hash.slice(1));
    // Measure the destination before the incoming tilt changes its bounding box.
    if (main && anchor) main.style.animation = 'none';
    scrollTo(anchor || 0, true);
    if (main && anchor) main.style.removeProperty('animation');
  }, [pageMotion, scrollTo]);

  function advancePage() {
    if (!pageMotion) return;
    if (pageMotion.phase === 'out') {
      const { target, hash, push } = pageMotion;
      if (push) writeStudioLocation(target, mode, hash);
      introPending.current = target === 'home' && mode === 'play';
      setDualityProgress(0);
      setPage(target);
      setPageMotion({ ...pageMotion, phase: 'in' });
    } else {
      needsMainFocus.current = true;
      setPageMotion(null);
    }
  }

  useEffect(() => {
    function followHistory() {
      normalizeStudioLocation();
      const destination = readStudioLocation();
      if (destination.mode === mode && destination.page === page) {
        setPageMotion(null);
        setModeWipe(null);
        if (page === 'home' && window.location.hash === '#contact') {
          const contact = document.getElementById('contact');
          if (contact) scrollTo(contact, true);
        }
        return;
      }
      setModeWipe(null);
      setEntryOpen(false);
      if (destination.mode === mode) {
        startPageMotion(destination.page, window.location.hash, false);
        return;
      }
      introPending.current = destination.mode === 'play' && destination.page === 'home';
      setPageMotion(null);
      setDualityProgress(0);
      setModeAnnouncement(`已切换到 ${destination.mode === 'quiet' ? 'Minimal' : 'Chaotic'} 模式`);
      setPage(destination.page);
      setMode(destination.mode);
    }
    window.addEventListener('popstate', followHistory);
    return () => window.removeEventListener('popstate', followHistory);
  }, [mode, page, scrollTo, setDualityProgress, startPageMotion]);

  useEffect(() => {
    if (mode !== 'play' || entryLocked || reduceMotion) return;
    let sequence = '';
    function keydown(event: KeyboardEvent) {
      if ((event.target as HTMLElement | null)?.closest('input, textarea, select, [contenteditable]')) return;
      sequence = (sequence + event.key.toLowerCase()).slice(-4);
      if (sequence === 'oops') {
        stageRef.current?.celebrate();
        showToast('发现了一个隐藏的意外。');
      }
    }
    window.addEventListener('keydown', keydown);
    return () => window.removeEventListener('keydown', keydown);
  }, [entryLocked, mode, reduceMotion, showToast]);

  useOopsScrollRuntime({
    mode,
    reducedMotion: reduceMotion,
    page,
  });

  const [linkedNoteId, setLinkedNoteId] = useState<string | null>(null);
  useEffect(() => {
    function followLegacyLink(scrollToAnchor = false) {
      const link = readLegacyLink();
      setLinkedNoteId(link?.section === 'notes' ? link.id : null);
      if (link?.section === 'notes') return;
      const rawHash = window.location.hash.slice(1);
      const target = resolveProjectAnchor(link?.section === 'work' ? `project-${link.id}` : rawHash);
      if (target.startsWith('project-')) {
        setRequestedProjectId(target.replace(/^project-/, ''));
      }
      if (target.startsWith('project-') || (target && (scrollToAnchor || target !== rawHash))) {
        const anchor = document.getElementById(target.startsWith('project-') ? 'work' : target);
        if (anchor) scrollTo(anchor, true);
      }
    }

    const initialScroll = requestAnimationFrame(() => followLegacyLink(true));
    const onHashChange = () => followLegacyLink();
    window.addEventListener('hashchange', onHashChange);
    window.addEventListener('popstate', onHashChange);
    return () => {
      cancelAnimationFrame(initialScroll);
      window.removeEventListener('hashchange', onHashChange);
      window.removeEventListener('popstate', onHashChange);
    };
  }, [scrollTo]);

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
      if (
        (!cloud.enabled || isLocalLifeCard(customCard)) &&
        !deletedSet.has(id) &&
        (!cloud.enabled || !cloud.records.has(id))
      ) {
        mergedMap.set(id, customCard);
      }
    }
    const legacyWorkoutCards = new Set(persisted.workouts.map((workout) => `card-${workout.id}`));
    return Array.from(mergedMap.values()).filter(
      (card) => !isLegacyTravelNote(card) && !legacyWorkoutCards.has(card.id),
    );
  }, [cloud.enabled, cloud.records, persisted.customOrEditedCards, persisted.deletedCardIds, persisted.workouts]);

  const cardsById = useMemo(() => new Map(allCards.map((card) => [card.id, card])), [allCards]);
  const drafts = useMemo(
    () =>
      [...cloud.records.values()]
        .filter((note) => note.status === 'draft')
        .map((note) => note.card)
        .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)),
    [cloud.records],
  );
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
    [allCards],
  );
  const archivedNotes = useMemo(
    () =>
      [...recentNotes].sort(
        (a, b) =>
          Number(Boolean(b.pinnedRecommend)) - Number(Boolean(a.pinnedRecommend)) ||
          Number(Boolean(b.featuredSeed)) - Number(Boolean(a.featuredSeed)),
      ),
    [recentNotes],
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
          },
    );
  }, []);

  useEffect(() => {
    if (page !== 'notes' || entryLocked || !linkedNoteId) return;
    const card = ownerCardsById.get(linkedNoteId);
    if (card) {
      setLinkedNoteId(null);
      handleSelectCard(card);
    }
  }, [entryLocked, handleSelectCard, linkedNoteId, ownerCardsById, page]);

  const handleRandomNote = useCallback(() => {
    const editorial = archivedNotes.filter((card) => card.category !== 'life');
    const pool = editorial.length ? editorial : archivedNotes;
    if (pool.length) {
      handleSelectCard(pool[Math.floor(Math.random() * pool.length)]);
    }
  }, [archivedNotes, handleSelectCard]);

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
    [closeModal],
  );

  const handleResetSpace = useCallback(() => {
    setPersisted({ ...DEFAULT_PERSISTED });
    closeModal();
    setBackupMessage('空间已恢复初始数据。');
  }, [closeModal]);

  const jumpToSearch = useCallback(() => {
    if (page !== 'notes') navigate('notes', '#notes-index');
    setFocusSearch(true);
  }, [navigate, page]);

  useEffect(() => {
    const handleSearchShortcut = (event: KeyboardEvent) => {
      if (!(event.metaKey || event.ctrlKey) || event.key.toLowerCase() !== 'k') return;
      if (entryLocked || selectedCard || isCreateModalOpen || document.querySelector('dialog[open]')) return;
      event.preventDefault();
      jumpToSearch();
    };
    window.addEventListener('keydown', handleSearchShortcut);
    return () => window.removeEventListener('keydown', handleSearchShortcut);
  }, [entryLocked, selectedCard, isCreateModalOpen, jumpToSearch]);

  const acknowledgeSearchFocus = useCallback(() => setFocusSearch(false), []);
  const openCreateNote = () => {
    setSelectedCardId(null);
    setIsCreateModalOpen(true);
  };

  const handleAccident = useCallback(() => {
    setAccidents((c) => c + 1);
  }, []);

  const handleStageReadyChange = useCallback((ready: boolean, unavailable: boolean) => {
    setStageReady(ready);
    setStageUnavailable(unavailable);
    if (ready) setGravity(true);
  }, []);

  const clearRequestedProject = useCallback(() => setRequestedProjectId(null), []);
  const footerSettings = {
    onExport: handleExportData,
    onImport: handleImportData,
    onReset: handleResetSpace,
    onManage: cloud.enabled ? () => setAdminOpen(true) : undefined,
  };

  return (
    <div
      className="studio-shell"
      data-mode={mode}
      data-page={page}
      data-dive-phase={pageMotion?.phase}
      data-dive-style={mode === 'play' && !reduceMotion && !stageUnavailable ? 'full' : 'fade'}
      style={pageMotion ? { '--dive-direction': pageMotion.direction, '--dive-origin': `${pageMotion.origin}px` } as CSSProperties : undefined}
    >
      {entryOpen && (
        <EntryExperience
          chooseMode
          reducedMotion={reduceMotion}
          scenePrepared={stageReady || stageUnavailable || reduceMotion || mode === 'quiet'}
          onComplete={completeEntry}
        />
      )}
      <p className="sr-only" role="status">{modeAnnouncement}</p>
      {pageMotion && (
        <div className="page-dive" data-phase={pageMotion.phase} aria-hidden="true">
          <span><b>{pageMotion.direction > 0 ? '↓' : '↑'}</b>{STUDIO_PAGE_LABELS[pageMotion.target]}</span>
        </div>
      )}
      {modeWipe && (
        <div
          ref={modeWipeRef}
          className="mode-wipe"
          data-mode={modeWipe}
          aria-hidden="true"
        >
          <span>{modeWipe === 'quiet' ? 'Minimal' : <>Chaotic<b>!</b></>}</span>
        </div>
      )}
      <CustomCursor disabled={reduceMotion || modalOpen || adminOpen || (!entryOpen && (mode === 'quiet' || entryLocked))} />

      <div className="studio-content" inert={entryLocked || undefined}>
        <OopsWebGLCanvas
          active={stageActive}
          playIntroOnMount={modeWipe === 'play'}
          gravity={gravity}
          dualityProgress={dualityProgress}
          stageRef={stageRef}
          onAccident={handleAccident}
          onReadyChange={handleStageReadyChange}
        />

        <StudioNavigation mode={mode} page={page} onMode={changeMode} onNavigate={navigate} />

        {mode === 'play' && (
          <div className={`toast ${modeToast ? 'is-on' : ''}`} role="status" aria-live="polite">
            {modeToast}
          </div>
        )}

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

        <main key={page} id="main" tabIndex={-1} data-dive={pageMotion?.phase}
          onClick={(event) => {
            if (page !== 'home' || mode !== 'play' || !isStudioLinkClick(event) || !(event.target instanceof Element)
              || !event.target.closest('.reel__more')) return;
            event.preventDefault();
            navigate('notes');
          }}
          onAnimationEnd={(event) => {
            if (event.target !== event.currentTarget) return;
            if (pageMotion?.phase === 'out' && ['pageOutDone', 'pageOutFade'].includes(event.animationName)
              || pageMotion?.phase === 'in' && ['pageInDone', 'pageInFade'].includes(event.animationName)) advancePage();
          }}>
          {page === 'home' && mode === 'quiet' ? (
            <MinimalHome
              cards={recentNotes}
              loading={cloud.loading}
              loadError={cloud.error}
              reduceMotion={reduceMotion}
              requestedProjectId={requestedProjectId}
              onClearRequestedProject={clearRequestedProject}
              onNavigate={navigate}
              onSelectCard={handleSelectCard}
              onRandomNote={handleRandomNote}
              onChooseChaotic={() => changeMode('play')}
              settings={footerSettings}
            />
          ) : page === 'home' ? (
            <>
              <StudioHome
                reducedMotion={reduceMotion}
                stageReady={stageReady}
                stageUnavailable={stageUnavailable}
                gravity={gravity}
                accidents={accidents}
                onToggleGravity={() => setGravity((g) => !g)}
                onTidyUp={() => {
                  stageRef.current?.tidyUp();
                  showToast('Tidied up · 立体字母已整理归位');
                }}
                onDropPiece={() => stageRef.current?.addAccidentPiece()}
              />

              <ManifestoSection />

              <DualitySection
                reducedMotion={reduceMotion}
                stageReady={stageReady}
                onProgress={setDualityProgress}
              />

              <CraftView
                mode="play"
                reduceMotion={reduceMotion}
                requestedProjectId={requestedProjectId}
                onClearRequestedProject={clearRequestedProject}
              />

              <CapabilitiesSection onOpenProject={(id) => setRequestedProjectId(id)} />

              <NotesPreview
                cards={recentNotes}
                href={studioHref('notes', 'play')}
                loading={cloud.loading}
                loadError={cloud.error}
                onOpenNotes={() => navigate('notes')}
                onSelectCard={handleSelectCard}
              />

              <StatementSection />

              <StudioFooter
                accidents={accidents}
                onNavigate={navigate}
                onRandomNote={handleRandomNote}
                settings={footerSettings}
              />
            </>
          ) : (
            <>
              {page === 'work' && (
                <CraftView
                  mode={mode}
                  standalone
                  reduceMotion={reduceMotion}
                  requestedProjectId={requestedProjectId}
                  onClearRequestedProject={clearRequestedProject}
                />
              )}
              {page === 'notes' && (
                <>
                  {mode === 'play' && (
                    <NotesDeck
                      cards={archivedNotes}
                      interactive={!reduceMotion}
                      suspended={entryLocked || modalOpen || adminOpen}
                      loading={cloud.loading}
                      loadError={cloud.error}
                      onRetry={cloud.retry}
                      onScrollTo={scrollTo}
                      onSelectCard={handleSelectCard}
                    />
                  )}
                  <NotesView
                    minimal={mode === 'quiet'}
                    cards={recentNotes}
                    drafts={drafts}
                    loading={cloud.loading}
                    loadError={cloud.error}
                    onRetry={cloud.retry}
                    readIds={readIds}
                    modalOpen={modalOpen}
                    reduceMotion={reduceMotion}
                    focusSearch={focusSearch && !entryLocked}
                    onSearchFocused={acknowledgeSearchFocus}
                    onScrollToSearch={scrollTo}
                    searchQuery={searchQuery}
                    onChangeSearch={setSearchQuery}
                    onSelectCard={handleSelectCard}
                    onCreateNote={canCreateNote ? openCreateNote : undefined}
                  />
                </>
              )}
              <NextStudioPage
                key={page}
                page={page}
                mode={mode}
                automatic={!reduceMotion && !entryLocked && !modalOpen && !adminOpen && mode === 'play'}
                onNavigate={navigate}
              />
            </>
          )}
        </main>

        {adminOpen && (
          <NotesAdminDialog cloud={cloud} localSnapshot={persisted} onClose={() => setAdminOpen(false)} />
        )}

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
              onTogglePinRecommend={(card) =>
                saveNote({ ...card, pinnedRecommend: !card.pinnedRecommend }, false)
              }
              onJumpToCard={handleSelectCard}
            />
          </Suspense>
        )}
      </div>
    </div>
  );
};
