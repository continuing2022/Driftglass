import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  X,
  Sparkles,
  Edit3,
  Trash2,
  Link2,
  Check,
  Columns2,
  Rows2,
  Layers,
} from 'lucide-react';
import type { KnowledgeCard, CardCategory, CardOrientation, DepthLayer } from '../types/space';
import { CATEGORY_META } from '../data/curatedData';
import { LiquidGlassSurface } from './LiquidGlassSurface';
import { MarkdownRenderer } from './MarkdownRenderer';

interface CardDetailModalProps {
  card: KnowledgeCard | null;
  isCreateMode: boolean;
  allCards: KnowledgeCard[];
  isRecommended: boolean;
  onClose: () => void;
  onSaveCard: (card: KnowledgeCard, isNew: boolean) => void;
  onDeleteCard: (id: string) => void;
  onTogglePinRecommend: (id: string) => void;
  onJumpToCard: (card: KnowledgeCard) => void;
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
  const isOpen = Boolean(card) || isCreateMode;
  const [editing, setEditing] = useState(false);

  const [title, setTitle] = useState('');
  const [summary, setSummary] = useState('');
  const [content, setContent] = useState('');
  const [category, setCategory] = useState<CardCategory>('inspiration');
  const [orientation, setOrientation] = useState<CardOrientation>('horizontal');
  const [depth, setDepth] = useState<DepthLayer>(1);
  const [tagsInput, setTagsInput] = useState('');

  useEffect(() => {
    if (isCreateMode) {
      setEditing(true);
      setTitle('');
      setSummary('');
      setContent('### 核心记录\n\n在这里写下你的技术洞察、待解问题或生活灵感，支持 **Markdown** 与代码块。');
      setCategory('inspiration');
      setOrientation('horizontal');
      setDepth(1);
      setTagsInput('灵感, 随想');
    } else if (card) {
      setEditing(false);
      setTitle(card.title);
      setSummary(card.summary);
      setContent(card.content);
      setCategory(card.category);
      setOrientation(card.orientation);
      setDepth(card.depth);
      setTagsInput(card.tags.join(', '));
    }
  }, [card, isCreateMode]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isOpen) onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;

    const cleanTags = tagsInput
      .split(/[,，]/)
      .map((t) => t.trim())
      .filter(Boolean);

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
        id: `usr-${Date.now()}`,
        title: title.trim(),
        summary: autoSummary,
        content: content.trim(),
        category,
        orientation,
        depth,
        x: Math.round(Math.cos(angle) * dist),
        y: Math.round(Math.sin(angle) * dist),
        tags: cleanTags.length ? cleanTags : [CATEGORY_META[category].shortLabel],
        relatedIds: [],
        updatedAt: new Date().toISOString().slice(0, 10),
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
        orientation,
        depth,
        tags: cleanTags.length ? cleanTags : card.tags,
        updatedAt: new Date().toISOString().slice(0, 10),
      };
      onSaveCard(updated, false);
      setEditing(false);
    }
  };

  const relatedCards = card
    ? card.relatedIds
        .map((id) => allCards.find((c) => c.id === id))
        .filter((c): c is KnowledgeCard => Boolean(c))
    : [];

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
          onClick={onClose}
          className="fixed inset-0 z-[120] flex items-center justify-center bg-black/55 backdrop-blur-md p-4 sm:p-6"
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.92, y: 18 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.94, y: 12 }}
            transition={{ type: 'spring', stiffness: 360, damping: 30 }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-2xl"
          >
            <LiquidGlassSurface
              recommended
              glassBlur={32}
              className="flex max-h-[85vh] flex-col overflow-hidden rounded-[30px] border border-white/15"
            >
              {/* Header Bar */}
              <div className="relative z-10 flex items-center justify-between border-b border-white/10 px-6 py-4">
                <div className="flex items-center gap-2.5">
                  {card && !editing ? (
                    <>
                      <span
                        className="h-2.5 w-2.5 rounded-full"
                        style={{
                          backgroundColor: CATEGORY_META[card.category].dotColor,
                          boxShadow: `0 0 10px ${CATEGORY_META[card.category].dotColor}`,
                        }}
                      />
                      <span className="text-xs font-medium text-white/80">
                        {CATEGORY_META[card.category].label}
                      </span>
                      <span className="text-xs text-white/35">·</span>
                      <span className="font-mono text-xs text-white/50">{card.updatedAt}</span>
                      {card.source === 'obsidian' && (
                        <span className="rounded-full bg-purple-400/15 px-2 py-0.5 text-[10px] text-purple-200 border border-purple-300/20">
                          Obsidian Vault
                        </span>
                      )}
                    </>
                  ) : (
                    <span className="text-sm font-medium text-cyan-100">
                      {isCreateMode ? '✦ 凝结新知识 / 灵感碎片' : '✎ 编辑空间卡片'}
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-1.5">
                  {card && !editing && (
                    <>
                      <button
                        type="button"
                        onClick={() => onTogglePinRecommend(card.id)}
                        className={`flex items-center gap-1 rounded-full px-2.5 py-1 text-xs transition-colors cursor-pointer ${
                          isRecommended
                            ? 'bg-cyan-300/25 text-cyan-100 border border-cyan-300/40'
                            : 'bg-white/8 text-white/65 hover:bg-white/14 hover:text-white'
                        }`}
                        title="切换重点推荐高亮"
                      >
                        <Sparkles className="h-3.5 w-3.5" />
                        <span>{isRecommended ? '推荐中' : '设为推荐'}</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => setEditing(true)}
                        className="rounded-full bg-white/8 p-2 text-white/70 hover:bg-white/15 hover:text-white transition-colors cursor-pointer"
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
                        className="rounded-full bg-white/8 p-2 text-white/70 hover:bg-rose-500/25 hover:text-rose-200 transition-colors cursor-pointer"
                        title="移出空间"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </>
                  )}

                  <button
                    type="button"
                    onClick={onClose}
                    className="rounded-full bg-white/10 p-2 text-white/80 hover:bg-white/20 hover:text-white transition-colors cursor-pointer"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              </div>

              {/* Body */}
              <div className="relative z-10 overflow-y-auto px-6 py-5">
                {editing ? (
                  <form onSubmit={handleSubmit} className="space-y-4">
                    <div>
                      <label className="mb-1.5 block text-xs text-white/65">卡片标题</label>
                      <input
                        type="text"
                        required
                        value={title}
                        onChange={(e) => setTitle(e.target.value)}
                        placeholder="例如：问题 · 为什么合成事件无法唤起键盘？"
                        className="w-full rounded-2xl border border-white/15 bg-white/[0.06] px-4 py-2.5 text-sm text-white placeholder-white/35 focus:border-cyan-300/60 focus:outline-none"
                      />
                    </div>

                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                      <div>
                        <label className="mb-1.5 block text-xs text-white/65">所属领域</label>
                        <select
                          value={category}
                          onChange={(e) => setCategory(e.target.value as CardCategory)}
                          className="w-full rounded-2xl border border-white/15 bg-[#0e1526] px-3.5 py-2.5 text-xs text-white focus:border-cyan-300/60 focus:outline-none"
                        >
                          {CATEGORIES.map((c) => (
                            <option key={c} value={c}>
                              {CATEGORY_META[c].label}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div>
                        <label className="mb-1.5 block text-xs text-white/65">空间几何形态</label>
                        <div className="grid grid-cols-2 gap-1.5 rounded-2xl border border-white/12 bg-white/[0.04] p-1">
                          <button
                            type="button"
                            onClick={() => setOrientation('horizontal')}
                            className={`flex items-center justify-center gap-1 rounded-xl py-1.5 text-xs transition-colors cursor-pointer ${
                              orientation === 'horizontal'
                                ? 'bg-white/18 text-white font-medium'
                                : 'text-white/55 hover:text-white'
                            }`}
                          >
                            <Rows2 className="h-3.5 w-3.5" />
                            横卡
                          </button>
                          <button
                            type="button"
                            onClick={() => setOrientation('vertical')}
                            className={`flex items-center justify-center gap-1 rounded-xl py-1.5 text-xs transition-colors cursor-pointer ${
                              orientation === 'vertical'
                                ? 'bg-white/18 text-white font-medium'
                                : 'text-white/55 hover:text-white'
                            }`}
                          >
                            <Columns2 className="h-3.5 w-3.5" />
                            竖签
                          </button>
                        </div>
                      </div>

                      <div>
                        <label className="mb-1.5 block text-xs text-white/65">Z 轴光学层级</label>
                        <div className="grid grid-cols-3 gap-1 rounded-2xl border border-white/12 bg-white/[0.04] p-1">
                          {(
                            [
                              { v: 1, l: '近景' },
                              { v: 0, l: '中景' },
                              { v: -1, l: '远景' },
                            ] as const
                          ).map((opt) => (
                            <button
                              key={opt.v}
                              type="button"
                              onClick={() => setDepth(opt.v)}
                              className={`rounded-xl py-1.5 text-xs transition-colors cursor-pointer ${
                                depth === opt.v
                                  ? 'bg-white/18 text-white font-medium'
                                  : 'text-white/55 hover:text-white'
                              }`}
                            >
                              {opt.l}
                            </button>
                          ))}
                        </div>
                      </div>
                    </div>

                    <div>
                      <label className="mb-1.5 block text-xs text-white/65">
                        一句话摘要（横卡表面展示，留空则自动截取正文）
                      </label>
                      <input
                        type="text"
                        value={summary}
                        onChange={(e) => setSummary(e.target.value)}
                        placeholder="简明扼要的核心结论或悬念…"
                        className="w-full rounded-2xl border border-white/15 bg-white/[0.06] px-4 py-2 text-sm text-white placeholder-white/35 focus:border-cyan-300/60 focus:outline-none"
                      />
                    </div>

                    <div>
                      <label className="mb-1.5 block text-xs text-white/65">
                        完整内容（支持 Markdown、表格、代码块）
                      </label>
                      <textarea
                        rows={8}
                        value={content}
                        onChange={(e) => setContent(e.target.value)}
                        className="w-full rounded-2xl border border-white/15 bg-black/35 p-4 font-mono text-xs leading-relaxed text-white placeholder-white/35 focus:border-cyan-300/60 focus:outline-none"
                      />
                    </div>

                    <div>
                      <label className="mb-1.5 block text-xs text-white/65">
                        标签（用逗号分隔，影响动态推荐引擎亲和度）
                      </label>
                      <input
                        type="text"
                        value={tagsInput}
                        onChange={(e) => setTagsInput(e.target.value)}
                        placeholder="AI Agent, WebKit, 个人灵感"
                        className="w-full rounded-2xl border border-white/15 bg-white/[0.06] px-4 py-2 text-xs text-white placeholder-white/35 focus:border-cyan-300/60 focus:outline-none"
                      />
                    </div>

                    <div className="flex items-center justify-end gap-2.5 pt-2">
                      {!isCreateMode && (
                        <button
                          type="button"
                          onClick={() => setEditing(false)}
                          className="rounded-full bg-white/8 px-4 py-2 text-xs text-white/75 hover:bg-white/15 cursor-pointer"
                        >
                          取消
                        </button>
                      )}
                      <button
                        type="submit"
                        className="flex items-center gap-1.5 rounded-full bg-gradient-to-r from-cyan-400/80 to-indigo-400/80 px-5 py-2 text-xs font-semibold text-slate-950 shadow-lg hover:brightness-110 transition cursor-pointer"
                      >
                        <Check className="h-3.5 w-3.5" />
                        <span>{isCreateMode ? '投入知识空间' : '保存更改'}</span>
                      </button>
                    </div>
                  </form>
                ) : (
                  card && (
                    <div>
                      <h2 className="text-2xl font-bold tracking-tight text-white">
                        {card.title}
                      </h2>

                      <div className="mt-3 flex flex-wrap items-center gap-2">
                        {card.tags.map((t) => (
                          <span
                            key={t}
                            className="rounded-full bg-white/8 px-2.5 py-0.5 text-xs text-white/75 border border-white/10"
                          >
                            #{t}
                          </span>
                        ))}
                        <span className="flex items-center gap-1 rounded-full bg-white/6 px-2.5 py-0.5 text-[11px] text-white/50">
                          <Layers className="h-3 w-3" />
                          {card.orientation === 'vertical' ? '竖排书签条' : '横向液态卡'}
                        </span>
                      </div>

                      {card.meta?.coordinates && (
                        <div className="mt-3 inline-flex items-center gap-2 rounded-xl bg-amber-300/10 border border-amber-300/25 px-3 py-1.5 text-xs text-amber-100 font-mono">
                          <span>{card.meta.coordinates}</span>
                          {card.meta.metric && <span>· {card.meta.metric}</span>}
                        </div>
                      )}

                      <div className="mt-5 border-t border-white/10 pt-4">
                        <MarkdownRenderer markdown={card.content} />
                      </div>

                      {relatedCards.length > 0 && (
                        <div className="mt-6 rounded-2xl border border-cyan-300/20 bg-cyan-400/[0.05] p-4">
                          <div className="mb-2.5 flex items-center gap-1.5 text-xs font-medium text-cyan-200">
                            <Link2 className="h-3.5 w-3.5" />
                            <span>双链共鸣卡片（点击穿梭）</span>
                          </div>
                          <div className="flex flex-wrap gap-2">
                            {relatedCards.map((rc) => (
                              <button
                                key={rc.id}
                                type="button"
                                onClick={() => onJumpToCard(rc)}
                                className="flex items-center gap-1.5 rounded-xl border border-white/12 bg-white/8 px-3 py-1.5 text-xs text-white/85 hover:border-cyan-300/50 hover:bg-cyan-300/15 hover:text-white transition cursor-pointer"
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
            </LiquidGlassSurface>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
