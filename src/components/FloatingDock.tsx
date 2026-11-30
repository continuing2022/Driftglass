import { useEffect, useRef, useState } from 'react';
import { ArrowUpRight, Download, Ellipsis, FilePenLine, RotateCcw, Search, Upload } from 'lucide-react';

interface FloatingDockProps {
  onExportData: () => void;
  onImportData: (file: File) => void;
  onResetSpace: () => void;
  onOpenSearch: () => void;
  onManageNotes?: () => void;
}

const NAV_CHAPTERS = [
  { id: 'work', num: '01', label: '作品' },
  { id: 'notes', num: '02', label: '笔记' },
  { id: 'life', num: '03', label: '旅行' },
  { id: 'pulse', num: '04', label: '总结' },
] as const;

export function FloatingDock({
  onExportData,
  onImportData,
  onResetSpace,
  onOpenSearch,
  onManageNotes,
}: FloatingDockProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [activeSection, setActiveSection] = useState<string>('home');
  const menuRef = useRef<HTMLDivElement>(null);
  const menuButtonRef = useRef<HTMLButtonElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const ids = ['home', 'selected-work', ...NAV_CHAPTERS.map((c) => c.id)];
    const elements = ids
      .map((id) => document.getElementById(id))
      .filter((el): el is HTMLElement => Boolean(el));
    if (!elements.length) return;

    const visibleRatios = new Map<string, number>();
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          visibleRatios.set(entry.target.id, entry.isIntersecting ? entry.intersectionRatio : 0);
        }
        const scrollY = window.scrollY;
        if (scrollY < 320) {
          setActiveSection('home');
          return;
        }
        let bestId = '';
        let bestScore = 0;
        for (const { id } of NAV_CHAPTERS) {
          const el = document.getElementById(id);
          if (!el) continue;
          const rect = el.getBoundingClientRect();
          const viewportH = window.innerHeight;
          const overlap = Math.max(0, Math.min(rect.bottom, viewportH * 0.72) - Math.max(rect.top, 76));
          if (overlap > bestScore) {
            bestScore = overlap;
            bestId = id;
          }
        }
        if (bestId) {
          setActiveSection(bestId);
        } else if ((visibleRatios.get('selected-work') ?? 0) > 0) {
          setActiveSection('home');
        }
      },
      { threshold: [0, 0.15, 0.35, 0.6], rootMargin: '-76px 0px -25% 0px' }
    );

    for (const el of elements) observer.observe(el);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!menuOpen) return;
    const closeOutside = (event: PointerEvent) => {
      if (event.target instanceof Node && !menuRef.current?.contains(event.target)) setMenuOpen(false);
    };
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      setMenuOpen(false);
      menuButtonRef.current?.focus();
    };
    document.addEventListener('pointerdown', closeOutside);
    document.addEventListener('keydown', closeOnEscape);
    return () => {
      document.removeEventListener('pointerdown', closeOutside);
      document.removeEventListener('keydown', closeOnEscape);
    };
  }, [menuOpen]);

  return (
    <header className="site-header">
      <div className="site-header-inner page-width">
        <a href="#home" className="site-brand" aria-label="Continuing 首页">
          CONTINUING.
        </a>

        <nav className="site-nav" aria-label="站点章节导航">
          {NAV_CHAPTERS.map((chapter) => {
            const isActive = activeSection === chapter.id;
            return (
              <a
                key={chapter.id}
                href={`#${chapter.id}`}
                className="site-nav-link"
                data-active={isActive || undefined}
                aria-current={isActive ? 'true' : undefined}
              >
                <span className="site-nav-num" aria-hidden="true">{chapter.num}</span>
                <span>{chapter.label}</span>
              </a>
            );
          })}
        </nav>

        <div className="site-actions">
          <button
            type="button"
            className="header-search-btn"
            onClick={onOpenSearch}
            aria-label="搜索笔记 (⌘K)"
            title="搜索笔记 (⌘K)"
          >
            <Search size={14} aria-hidden="true" />
            <span>搜索</span>
            <kbd>⌘K</kbd>
          </button>

          <a
            className="github-link"
            href="https://github.com/continuing2022"
            target="_blank"
            rel="noreferrer"
          >
            <span>GitHub</span>
            <ArrowUpRight size={15} aria-hidden="true" />
          </a>

          <div className="settings" ref={menuRef}>
            <button
              type="button"
              className="icon-button header-more-btn"
              ref={menuButtonRef}
              aria-label="站点设置"
              aria-expanded={menuOpen}
              onClick={() => setMenuOpen((open) => !open)}
            >
              <Ellipsis size={19} aria-hidden="true" />
            </button>
            {menuOpen && (
              <div className="settings-panel">
                {onManageNotes && (
                  <button type="button" onClick={() => {
                    setMenuOpen(false);
                    onManageNotes();
                  }}>
                    <FilePenLine size={15} /> 笔记管理
                  </button>
                )}
                <div className="settings-panel-title">SPACE SNAPSHOT</div>
                <button
                  type="button"
                  onClick={() => {
                    onExportData();
                    setMenuOpen(false);
                  }}
                >
                  <Download size={15} /> {onManageNotes ? '导出本地空间备份' : '导出空间备份'}
                </button>
                <button type="button" onClick={() => fileInputRef.current?.click()}>
                  <Upload size={15} /> {onManageNotes ? '恢复本地空间备份' : '导入备份文件'}
                </button>
                <button
                  type="button"
                  className="settings-reset"
                  onClick={() => {
                    if (window.confirm('要恢复初始数据吗？本地添加和编辑的内容将被清除。')) {
                      onResetSpace();
                      setMenuOpen(false);
                    }
                  }}
                >
                  <RotateCcw size={15} /> {onManageNotes ? '重置本地数据' : '恢复初始数据'}
                </button>
              </div>
            )}
            <input
              ref={fileInputRef}
              type="file"
              accept="application/json,.json"
              hidden
              onChange={(event) => {
                const file = event.target.files?.[0];
                if (file) onImportData(file);
                event.target.value = '';
                setMenuOpen(false);
              }}
            />
          </div>
        </div>
      </div>
    </header>
  );
}
