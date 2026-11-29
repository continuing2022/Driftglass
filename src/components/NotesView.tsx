import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowUpRight, LayoutGrid, Link2, List, Pin, Plus, RotateCcw, Search, X } from 'lucide-react';
import type { CardCategory, SpaceCard } from '../types/space';
import { CATEGORY_META } from '../data/curatedData';
import { DriftCanvas } from './DriftCanvas';

interface NotesViewProps {
  cards: SpaceCard[];
  readIds: Set<string>;
  reduceMotion: boolean;
  modalOpen: boolean;
  focusSearch: boolean;
  onSearchFocused: () => void;
  searchQuery: string;
  onChangeSearch: (query: string) => void;
  onSelectCard: (card: SpaceCard) => void;
  onCreateNote: () => void;
}

const categories = Object.keys(CATEGORY_META) as CardCategory[];
const pageSize = 12;

export function NotesView({
  cards,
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
  const [limit, setLimit] = useState(pageSize);
  const [mode, setMode] = useState<'list' | 'canvas'>('list');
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

  function updateSearch(value: string) {
    onChangeSearch(value);
    setLimit(pageSize);
  }

  function resetFilters() {
    onChangeSearch('');
    setCategory('all');
    setLimit(pageSize);
  }

  return (
    <section id="notes" className="notes-archive" aria-labelledby="notes-title">
      <div className="page-width content-page">
        <header className="content-heading">
          <div>
            <div className="section-eyebrow">02 / ZINE INDEX &amp; PINBOARD</div>
            <h2 id="notes-title">笔记<span>.</span></h2>
            <p>技术拆解、排障手记、待解之问与造物随想。支持目录检索与双链画布漫游。</p>
          </div>
          <div className="notes-heading-actions">
            <div className="notes-mode" role="group" aria-label="笔记展示方式">
              <button
                type="button"
                aria-pressed={mode === 'list'}
                onClick={() => setMode('list')}
              >
                <List size={16} aria-hidden="true" /> 目录
              </button>
              <button
                type="button"
                aria-pressed={mode === 'canvas'}
                onClick={() => setMode('canvas')}
              >
                <LayoutGrid size={15} aria-hidden="true" /> 画布
              </button>
            </div>
            <button
              type="button"
              className="poster-button poster-button-primary"
              onClick={onCreateNote}
            >
              <Plus size={17} aria-hidden="true" /> 新建笔记
            </button>
          </div>
        </header>

        <div className="archive-tools">
          <aside className="archive-filter" aria-label="笔记分类索引">
            <div className="archive-filter-label">INDEX // 分类目录</div>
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
                  共 <strong>{results.length}</strong> 篇条目
                </span>
                {(category !== 'all' || searchQuery.trim()) && (
                  <button type="button" className="archive-reset-inline" onClick={resetFilters}>
                    <RotateCcw size={12} aria-hidden="true" /> 重置筛选
                  </button>
                )}
              </div>
            </div>

            {results.length === 0 && (
              <div className="archive-empty-box">
                <p>没有找到匹配的笔记条目。</p>
                <button type="button" className="poster-button" onClick={resetFilters}>
                  清除筛选条件
                </button>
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

            {mode === 'list' && results.length > limit && (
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
