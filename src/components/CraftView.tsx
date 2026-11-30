import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { ArrowUpRight, Play, X } from 'lucide-react';
import { CRAFT_PROJECTS } from '../data/projects';
import type { CraftProject, CraftScreenshot, MobileCraftProject } from '../types/space';
import { ChapterOpener } from './ChapterOpener';
import { MobileScreen, MobileShowcaseStage } from './MobileShowcaseStage';
import { PosterHome } from './PosterHome';
import { StageLoading, WebProjectStage } from './WebProjectStage';
import './portfolio.css';
import './projectStages.css';

const CraftDemo = lazy(() => import('./CraftDemos'));
const FEATURED_PROJECTS = CRAFT_PROJECTS.slice(0, 3);

type Preview =
  | { project: CraftProject; mode: 'experience' | 'browser' | 'local' | 'details' }
  | { project: MobileCraftProject; mode: 'recording' }
  | { project: MobileCraftProject; mode: 'screen'; screenshot: CraftScreenshot };

function CraftPreviewModal({ preview, reduceMotion, onClose, onPreview }: {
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
              {details ? '工程细节' : recording ? '实机录屏' : screen ? preview.screenshot.title :
                web && project.type === 'web' && project.iframeUrl ? '在线体验' : project.id === 'agent-skills' ? '工程案例' : '站内演示'}
            </span>
            <strong className="craft-preview-head-title" id="craft-preview-title">{project.title}</strong>
          </div>
          <div className="note-dialog-actions craft-preview-actions">
            {project.type === 'mobile' && project.demoVideo && !details && !screen && (
              <button type="button" className="note-tool-btn" onClick={() => onPreview({ project, mode: recording ? 'local' : 'recording' })}>
                {recording ? '互动演示' : '实机录屏'}
              </button>
            )}
            {project.type === 'web' && project.iframeUrl && mode === 'local' && (
              <button type="button" className="note-tool-btn" onClick={() => onPreview({ project, mode: 'browser' })}>
                打开实站
              </button>
            )}
            <button type="button" ref={closeButtonRef} onClick={onClose} aria-label="关闭预览" className="note-tool-btn note-tool-close" autoFocus>
              <X size={18} aria-hidden="true" />
            </button>
          </div>
        </header>

        <div className="craft-preview-body">
          {details ? (
            <ul className="project-details-list">
              {project.highlights.map((highlight) => <li key={highlight}>{highlight}</li>)}
            </ul>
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
                      poster={'src' in preview.project.screenshots[2] ? preview.project.screenshots[2].src : undefined}
                      controls
                      autoPlay={!reduceMotion}
                      muted
                      playsInline
                      preload="metadata"
                      aria-label={`${project.title} 实机录屏`}
                    />
                  ) : <MobileScreen screenshot={preview.screenshot} loading="eager" />}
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

export function CraftView({ reduceMotion }: { reduceMotion: boolean }) {
  const [preview, setPreview] = useState<Preview>();
  const openExperience = (project: CraftProject) => setPreview({ project, mode: 'experience' });

  function openPhone(project: MobileCraftProject, index: number) {
    if (index === 2 && project.demoVideo) {
      setPreview({ project, mode: 'recording' });
    } else {
      setPreview({ project, mode: 'screen', screenshot: project.screenshots[index] });
    }
  }

  return (
    <>
      <PosterHome featuredProjects={FEATURED_PROJECTS} onExperience={openExperience} />
      <section id="work" aria-labelledby="work-title" className="craft-section">
        <ChapterOpener
          num="01"
          kicker="SELECTED WORK"
          titleId="work-title"
          title="作品"
          display={['SHIP', 'IT.']}
          tone="blue"
          lead="点开体验，或展开工程细节，看看每个项目解决了什么问题。"
        />
        <div className="page-width content-page craft-exhibition-grid">
          {CRAFT_PROJECTS.map((project) => (
            <article
              key={project.id}
              id={`project-${project.id}`}
              tabIndex={-1}
              aria-labelledby={`project-title-${project.id}`}
              className="craft-poster-card portfolio-project"
              data-type={project.type}
            >
              <div className="project-info">
                <div className="project-info-copy">
                  <span className="portfolio-project-domain">{project.domain}</span>
                  <h3 id={`project-title-${project.id}`}>{project.title}</h3>
                  <p className="craft-subtitle">{project.subtitle}</p>
                  <p className="craft-description">{project.description}</p>
                </div>
                <div className="project-info-actions">
                  <ul className="craft-tech-tags portfolio-tech-tags" aria-label="技术栈">
                    {project.techStack.map((tech) => <li key={tech}>{tech}</li>)}
                  </ul>
                  <div className="project-actions">
                    <button type="button" aria-haspopup="dialog" className="project-experience" onClick={() => openExperience(project)}>
                      <Play size={14} aria-hidden="true" /> {project.experienceLabel}
                    </button>
                    {project.type === 'mobile' && project.demoVideo && (
                      <button type="button" aria-haspopup="dialog" onClick={() => setPreview({ project, mode: 'recording' })}>
                        实机录屏 <ArrowUpRight size={14} aria-hidden="true" />
                      </button>
                    )}
                    <button type="button" aria-haspopup="dialog" onClick={() => setPreview({ project, mode: 'details' })}>
                      工程细节 <ArrowUpRight size={14} aria-hidden="true" />
                    </button>
                  </div>
                  <div className="project-repo-links">
                    {project.repoUrls.map((repo) => (
                      <a key={repo.url} href={repo.url} target="_blank" rel="noreferrer">
                        {repo.label} <ArrowUpRight size={14} aria-hidden="true" />
                      </a>
                    ))}
                  </div>
                </div>
              </div>

              <div className="project-stage">
                {project.type === 'web' ? (
                  <WebProjectStage
                    project={project}
                    onExperience={() => setPreview({ project, mode: 'local' })}
                    onExpand={() => setPreview({ project, mode: 'browser' })}
                    onOpenLocal={() => setPreview({ project, mode: 'local' })}
                  />
                ) : (
                  <MobileShowcaseStage project={project} reduceMotion={reduceMotion} onPreview={(index) => openPhone(project, index)} />
                )}
              </div>
            </article>
          ))}
        </div>
      </section>
      {preview && <CraftPreviewModal preview={preview} reduceMotion={reduceMotion} onClose={() => setPreview(undefined)} onPreview={setPreview} />}
    </>
  );
}
