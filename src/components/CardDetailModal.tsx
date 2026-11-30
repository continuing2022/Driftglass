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
import { noteError, type NoteVisibility } from '../lib/cloudNotes';

interface CardDetailModalProps {
  card: SpaceCard | null;
  isCreateMode: boolean;
  canEdit: boolean;
  cloudNote: boolean;
  visibility?: NoteVisibility;
  allCards: ReadonlyMap<string, SpaceCard>;
  isRecommended: boolean;
  onClose: () => void;
  onSaveCard: (card: KnowledgeCard, isNew: boolean, visibility?: NoteVisibility) => Promise<void>;
  onDeleteCard: (id: string) => Promise<void>;
  onTogglePinRecommend: (card: KnowledgeCard) => Promise<void>;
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

function createNotePlacement() {
  const angle = Math.random() * Math.PI * 2;
  const distance = 80 + Math.random() * 260;
  return {
    id: `usr-${crypto.randomUUID()}`,
    depth: 1 as const,
    x: Math.round(Math.cos(angle) * distance),
    y: Math.round(Math.sin(angle) * distance),
    relatedIds: [],
    source: 'user' as const,
    pinnedRecommend: true,
  };
}

export const CardDetailModal: React.FC<CardDetailModalProps> = ({
  card,
  isCreateMode,
  canEdit,
  cloudNote,
  visibility,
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
  const newNotePlacement = useRef<ReturnType<typeof createNotePlacement>>(undefined);
  const [obsidianBodies, setObsidianBodies] = useState<Readonly<Record<string, string>> | null>(null);
  const [bodyLoadError, setBodyLoadError] = useState(false);
  const needsBody = card !== null && card.content === undefined;
  const cardBody =
    card?.content ??
    (card && obsidianBodies && Object.hasOwn(obsidianBodies, card.id)
      ? obsidianBodies[card.id]
      : undefined);
  const [editing, setEditing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [writeError, setWriteError] = useState('');
  const [nextVisibility, setNextVisibility] = useState<NoteVisibility>(visibility ?? 'draft');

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

  async function runWrite(write: () => Promise<void>, fallback: string) {
    if (busy) return;
    setBusy(true);
    setWriteError('');
    try {
      await write();
    } catch (error) {
      setWriteError(noteError(error, fallback));
    } finally {
      setBusy(false);
    }
  }

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || busy || !canEdit) return;
    if (cloudNote && visibility === 'published' && nextVisibility === 'draft' &&
        !window.confirm('转为草稿后，访客将无法继续查看这篇笔记。确定撤回吗？')) return;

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

    const previousCard = isCreateMode ? null : card;
    const base = previousCard ?? (newNotePlacement.current ??= createNotePlacement());
    const isNew = previousCard === null;
    const updated: KnowledgeCard = {
      ...base,
      title: title.trim(),
      summary: autoSummary,
      content: content.trim(),
      category,
      tags: cleanTags.length ? cleanTags : previousCard?.tags ?? [CATEGORY_META[category].shortLabel],
      updatedAt: localDateKey(),
    };
    void runWrite(async () => {
      await onSaveCard(updated, isNew, cloudNote ? nextVisibility : undefined);
      if (!isNew) setEditing(false);
    }, '保存笔记失败。编辑内容已保留，请稍后重试。');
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
        if (!busy) onClose();
      }}
      onClick={(event) => {
        if (!busy && event.target === event.currentTarget) onClose();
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
                {visibility === 'draft' && <span className="note-source-stamp">私有草稿</span>}
              </>
            ) : (
              <span className="note-dialog-mode-title">
                {isCreateMode ? 'NEW ISSUE // 新建笔记' : 'EDIT ISSUE // 编辑笔记'}
              </span>
            )}
          </div>

          <div className="note-dialog-actions">
            {card && !editing && canEdit && (
              <>
                <button
                  type="button"
                  onClick={() => {
                    if (cardBody !== undefined) {
                      void runWrite(() => onTogglePinRecommend({ ...card, content: cardBody }), '置顶失败，请稍后重试。');
                    }
                  }}
                  disabled={busy || cardBody === undefined}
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
                  onClick={() => {
                    setWriteError('');
                    setNextVisibility(visibility ?? 'draft');
                    setEditing(true);
                  }}
                  disabled={busy || cardBody === undefined}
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
                      void runWrite(async () => {
                        await onDeleteCard(card.id);
                        onClose();
                      }, '删除笔记失败，请稍后重试。');
                    }
                  }}
                  className="note-tool-btn note-tool-danger"
                  title="删除笔记"
                  aria-label="删除笔记"
                  disabled={busy}
                >
                  <Trash2 size={14} aria-hidden="true" />
                </button>
              </>
            )}

            <button
              type="button"
              onClick={onClose}
              disabled={busy}
              aria-label="关闭笔记"
              className="note-tool-btn note-tool-close"
            >
              <X size={16} strokeWidth={2.5} />
            </button>
          </div>
        </header>

        {/* Cardstock Body */}
        <div ref={bodyRef} className="note-dialog-body">
          {writeError && <p role="alert" className="note-write-feedback">{writeError}</p>}
          {busy && <p role="status" className="note-write-feedback">正在处理…</p>}
          {editing ? (
            <form onSubmit={handleSubmit} className="zine-form" aria-busy={busy}>
              <div className="zine-field">
                <label htmlFor="note-field-0">标题 TITLE</label>
                <input
                  id="note-field-0"
                  type="text"
                  required
                  readOnly={busy}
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
                    disabled={busy}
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
                    readOnly={busy}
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
                  readOnly={busy}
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
                  readOnly={busy}
                  value={content}
                  onChange={(e) => setContent(e.target.value)}
                  placeholder="在这里写下完整的排查过程、代码片段或灵感…"
                />
              </div>

              {cloudNote && (
                <div className="zine-field">
                  <label htmlFor="note-visibility">可见范围</label>
                  <select id="note-visibility" value={nextVisibility} disabled={busy}
                    onChange={(event) => setNextVisibility(event.target.value as NoteVisibility)}>
                    <option value="draft">私有草稿 · 仅站长可见</option>
                    <option value="published">公开发布 · 访客可见</option>
                  </select>
                </div>
              )}

              <div className="zine-form-actions">
                {!isCreateMode && (
                  <button
                    type="button"
                    onClick={() => {
                      setWriteError('');
                      setEditing(false);
                    }}
                    disabled={busy}
                    className="poster-button"
                  >
                    取消编辑
                  </button>
                )}
                <button type="submit" className="poster-button poster-button-primary" disabled={busy}>
                  <Check size={15} aria-hidden="true" />
                  <span>{cloudNote ? (nextVisibility === 'draft' ? '保存草稿' : '发布笔记') : (isCreateMode ? '收录至笔记库' : '保存修改')}</span>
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
