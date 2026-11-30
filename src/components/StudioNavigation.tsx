import { useEffect, useRef, useState } from 'react';
import type { StudioMode } from './StudioHome';

const NAV_SECTIONS = [
  { id: 'home', n: '01', label: '首页' },
  { id: 'about', n: '02', label: '理念' },
  { id: 'work', n: '03', label: '作品' },
  { id: 'notes', n: '04', label: '手记' },
  { id: 'contact', n: '05', label: '联系' },
] as const;

export function StudioNavigation({
  mode,
  onMode,
}: {
  mode: StudioMode;
  onMode: (mode: StudioMode) => void;
}) {
  const [open, setOpen] = useState(false);
  const [current, setCurrent] = useState('home');
  const menuBtnRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    document.documentElement.classList.toggle('menu-open', open);
    return () => {
      document.documentElement.classList.remove('menu-open');
    };
  }, [open]);

  useEffect(() => {
    let frame = 0;
    const updateSection = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const line = window.innerHeight * 0.42;
        const found = NAV_SECTIONS.find(({ id }) => {
          const rect = document.getElementById(id)?.getBoundingClientRect();
          return rect && rect.top <= line && rect.bottom > line;
        });
        if (found) setCurrent(found.id);
      });
    };
    updateSection();
    window.addEventListener('scroll', updateSection, { passive: true });
    window.addEventListener('resize', updateSection);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('scroll', updateSection);
      window.removeEventListener('resize', updateSection);
    };
  }, [mode]);

  useEffect(() => {
    if (!open) return;
    const onEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpen(false);
        menuBtnRef.current?.focus();
      }
    };
    window.addEventListener('keydown', onEscape);
    return () => window.removeEventListener('keydown', onEscape);
  }, [open]);

  return (
    <>
      <a className="skip" href="#main">
        跳到正文
      </a>

      <header className="nav">
        <a
          className="nav__logo"
          href="#home"
          aria-label="Continuing 首页"
          onClick={() => setOpen(false)}
        >
          continuing<span>!</span>
        </a>

        <nav className="nav__links" aria-label="主导航">
          {NAV_SECTIONS.map(({ id, n, label }) => (
            <a
              key={id}
              href={`#${id}`}
              aria-current={current === id ? 'page' : undefined}
              onClick={() => setOpen(false)}
            >
              <i data-n={n} />
              {label}
            </a>
          ))}
        </nav>

        <div className="nav__tools">
          <div className="mode" role="group" aria-label="网站视觉版本">
            <button
              type="button"
              aria-pressed={mode === 'quiet'}
              onClick={() => onMode('quiet')}
            >
              Minimal
            </button>
            <button
              type="button"
              aria-pressed={mode === 'play'}
              onClick={() => onMode('play')}
            >
              Chaotic
            </button>
          </div>

          <button
            ref={menuBtnRef}
            className="nav__menu"
            type="button"
            aria-label={open ? '关闭菜单' : '打开菜单'}
            aria-expanded={open}
            aria-controls="mobile-menu"
            onClick={() => setOpen((prev) => !prev)}
          >
            <span />
            <span />
          </button>
        </div>
      </header>

      <div id="mobile-menu" className="menu" aria-hidden={!open}>
        <nav aria-label="移动端导航">
          {NAV_SECTIONS.map(({ id, n, label }) => (
            <a key={id} href={`#${id}`} onClick={() => setOpen(false)}>
              <i>{n}</i>
              {label}
            </a>
          ))}
        </nav>
        <p className="label">好的意外，往往发生在动手之后。</p>
      </div>
    </>
  );
}

export function StudioFooter({
  accidents,
  mode,
  onRandomNote,
  onExport,
  onImport,
  onReset,
  onManage,
}: {
  accidents: number;
  mode: StudioMode;
  onRandomNote: () => void;
  onExport: () => void;
  onImport: (file: File) => void;
  onReset: () => void;
  onManage?: () => void;
}) {
  const fileInput = useRef<HTMLInputElement>(null);

  return (
    <section
      id="contact"
      className="cta tone-red"
      data-tone="red"
      data-cta-stage=""
      aria-labelledby="contact-title"
    >
      <div className="cta__top">
        <p className="label">(06) Your turn · 轮到你了</p>
        <h2 id="contact-title" className="cta__title">
          一起搞点
          <br />
          新名堂.
        </h2>

        <div className="cta__row">
          <div className="cta__actions">
            <a
              className="btn"
              href="https://github.com/continuing2022"
              target="_blank"
              rel="noreferrer"
              data-cursor="Go"
            >
              去 GitHub 找我 <i>→</i>
            </a>
            <button
              type="button"
              className="btn btn--light"
              data-cursor="随机读"
              onClick={onRandomNote}
            >
              随手抽一篇手记 <i>→</i>
            </button>
          </div>
          <p className="cta__note">
            {mode === 'play'
              ? '还记得顶部的立体字母吗？它们掉到这里了——去推推看，或者点击空白处再掉几个物件。'
              : '切回顶部 Chaotic 模式，顶部的立体字母会一路掉到这里任你推着玩。'}
          </p>
        </div>
      </div>

      <div className="cta__pile" data-anchor="pile" aria-hidden="true" />

      <footer className="foot">
        <div className="foot__row">
          <a className="foot__logo" href="#home">
            continuing<span>!</span>
          </a>
          <p className="foot__line">Happy accidents happen · 好的意外，往往发生在动手之后。</p>
          <a
            className="foot__mail"
            href="https://github.com/continuing2022"
            target="_blank"
            rel="noreferrer"
          >
            github.com/continuing2022
          </a>
        </div>

        <div className="foot__row foot__row--small">
          <span>© {new Date().getFullYear()} Continuing Studio</span>
          <span className="foot__accidents">
            Accidents this visit: <b>{String(accidents).padStart(3, '0')}</b>
          </span>
          <span className="foot__social">
            <a href="#work">作品</a>
            <a href="#notes">手记</a>
            <a href="https://github.com/continuing2022/FolioraAgent" target="_blank" rel="noreferrer">
              Foliora
            </a>
            <a href="https://continuing2022.github.io/Stomplike/" target="_blank" rel="noreferrer">
              Stomplike
            </a>
            <a href="https://github.com/continuing2022/Dailo" target="_blank" rel="noreferrer">
              Dailo
            </a>
            <details className="footer-settings">
              <summary>站点设置</summary>
              <div>
                {onManage && (
                  <button type="button" onClick={onManage}>
                    笔记管理
                  </button>
                )}
                <button type="button" onClick={onExport}>
                  导出本地备份
                </button>
                <button type="button" onClick={() => fileInput.current?.click()}>
                  导入本地备份
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (
                      window.confirm('恢复后会清除当前浏览器内的自定义笔记和阅读状态。确定恢复初始数据？')
                    ) {
                      onReset();
                    }
                  }}
                >
                  恢复本地数据
                </button>
                <input
                  ref={fileInput}
                  type="file"
                  accept=".json,application/json"
                  hidden
                  onChange={(event) => {
                    const file = event.currentTarget.files?.[0];
                    if (file) onImport(file);
                    event.currentTarget.value = '';
                  }}
                />
              </div>
            </details>
          </span>
          <span>Made with Three.js and a little madness</span>
        </div>
      </footer>
    </section>
  );
}
