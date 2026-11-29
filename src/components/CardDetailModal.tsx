import React, { useState, useEffect, useRef } from 'react';
import {
  X,
  Pin,
  Edit3,
  Trash2,
  Link2,
  Check,
  ArrowUpRight,
} from 'lucide-react';
import type { KnowledgeCard, SpaceCard, CardCategory } from '../types/space';
import { CATEGORY_META } from '../data/curatedData';
import { MarkdownRenderer } from './MarkdownRenderer';
import { localDateKey } from '../lib/localDate';

interface CardDetailModalProps {
  card: SpaceCard | null;
  isCreateMode: boolean;
  allCards: ReadonlyMap<string, SpaceCard>;
  isRecommended: boolean;
  onClose: () => void;
  onSaveCard: (card: KnowledgeCard, isNew: boolean) => void;
  onDeleteCard: (id: string) => void;
  onTogglePinRecommend: (card: KnowledgeCard) => void;
  onJumpToCard: (card: SpaceCard) => void;
}

const CATEGORIES: CardCategory[] = [
  'question',
  'agent',
  'frontend',
  'engineering',
  'architecture',
  'inspiration',
  'life',
];

export const CardDetailModal: React.FC<CardDetailModalProps> = ({
  card,
  isCreateMode,
  allCards,
  isRecommended,
  onClose,
  onSaveCard,
  onDeleteCard,
  onTogglePinRecommend,
  onJumpToCard,
}) => {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const bodyRef = useRef<HTMLDivElement>(null);
  const [obsidianBodies, setObsidianBodies] = useState<Readonly<Record<string, string>> | null>(null);
  const [bodyLoadError, setBodyLoadError] = useState(false);
  const needsBody = card !== null && card.content === undefined;
  const cardBody =
    card?.content ??
    (card && obsidianBodies && Object.hasOwn(obsidianBodies, card.id)
      ? obsidianBodies[card.id]
      : undefined);
  const [editing, setEditing] = useState(false);

  const [title, setTitle] = useState('');
  const [summary, setSummary] = useState('');
  const [content, setContent] = useState('');
  const [category, setCategory] = useState<CardCategory>('inspiration');
  const [tagsInput, setTagsInput] = useState('');

  useEffect(() => {
    if (isCreateMode) {
      setEditing(true);
      setTitle('');
      setSummary('');
      setContent('');
      setCategory('inspiration');
      setTagsInput('');
    } else if (card) {
      setEditing(false);
      setTitle(card.title);
      setSummary(card.summary);
      setContent(cardBody ?? '');
      setCategory(card.category);
      setTagsInput(card.tags.join(', '));
    }
  }, [card, cardBody, isCreateMode]);

  useEffect(() => {
    if (!needsBody || obsidianBodies || bodyLoadError) return;
    let active = true;
    import('../data/generatedCardContent.json').then(
      ({ default: bodies }) => {
        if (active) setObsidianBodies(bodies);
      },
      () => {
        if (active) setBodyLoadError(true);
      }
    );
    return () => {
      active = false;
    };
  }, [needsBody, obsidianBodies, bodyLoadError]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    const previousFocus = document.activeElement;
    const previousOverflow = document.body.style.overflow;
    dialog.showModal();
    document.body.style.overflow = 'hidden';
    return () => {
      dialog.close();
      document.body.style.overflow = previousOverflow;
      if (previousFocus instanceof HTMLElement && previousFocus.isConnected) {
        previousFocus.focus({ preventScroll: true });
      }
    };
  }, []);

  useEffect(() => {
    if (bodyRef.current) bodyRef.current.scrollTop = 0;
  }, [card?.id]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;

    const cleanTags = [
      ...new Set(
        tagsInput
          .split(/[,，]/)
          .map((tag) => tag.trim())
          .filter(Boolean)
      ),
    ];

    const autoSummary =
      summary.trim() ||
      content
        .replace(/[#*`>-]/g, '')
        .replace(/\s+/g, ' ')
        .trim()
        .slice(0, 84);

    if (isCreateMode || !card) {
      const angle = Math.random() * Math.PI * 2;
      const dist = 80 + Math.random() * 260;
      const newCard: KnowledgeCard = {
        id: `usr-${crypto.randomUUID()}`,
        title: title.trim(),
        summary: autoSummary,
        content: content.trim(),
        category,
        depth: 1,
        x: Math.round(Math.cos(angle) * dist),
        y: Math.round(Math.sin(angle) * dist),
        tags: cleanTags.length ? cleanTags : [CATEGORY_META[category].shortLabel],
        relatedIds: [],
        updatedAt: localDateKey(),
        source: 'user',
        pinnedRecommend: true,
      };
      onSaveCard(newCard, true);
    } else {
      const updated: KnowledgeCard = {
        ...card,
        title: title.trim(),
        summary: autoSummary,
        content: content.trim(),
        category,
        tags: cleanTags.length ? cleanTags : card.tags,
        updatedAt: localDateKey(),
      };
      onSaveCard(updated, false);
      setEditing(false);
    }
  };

  const relatedCards = card
    ? card.relatedIds
        .map((id) => allCards.get(id))
        .filter((c): c is SpaceCard => Boolean(c))
    : [];

  return (
    <dialog
      ref={dialogRef}
      aria-label={isCreateMode ? '新建笔记' : card?.title}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
      className="note-dialog-shell"
    >
      <div className="note-dialog">
        {/* Risograph Pink Grid Header Bar */}
        <header className="note-dialog-head">
          <div className="note-dialog-meta">
            {card && !editing ? (
              <>
                <span className="archive-cat-stamp" data-cat={card.category}>
                  {CATEGORY_META[card.category].label}
                </span>
                <time className="note-dialog-date" dateTime={card.updatedAt}>
                  {card.updatedAt.replaceAll('-', '.')}
                </time>
                {card.source === 'obsidian' && (
                  <span className="note-source-stamp">OBSIDIAN</span>
                )}
              </>
            ) : (
              <span className="note-dialog-mode-title">
                {isCreateMode ? 'NEW ISSUE // 新建笔记' : 'EDIT ISSUE // 编辑笔记'}
              </span>
            )}
          </div>

          <div className="note-dialog-actions">
            {card && !editing && (
              <>
                <button
                  type="button"
                  onClick={() => {
                    if (cardBody !== undefined) onTogglePinRecommend({ ...card, content: cardBody });
                  }}
                  disabled={cardBody === undefined}
                  aria-pressed={Boolean(card.pinnedRecommend)}
                  className="note-tool-btn"
                  data-active={isRecommended || undefined}
                  title="切换笔记置顶"
                >
                  <Pin size={13} aria-hidden="true" />
                  <span>{card.pinnedRecommend ? '已置顶' : '置顶'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => setEditing(true)}
                  disabled={cardBody === undefined}
                  className="note-tool-btn"
                  title="编辑笔记"
                  aria-label="编辑笔记"
                >
                  <Edit3 size={14} aria-hidden="true" />
                  <span>编辑</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    if (window.confirm(`确定要删除笔记「${card.title}」吗？`)) {
                      onDeleteCard(card.id);
                      onClose();
                    }
                  }}
                  className="note-tool-btn note-tool-danger"
                  title="删除笔记"
                  aria-label="删除笔记"
                >
                  <Trash2 size={14} aria-hidden="true" />
                </button>
              </>
            )}

            <button
              type="button"
              onClick={onClose}
              aria-label="关闭笔记"
              className="note-tool-btn note-tool-close"
            >
              <X size={16} strokeWidth={2.5} />
            </button>
          </div>
        </header>

        {/* Cardstock Body */}
        <div ref={bodyRef} className="note-dialog-body">
          {editing ? (
            <form onSubmit={handleSubmit} className="zine-form">
              <div className="zine-field">
                <label htmlFor="note-field-0">标题 TITLE</label>
                <input
                  id="note-field-0"
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="例如：问题 · 为什么合成事件无法唤起键盘？"
                />
              </div>

              <div className="zine-form-row">
                <div className="zine-field">
                  <label htmlFor="note-field-1">分类 CATEGORY</label>
                  <select
                    id="note-field-1"
                    value={category}
                    onChange={(e) => setCategory(e.target.value as CardCategory)}
                  >
                    {CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {CATEGORY_META[c].label}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="zine-field">
                  <label htmlFor="note-field-4">标签 TAGS（逗号分隔）</label>
                  <input
                    id="note-field-4"
                    type="text"
                    value={tagsInput}
                    onChange={(e) => setTagsInput(e.target.value)}
                    placeholder="AI Agent, WebKit, 个人灵感"
                  />
                </div>
              </div>

              <div className="zine-field">
                <label htmlFor="note-field-2">一句话摘要 SUMMARY（留空则自动截取正文）</label>
                <input
                  id="note-field-2"
                  type="text"
                  value={summary}
                  onChange={(e) => setSummary(e.target.value)}
                  placeholder="简明扼要的核心结论或悬念…"
                />
              </div>

              <div className="zine-field">
                <label htmlFor="note-field-3">完整内容 MARKDOWN（支持标题、表格、代码块）</label>
                <textarea
                  id="note-field-3"
                  rows={9}
                  value={content}
                  onChange={(e) => setContent(e.target.value)}
                  placeholder="在这里写下完整的排查过程、代码片段或灵感…"
                />
              </div>

              <div className="zine-form-actions">
                {!isCreateMode && (
                  <button
                    type="button"
                    onClick={() => setEditing(false)}
                    className="poster-button"
                  >
                    取消编辑
                  </button>
                )}
                <button type="submit" className="poster-button poster-button-primary">
                  <Check size={15} aria-hidden="true" />
                  <span>{isCreateMode ? '收录至笔记库' : '保存修改'}</span>
                </button>
              </div>
            </form>
          ) : (
            card && (
              <article className="note-article">
                <h2 className="note-article-title">{card.title}</h2>

                {card.tags.length > 0 && (
                  <div className="note-article-tags">
                    {card.tags.map((t) => (
                      <span key={t}>#{t}</span>
                    ))}
                  </div>
                )}

                {card.meta?.coordinates && (
                  <div className="note-article-coords">
                    <span>COORDS // {card.meta.coordinates}</span>
                    {card.meta.metric && <span>· {card.meta.metric}</span>}
                  </div>
                )}

                <div className="note-article-content">
                  {cardBody !== undefined ? (
                    <MarkdownRenderer markdown={cardBody} />
                  ) : (
                    <p role="status" className="note-loading-msg">
                      {bodyLoadError || obsidianBodies
                        ? '正文加载失败，请刷新后重试。'
                        : '正在载入正文…'}
                    </p>
                  )}
                </div>

                {relatedCards.length > 0 && (
                  <aside className="note-related-box" aria-label="关联笔记">
                    <div className="note-related-head">
                      <Link2 size={14} aria-hidden="true" />
                      <span>双链共鸣条目（点击直接穿梭）</span>
                    </div>
                    <div className="note-related-list">
                      {relatedCards.map((rc) => (
                        <button
                          key={rc.id}
                          type="button"
                          onClick={() => onJumpToCard(rc)}
                          className="note-related-ticket"
                        >
                          <span className="archive-cat-stamp" data-cat={rc.category}>
                            {CATEGORY_META[rc.category].shortLabel}
                          </span>
                          <strong>{rc.title}</strong>
                          <ArrowUpRight size={14} aria-hidden="true" />
                        </button>
                      ))}
                    </div>
                  </aside>
                )}
              </article>
            )
          )}
        </div>
      </div>
    </dialog>
  );
};
