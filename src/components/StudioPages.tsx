import { useEffect, useRef, type MouseEvent } from 'react';
import { STUDIO_PAGE_LABELS, studioHref, type StudioMode, type StudioPage } from '../lib/studioLocation';
import { isStudioLinkClick } from './StudioNavigation';

const NEXT_PAGE = { work: 'notes', notes: 'home' } as const;

export function NextStudioPage({ page, mode, automatic, onNavigate }: {
  page: Exclude<StudioPage, 'home'>;
  mode: StudioMode;
  automatic: boolean;
  onNavigate: (page: StudioPage) => void;
}) {
  const next = NEXT_PAGE[page];
  const rail = useRef<HTMLElement>(null);
  const bar = useRef<HTMLElement>(null);
  useEffect(() => {
    const element = rail.current;
    if (mode !== 'play' || !element) return;
    let frame = 0;
    let timer = 0;
    let armed = false;
    function update() {
      frame = 0;
      if (!element) return;
      const bounds = element.getBoundingClientRect();
      const viewport = window.innerHeight;
      const top = bounds.top - Math.max(0, viewport - bounds.height);
      const progress = Math.max(0, Math.min(1, 1 - top / (viewport * .96)));
      if (bar.current) bar.current.style.transform = `scaleX(${progress})`;
      const atBottom = window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 4;
      if (automatic && armed && atBottom && progress > .985 && !document.querySelector('dialog[open]')) {
        if (!timer) timer = window.setTimeout(() => onNavigate(next), 450);
      } else {
        window.clearTimeout(timer);
        timer = 0;
      }
    }
    function schedule() {
      if (!frame) frame = requestAnimationFrame(update);
    }
    function onScroll() {
      armed = true;
      schedule();
    }
    update();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', schedule);
    return () => {
      window.clearTimeout(timer);
      cancelAnimationFrame(frame);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', schedule);
    };
  }, [automatic, mode, next, onNavigate]);

  function follow(event: MouseEvent<HTMLAnchorElement>) {
    if (!isStudioLinkClick(event)) return;
    event.preventDefault();
    onNavigate(next);
  }

  if (mode === 'quiet') {
    return (
      <footer className="studio-next-minimal tone-paper" data-tone="paper">
        <a href={studioHref(next, mode)} onClick={follow}>
          <span>下一页</span>
          <strong>{STUDIO_PAGE_LABELS[next]}</strong>
          <i aria-hidden="true">→</i>
        </a>
      </footer>
    );
  }

  return (
    <footer className="studio-next" ref={rail} data-tone="red">
      <a href={studioHref(next, mode)} onClick={follow}>
        <small>下一站</small>
        <strong className="next__title">{STUDIO_PAGE_LABELS[next]}</strong>
        <span className="next__title">{next === 'home' ? '↑' : '↓'}</span>
        <span className="next__bar" aria-hidden="true"><i ref={bar} /></span>
      </a>
    </footer>
  );
}
