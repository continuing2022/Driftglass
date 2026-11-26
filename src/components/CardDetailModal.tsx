import React, { useState, useEffect, useRef } from 'react';
import {
  X,
  Sparkles,
  Edit3,
  Trash2,
  Link2,
  Check,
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
  const cardBody = card?.content ?? (card && obsidianBodies && Object.hasOwn(obsidianBodies, card.id)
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
      ({ default: bodies }) => { if (active) setObsidianBodies(bodies); },
      () => { if (active) setBodyLoadError(true); }
    );
    return () => { active = false; };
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
      if (previousFocus instanceof HTMLElement && previousFocus.isConnected) previousFocus.focus({ preventScroll: true });
    };
  }, []);

  useEffect(() => {
    if (bodyRef.current) bodyRef.current.scrollTop = 0;
  }, [card?.id]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;

    const cleanTags = [...new Set(tagsInput.split(/[,，]/).map((tag) => tag.trim()).filter(Boolean))];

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
      onCancel={(event) => { event.preventDefault(); onClose(); }}
      onClick={(event) => { if (event.target === event.currentTarget) onClose(); }}
      className="note-dialog-shell m-auto w-[calc(100%-2rem)] max-w-2xl overflow-visible bg-transparent text-stone-950 backdrop:bg-black/60 backdrop:backdrop-blur-md"
    >
      <div className="note-dialog flex flex-col overflow-hidden">
        {/* Header Bar */}
        <div className="relative z-10 flex items-center justify-between border-b border-black/10 px-6 py-4">
          <div className="flex items-center gap-2.5">
            {card && !editing ? (
              <>
                <span
                  className="h-2.5 w-2.5 rounded-full"
                  style={{
                    backgroundColor: CATEGORY_META[card.category].dotColor,
                  }}
                />
                <span className="text-xs font-medium text-stone-950">
                  {CATEGORY_META[card.category].label}
                </span>
                <span className="text-xs text-stone-600">·</span>
                <span className="font-mono text-xs text-stone-600">{card.updatedAt}</span>
                {card.source === 'obsidian' && (
                  <span className="rounded-full bg-purple-400/15 px-2 py-0.5 text-[10px] text-indigo-900 border border-purple-300/20">
                    Obsidian
                  </span>
                )}
              </>
            ) : (
              <span className="text-sm font-medium text-indigo-900">
                {isCreateMode ? '新建笔记' : '编辑笔记'}
              </span>
            )}
          </div>

          <div className="flex items-center gap-1.5">
            {card && !editing && (
              <>
                <button
                  type="button"
                  onClick={() => {
                    if (cardBody !== undefined) onTogglePinRecommend({ ...card, content: cardBody });
                  }}
                  disabled={cardBody === undefined}
                  aria-pressed={Boolean(card.pinnedRecommend)}
                  className={`flex items-center gap-1 rounded-full px-2.5 py-1 text-xs transition-colors cursor-pointer ${
                    isRecommended
                      ? 'bg-[#f47da6]/35 text-[#6e1b40] border border-[#e75287]'
                      : 'bg-black/8 text-stone-600 hover:bg-black/14 hover:text-stone-950'
                  }`}
                  title="切换笔记置顶"
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  <span>{card.pinnedRecommend ? '取消置顶' : '置顶笔记'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => setEditing(true)}
                  disabled={cardBody === undefined}
                  className="rounded-full bg-black/8 p-2 text-stone-600 hover:bg-black/15 hover:text-stone-950 transition-colors cursor-pointer"
                  title="编辑卡片"
                >
                  <Edit3 className="h-3.5 w-3.5" />
                </button>

                <button
                  type="button"
                  onClick={() => {
                    onDeleteCard(card.id);
                    onClose();
                  }}
                  className="rounded-full bg-black/8 p-2 text-stone-600 hover:bg-rose-500/25 hover:text-rose-800 transition-colors cursor-pointer"
                  title="移出空间"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </>
            )}

            <button
              type="button"
              onClick={onClose}
              aria-label="关闭笔记"
              className="rounded-full bg-black/10 p-2 text-stone-950 hover:bg-black/20 hover:text-stone-950 transition-colors cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div ref={bodyRef} className="relative z-10 overflow-y-auto px-4 py-5 sm:px-6">
          {editing ? (
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label htmlFor="note-field-0" className="mb-1.5 block text-xs text-stone-600">标题</label>
                <input
                  id="note-field-0"
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="例如：问题 · 为什么合成事件无法唤起键盘？"
                  className="w-full rounded-sm border border-black/15 bg-black/[0.06] px-4 py-2.5 text-sm text-stone-950 placeholder-stone-500 focus:border-[#3450db] focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label htmlFor="note-field-1" className="mb-1.5 block text-xs text-stone-600">分类</label>
                  <select
                    id="note-field-1"
                    value={category}
                    onChange={(e) => setCategory(e.target.value as CardCategory)}
                    className="w-full rounded-sm border border-black/15 bg-[#fffbf1] px-3.5 py-2.5 text-xs text-stone-950 focus:border-[#3450db] focus:outline-none"
                  >
                    {CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {CATEGORY_META[c].label}
                      </option>
                    ))}
                  </select>
                </div>

              </div>

              <div>
                <label htmlFor="note-field-2" className="mb-1.5 block text-xs text-stone-600">
                  一句话摘要（留空则自动截取正文）
                </label>
                <input
                  id="note-field-2"
                  type="text"
                  value={summary}
                  onChange={(e) => setSummary(e.target.value)}
                  placeholder="简明扼要的核心结论或悬念…"
                  className="w-full rounded-sm border border-black/15 bg-black/[0.06] px-4 py-2 text-sm text-stone-950 placeholder-stone-500 focus:border-[#3450db] focus:outline-none"
                />
              </div>

              <div>
                <label htmlFor="note-field-3" className="mb-1.5 block text-xs text-stone-600">
                  完整内容（支持 Markdown、表格、代码块）
                </label>
                <textarea
                  id="note-field-3"
                  rows={8}
                  value={content}
                  onChange={(e) => setContent(e.target.value)}
                  className="w-full rounded-sm border border-black/15 bg-stone-100 p-4 font-mono text-xs leading-relaxed text-stone-950 placeholder-stone-500 focus:border-[#3450db] focus:outline-none"
                />
              </div>

              <div>
                <label htmlFor="note-field-4" className="mb-1.5 block text-xs text-stone-600">
                  标签（用逗号分隔，影响动态推荐引擎亲和度）
                </label>
                <input
                  id="note-field-4"
                  type="text"
                  value={tagsInput}
                  onChange={(e) => setTagsInput(e.target.value)}
                  placeholder="AI Agent, WebKit, 个人灵感"
                  className="w-full rounded-sm border border-black/15 bg-black/[0.06] px-4 py-2 text-xs text-stone-950 placeholder-stone-500 focus:border-[#3450db] focus:outline-none"
                />
              </div>

              <div className="flex items-center justify-end gap-2.5 pt-2">
                {!isCreateMode && (
                  <button
                    type="button"
                    onClick={() => setEditing(false)}
                    className="rounded-full bg-black/8 px-4 py-2 text-xs text-stone-950 hover:bg-black/15 cursor-pointer"
                  >
                    取消
                  </button>
                )}
                <button
                  type="submit"
                  className="flex items-center gap-1.5 rounded-full bg-[#f47da6] px-5 py-2 text-xs font-semibold text-slate-950 shadow-lg hover:brightness-110 transition cursor-pointer"
                >
                  <Check className="h-3.5 w-3.5" />
                  <span>{isCreateMode ? '投入知识空间' : '保存更改'}</span>
                </button>
              </div>
            </form>
          ) : (
            card && (
              <div>
                <h2 className="text-2xl font-bold tracking-tight text-stone-950">
                  {card.title}
                </h2>

                <div className="mt-3 flex flex-wrap items-center gap-2">
                  {card.tags.map((t) => (
                    <span
                      key={t}
                      className="rounded-full bg-black/8 px-2.5 py-0.5 text-xs text-stone-950 border border-black/10"
                    >
                      #{t}
                    </span>
                  ))}
                </div>

                {card.meta?.coordinates && (
                  <div className="mt-3 inline-flex items-center gap-2 rounded-sm bg-amber-300/10 border border-amber-300/25 px-3 py-1.5 text-xs text-amber-950 font-mono">
                    <span>{card.meta.coordinates}</span>
                    {card.meta.metric && <span>· {card.meta.metric}</span>}
                  </div>
                )}

                <div className="mt-5 border-t border-black/10 pt-4">
                  {cardBody !== undefined ? <MarkdownRenderer markdown={cardBody} /> : (
                    <p role="status">{bodyLoadError || obsidianBodies ? '正文加载失败，请刷新后重试。' : '正在载入正文…'}</p>
                  )}
                </div>

                {relatedCards.length > 0 && (
                  <div className="mt-6 rounded-sm border border-black/12 bg-black/[0.04] p-4">
                    <div className="mb-2.5 flex items-center gap-1.5 text-xs font-medium text-[#3450db]">
                      <Link2 className="h-3.5 w-3.5" />
                      <span>双链共鸣卡片（点击穿梭）</span>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {relatedCards.map((rc) => (
                        <button
                          key={rc.id}
                          type="button"
                          onClick={() => onJumpToCard(rc)}
                          className="flex items-center gap-1.5 rounded-sm border border-black/12 bg-black/8 px-3 py-1.5 text-xs text-stone-950 hover:border-cyan-300/50 hover:bg-cyan-300/15 hover:text-stone-950 transition cursor-pointer"
                        >
                          <span
                            className="h-1.5 w-1.5 rounded-full"
                            style={{ backgroundColor: CATEGORY_META[rc.category].dotColor }}
                          />
                          <span>{rc.title}</span>
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )
          )}
        </div>
      </div>
    </dialog>
  );
};
