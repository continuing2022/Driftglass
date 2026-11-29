import { ArrowUpRight, Dumbbell, Hammer, MapPin, PenLine, Radio, Shuffle } from 'lucide-react';
import type { CityFootprint, SpaceCard, WorkoutRecord } from '../types/space';
import { CRAFT_PROJECTS, CATEGORY_META } from '../data/curatedData';
import { footprintPhotos } from '../lib/travelGeography';

interface NowBoardProps {
  latestNote?: SpaceCard;
  latestFootprint?: CityFootprint;
  latestWorkout?: WorkoutRecord;
  counts: { projects: number; notes: number; cities: number; workouts: number };
  onOpenNote: (card: SpaceCard) => void;
  onPickRandomNote: () => void;
}

const dot = (date: string) => date.replaceAll('-', '.');

/** "此刻." — live studio desk connecting all four chapters right under 选集. */
export function NowBoard({
  latestNote,
  latestFootprint,
  latestWorkout,
  counts,
  onOpenNote,
  onPickRandomNote,
}: NowBoardProps) {
  const building = CRAFT_PROJECTS.find((project) => project.tier === 'wip') ?? CRAFT_PROJECTS[0];
  const photo = latestFootprint ? footprintPhotos(latestFootprint)[0] : undefined;

  return (
    <section className="now-board" aria-labelledby="now-title">
      <div className="page-width">
        <header className="now-head">
          <div>
            <div className="now-status-row">
              <span className="chapter-tag">
                <b>00</b>
                <span>/ STUDIO DESK · LIVE SNAPSHOT</span>
              </span>
              <span className="now-live-pill">
                <Radio size={12} aria-hidden="true" />
                <span>2026 秋冬刊 · 持续造物中</span>
              </span>
            </div>
            <div className="now-title-line">
              <h2 id="now-title" className="now-title">
                此刻<span>.</span>
              </h2>
              <p className="now-subtitle">
                四张桌面便签，速览最近正在打磨的工程、刚写下的思考、走过的街巷与流过的汗。
              </p>
            </div>
          </div>

          <div className="now-head-right">
            <dl className="now-counter" aria-label="站点统计">
              <div><dt>作品</dt><dd>{String(counts.projects).padStart(2, '0')}</dd></div>
              <div><dt>笔记</dt><dd>{String(counts.notes).padStart(2, '0')}</dd></div>
              <div><dt>城市</dt><dd>{String(counts.cities).padStart(2, '0')}</dd></div>
              <div><dt>训练</dt><dd>{String(counts.workouts).padStart(2, '0')}</dd></div>
            </dl>
            <button type="button" className="now-random-btn" onClick={onPickRandomNote}>
              <Shuffle size={14} aria-hidden="true" />
              <span>随机抽读一篇笔记</span>
            </button>
          </div>
        </header>

        <div className="now-grid">
          <a className="now-card" data-tone="blue" href={`#project-${building.id}`}>
            <span className="now-card-tape">
              <Hammer size={14} aria-hidden="true" /> 01 · 正在孵化
            </span>
            <div className="now-card-body">
              <span className="now-card-kicker">{building.statusBadge}</span>
              <strong>{building.title}</strong>
              <p>{building.description}</p>
              <div className="now-mini-tags">
                {building.techStack.slice(0, 3).map((tech) => (
                  <span key={tech}>{tech}</span>
                ))}
              </div>
            </div>
            <span className="now-card-foot">
              <em>{building.domain}</em>
              <ArrowUpRight size={17} aria-hidden="true" />
            </span>
          </a>

          {latestNote && (
            <button
              type="button"
              className="now-card"
              data-tone="periwinkle"
              onClick={() => onOpenNote(latestNote)}
            >
              <span className="now-card-tape">
                <PenLine size={14} aria-hidden="true" /> 02 · 最新手记
              </span>
              <div className="now-card-body">
                <span className="now-card-kicker">
                  {CATEGORY_META[latestNote.category].label}
                </span>
                <strong>{latestNote.title}</strong>
                <p>{latestNote.summary}</p>
                {latestNote.tags.length > 0 && (
                  <div className="now-mini-tags">
                    {latestNote.tags.slice(0, 3).map((t) => (
                      <span key={t}>#{t}</span>
                    ))}
                  </div>
                )}
              </div>
              <span className="now-card-foot">
                <em>
                  {CATEGORY_META[latestNote.category].shortLabel} · {dot(latestNote.updatedAt)}
                </em>
                <ArrowUpRight size={17} aria-hidden="true" />
              </span>
            </button>
          )}

          {latestFootprint && (
            <a className="now-card now-card-photo" data-tone="sand" href="#life">
              <span className="now-card-tape">
                <MapPin size={14} aria-hidden="true" /> 03 · 最近邮戳
              </span>
              {photo && (
                <span className="now-card-image">
                  <img src={photo} alt={`${latestFootprint.city}旅途实拍`} loading="lazy" />
                  <i className="now-photo-tag">{latestFootprint.vibeTag}</i>
                </span>
              )}
              <div className="now-card-body">
                <strong>
                  {latestFootprint.city} · {latestFootprint.provinceOrCountry}
                </strong>
                <p>{latestFootprint.note}</p>
              </div>
              <span className="now-card-foot">
                <em>
                  {dot(latestFootprint.visitedAt)} · {latestFootprint.weather}
                </em>
                <ArrowUpRight size={17} aria-hidden="true" />
              </span>
            </a>
          )}

          {latestWorkout && (
            <a className="now-card" data-tone="pink" href="#pulse">
              <span className="now-card-tape">
                <Dumbbell size={14} aria-hidden="true" /> 04 · 身体脉冲
              </span>
              <div className="now-card-body">
                <span className="now-card-metric">{latestWorkout.primaryMetric}</span>
                <strong>{latestWorkout.title}</strong>
                <p>{latestWorkout.feeling}</p>
              </div>
              <span className="now-card-foot">
                <em>
                  {dot(latestWorkout.date)} · {latestWorkout.durationMin}m · {latestWorkout.calories} kcal
                </em>
                <ArrowUpRight size={17} aria-hidden="true" />
              </span>
            </a>
          )}
        </div>
      </div>
    </section>
  );
}
