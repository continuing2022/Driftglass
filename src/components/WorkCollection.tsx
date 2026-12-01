import { useCallback, useEffect, useRef, useState, type PointerEvent } from 'react';
import { CRAFT_PROJECTS } from '../data/projects';
import { frameSeconds } from '../lib/motion';
import type { CraftProject } from '../types/space';
import type { StudioMode } from '../lib/studioLocation';
import { WorkCover } from './WorkCover';
import type { WorkRingController } from './workRing';

const FILTERS = [['all', '全部'], ['web', 'Web 与工具'], ['mobile', '移动端']] as const;
const count = CRAFT_PROJECTS.length;
const projectNumber = (index: number) => String(index + 1).padStart(2, '0');

type OpenWork = (project: CraftProject) => void;
type WorkFilter = (typeof FILTERS)[number][0];

export function WorkCollection({ mode, reducedMotion, onOpen }: {
  mode: StudioMode;
  reducedMotion: boolean;
  onOpen: OpenWork;
}) {
  const [filter, setFilter] = useState<WorkFilter>('all');
  return mode === 'play' && !reducedMotion
    ? <WorkShowcase onOpen={onOpen} />
    : <WorkGrid mode={mode} reducedMotion={reducedMotion} filter={filter} onFilter={setFilter} onOpen={onOpen} />;
}

function WorkShowcase({ onOpen }: { onOpen: OpenWork }) {
  const [selected, setSelected] = useState(0);
  const [ready, setReady] = useState(false);
  const selectedRef = useRef(0);
  const surface = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const ring = useRef<WorkRingController>(null);
  const openRef = useRef(onOpen);
  openRef.current = onOpen;
  const project = CRAFT_PROJECTS[selected];

  const select = useCallback((index: number) => {
    selectedRef.current = index;
    setSelected(index);
  }, []);

  useEffect(() => {
    const element = surface.current;
    const glCanvas = canvas.current;
    if (!element || !glCanvas) return;
    let mounted = true;
    void import('./workRing').then(({ createWorkRing }) => {
      if (!mounted) return;
      ring.current = createWorkRing(element, glCanvas, CRAFT_PROJECTS, {
        getSelected: () => selectedRef.current,
        onChange: select,
        onOpen: (item) => openRef.current(item),
        onReady: setReady,
      });
    }).catch(() => {
      if (mounted) setReady(false);
    });
    return () => {
      mounted = false;
      ring.current?.dispose();
      ring.current = null;
    };
  }, [select]);

  function step(direction: number) {
    if (!ring.current?.step(direction)) select((selectedRef.current + direction + count) % count);
  }

  return (
    <div className="work-collection work-collection--showcase">
      <div
        className="work-hero"
        data-ring-ready={ready || undefined}
        onKeyDown={(event) => {
          if (ready || (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight')) return;
          event.preventDefault();
          step(event.key === 'ArrowRight' ? 1 : -1);
        }}
      >
        <div ref={surface} className="work-ring" aria-hidden="true">
          <canvas ref={canvas} className="work-hero__canvas" />
        </div>
        <header className="work-hero__heading">
          <h1 id="work-title">作品<sup>（{count}）</sup></h1>
        </header>
        {!ready && (
          <div className="work-hero__fallback">
            <button type="button" data-cursor="打开" aria-label={`打开 ${project.title}`} onClick={() => onOpen(project)}>
              <WorkCover key={project.id} project={project} />
            </button>
          </div>
        )}
        {ready && (
          <p className="work-hero__hint">
            <span className="only-fine">拖动旋转</span><span className="only-coarse">滑动旋转</span>
          </p>
        )}
        <div className="work-hero__controls" role="group" aria-label="浏览作品">
          <button type="button" className="ring-ui__btn" onClick={() => step(-1)} aria-label="上一件作品">←</button>
          <div className="work-hero__caption" aria-live="polite" aria-atomic="true">
            <span className="work-hero__number">{projectNumber(selected)} / {projectNumber(count - 1)}</span>
            <b>{project.title}</b>
            <span className="work-hero__domain">{project.domain}</span>
          </div>
          <button type="button" className="ring-ui__btn" onClick={() => step(1)} aria-label="下一件作品">→</button>
          <button type="button" className="work-hero__open" onClick={() => onOpen(project)} data-cursor="打开" aria-haspopup="dialog">
            打开作品 <span aria-hidden="true">↗</span>
          </button>
        </div>
      </div>
      <WorkIndex onOpen={onOpen} />
    </div>
  );
}

function IndexCover({ project }: { project: CraftProject }) {
  const [failed, setFailed] = useState(false);
  return failed
    ? <WorkCover project={project} />
    : <img src={project.coverTexture} alt="" onError={() => setFailed(true)} />;
}

function WorkIndex({ onOpen }: { onOpen: OpenWork }) {
  const [preview, setPreview] = useState<CraftProject>();
  const previewRef = useRef<HTMLDivElement>(null);
  const motion = useRef({ frame: 0, time: 0, x: 0, y: 0, targetX: 0, targetY: 0, rotation: 0 });
  const finePointer = useRef(window.matchMedia('(hover: hover) and (pointer: fine)'));

  useEffect(() => {
    const follower = motion.current;
    return () => cancelAnimationFrame(follower.frame);
  }, []);

  function movePreview(now: number) {
    const shot = previewRef.current;
    const follower = motion.current;
    follower.frame = 0;
    if (!shot) return;
    const dt = frameSeconds(now, follower.time);
    follower.time = now;
    const dx = follower.targetX - follower.x;
    const dy = follower.targetY - follower.y;
    const follow = 1 - Math.exp(-dt * 12);
    follower.x += dx * follow;
    follower.y += dy * follow;
    follower.rotation += (Math.max(-12, Math.min(12, dx * 0.12)) - follower.rotation) * follow;
    shot.style.translate = `${follower.x}px ${follower.y}px`;
    shot.style.rotate = `${follower.rotation}deg`;
    if (Math.abs(dx) + Math.abs(dy) + Math.abs(follower.rotation) > 0.25) {
      follower.frame = requestAnimationFrame(movePreview);
    } else {
      follower.time = 0;
    }
  }

  function trackPreview(event: PointerEvent, project: CraftProject) {
    const shot = previewRef.current;
    if (!shot || event.pointerType !== 'mouse' || !finePointer.current.matches) return;
    const follower = motion.current;
    follower.targetX = Math.max(8, Math.min(event.clientX + 24, window.innerWidth - shot.offsetWidth - 8));
    follower.targetY = Math.max(8, Math.min(event.clientY - shot.offsetHeight / 2, window.innerHeight - shot.offsetHeight - 8));
    if (!shot.classList.contains('is-on')) {
      follower.x = follower.targetX;
      follower.y = follower.targetY;
      follower.rotation = 0;
      shot.style.translate = `${follower.x}px ${follower.y}px`;
      shot.style.rotate = '0deg';
    }
    shot.classList.add('is-on');
    setPreview(project);
    if (!follower.frame) follower.frame = requestAnimationFrame(movePreview);
  }

  function hidePreview() {
    const follower = motion.current;
    cancelAnimationFrame(follower.frame);
    follower.frame = follower.time = 0;
    previewRef.current?.classList.remove('is-on');
  }

  return (
    <>
      <ol className="work-index" aria-label="作品索引" onPointerLeave={hidePreview}>
        {CRAFT_PROJECTS.map((project, index) => (
          <li key={project.id}>
            <button type="button"
              onPointerEnter={(event) => trackPreview(event, project)}
              onPointerMove={(event) => trackPreview(event, project)}
              onClick={() => {
                hidePreview();
                onOpen(project);
              }}>
              <span>{projectNumber(index)}</span><b>{project.title}</b><span>{project.domain}</span><i aria-hidden="true">↗</i>
            </button>
          </li>
        ))}
      </ol>
      <div ref={previewRef} className="work-index__preview w-preview" aria-hidden="true">
        {preview && <IndexCover key={preview.id} project={preview} />}
      </div>
    </>
  );
}

function WorkGrid({ mode, reducedMotion, filter, onFilter, onOpen }: {
  mode: StudioMode;
  reducedMotion: boolean;
  filter: WorkFilter;
  onFilter: (filter: WorkFilter) => void;
  onOpen: OpenWork;
}) {
  const projects = CRAFT_PROJECTS.filter((project) => filter === 'all' || project.type === filter);

  return (
    <div className="work-collection" data-mode={mode}>
      <div className="work-filters" role="group" aria-label="筛选作品">
        {FILTERS.map(([value, label]) => (
          <button className="chip" type="button" key={value} aria-pressed={filter === value}
            onClick={() => onFilter(value)}>{label}</button>
        ))}
        <output>{projects.length} 件作品</output>
      </div>
      <div className="work-grid">
        {projects.map((project) => (
          <WorkGridCard key={project.id} project={project} mode={mode} reducedMotion={reducedMotion} onOpen={onOpen} />
        ))}
      </div>
    </div>
  );
}

export function WorkGridCard({ project, mode, reducedMotion, onOpen }: {
  project: CraftProject;
  mode: StudioMode;
  reducedMotion: boolean;
  onOpen: OpenWork;
}) {
  return (
    <article id={`project-${project.id}`}>
      <button type="button" className="reel__frame" onClick={() => onOpen(project)}
        aria-haspopup="dialog" aria-label={`打开 ${project.title}`}
        onPointerMove={(event) => {
          if (reducedMotion || event.pointerType === 'touch') return;
          if (mode === 'quiet' && !window.matchMedia('(hover: hover) and (pointer: fine)').matches) return;
          const rect = event.currentTarget.getBoundingClientRect();
          const x = (event.clientX - rect.left) / rect.width;
          const y = (event.clientY - rect.top) / rect.height;
          for (const [property, value] of Object.entries({
            '--tilt-x': `${(0.5 - y) * (mode === 'quiet' ? 5 : 8)}deg`,
            '--tilt-y': `${(x - 0.5) * (mode === 'quiet' ? 6 : 10)}deg`,
            '--light-x': `${x * 100}%`,
            '--light-y': `${y * 100}%`,
          })) event.currentTarget.style.setProperty(property, value);
        }}
        onPointerLeave={(event) => event.currentTarget.removeAttribute('style')}>
        <WorkCover project={project} />
      </button>
      <h3>{project.title}</h3>
      <p>{project.domain}</p>
    </article>
  );
}
