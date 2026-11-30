import React, {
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
import { StudioFooter, StudioNavigation } from './components/StudioNavigation';
import { CustomCursor, EntryExperience, useOopsScrollRuntime } from './components/EntryAndRuntime';
import type { OopsStageController } from './components/oopsStage';
import { DEFAULT_PERSISTED, STORAGE_KEY, loadSpaceState, parseSpaceSnapshot } from './lib/spaceStorage';
import { localDateKey } from './lib/localDate';
import { BUILT_IN_CARDS, BUILT_IN_IDS, isLegacyTravelNote, isLocalLifeCard } from './lib/noteMigration';
import { useCloudNotes } from './lib/useCloudNotes';
import type { NoteVisibility } from './lib/cloudNotes';
import { NotesAdminDialog } from './components/NotesAdminDialog';
import { CraftView } from './components/CraftView';
import { MinimalMotionLab } from './components/MinimalMotionLab';
import { AboutPage, ContactPage, NextStudioPage } from './components/StudioPages';
import { readStudioLocation, studioHref, STUDIO_PAGE_LABELS, type StudioPage } from './lib/studioLocation';

const CardDetailModal = lazy(() =>
  import('./components/CardDetailModal').then(({ CardDetailModal }) => ({
    default: CardDetailModal,
  })),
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

type ModeWipe = { target: StudioMode; phase: 'cover' | 'hold' | 'reveal' };

type PageMotion = { target: StudioPage; hash: string; phase: 'out' | 'in' };

function writeStudioLocation(page: StudioPage, mode: StudioMode, hash = '') {
  const href = studioHref(page, mode, hash);
  if (href !== window.location.pathname + window.location.search + window.location.hash) {
    window.history.pushState(null, '', href);
  }
}

function readSectionPosition() {
  const line = Math.min(window.innerHeight * 0.35, 240);
  for (const element of document.querySelectorAll<HTMLElement>('main > section[id], main > footer[id]')) {
    const rect = element.getBoundingClientRect();
    if (rect.top <= line && rect.bottom > line) {
      return { id: element.id, fraction: Math.max(0, -rect.top / rect.height) };
    }
  }
  return null;
}

function atHero() {
  const hero = document.querySelector<HTMLElement>('[data-hero]');
  return Boolean(hero && hero.getBoundingClientRect().top >= -hero.offsetHeight * 0.14);
}

export const App: React.FC = () => {
  const [mode, setMode] = useState(() => readStudioLocation().mode);
  const [page, setPage] = useState(() => readStudioLocation().page);
  const [pageMotion, setPageMotion] = useState<PageMotion | null>(null);
  const [switchLoading, setSwitchLoading] = useState(false);
  const [entryOpen, setEntryOpen] = useState(() =>
    readStudioLocation().mode === 'play' && readStudioLocation().page === 'home'
      && ['', '#home'].includes(window.location.hash),
  );
  const [modeWipe, setModeWipe] = useState<ModeWipe | null>(null);
  const transitionPosition = useRef<ReturnType<typeof readSectionPosition>>(null);
  const introPending = useRef(true);
  const entryLocked = entryOpen || switchLoading || modeWipe !== null || pageMotion !== null;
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

  // Oops 3D Stage & Scroll Duality state
  const stageRef = useRef<OopsStageController | null>(null);
  const [stageReady, setStageReady] = useState(false);
  const [stageUnavailable, setStageUnavailable] = useState(false);
  const [gravity, setGravity] = useState(true);
  const [accidents, setAccidents] = useState(0);
  const [dualityProgress, setDualityProgress] = useState(0);
  const [requestedProjectId, setRequestedProjectId] = useState<string | null>(null);

  const showToast = useCallback((msg: string) => {
    window.clearTimeout(toastTimerRef.current);
    setModeToast(msg);
    toastTimerRef.current = window.setTimeout(() => {
      setModeToast('');
    }, 2200);
  }, []);

  const completeEntry = (chosen?: StudioMode) => {
    if (chosen) {
      window.scrollTo({ top: 0, behavior: 'instant' });
      writeStudioLocation(page, chosen, window.location.hash);
      introPending.current = chosen === 'play';
      setMode(chosen);
    }
    setEntryOpen(false);
  };

  const changeMode = useCallback((next: StudioMode) => {
    if (entryLocked || next === mode) return;
    transitionPosition.current = readSectionPosition();
    setModeWipe({ target: next, phase: 'cover' });
  }, [entryLocked, mode]);

  function advanceModeWipe() {
    if (modeWipe?.phase === 'cover') {
      writeStudioLocation(page, modeWipe.target, window.location.hash);
      if (modeWipe.target === 'play' && !reduceMotion) setSwitchLoading(true);
      introPending.current = modeWipe.target === 'play';
      setMode(modeWipe.target);
      setModeWipe({ ...modeWipe, phase: 'hold' });
    } else if (modeWipe?.phase === 'reveal') {
      setModeWipe(null);
    }
  }

  useLayoutEffect(() => {
    document.documentElement.classList.toggle('entry-locked', entryLocked);
    return () => document.documentElement.classList.remove('entry-locked');
  }, [entryLocked]);

  useLayoutEffect(() => {
    if (modeWipe?.phase !== 'hold') return;
    const position = transitionPosition.current;
    transitionPosition.current = null;
    const section = position && document.getElementById(position.id);
    if (section && position) {
      const rect = section.getBoundingClientRect();
      window.scrollTo({ top: window.scrollY + rect.top + rect.height * position.fraction, behavior: 'instant' });
    }
  }, [modeWipe]);

  useEffect(() => {
    if (modeWipe?.phase !== 'hold') return;
    const ready = switchLoading || mode === 'quiet' || reduceMotion || stageReady || stageUnavailable;
    const timer = window.setTimeout(() => {
      setModeWipe({ ...modeWipe, phase: 'reveal' });
    }, ready ? 30 : 2400);
    return () => window.clearTimeout(timer);
  }, [mode, modeWipe, reduceMotion, stageReady, stageUnavailable, switchLoading]);

  useEffect(() => {
    if (entryLocked || mode !== 'play' || !stageReady || !introPending.current) return;
    introPending.current = false;
    if (atHero()) stageRef.current?.playHeroIntro();
  }, [entryLocked, mode, stageReady]);

  const navigate = useCallback((target: StudioPage, hash = '') => {
    if (entryLocked) return;
    if (target === page) {
      writeStudioLocation(target, mode, hash);
      if (hash) document.getElementById(hash.slice(1))?.scrollIntoView();
      else {
        if (target === 'home' && mode === 'play' && atHero()) stageRef.current?.playHeroIntro();
        window.scrollTo({ top: 0, behavior: reduceMotion ? 'instant' : 'smooth' });
      }
      return;
    }
    setPageMotion({ target, hash, phase: 'out' });
  }, [entryLocked, mode, page, reduceMotion]);

  useLayoutEffect(() => {
    if (!pageMotion) return;
    const { target, hash, phase } = pageMotion;
    if (phase === 'in') {
      if (hash) document.getElementById(hash.slice(1))?.scrollIntoView({ behavior: 'instant' });
      else window.scrollTo({ top: 0, behavior: 'instant' });
    }
    const timer = window.setTimeout(() => {
      if (phase === 'out') {
        writeStudioLocation(target, mode, hash);
        introPending.current = target === 'home' && mode === 'play';
        setPage(target);
        setPageMotion({ target, hash, phase: 'in' });
      } else {
        setPageMotion(null);
        document.getElementById('main')?.focus({ preventScroll: true });
      }
    }, reduceMotion ? 80 : phase === 'out' ? 630 : 870);
    return () => window.clearTimeout(timer);
  }, [mode, pageMotion, reduceMotion]);

  useEffect(() => {
    function followHistory() {
      const destination = readStudioLocation();
      if (destination.mode === mode && destination.page === page) return;
      introPending.current = destination.mode === 'play' && destination.page === 'home';
      setModeWipe(null);
      setPageMotion(null);
      setEntryOpen(false);
      setSwitchLoading(false);
      setPage(destination.page);
      setMode(destination.mode);
    }
    window.addEventListener('popstate', followHistory);
    return () => window.removeEventListener('popstate', followHistory);
  }, [mode, page]);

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
    dualityProgress,
    page,
  });

  useEffect(() => {
    function followLegacyLink() {
      const link = readLegacyLink();
      if (link?.section === 'work') {
        const targetId = resolveProjectAnchor(`project-${link.id}`).replace(/^project-/, '');
        setRequestedProjectId(targetId);
        document.getElementById('work')?.scrollIntoView();
      } else {
        const anchor = window.location.hash.slice(1);
        const target = resolveProjectAnchor(anchor);
        if (target.startsWith('project-')) {
          setRequestedProjectId(target.replace(/^project-/, ''));
          document.getElementById('work')?.scrollIntoView();
        } else if (anchor !== target) {
          document.getElementById(target)?.scrollIntoView();
        }
      }
    }
    const initialScroll = requestAnimationFrame(() => {
      if (readLegacyLink()) {
        followLegacyLink();
        return;
      }
      const rawHash = window.location.hash.slice(1);
      if (!rawHash) return;
      const target = resolveProjectAnchor(rawHash);
      if (target.startsWith('project-')) {
        setRequestedProjectId(target.replace(/^project-/, ''));
        document.getElementById('work')?.scrollIntoView({ behavior: 'instant' });
      } else {
        document.getElementById(target)?.scrollIntoView({ behavior: 'instant' });
      }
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
    if (page === 'home') document.getElementById('notes')?.scrollIntoView();
    else navigate('home', '#notes');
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

  return (
    <div className="studio-shell" data-mode={mode} data-page={page}>
      {entryOpen && (
        <EntryExperience
          chooseMode
          reducedMotion={reduceMotion}
          scenePrepared={stageReady || stageUnavailable || reduceMotion || mode === 'quiet'}
          onComplete={completeEntry}
        />
      )}
      {switchLoading && (
        <EntryExperience
          chooseMode={false}
          reducedMotion={reduceMotion}
          scenePrepared={page !== 'home' || stageReady || stageUnavailable || reduceMotion}
          onComplete={() => setSwitchLoading(false)}
        />
      )}
      {pageMotion && (
        <div className="page-dive" data-phase={pageMotion.phase} aria-hidden="true">
          <span><b>{pageMotion.target === 'home' ? '↑' : '↓'}</b>{STUDIO_PAGE_LABELS[pageMotion.target]}</span>
        </div>
      )}
      {modeWipe && (
        <div
          className="mode-wipe"
          data-mode={modeWipe.target}
          data-phase={modeWipe.phase}
          aria-hidden="true"
          onAnimationEnd={advanceModeWipe}
        >
          <span>{modeWipe.target === 'quiet' ? 'Minimal' : <>Chaotic<b>!</b></>}</span>
        </div>
      )}
      <CustomCursor disabled={reduceMotion || modalOpen || adminOpen || (mode === 'quiet' && !entryOpen)} />

      <div className="studio-content" inert={entryLocked || undefined}>
        <OopsWebGLCanvas
          active={page === 'home' && mode === 'play' && !reduceMotion}
          gravity={gravity}
          dualityProgress={dualityProgress}
          stageRef={stageRef}
          onAccident={handleAccident}
          onReadyChange={handleStageReadyChange}
        />

        <StudioNavigation mode={mode} page={page} onMode={changeMode} onNavigate={navigate} />

        <div className={`toast ${modeToast ? 'is-on' : ''}`} role="status" aria-live="polite">
          {modeToast}
        </div>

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

        <main id="main" tabIndex={-1} data-dive={pageMotion?.phase}>
          {page === 'home' ? (
            <>
              <StudioHome
                mode={mode}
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
                mode={mode}
                reducedMotion={reduceMotion}
                stageReady={stageReady}
                progress={dualityProgress}
                onProgress={setDualityProgress}
                onMode={changeMode}
              />

              <CraftView
                mode={mode}
                reduceMotion={reduceMotion}
                requestedProjectId={requestedProjectId}
                onClearRequestedProject={clearRequestedProject}
              />

              {mode === 'quiet' && <MinimalMotionLab reducedMotion={reduceMotion} />}

              <CapabilitiesSection onOpenProject={(id) => setRequestedProjectId(id)} />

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

              <StatementSection />

              <StudioFooter
                accidents={accidents}
                mode={mode}
                onRandomNote={handleRandomNote}
                onContact={() => navigate('contact')}
                onExport={handleExportData}
                onImport={handleImportData}
                onReset={handleResetSpace}
                onManage={cloud.enabled ? () => setAdminOpen(true) : undefined}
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
              {page === 'about' && <AboutPage mode={mode} reducedMotion={reduceMotion} />}
              {page === 'contact' && <ContactPage mode={mode} reducedMotion={reduceMotion} />}
              <NextStudioPage
                key={page}
                page={page}
                mode={mode}
                automatic={!reduceMotion && !entryLocked && mode === 'play'}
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
