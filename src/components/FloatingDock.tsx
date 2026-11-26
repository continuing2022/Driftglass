import { useEffect, useRef, useState } from 'react';
import { ArrowUpRight, Download, Ellipsis, RotateCcw, Upload } from 'lucide-react';

interface FloatingDockProps {
  onExportData: () => void;
  onImportData: (file: File) => void;
  onResetSpace: () => void;
}

export function FloatingDock({
  onExportData, onImportData, onResetSpace,
}: FloatingDockProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const menuButtonRef = useRef<HTMLButtonElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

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

        <div className="site-actions">
          <a className="github-link" href="https://github.com/continuing2022" target="_blank" rel="noreferrer">GitHub <ArrowUpRight size={16} aria-hidden="true" /></a>
          <div className="settings" ref={menuRef}>
            <button type="button" className="icon-button" ref={menuButtonRef} aria-label="站点设置"
              aria-expanded={menuOpen} onClick={() => setMenuOpen((open) => !open)}>
              <Ellipsis size={19} aria-hidden="true" />
            </button>
            {menuOpen && (
              <div className="settings-panel">
                <button type="button" onClick={() => { onExportData(); setMenuOpen(false); }}><Download size={15} /> 导出备份</button>
                <button type="button" onClick={() => fileInputRef.current?.click()}><Upload size={15} /> 导入备份</button>
                <button type="button" className="settings-reset" onClick={() => {
                  if (window.confirm('要恢复初始数据吗？本地添加和编辑的内容将被清除。')) {
                    onResetSpace();
                    setMenuOpen(false);
                  }
                }}><RotateCcw size={15} /> 恢复初始数据</button>
              </div>
            )}
            <input ref={fileInputRef} type="file" accept="application/json,.json" hidden onChange={(event) => {
              const file = event.target.files?.[0];
              if (file) onImportData(file);
              event.target.value = '';
              setMenuOpen(false);
            }} />
          </div>
        </div>
      </div>
    </header>
  );
}
