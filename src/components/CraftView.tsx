import { lazy, Suspense, useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Play, X } from 'lucide-react';
import { CRAFT_PROJECTS } from '../data/projects';
import type { CraftProject, CraftScreenshot, MobileCraftProject } from '../types/space';
import { MobileScreen, MobileShowcaseStage } from './MobileShowcaseStage';
import { WorkCover } from './WorkCover';
import { WorkCollection } from './WorkCollection';
import type { StudioMode } from './StudioHome';
import { StageLoading, WebProjectStage } from './WebProjectStage';
import './workShowcase.css';

const CraftDemo = lazy(() => import('./CraftDemos'));
const desktopReel = window.matchMedia('(min-width: 821px) and (hover: hover) and (pointer: fine)');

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

export function useCraftPreview({
  reduceMotion,
  requestedProjectId,
  onClearRequestedProject,
}: {
  reduceMotion: boolean;
  requestedProjectId?: string | null;
  onClearRequestedProject?: () => void;
}) {
  const [preview, setPreview] = useState<Preview>();

  const openProject = useCallback((project: CraftProject) => {
    setPreview({ project, mode: 'details' });
  }, []);

  useEffect(() => {
    if (!requestedProjectId) return;
    const found = CRAFT_PROJECTS.find((project) => project.id === requestedProjectId);
    if (found) openProject(found);
    onClearRequestedProject?.();
  }, [requestedProjectId, onClearRequestedProject, openProject]);

  const projectDialog = preview && (
    <CraftPreviewModal
      preview={preview}
      reduceMotion={reduceMotion}
      onClose={() => setPreview(undefined)}
      onPreview={setPreview}
    />
  );

  return { openProject, projectDialog };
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
  const { openProject, projectDialog } = useCraftPreview({ reduceMotion, requestedProjectId, onClearRequestedProject });
  const [isDesktop, setIsDesktop] = useState(() => desktopReel.matches);
  const sectionRef = useRef<HTMLElement>(null);
  const trackRef = useRef<HTMLDivElement>(null);
  const progressBarRef = useRef<HTMLElement>(null);

  useEffect(() => {
    const onChange = () => setIsDesktop(desktopReel.matches);
    desktopReel.addEventListener('change', onChange);
    return () => desktopReel.removeEventListener('change', onChange);
  }, []);

  const horizontalSticky = !standalone && !reduceMotion && isDesktop;
  const standaloneShowcase = mode === 'play' && !reduceMotion;

  useLayoutEffect(() => {
    const section = sectionRef.current;
    const track = trackRef.current;
    const bar = progressBarRef.current;
    if (!horizontalSticky || !section || !track || !bar) return;
    let maxShift = 0;
    let progress = -1;

    const update = () => {
      const next = Math.max(0, Math.min(1, -section.getBoundingClientRect().top / Math.max(1, maxShift)));
      if (next === progress) return;
      progress = next;
      track.style.transform = `translate3d(${-progress * maxShift}px, 0, 0)`;
      bar.style.transform = `scaleX(${progress})`;
    };

    const measure = () => {
      maxShift = Math.max(0, track.offsetWidth - section.clientWidth);
      section.style.setProperty('--reel-distance', `${maxShift}px`);
      progress = -1;
      update();
    };

    measure();
    const layoutObserver = new ResizeObserver(measure);
    layoutObserver.observe(track);
    window.addEventListener('scroll', update, { passive: true });
    window.addEventListener('resize', measure);
    return () => {
      layoutObserver.disconnect();
      window.removeEventListener('scroll', update);
      window.removeEventListener('resize', measure);
      section.style.removeProperty('--reel-distance');
      track.style.removeProperty('transform');
      bar.style.removeProperty('transform');
    };
  }, [horizontalSticky]);

  if (standalone) {
    return (
      <section id="work" className={`studio-interior studio-work ${standaloneShowcase ? 'studio-work--showcase' : ''} ${mode === 'play' ? 'tone-ink' : 'tone-paper'}`}
        data-tone={mode === 'play' ? 'ink' : 'paper'} aria-labelledby="work-title">
        {!standaloneShowcase && (
          <header className="studio-interior__intro" data-reveal="">
            <p className="label">Continuing Studio</p>
            <h1 id="work-title">独立作品</h1>
            <p>六个从日常问题长出来的工具、应用和实验。</p>
          </header>
        )}
        <WorkCollection mode={mode} reducedMotion={reduceMotion} onOpen={openProject} />
        {projectDialog}
      </section>
    );
  }

  return (
    <section
      id="work"
      ref={sectionRef}
      className={`reel ${horizontalSticky ? 'reel--sticky' : 'reel--grid'} tone-ink`}
      data-tone="ink"
      aria-labelledby="work-title"
    >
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
          aria-label="代表作品列表"
          onFocus={(event) => {
            if (!horizontalSticky || !event.target.matches(':focus-visible')) return;
            const section = sectionRef.current;
            const item = event.target.closest<HTMLElement>('.reel__item');
            if (!section || !item) return;
            const viewport = section.clientWidth;
            const bounds = event.target.getBoundingClientRect();
            if (bounds.left >= 0 && bounds.right <= viewport) return;
            const range = Number.parseFloat(section.style.getPropertyValue('--reel-distance')) || 0;
            const offset = item.offsetLeft + item.offsetWidth / 2 - viewport / 2;
            const start = window.scrollY + section.getBoundingClientRect().top;
            window.scrollTo({ top: start + Math.max(0, Math.min(range, offset)), behavior: 'instant' });
          }}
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
                data-screen={horizontalSticky ? project.coverTexture : undefined}
                aria-haspopup="dialog"
                aria-label={`查看 ${project.title} 作品详情与演示`}
                onClick={() => openProject(project)}
              >
                <div className="reel__cover-inner">
                  <WorkCover project={project} />
                </div>
                <span className="reel__badge">{project.experienceLabel} <span className="reel__badge-arrow">→</span></span>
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
            <a className="reel__more" href="?view=notes" data-cursor="阅读">
              <span className="label">There&apos;s more · 不止于成品</span>
              <span className="reel__more-title">
                全部工程手记 <i>→</i>
              </span>
            </a>
          </article>
        </div>

        <div className="reel__progress" aria-hidden="true">
          <i ref={progressBarRef} />
        </div>
      </div>

      {projectDialog}
    </section>
  );
}
