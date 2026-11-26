import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowUpRight, LayoutGrid, List, Pin, Plus, Search, X } from 'lucide-react';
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

export function NotesView({ cards, readIds, reduceMotion, modalOpen, focusSearch, onSearchFocused, searchQuery, onChangeSearch, onSelectCard, onCreateNote }: NotesViewProps) {
  const searchRef = useRef<HTMLInputElement>(null);
  const [category, setCategory] = useState<CardCategory | 'all'>('all');
  const [limit, setLimit] = useState(pageSize);
  const [mode, setMode] = useState<'list' | 'canvas'>('list');
  const recommendedIds = useMemo(() => new Set(cards.filter((card) => card.pinnedRecommend).map((card) => card.id)), [cards]);

  useEffect(() => {
    if (!focusSearch) return;
    searchRef.current?.focus({ preventScroll: true });
    onSearchFocused();
  }, [focusSearch, onSearchFocused]);

  const results = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    return cards.filter((card) =>
      (category === 'all' || card.category === category) &&
      (!query || [card.title, card.summary, ...card.tags].some((value) => value.toLowerCase().includes(query)))
    );
  }, [cards, category, searchQuery]);

  function updateSearch(value: string) {
    onChangeSearch(value);
    setLimit(pageSize);
  }

  return (
    <section id="notes" className="notes-archive" aria-labelledby="notes-title">
      <div className="page-width content-page">
        <header className="content-heading">
          <div><h2 id="notes-title">笔记<span>.</span></h2><p>技术笔记、排查记录和做项目时的想法。</p></div>
          <div className="notes-heading-actions">
            <div className="notes-mode" role="group" aria-label="笔记展示方式">
              <button type="button" aria-pressed={mode === 'list'} onClick={() => setMode('list')}><List size={17} aria-hidden="true" /> 列表</button>
              <button type="button" aria-pressed={mode === 'canvas'} onClick={() => setMode('canvas')}><LayoutGrid size={16} aria-hidden="true" /> 画布</button>
            </div>
            <button type="button" className="poster-button poster-button-primary" onClick={onCreateNote}><Plus size={17} aria-hidden="true" /> 新建笔记</button>
          </div>
        </header>
        <div className="archive-tools">
          <aside className="archive-filter" aria-label="笔记分类">
            <button type="button" aria-pressed={category === 'all'} onClick={() => { setCategory('all'); setLimit(pageSize); }}>全部</button>
            {categories.map((item) => (
              <button key={item} type="button" aria-pressed={category === item} onClick={() => { setCategory(item); setLimit(pageSize); }}>{CATEGORY_META[item].shortLabel}</button>
            ))}
          </aside>
          <div>
            <div className="archive-search" role="search">
              <Search size={20} aria-hidden="true" />
              <input ref={searchRef} type="search" aria-label="搜索笔记" placeholder="搜索笔记或标签" value={searchQuery} onChange={(event) => updateSearch(event.target.value)} />
              {searchQuery && <button className="icon-button" type="button" aria-label="清除搜索" onClick={() => { updateSearch(''); searchRef.current?.focus(); }}><X size={17} /></button>}
            </div>
            <div className="archive-result-count" aria-live="polite">{results.length} 篇笔记</div>
            {results.length === 0 && <p className="archive-empty">没有找到匹配的笔记。</p>}
            {mode === 'canvas' && results.length > 0 && (
              <DriftCanvas cards={results} readIds={readIds} recommendedIds={recommendedIds} reduceMotion={reduceMotion}
                suspended={modalOpen} onSelectCard={onSelectCard} />
            )}
            {mode === 'list' && results.slice(0, limit).map((card) => (
              <button type="button" className="archive-note" key={card.id} onClick={() => onSelectCard(card)}>
                <span className="archive-note-text">
                  <strong>{card.title}{card.pinnedRecommend && <Pin size={14} aria-label="已置顶" />}</strong>
                  <span>{card.summary}</span>
                </span>
                <span className="archive-note-info"><span>{CATEGORY_META[card.category].shortLabel}<time dateTime={card.updatedAt}>{card.updatedAt}</time></span><ArrowUpRight size={20} aria-hidden="true" /></span>
              </button>
            ))}
            {mode === 'list' && results.length > limit && <button type="button" className="poster-button archive-more" onClick={() => setLimit((current) => current + pageSize)}>显示更多</button>}
          </div>
        </div>
      </div>
    </section>
  );
}
