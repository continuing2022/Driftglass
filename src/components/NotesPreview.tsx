import { CATEGORY_META } from '../data/curatedData';
import type { SpaceCard } from '../types/space';
import { isStudioLinkClick } from './StudioNavigation';

export function NotesPreview({ cards, href, loading, loadError, onOpenNotes, onSelectCard }: {
  cards: SpaceCard[];
  href: string;
  loading: boolean;
  loadError: string;
  onOpenNotes: () => void;
  onSelectCard: (card: SpaceCard) => void;
}) {
  return (
    <section id="notes" className="notes-preview tone-paper" data-tone="paper" aria-labelledby="notes-preview-title">
      <div className="notes-preview__inner">
        <header data-reveal="">
          <p className="label">(05) Field notes · 手记</p>
          <h2 id="notes-preview-title" className="notes-title">最近写下的<em>几页。</em></h2>
        </header>
        {cards.length > 0 ? (
          <ul className="notes-preview__list" data-reveal="">
            {cards.slice(0, 3).map((card, index) => (
              <li key={card.id}>
                <button type="button" aria-haspopup="dialog" data-cursor="阅读" onClick={() => onSelectCard(card)}>
                  <span>{String(index + 1).padStart(2, '0')}</span>
                  <strong>{card.title}</strong>
                  <span>{CATEGORY_META[card.category].shortLabel}</span>
                  <time dateTime={card.updatedAt}>{card.updatedAt.slice(0, 10)}</time>
                  <i aria-hidden="true">↗</i>
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <p className="notes-preview__status" role="status">
            {loading ? '正在加载手记…' : loadError ? '暂时无法加载手记。' : '手记还没有公开。'}
          </p>
        )}
        <a className="btn btn--ghost" href={href} data-cursor="阅读" onClick={(event) => {
          if (!isStudioLinkClick(event)) return;
          event.preventDefault();
          onOpenNotes();
        }}>全部手记 <i aria-hidden="true">→</i></a>
      </div>
    </section>
  );
}
