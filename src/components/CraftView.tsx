import { lazy, Suspense, useEffect, useRef, useState, type CSSProperties } from 'react';
import { Play, X } from 'lucide-react';
import { CRAFT_PROJECTS } from '../data/projects';
import type { CraftProject, CraftScreenshot, MobileCraftProject } from '../types/space';
import { MobileScreen, MobileShowcaseStage } from './MobileShowcaseStage';
import { WorkCover } from './WorkCover';
import { WorkCollection } from './WorkCollection';
import type { StudioMode } from './StudioHome';
import { StageLoading, WebProjectStage } from './WebProjectStage';

const CraftDemo = lazy(() => import('./CraftDemos'));

type Preview =
  | { project: CraftProject; mode: 'experience' | 'browser' | 'local' | 'details' }
  | { project: MobileCraftProject; mode: 'recording' }
  | { project: MobileCraftProject; mode: 'screen'; screenshot: CraftScreenshot };

function CraftPreviewModal({
  preview,
  reduceMotion,
  onClose,
  onPreview,
}: {
  preview: Preview;
  reduceMotion: boolean;
  onClose: () => void;
  onPreview: (preview: Preview) => void;
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const closeButtonRef = useRef<HTMLButtonElement>(null);
  const { project, mode } = preview;
  const web = project.type === 'web' && (mode === 'browser' || (mode === 'experience' && project.iframeUrl));
  const recording = mode === 'recording';
  const screen = mode === 'screen';
  const details = mode === 'details';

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
      if (previousFocus instanceof HTMLElement) previousFocus.focus({ preventScroll: true });
    };
  }, []);

  useEffect(() => {
    if (dialogRef.current) dialogRef.current.scrollTop = 0;
    closeButtonRef.current?.focus({ preventScroll: true });
  }, [mode]);

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="craft-preview-title"
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
      className={`craft-preview-dialog-shell ${web ? 'is-browser' : recording || screen ? 'is-video' : 'is-demo'}`}
    >
      <div className="craft-preview-dialog">
        <header className="note-dialog-head">
          <div className="note-dialog-meta">
            <span className="note-dialog-mode-title">
              {details
                ? '作品详情'
                : recording
                  ? '实机录屏'
                  : screen
                    ? preview.screenshot.title
                    : web && project.type === 'web' && project.iframeUrl
                      ? '在线体验'
                      : project.id === 'agent-skills'
                        ? '工程案例'
                        : '站内演示'}
            </span>
            <strong className="craft-preview-head-title" id="craft-preview-title">
              {project.title}
            </strong>
          </div>
          <div className="note-dialog-actions craft-preview-actions">
            {!details && (
              <button
                className="note-tool-btn"
                type="button"
                onClick={() => onPreview({ project, mode: 'details' })}
              >
                作品详情
              </button>
            )}
            {project.type === 'mobile' && project.demoVideo && !details && !screen && (
              <button
                type="button"
                className="note-tool-btn"
                onClick={() => onPreview({ project, mode: recording ? 'local' : 'recording' })}
              >
                {recording ? '互动演示' : '实机录屏'}
              </button>
            )}
            {project.type === 'web' && project.iframeUrl && mode === 'local' && (
              <button
                type="button"
                className="note-tool-btn"
                onClick={() => onPreview({ project, mode: 'browser' })}
              >
                打开实站
              </button>
            )}
            <button
              type="button"
              ref={closeButtonRef}
              onClick={onClose}
              aria-label="关闭预览"
              className="note-tool-btn note-tool-close"
              autoFocus
            >
              <X size={18} aria-hidden="true" />
            </button>
          </div>
        </header>

        <div className="craft-preview-body">
          {details ? (
            <div className="project-details">
              <WorkCover project={project} />
              <div className="project-detail-copy">
                <p className="eyebrow">{project.domain}</p>
                <h3>{project.subtitle}</h3>
                <p>{project.description}</p>
                <ul className="project-tech" aria-label="技术栈">
                  {project.techStack.map((tech) => (
                    <li key={tech}>{tech}</li>
                  ))}
                </ul>
                <div className="project-links">
                  <button
                    className="pill pill-solid"
                    type="button"
                    onClick={() => onPreview({ project, mode: 'experience' })}
                  >
                    <Play size={15} aria-hidden="true" /> {project.experienceLabel}
                  </button>
                  {project.type === 'mobile' && project.demoVideo && (
                    <button
                      className="pill"
                      type="button"
                      onClick={() => onPreview({ project, mode: 'recording' })}
                    >
                      实机录屏
                    </button>
                  )}
                  {project.repoUrls.map(({ label, url }) => (
                    <a key={url} className="pill" href={url} target="_blank" rel="noreferrer">
                      {label}
                    </a>
                  ))}
                </div>
                <h4>实现细节</h4>
                <ul className="project-details-list">
                  {project.highlights.map((highlight) => (
                    <li key={highlight}>{highlight}</li>
                  ))}
                </ul>
                {project.type === 'mobile' && (
                  <MobileShowcaseStage
                    project={project}
                    reduceMotion={reduceMotion}
                    onPreview={(index) =>
                      onPreview(
                        index === 2 && project.demoVideo
                          ? { project, mode: 'recording' }
                          : { project, mode: 'screen', screenshot: project.screenshots[index] },
                      )
                    }
                  />
                )}
              </div>
            </div>
          ) : web && project.type === 'web' ? (
            <WebProjectStage
              project={project}
              expanded
              onExperience={() => onPreview({ project, mode: 'local' })}
              onOpenLocal={() => onPreview({ project, mode: 'local' })}
            />
          ) : recording || screen ? (
            <div className="mobile-lightbox">
              <div className="mobile-phone-frame">
                <div className="mobile-phone-display">
                  {recording ? (
                    <video
                      className="mobile-phone-media"
                      src={preview.project.demoVideo}
                      poster={
                        'src' in preview.project.screenshots[2]
                          ? preview.project.screenshots[2].src
                          : undefined
                      }
                      controls
                      autoPlay={!reduceMotion}
                      muted
                      playsInline
                      preload="metadata"
                      aria-label={`${project.title} 实机录屏`}
                    />
                  ) : (
                    <MobileScreen screenshot={preview.screenshot} loading="eager" />
                  )}
                </div>
              </div>
            </div>
          ) : (
            <Suspense fallback={<StageLoading label="正在打开演示…" />}>
              <CraftDemo id={project.id} reducedMotion={reduceMotion} />
            </Suspense>
          )}
        </div>
      </div>
    </dialog>
  );
}

export function CraftView({
  mode,
  reduceMotion,
  standalone = false,
  requestedProjectId,
  onClearRequestedProject,
}: {
  mode: StudioMode;
  reduceMotion: boolean;
  standalone?: boolean;
  requestedProjectId?: string | null;
  onClearRequestedProject?: () => void;
}) {
  const [preview, setPreview] = useState<Preview>();
  const [isDesktop, setIsDesktop] = useState(() => window.innerWidth > 820);
  const sectionRef = useRef<HTMLElement>(null);
  const trackRef = useRef<HTMLDivElement>(null);
  const progressBarRef = useRef<HTMLElement>(null);

  useEffect(() => {
    if (!requestedProjectId) return;
    const found = CRAFT_PROJECTS.find((p) => p.id === requestedProjectId);
    if (found) {
      setPreview({ project: found, mode: 'details' });
    }
    onClearRequestedProject?.();
  }, [requestedProjectId, onClearRequestedProject]);

  useEffect(() => {
    const onResize = () => setIsDesktop(window.innerWidth > 820);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  const horizontalSticky = !standalone && mode === 'play' && !reduceMotion && isDesktop;

  useEffect(() => {
    const track = trackRef.current;
    const bar = progressBarRef.current;
    if (!horizontalSticky) {
      if (track) {
        track.style.transform = '';
        track.style.setProperty('--reel-skew', '0deg');
      }
      if (bar) bar.style.transform = 'scaleX(0)';
      return;
    }

    if (!track) return;
    let raf = 0;
    let lastShift: number | undefined;
    let lastTime = 0;
    let smoothSkew = 0;
    const frames = [...track.querySelectorAll<HTMLElement>('.reel__frame')];

    const updateReel = (now: number) => {
      raf = 0;
      const section = sectionRef.current;
      const trackEl = trackRef.current;
      const barEl = progressBarRef.current;
      if (!section || !trackEl) return;

      const viewport = document.documentElement.clientWidth;
      const inset = trackEl.offsetLeft;
      const maxShift = Math.max(0, trackEl.scrollWidth + inset * 2 - viewport);
      const distance = Math.max(1, maxShift);
      const previous = section.style.getPropertyValue('--reel-distance');
      if (previous !== `${distance}px`) section.style.setProperty('--reel-distance', `${distance}px`);
      const rect = section.getBoundingClientRect();
      const p = Math.max(0, Math.min(1, -rect.top / distance));
      const shiftX = -p * maxShift;
      const dt = Math.max(12, now - (lastTime || now));
      const speed = lastShift === undefined ? 0 : (shiftX - lastShift) / dt;
      lastShift = shiftX;
      lastTime = now;
      const targetSkew = Math.max(-5.2, Math.min(5.2, speed * 2.1));
      smoothSkew += (targetSkew - smoothSkew) * (1 - Math.exp(-dt / 72));

      trackEl.style.transform = `translate3d(${shiftX.toFixed(2)}px, 0, 0)`;
      trackEl.style.setProperty('--reel-skew', `${smoothSkew.toFixed(2)}deg`);
      trackEl.style.setProperty('--reel-fringe', String(Math.min(1, Math.abs(smoothSkew) / 3.8)));
      if (barEl) barEl.style.transform = `scaleX(${p.toFixed(4)})`;

      for (const frame of frames) {
        const item = frame.closest<HTMLElement>('.reel__item');
        if (!item) continue;
        const center = item.offsetLeft + item.offsetWidth / 2 + inset + shiftX;
        const offset = Math.max(-1, Math.min(1, (center - viewport / 2) / (viewport * 0.7)));
        frame.style.setProperty('--edge-y', `${-offset * 24}deg`);
        frame.style.setProperty('--reel-depth', `${-Math.abs(offset) * 70}px`);
        frame.style.setProperty('--reel-dim', String(Math.abs(offset) * 0.32));
      }
      if (Math.abs(smoothSkew) > 0.05) raf = requestAnimationFrame(updateReel);
    };

    const schedule = () => {
      if (!raf) raf = requestAnimationFrame(updateReel);
    };

    updateReel(performance.now());
    const layoutObserver = new ResizeObserver(schedule);
    layoutObserver.observe(track);
    window.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('resize', schedule);
    return () => {
      cancelAnimationFrame(raf);
      layoutObserver.disconnect();
      window.removeEventListener('scroll', schedule);
      window.removeEventListener('resize', schedule);
    };
  }, [horizontalSticky]);

  if (standalone) {
    return (
      <section id="work" className={`studio-interior studio-work ${mode === 'play' ? 'tone-ink' : 'tone-paper'}`}
        data-tone={mode === 'play' ? 'ink' : 'paper'} aria-labelledby="work-title">
        <header className="studio-interior__intro" data-reveal="">
          <p className="label">Continuing Studio</p>
          <h1 id="work-title">独立作品</h1>
          <p>六个从日常问题长出来的工具、应用和实验。</p>
        </header>
        <WorkCollection mode={mode} reducedMotion={reduceMotion} onOpen={(project) => setPreview({ project, mode: 'details' })} />
        {preview && (
          <CraftPreviewModal preview={preview} reduceMotion={reduceMotion} onClose={() => setPreview(undefined)} onPreview={setPreview} />
        )}
      </section>
    );
  }

  return (
    <section
      id="work"
      ref={sectionRef}
      className={`reel ${horizontalSticky ? 'reel--sticky tone-ink' : 'reel--grid'} ${mode === 'quiet' ? 'tone-paper' : 'tone-ink'}`}
      data-tone={mode === 'quiet' ? 'paper' : 'ink'}
      aria-labelledby="work-title"
    >
      {horizontalSticky && (
        <svg className="reel__svg-defs" aria-hidden="true" width="0" height="0">
          <defs>
            <filter id="oops-card-wave" x="-5%" y="-5%" width="110%" height="110%">
              <feTurbulence type="fractalNoise" baseFrequency="0.012 0.028" numOctaves="2" seed="7" result="noise" />
              <feDisplacementMap in="SourceGraphic" in2="noise" scale="10" xChannelSelector="R" yChannelSelector="G" />
            </filter>
          </defs>
        </svg>
      )}
      <div className="reel__sticky">
        <header className="reel__head">
          <p className="label">(03) Selected work · 代表作品</p>
          <h2 id="work-title" className="reel__title">
            亲手做出来的 <em>真家伙.</em>
          </h2>
        </header>

        <div
          className="reel__track"
          ref={trackRef}
          style={{ '--reel-skew': '0deg' } as CSSProperties}
          aria-label="代表作品列表"
        >
          {CRAFT_PROJECTS.map((project, index) => (
            <article
              key={project.id}
              id={`project-${project.id}`}
              className="reel__item"
              aria-labelledby={`work-name-${project.id}`}
            >
              <button
                className="reel__frame"
                type="button"
                data-cursor="体验"
                aria-haspopup="dialog"
                aria-label={`查看 ${project.title} 作品详情与演示`}
                onFocus={(event) => {
                  if (!horizontalSticky || !event.currentTarget.matches(':focus-visible')) return;
                  const frame = event.currentTarget;
                  const bounds = frame.getBoundingClientRect();
                  const track = trackRef.current;
                  const section = sectionRef.current;
                  if (!track || !section || (bounds.left >= 0 && bounds.right <= window.innerWidth)) return;
                  const item = frame.closest<HTMLElement>('.reel__item');
                  const range = Number.parseFloat(section.style.getPropertyValue('--reel-distance')) || 0;
                  if (!item || range <= 0) return;
                  const centerOffset = track.offsetLeft + item.offsetLeft + item.offsetWidth / 2 - window.innerWidth / 2;
                  const scrollTop = window.scrollY + section.getBoundingClientRect().top;
                  window.scrollTo({ top: scrollTop + Math.max(0, Math.min(range, centerOffset)), behavior: 'instant' });
                }}
                onPointerMove={(event) => {
                  if (!horizontalSticky || event.pointerType === 'touch') return;
                  const rect = event.currentTarget.getBoundingClientRect();
                  const x = (event.clientX - rect.left) / rect.width;
                  const y = (event.clientY - rect.top) / rect.height;
                  event.currentTarget.style.setProperty('--tilt-x', `${(0.5 - y) * 11}deg`);
                  event.currentTarget.style.setProperty('--tilt-y', `${(x - 0.5) * 13}deg`);
                  event.currentTarget.style.setProperty('--light-x', `${x * 100}%`);
                  event.currentTarget.style.setProperty('--light-y', `${y * 100}%`);
                }}
                onPointerLeave={(event) => {
                  event.currentTarget.style.removeProperty('--tilt-x');
                  event.currentTarget.style.removeProperty('--tilt-y');
                }}
                onClick={() => setPreview({ project, mode: 'details' })}
              >
                <div className="reel__cover-inner">
                  <WorkCover project={project} />
                </div>
                <span className="reel__badge">{project.experienceLabel} →</span>
              </button>
              <div className="reel__info">
                <span className="reel__num">{String(index + 1).padStart(2, '0')}</span>
                <div className="reel__meta-copy">
                  <h3 id={`work-name-${project.id}`}>{project.title}</h3>
                  <p>{project.subtitle}</p>
                </div>
                <span className="reel__year">{project.domain}</span>
              </div>
            </article>
          ))}

          <article className="reel__item reel__item--more">
            <a className="reel__more" href="#notes" data-cursor="阅读">
              <span className="label">There&apos;s more · 不止于成品</span>
              <span className="reel__more-title">
                全部工程手记 <i>→</i>
              </span>
            </a>
          </article>
        </div>

        <div className="reel__progress" aria-hidden="true">
          <i ref={progressBarRef} style={{ transform: 'scaleX(0)' }} />
        </div>
      </div>

      {preview && (
        <CraftPreviewModal
          preview={preview}
          reduceMotion={reduceMotion}
          onClose={() => setPreview(undefined)}
          onPreview={setPreview}
        />
      )}
    </section>
  );
}
