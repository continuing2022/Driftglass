import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Orbit,
  Cpu,
  Activity,
  Plus,
  Search,
  Palette,
  Download,
  Upload,
  RotateCcw,
  X,
} from 'lucide-react';
import type { ActiveSpaceView, CardCategory, AmbientMood } from '../types/space';
import { CATEGORY_META } from '../data/curatedData';
import { LiquidGlassSurface } from './LiquidGlassSurface';

interface FloatingDockProps {
  activeView: ActiveSpaceView;
  onChangeView: (view: ActiveSpaceView) => void;
  activeCategory: CardCategory | 'all';
  onChangeCategory: (cat: CardCategory | 'all') => void;
  searchQuery: string;
  onChangeSearch: (q: string) => void;
  mood: AmbientMood;
  onCycleMood: () => void;
  onOpenCreateModal: () => void;
  onExportData: () => void;
  onImportData: (file: File) => void;
  onResetSpace: () => void;
}

const MOOD_LABELS: Record<AmbientMood, string> = {
  aurora: '极光心流',
  vitality: '多巴胺暖光',
  wander: '山海青岚',
  deepnight: '静谧深空',
};

export const FloatingDock: React.FC<FloatingDockProps> = ({
  activeView,
  onChangeView,
  activeCategory,
  onChangeCategory,
  searchQuery,
  onChangeSearch,
  mood,
  onCycleMood,
  onOpenCreateModal,
  onExportData,
  onImportData,
  onResetSpace,
}) => {
  const [searchOpen, setSearchOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        onChangeView('drift');
        setSearchOpen((prev) => !prev);
        setTimeout(() => searchInputRef.current?.focus(), 60);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onChangeView]);

  const navItems: { id: ActiveSpaceView; label: string; sub: string; icon: React.ReactNode }[] = [
    { id: 'drift', label: 'Drift', sub: '漫游', icon: <Orbit className="h-3.5 w-3.5" /> },
    { id: 'craft', label: 'Craft', sub: '造物', icon: <Cpu className="h-3.5 w-3.5" /> },
    { id: 'pulse', label: 'Pulse', sub: '律动', icon: <Activity className="h-3.5 w-3.5" /> },
  ];

  const categories: (CardCategory | 'all')[] = [
    'all',
    'question',
    'agent',
    'frontend',
    'engineering',
    'architecture',
    'inspiration',
    'life',
  ];

  return (
    <header className="pointer-events-none fixed top-4 left-0 right-0 z-[95] flex flex-col items-center gap-2.5 px-3">
      {/* Primary visionOS Liquid Glass Dynamic Island */}
      <LiquidGlassSurface
        glassBlur={28}
        className="pointer-events-auto flex flex-wrap items-center justify-between gap-2 rounded-full px-3 py-1.5 sm:gap-3 sm:px-4"
      >
        {/* Identity Signature */}
        <button
          type="button"
          onClick={() => onChangeView('drift')}
          className="relative z-10 flex items-center gap-2 pr-1 text-left cursor-pointer group"
        >
          <span className="relative flex h-6 w-6 items-center justify-center rounded-full bg-gradient-to-tr from-cyan-300/80 via-sky-400/70 to-purple-400/80 shadow-[0_0_14px_rgba(103,232,249,0.55)]">
            <span className="h-2 w-2 rounded-full bg-white" />
          </span>
          <span className="text-xs sm:text-sm font-semibold tracking-tight text-white group-hover:text-cyan-100 transition">
            Continuing
          </span>
        </button>

        <span className="hidden sm:inline h-4 w-[1px] bg-white/12" />

        {/* View Switcher Tabs */}
        <nav className="relative z-10 flex items-center gap-1 rounded-full bg-black/25 p-1 border border-white/8">
          {navItems.map((item) => {
            const active = activeView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onChangeView(item.id)}
                className={`relative flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                  active ? 'text-white' : 'text-white/60 hover:text-white/90'
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="active-dock-pill"
                    transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                    className="absolute inset-0 rounded-full bg-white/18 border border-white/25 shadow-sm"
                  />
                )}
                <span className="relative z-10 flex items-center gap-1.5">
                  {item.icon}
                  <span>{item.label}</span>
                  <span className="hidden md:inline text-[11px] text-white/55">{item.sub}</span>
                </span>
              </button>
            );
          })}
        </nav>

        <span className="hidden sm:inline h-4 w-[1px] bg-white/12" />

        {/* Right Quick Actions */}
        <div className="relative z-10 flex items-center gap-1.5">
          {activeView === 'drift' && (
            <>
              <button
                type="button"
                onClick={() => {
                  setSearchOpen((v) => !v);
                  setTimeout(() => searchInputRef.current?.focus(), 60);
                }}
                className={`flex items-center gap-1 rounded-full px-2.5 py-1.5 text-xs transition cursor-pointer ${
                  searchOpen || searchQuery
                    ? 'bg-cyan-400/20 text-cyan-100 border border-cyan-300/35'
                    : 'bg-white/[0.06] text-white/75 hover:bg-white/14 hover:text-white'
                }`}
                title="检索或透镜过滤 (⌘K)"
              >
                <Search className="h-3.5 w-3.5" />
                <span className="hidden lg:inline">透镜</span>
              </button>

              <button
                type="button"
                onClick={onOpenCreateModal}
                className="flex items-center gap-1 rounded-full bg-white/14 px-3 py-1.5 text-xs font-medium text-white hover:bg-white/24 transition cursor-pointer border border-white/20"
                title="新建知识、问题或灵感卡片"
              >
                <Plus className="h-3.5 w-3.5 text-cyan-200" />
                <span className="hidden sm:inline">凝结卡片</span>
              </button>
            </>
          )}

          {/* Ambient Aura Mood Switcher */}
          <button
            type="button"
            onClick={onCycleMood}
            className="rounded-full bg-white/[0.06] p-2 text-white/75 hover:bg-white/15 hover:text-cyan-200 transition cursor-pointer"
            title={`切换环境流光：当前「${MOOD_LABELS[mood]}」`}
          >
            <Palette className="h-3.5 w-3.5" />
          </button>

          {/* Backup / Data Menu */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setMenuOpen((o) => !o)}
              className="rounded-full bg-white/[0.06] px-2.5 py-1.5 font-mono text-[11px] text-white/70 hover:bg-white/15 hover:text-white transition cursor-pointer"
              title="空间数据备份与同步"
            >
              •••
            </button>

            <AnimatePresence>
              {menuOpen && (
                <motion.div
                  initial={{ opacity: 0, y: 8, scale: 0.95 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: 6, scale: 0.96 }}
                  className="absolute right-0 mt-2.5 w-48 origin-top-right"
                >
                  <LiquidGlassSurface
                    glassBlur={28}
                    className="rounded-2xl p-2 text-xs shadow-2xl border border-white/15"
                  >
                    <div className="relative z-10 space-y-1">
                      <div className="px-2.5 py-1 text-[10px] font-mono text-white/45">
                        光场：{MOOD_LABELS[mood]}
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          onExportData();
                          setMenuOpen(false);
                        }}
                        className="flex w-full items-center gap-2 rounded-xl px-2.5 py-2 text-left text-white/85 hover:bg-white/12 cursor-pointer"
                      >
                        <Download className="h-3.5 w-3.5 text-cyan-300" />
                        <span>导出空间快照 (JSON)</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => fileInputRef.current?.click()}
                        className="flex w-full items-center gap-2 rounded-xl px-2.5 py-2 text-left text-white/85 hover:bg-white/12 cursor-pointer"
                      >
                        <Upload className="h-3.5 w-3.5 text-emerald-300" />
                        <span>导入空间快照</span>
                      </button>

                      <input
                        ref={fileInputRef}
                        type="file"
                        accept="application/json"
                        className="hidden"
                        onChange={(e) => {
                          const f = e.target.files?.[0];
                          if (f) onImportData(f);
                          setMenuOpen(false);
                        }}
                      />

                      <hr className="border-white/10 my-1" />

                      <button
                        type="button"
                        onClick={() => {
                          onResetSpace();
                          setMenuOpen(false);
                        }}
                        className="flex w-full items-center gap-2 rounded-xl px-2.5 py-2 text-left text-rose-200/85 hover:bg-rose-500/20 cursor-pointer"
                      >
                        <RotateCcw className="h-3.5 w-3.5" />
                        <span>重置为初始星云</span>
                      </button>
                    </div>
                  </LiquidGlassSurface>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>
      </LiquidGlassSurface>

      {/* Expandable Lens Filter & Search Sub-Bar (Drift Mode) */}
      <AnimatePresence>
        {activeView === 'drift' && (searchOpen || activeCategory !== 'all' || searchQuery) && (
          <motion.div
            initial={{ opacity: 0, y: -8, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -8, scale: 0.97 }}
            className="pointer-events-auto max-w-full"
          >
            <LiquidGlassSurface
              glassBlur={26}
              className="flex flex-wrap items-center gap-2 rounded-full px-3.5 py-1.5 text-xs"
            >
              <div className="relative z-10 flex items-center gap-1.5 border-r border-white/12 pr-2.5">
                <Search className="h-3.5 w-3.5 text-white/45" />
                <input
                  ref={searchInputRef}
                  type="text"
                  value={searchQuery}
                  onChange={(e) => onChangeSearch(e.target.value)}
                  placeholder="搜索笔记、问题、标签…"
                  className="w-32 sm:w-44 bg-transparent text-xs text-white placeholder-white/40 focus:outline-none"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => onChangeSearch('')}
                    className="text-white/45 hover:text-white cursor-pointer"
                  >
                    <X className="h-3 w-3" />
                  </button>
                )}
              </div>

              <div className="relative z-10 flex flex-wrap items-center gap-1">
                {categories.map((cat) => {
                  const isActive = activeCategory === cat;
                  const label = cat === 'all' ? '全部星域' : CATEGORY_META[cat].shortLabel;
                  return (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => onChangeCategory(cat)}
                      className={`flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] transition cursor-pointer ${
                        isActive
                          ? 'bg-white/22 text-white font-medium'
                          : 'text-white/60 hover:bg-white/10 hover:text-white'
                      }`}
                    >
                      {cat !== 'all' && (
                        <span
                          className="h-1.5 w-1.5 rounded-full"
                          style={{ backgroundColor: CATEGORY_META[cat].dotColor }}
                        />
                      )}
                      <span>{label}</span>
                    </button>
                  );
                })}

                <button
                  type="button"
                  onClick={() => {
                    onChangeCategory('all');
                    onChangeSearch('');
                    setSearchOpen(false);
                  }}
                  className="ml-1 rounded-full p-1 text-white/45 hover:text-white cursor-pointer"
                  title="收起透镜栏"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            </LiquidGlassSurface>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  );
};
