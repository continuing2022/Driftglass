import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowUpRight, Compass, LayoutGrid, List, Pin, Plus, Search, Shuffle, X } from 'lucide-react';
import type { CardCategory, SpaceCard } from '../types/space';
import { CATEGORY_META } from '../data/curatedData';
import { DriftCanvas } from './DriftCanvas';

interface NotesViewProps {
  minimal: boolean;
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
  onScrollToSearch: (top: number) => void;
  searchQuery: string;
  onChangeSearch: (query: string) => void;
  onSelectCard: (card: SpaceCard) => void;
  onCreateNote?: () => void;
}

const categories = Object.keys(CATEGORY_META) as CardCategory[];
const pageSize = 6;
const views = [
  { id: 'list', label: '目录', icon: List },
  { id: 'grid', label: '卡片', icon: LayoutGrid },
  { id: 'canvas', label: '画布', icon: Compass },
] as const;
const featuredIds = ['cur-arch-1', 'cur-arch-3', 'cur-arch-2'];

export function NotesView({
  minimal,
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
  onScrollToSearch,
  searchQuery,
  onChangeSearch,
  onSelectCard,
  onCreateNote,
}: NotesViewProps) {
  const searchRef = useRef<HTMLInputElement>(null);
  const [category, setCategory] = useState<CardCategory | 'all'>('all');
  const [selectedView, setView] = useState<(typeof views)[number]['id']>('list');
  const view = minimal && selectedView === 'canvas' ? 'list' : selectedView;
  const Title = minimal ? 'h1' : 'h2';
  const [limit, setLimit] = useState(pageSize);
  const categorySet = useMemo(() => new Set(cards.map((card) => card.category)), [cards]);
  const pinned = useMemo(
    () => new Set(cards.filter((card) => card.pinnedRecommend).map((card) => card.id)),
    [cards],
  );
  const tags = useMemo(() => {
    const counts = new Map<string, number>();
    for (const card of cards) {
      for (const tag of card.tags) counts.set(tag, (counts.get(tag) ?? 0) + 1);
    }
    return [...counts.entries()]
      .filter(([, count]) => count > 1)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 8);
  }, [cards]);

  const featured = useMemo(() => {
    const editorialCards = cards.filter((card) => card.category !== 'life');
    const choices = [
      ...editorialCards.filter((card) => card.pinnedRecommend && card.source === 'user'),
      ...featuredIds.flatMap((id) => editorialCards.filter((card) => card.id === id)),
      ...editorialCards.filter((card) => card.pinnedRecommend || card.source === 'curated'),
    ];
    return [...new Map(choices.map((card) => [card.id, card])).values()].slice(0, 3);
  }, [cards]);

  useEffect(() => {
    if (!focusSearch) return;
    const search = searchRef.current;
    if (!search) return;
    const bounds = search.getBoundingClientRect();
    onScrollToSearch(window.scrollY + bounds.top - (window.innerHeight - bounds.height) / 2);
    search.focus({ preventScroll: true });
    onSearchFocused();
  }, [focusSearch, onScrollToSearch, onSearchFocused]);

  const query = searchQuery.trim().replace(/^#/, '').toLowerCase();
  const results = useMemo(
    () =>
      cards.filter(
        (card) =>
          (category === 'all' || card.category === category) &&
          (!query ||
            [card.title, card.summary, ...card.tags].some((value) =>
              value.toLowerCase().includes(query),
            )),
      ),
    [cards, category, query],
  );
  const filtered = category !== 'all' || Boolean(searchQuery.trim());

  function changeSearch(value: string) {
    onChangeSearch(value);
    setLimit(pageSize);
  }

  function changeCategory(value: CardCategory | 'all') {
    setCategory(value);
    setLimit(pageSize);
  }

  function pickRandom() {
    const editorial = cards.filter((card) => card.category !== 'life');
    const source = editorial.length ? editorial : cards;
    if (source.length) onSelectCard(source[Math.floor(Math.random() * source.length)]);
  }

  return (
    <section id="notes-index" className="notes-section tone-paper" data-tone="paper" aria-labelledby="notes-title">
      <div className="notes-inner">
        <div className="notes-head" data-reveal="">
          <div>
            <p className="label">手记索引</p>
            <Title id="notes-title" className="notes-title">
              全部手记，<em>按时间排好。</em>
            </Title>
          </div>
          <p>
            记录一次线上排障、一个架构取舍，
            <br />
            或一个暂时还没有标准答案的问题。
          </p>
        </div>

        {!minimal && !filtered && view !== 'canvas' && featured.length > 0 && (
          <div className="notes-featured">
            <p className="label label__dim">精选阅读 · Featured</p>
            <div className="notes-featured__grid">
              {featured.map((card, idx) => (
                <button
                  type="button"
                  className="featured-note"
                  key={card.id}
                  data-cursor="阅读"
                  onClick={() => onSelectCard(card)}
                  aria-haspopup="dialog"
                >
                  <span className="featured-note__top">
                    <b>{String(idx + 1).padStart(2, '0')}</b>
                    <span>{CATEGORY_META[card.category].label}</span>
                  </span>
                  <strong>{card.title}</strong>
                  <span className="featured-note__summary">{card.summary}</span>
                </button>
              ))}
            </div>
          </div>
        )}

        {drafts.length > 0 && (
          <details className="notes-drafts">
            <summary>私有草稿（{drafts.length}）</summary>
            <ul>
              {drafts.map((draft) => (
                <li key={draft.id}>
                  <button type="button" onClick={() => onSelectCard(draft)}>
                    {draft.title}
                  </button>
                </li>
              ))}
            </ul>
          </details>
        )}

        <div className="notes-toolbar">
          <div className="notes-search" role="search">
            <Search size={18} aria-hidden="true" />
            <input
              ref={searchRef}
              type="search"
              aria-label="搜索笔记"
              placeholder="搜索标题、摘要或标签（⌘K）"
              value={searchQuery}
              onChange={(event) => changeSearch(event.target.value)}
            />
            {searchQuery && (
              <button
                type="button"
                className="icon-button"
                aria-label="清除搜索"
                onClick={() => {
                  changeSearch('');
                  searchRef.current?.focus();
                }}
              >
                <X size={16} />
              </button>
            )}
          </div>

          <div className="notes-tools">
            <div className="notes-views" role="group" aria-label="笔记展示方式">
              {views.filter(({ id }) => !minimal || id !== 'canvas').map(({ id, label, icon: Icon }) => (
                <button
                  type="button"
                  key={id}
                  aria-pressed={view === id}
                  onClick={() => {
                    setView(id);
                    setLimit(pageSize);
                  }}
                >
                  <Icon size={15} aria-hidden="true" /> {label}
                </button>
              ))}
            </div>
            <button
              type="button"
              className="round-button"
              aria-label="随机阅读一篇"
              title="随机阅读一篇"
              disabled={!cards.length}
              onClick={pickRandom}
            >
              <Shuffle size={15} />
            </button>
            {onCreateNote && (
              <button type="button" className="chip chip--solid" onClick={onCreateNote}>
                <Plus size={15} aria-hidden="true" /> 新建笔记
              </button>
            )}
          </div>
        </div>

        <div className="notes-filters" aria-label="按分类筛选">
          <button
            type="button"
            className="chip"
            aria-pressed={category === 'all'}
            onClick={() => changeCategory('all')}
          >
            全部
          </button>
          {categories
            .filter((item) => categorySet.has(item))
            .map((item) => (
              <button
                type="button"
                className="chip"
                key={item}
                aria-pressed={category === item}
                onClick={() => changeCategory(item)}
              >
                {CATEGORY_META[item].shortLabel}
              </button>
            ))}
        </div>

        {!searchQuery && tags.length > 0 && (
          <div className="notes-tags" aria-label="常用标签">
            {tags.map(([tag]) => (
              <button
                type="button"
                key={tag}
                onClick={() => {
                  changeSearch(tag);
                  searchRef.current?.focus();
                }}
              >
                #{tag}
              </button>
            ))}
          </div>
        )}

        <div className="notes-results">
          <span role="status">{loading ? '正在加载云端笔记…' : `共 ${results.length} 篇手记`}</span>
          {filtered && (
            <button
              type="button"
              onClick={() => {
                changeSearch('');
                changeCategory('all');
              }}
            >
              清除筛选
            </button>
          )}
        </div>

        {loadError && (
          <div className="notes-status">
            <p role="alert">{loadError}</p>
            <button type="button" className="chip" onClick={onRetry}>
              重新加载
            </button>
          </div>
        )}

        {!loading && !loadError && !results.length && (
          <p className="notes-status">{cards.length ? '没有找到匹配的笔记。' : '还没有公开笔记。'}</p>
        )}

        {view === 'canvas' && results.length > 0 && (
          <DriftCanvas
            cards={results}
            readIds={readIds}
            recommendedIds={pinned}
            reduceMotion={reduceMotion}
            suspended={modalOpen}
            onSelectCard={onSelectCard}
          />
        )}

        {view !== 'canvas' && results.length > 0 && (
          <ul className="notes-list" data-view={view}>
            {results.slice(0, limit).map((card, idx) => (
              <li key={card.id}>
                <button
                  type="button"
                  className="note-row"
                  data-cursor="阅读"
                  aria-haspopup="dialog"
                  onClick={() => onSelectCard(card)}
                >
                  <span className="note-row-type">
                    {!minimal && <b>{String(idx + 1).padStart(2, '0')}</b>}
                    {CATEGORY_META[card.category].shortLabel}
                    {card.pinnedRecommend && <Pin size={13} aria-label="已置顶" />}
                  </span>
                  <span className="note-row-copy">
                    <strong>{card.title}</strong>
                    <span>{card.summary}</span>
                  </span>
                  <span className="note-row-date">
                    <time dateTime={card.updatedAt}>{card.updatedAt.slice(0, 10)}</time>
                    {readIds.has(card.id) && <small>已读</small>}
                  </span>
                  <ArrowUpRight size={19} aria-hidden="true" />
                </button>
              </li>
            ))}
          </ul>
        )}

        {view !== 'canvas' && results.length > limit && (
          <button
            className="btn btn--ghost notes-more"
            type="button"
            data-cursor="展开"
            onClick={() => setLimit((value) => value + pageSize)}
          >
            加载更多手记 <i>→</i>
          </button>
        )}
      </div>
    </section>
  );
}
