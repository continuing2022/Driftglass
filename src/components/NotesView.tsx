import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowUpRight,
  BookOpen,
  Compass,
  LayoutGrid,
  Link2,
  List,
  Pin,
  Plus,
  RotateCcw,
  Search,
  Shuffle,
  X,
} from 'lucide-react';
import type { CardCategory, SpaceCard } from '../types/space';
import { CATEGORY_META } from '../data/curatedData';
import { DriftCanvas } from './DriftCanvas';
import { ChapterOpener } from './ChapterOpener';

interface NotesViewProps {
  cards: SpaceCard[];
  drafts: SpaceCard[];
  loading: boolean;
  loadError: string;
  onRetry: () => void;
  readIds: Set<string>;
  reduceMotion: boolean;
  modalOpen: boolean;
  focusSearch: boolean;
  onSearchFocused: () => void;
  searchQuery: string;
  onChangeSearch: (query: string) => void;
  onSelectCard: (card: SpaceCard) => void;
  onCreateNote?: () => void;
}

const categories = Object.keys(CATEGORY_META) as CardCategory[];
const gridPageSize = 8;
const listPageSize = 10;

const FEATURED_ESSAY_IDS = ['cur-arch-1', 'cur-arch-3', 'cur-arch-2'];

export function NotesView({
  cards,
  drafts,
  loading,
  loadError,
  onRetry,
  readIds,
  reduceMotion,
  modalOpen,
  focusSearch,
  onSearchFocused,
  searchQuery,
  onChangeSearch,
  onSelectCard,
  onCreateNote,
}: NotesViewProps) {
  const searchRef = useRef<HTMLInputElement>(null);
  const [category, setCategory] = useState<CardCategory | 'all'>('all');
  const [mode, setMode] = useState<'grid' | 'list' | 'canvas'>('grid');
  const [limit, setLimit] = useState(gridPageSize);

  const recommendedIds = useMemo(
    () => new Set(cards.filter((card) => card.pinnedRecommend).map((card) => card.id)),
    [cards]
  );

  const categoryCounts = useMemo(() => {
    const counts: Record<string, number> = { all: cards.length };
    for (const item of categories) counts[item] = 0;
    for (const card of cards) {
      counts[card.category] = (counts[card.category] ?? 0) + 1;
    }
    return counts;
  }, [cards]);

  const linkCount = useMemo(
    () => cards.reduce((total, card) => total + card.relatedIds.length, 0),
    [cards]
  );

  const topTags = useMemo(() => {
    const counts = new Map<string, number>();
    for (const card of cards) {
      for (const tag of card.tags) counts.set(tag, (counts.get(tag) ?? 0) + 1);
    }
    return [...counts.entries()]
      .filter(([, count]) => count > 1)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 12);
  }, [cards]);

  const featuredEssays = useMemo(() => {
    const byId = new Map(cards.map((c) => [c.id, c]));
    const picked: SpaceCard[] = [];
    for (const card of cards) {
      if (card.pinnedRecommend && card.source === 'user' && card.category !== 'life' && picked.length < 3) {
        picked.push(card);
      }
    }
    for (const id of FEATURED_ESSAY_IDS) {
      const found = byId.get(id);
      if (found && !picked.some((p) => p.id === found.id) && picked.length < 3) {
        picked.push(found);
      }
    }
    for (const card of cards) {
      if (card.pinnedRecommend && card.category !== 'life' && !picked.some((p) => p.id === card.id) && picked.length < 3) {
        picked.push(card);
      }
    }
    for (const card of cards) {
      if (card.source === 'curated' && card.category !== 'life' && !picked.some((p) => p.id === card.id) && picked.length < 3) {
        picked.push(card);
      }
    }
    return picked.slice(0, 3);
  }, [cards]);

  useEffect(() => {
    if (!focusSearch) return;
    searchRef.current?.focus({ preventScroll: true });
    onSearchFocused();
  }, [focusSearch, onSearchFocused]);

  const results = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    return cards.filter(
      (card) =>
        (category === 'all' || card.category === category) &&
        (!query ||
          [card.title, card.summary, ...card.tags].some((value) =>
            value.toLowerCase().includes(query)
          ))
    );
  }, [cards, category, searchQuery]);

  const pageSize = mode === 'grid' ? gridPageSize : listPageSize;

  function updateSearch(value: string) {
    onChangeSearch(value);
    setLimit(pageSize);
  }

  function resetFilters() {
    onChangeSearch('');
    setCategory('all');
    setLimit(pageSize);
  }

  function switchMode(nextMode: 'grid' | 'list' | 'canvas') {
    setMode(nextMode);
    setLimit(nextMode === 'grid' ? gridPageSize : listPageSize);
  }

  function pickRandom() {
    const pool = cards.filter((card) => card.category !== 'life');
    const source = pool.length ? pool : cards;
    if (!source.length) return;
    onSelectCard(source[Math.floor(Math.random() * source.length)]);
  }

  const showFeaturedSpread =
    category === 'all' && !searchQuery.trim() && mode !== 'canvas' && featuredEssays.length > 0;

  return (
    <section id="notes" className="notes-archive" aria-labelledby="notes-title">
      <ChapterOpener
        num="02"
        kicker="ZINE INDEX & PINBOARD"
        titleId="notes-title"
        title="笔记"
        display={['NOTE TO', 'SELF.']}
        tone="periwinkle"
        lead="技术拆解、排障手记、待解之问与造物随想。支持杂志卡片翻阅、紧凑目录检索与双链画布漫游。"
        stats={[
          { value: cards.length, label: '篇条目' },
          { value: categories.filter((item) => categoryCounts[item]).length, label: '个专栏' },
          { value: linkCount, label: '条双链' },
        ]}
        actions={
          <>
            {onCreateNote && (
              <button type="button" className="poster-button poster-button-primary" onClick={onCreateNote}>
                <Plus size={17} aria-hidden="true" /> 新建笔记
              </button>
            )}
            <button
              type="button"
              className="poster-button"
              onClick={pickRandom}
              disabled={!cards.length}
            >
              <Shuffle size={16} aria-hidden="true" /> 随便翻一篇
            </button>
          </>
        }
      />

      <div className="page-width content-page">
        {drafts.length > 0 && (
          <section className="notes-drafts" aria-labelledby="notes-drafts-title">
            <h3 id="notes-drafts-title">私有草稿（{drafts.length}）</h3>
            <ul>
              {drafts.map((draft) => (
                <li key={draft.id}>
                  <button type="button" className="poster-button" onClick={() => onSelectCard(draft)}>{draft.title}</button>
                </li>
              ))}
            </ul>
          </section>
        )}
        {showFeaturedSpread && (
          <div className="notes-featured-spread" aria-label="主编精选长文">
            <div className="chapter-subhead">
              <span>FEATURED ESSAYS // 造物与架构特辑</span>
              <i />
              <span>EDITOR&apos;S PICKS</span>
            </div>

            <div className="notes-featured-grid">
              {featuredEssays.map((essay, idx) => (
                <button
                  key={essay.id}
                  type="button"
                  onClick={() => onSelectCard(essay)}
                  className="notes-essay-poster"
                  data-cat={essay.category}
                >
                  <span className="notes-essay-band">
                    <span className="notes-essay-issue">FEATURE 0{idx + 1}</span>
                    <span className="archive-cat-stamp" data-cat={essay.category}>
                      {CATEGORY_META[essay.category].shortLabel}
                    </span>
                  </span>

                  <span className="notes-essay-body">
                    <strong>{essay.title}</strong>
                    <span className="notes-essay-excerpt">{essay.summary}</span>
                    <span className="notes-essay-tags">
                      {essay.tags.slice(0, 3).map((tag) => (
                        <i key={tag}>#{tag}</i>
                      ))}
                    </span>
                  </span>

                  <span className="notes-essay-foot">
                    <span>
                      <BookOpen size={13} aria-hidden="true" /> 深度手记 · {essay.updatedAt.replaceAll('-', '.')}
                    </span>
                    <ArrowUpRight size={18} aria-hidden="true" />
                  </span>
                </button>
              ))}
            </div>
          </div>
        )}

        <div className="chapter-subhead">
          <span>ARCHIVE // 全部知识卡片与检索</span>
          <i />
          <div className="notes-mode" role="group" aria-label="笔记展示方式">
            <button
              type="button"
              aria-pressed={mode === 'grid'}
              onClick={() => switchMode('grid')}
            >
              <LayoutGrid size={15} aria-hidden="true" /> 卡片
            </button>
            <button
              type="button"
              aria-pressed={mode === 'list'}
              onClick={() => switchMode('list')}
            >
              <List size={16} aria-hidden="true" /> 目录
            </button>
            <button
              type="button"
              aria-pressed={mode === 'canvas'}
              onClick={() => switchMode('canvas')}
            >
              <Compass size={15} aria-hidden="true" /> 画布
            </button>
          </div>
        </div>

        <div className="archive-tools">
          <aside className="archive-filter" aria-label="笔记分类索引">
            <div className="archive-filter-label">INDEX // 专栏分类</div>
            <button
              type="button"
              aria-pressed={category === 'all'}
              onClick={() => {
                setCategory('all');
                setLimit(pageSize);
              }}
            >
              <span>全部笔记</span>
              <em>{categoryCounts.all}</em>
            </button>
            {categories.map((item) => (
              <button
                key={item}
                type="button"
                aria-pressed={category === item}
                onClick={() => {
                  setCategory(item);
                  setLimit(pageSize);
                }}
              >
                <span>{CATEGORY_META[item].shortLabel}</span>
                <em>{categoryCounts[item] ?? 0}</em>
              </button>
            ))}

            {topTags.length > 0 && (
              <div className="archive-tags" aria-label="常用标签">
                <div className="archive-filter-label">TAGS // 高频标签</div>
                <div className="archive-tags-list">
                  {topTags.map(([tag, count]) => (
                    <button
                      key={tag}
                      type="button"
                      aria-pressed={searchQuery.trim() === tag}
                      onClick={() => updateSearch(searchQuery.trim() === tag ? '' : tag)}
                    >
                      #{tag}
                      <small>{count}</small>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </aside>

          <div className="archive-main">
            <div className="archive-search-bar">
              <div className="archive-search" role="search">
                <Search size={19} aria-hidden="true" />
                <input
                  ref={searchRef}
                  type="search"
                  aria-label="搜索笔记"
                  placeholder="搜索标题、正文摘要或 #标签…"
                  value={searchQuery}
                  onChange={(event) => updateSearch(event.target.value)}
                />
                {searchQuery ? (
                  <button
                    className="icon-button"
                    type="button"
                    aria-label="清除搜索"
                    onClick={() => {
                      updateSearch('');
                      searchRef.current?.focus();
                    }}
                  >
                    <X size={16} />
                  </button>
                ) : (
                  <kbd className="archive-kbd" aria-hidden="true">⌘K</kbd>
                )}
              </div>
              <div className="archive-result-count" aria-live="polite">
                <span>
                  匹配 <strong>{results.length}</strong> 篇条目
                  {category !== 'all' ? ` · ${CATEGORY_META[category].label}` : ''}
                </span>
                {(category !== 'all' || searchQuery.trim()) && (
                  <button type="button" className="archive-reset-inline" onClick={resetFilters}>
                    <RotateCcw size={12} aria-hidden="true" /> 重置筛选
                  </button>
                )}
              </div>
            </div>

            {loading && <p role="status">正在加载云端笔记…</p>}
            {loadError && (
              <div className="archive-empty-box">
                <p role="alert">{loadError}</p>
                <button type="button" className="poster-button" onClick={onRetry}>重新加载</button>
              </div>
            )}
            {!loading && !loadError && results.length === 0 && (
              <div className="archive-empty-box">
                <p>{cards.length ? '没有找到匹配的笔记条目。' : '还没有公开笔记。'}</p>
                {cards.length > 0 && <button type="button" className="poster-button" onClick={resetFilters}>清除筛选条件</button>}
              </div>
            )}

            {mode === 'canvas' && results.length > 0 && (
              <DriftCanvas
                cards={results}
                readIds={readIds}
                recommendedIds={recommendedIds}
                reduceMotion={reduceMotion}
                suspended={modalOpen}
                onSelectCard={onSelectCard}
              />
            )}

            {mode === 'grid' && results.length > 0 && (
              <div className="archive-card-grid">
                {results.slice(0, limit).map((card, idx) => {
                  const isPinned = Boolean(card.pinnedRecommend);
                  const isRead = readIds.has(card.id);
                  return (
                    <button
                      type="button"
                      key={card.id}
                      onClick={() => onSelectCard(card)}
                      className="archive-zine-card"
                      data-pinned={isPinned || undefined}
                    >
                      <span className="archive-zine-card-top">
                        <span className="archive-note-index">
                          <span className="archive-note-num">
                            #{String(idx + 1).padStart(2, '0')}
                          </span>
                          <span className="archive-cat-stamp" data-cat={card.category}>
                            {CATEGORY_META[card.category].shortLabel}
                          </span>
                          {isPinned && (
                            <span className="archive-pin-badge">
                              <Pin size={10} aria-hidden="true" /> 置顶
                            </span>
                          )}
                        </span>
                        <time dateTime={card.updatedAt}>
                          {card.updatedAt.replaceAll('-', '.')}
                        </time>
                      </span>

                      <strong className="archive-zine-card-title">{card.title}</strong>
                      <span className="archive-zine-card-summary">{card.summary}</span>

                      <span className="archive-zine-card-foot">
                        <span className="archive-note-tags">
                          {card.tags.slice(0, 2).map((tag) => (
                            <i key={tag}>#{tag}</i>
                          ))}
                          {card.relatedIds.length > 0 && (
                            <i className="archive-link-chip">
                              <Link2 size={10} aria-hidden="true" /> {card.relatedIds.length} 双链
                            </i>
                          )}
                          {isRead && <span className="archive-read-badge">已读</span>}
                        </span>
                        <span className="archive-open-arrow" aria-hidden="true">
                          <ArrowUpRight size={16} />
                        </span>
                      </span>
                    </button>
                  );
                })}
              </div>
            )}

            {mode === 'list' && results.length > 0 && (
              <div className="archive-ledger">
                <div className="archive-ledger-head" aria-hidden="true">
                  <span>NO. / 分类</span>
                  <span>条目摘要与标签</span>
                  <span>更新日期</span>
                </div>

                {results.slice(0, limit).map((card, idx) => {
                  const isPinned = Boolean(card.pinnedRecommend);
                  const isFeatured = !isPinned && Boolean(card.featuredSeed);
                  const isRead = readIds.has(card.id);
                  return (
                    <button
                      type="button"
                      className="archive-note"
                      data-pinned={isPinned || undefined}
                      data-featured={isFeatured || undefined}
                      key={card.id}
                      onClick={() => onSelectCard(card)}
                    >
                      <span className="archive-note-index">
                        <span className="archive-note-num">
                          {String(idx + 1).padStart(2, '0')}
                        </span>
                        <span className="archive-cat-stamp" data-cat={card.category}>
                          {CATEGORY_META[card.category].shortLabel}
                        </span>
                      </span>

                      <span className="archive-note-text">
                        <strong>
                          <span className="archive-note-title-str">{card.title}</span>
                          {isPinned && (
                            <span className="archive-pin-badge">
                              <Pin size={11} aria-hidden="true" /> 置顶
                            </span>
                          )}
                          {isFeatured && (
                            <span className="archive-featured-badge">精选</span>
                          )}
                          {isRead && <span className="archive-read-badge">已读</span>}
                        </strong>
                        <span className="archive-note-summary">{card.summary}</span>
                        {card.tags.length > 0 && (
                          <span className="archive-note-tags">
                            {card.tags.slice(0, 3).map((tag) => (
                              <i key={tag}>#{tag}</i>
                            ))}
                            {card.relatedIds.length > 0 && (
                              <i className="archive-link-chip">
                                <Link2 size={10} aria-hidden="true" /> {card.relatedIds.length} 双链
                              </i>
                            )}
                          </span>
                        )}
                      </span>

                      <span className="archive-note-info">
                        <time dateTime={card.updatedAt}>
                          {card.updatedAt.replaceAll('-', '.')}
                        </time>
                        <span className="archive-open-arrow" aria-hidden="true">
                          <ArrowUpRight size={17} />
                        </span>
                      </span>
                    </button>
                  );
                })}
              </div>
            )}

            {mode !== 'canvas' && results.length > limit && (
              <button
                type="button"
                className="poster-button archive-more"
                onClick={() => setLimit((current) => current + pageSize)}
              >
                展开更多条目（剩余 {results.length - limit} 篇）
              </button>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
