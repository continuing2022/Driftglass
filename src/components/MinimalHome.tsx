import type { MouseEvent } from 'react';
import { CAPABILITY_ITEMS } from '../data/capabilities';
import { CATEGORY_META } from '../data/curatedData';
import { CRAFT_PROJECTS } from '../data/projects';
import { STUDIO_PAGE_LABELS, studioHref, type StudioPage } from '../lib/studioLocation';
import type { SpaceCard } from '../types/space';
import { useCraftPreview } from './CraftView';
import { ParticleWord } from './StudioHome';
import { FooterSettings, isStudioLinkClick, type FooterSettingsActions } from './StudioNavigation';
import { WorkGridCard } from './WorkCollection';
import './minimalHome.css';

const PAGES = ['home', 'work', 'notes'] as const;
const GITHUB_PROFILE = 'https://github.com/continuing2022';
const REPOSITORIES = [...new Set(CRAFT_PROJECTS.flatMap((project) =>
  project.repoUrls.flatMap(({ url }) =>
    url.startsWith(`${GITHUB_PROFILE}/`) ? [url.slice(GITHUB_PROFILE.length + 1).split('/')[0]] : [],
  ),
))];

type MinimalHomeProps = {
  cards: SpaceCard[];
  loading: boolean;
  loadError: string;
  reduceMotion: boolean;
  requestedProjectId: string | null;
  onClearRequestedProject: () => void;
  onNavigate: (page: StudioPage) => void;
  onSelectCard: (card: SpaceCard) => void;
  onRandomNote: () => void;
  onChooseChaotic: () => void;
  settings: FooterSettingsActions;
};

export function MinimalHome({
  cards, loading, loadError, reduceMotion, requestedProjectId, onClearRequestedProject,
  onNavigate, onSelectCard, onRandomNote, onChooseChaotic, settings,
}: MinimalHomeProps) {
  const { openProject, projectDialog } = useCraftPreview({ reduceMotion, requestedProjectId, onClearRequestedProject });
  const notesHref = studioHref('notes', 'quiet');
  const chaoticHref = studioHref('home', 'play');

  function follow(event: MouseEvent<HTMLAnchorElement>, action: () => void) {
    if (!isStudioLinkClick(event)) return;
    event.preventDefault();
    action();
  }

  return (
    <div className="minimal-home tone-paper">
      <section id="home" className="quiet-hero" data-tone="paper" aria-labelledby="home-title">
        <div className="minimal-frame quiet-hero__inner">
          <div className="quiet-copy">
            <p className="minimal-eyebrow" data-intro="">Continuing · Independent Maker</p>
            <h1 id="home-title" tabIndex={-1} data-intro="">
              把想法做出来，
              <span>把过程写清楚。</span>
            </h1>
            <p className="quiet-lede" data-intro="">
              这里收录六个可以亲手试玩的独立开发作品，以及围绕 AI Agent、跨端架构与界面工程写下的实战手记。
            </p>
            <div className="quiet-actions" data-intro="">
              <a className="btn" href="#work">浏览代表作品 <i aria-hidden="true">→</i></a>
              <a className="btn btn--ghost" href={notesHref} onClick={(event) => follow(event, () => onNavigate('notes'))}>
                阅读工作手记 <i aria-hidden="true">→</i>
              </a>
            </div>
          </div>
          <figure className="quiet-figure" data-intro="">
            <ParticleWord reducedMotion={reduceMotion} />
            <figcaption>
              {reduceMotion ? 'make! · Continuing Studio' : '移动指针穿过字样，观察点阵如何呼吸避让。'}
            </figcaption>
          </figure>
        </div>
      </section>

      <section id="manifesto" className="minimal-band" data-tone="paper" aria-labelledby="minimal-idea">
        <div className="minimal-frame minimal-idea" data-reveal="">
          <h2 id="minimal-idea" className="minimal-eyebrow">理念</h2>
          <p>
            Continuing 是一间独立造物室，做日常顺手的工具，也做值得反复试玩的游戏和交互实验。
            我在前端、跨端工程和 AI Agent 的实践里打磨细节，并把做过的取舍写下来。
          </p>
        </div>
      </section>

      <section id="work" className="minimal-band" data-tone="paper" aria-labelledby="work-title">
        <div className="minimal-frame">
          <header className="minimal-heading" data-reveal="">
            <h2 id="work-title">代表作品 <span>从日常问题出发。</span></h2>
            <a className="minimal-link" href={studioHref('work', 'quiet')} onClick={(event) => follow(event, () => onNavigate('work'))}>
              全部作品 <span aria-hidden="true">→</span>
            </a>
          </header>
          <div className="work-grid minimal-work-grid" data-reveal="">
            {CRAFT_PROJECTS.map((project) => (
              <WorkGridCard key={project.id} project={project} mode="quiet" reducedMotion={reduceMotion} onOpen={openProject} />
            ))}
          </div>
        </div>
      </section>

      <section id="capabilities" className="minimal-band" data-tone="paper" aria-labelledby="minimal-capabilities">
        <div className="minimal-frame">
          <header className="minimal-heading" data-reveal="">
            <h2 id="minimal-capabilities">能做什么 <span>从应用到交互实验。</span></h2>
          </header>
          <ul className="minimal-capabilities" data-reveal="">
            {CAPABILITY_ITEMS.map((item) => {
              const project = 'projectId' in item && CRAFT_PROJECTS.find(({ id }) => id === item.projectId);
              return (
                <li key={item.title}>
                  <h3>
                    {project ? (
                      <button type="button" className="minimal-link" aria-haspopup="dialog" onClick={() => openProject(project)}>
                        {item.title} <span aria-hidden="true">↗</span>
                      </button>
                    ) : item.title}
                  </h3>
                  <p>{item.desc}</p>
                </li>
              );
            })}
          </ul>
        </div>
      </section>

      <section id="notes" className="minimal-band" data-tone="paper" aria-labelledby="minimal-notes">
        <div className="minimal-frame">
          <header className="minimal-heading" data-reveal="">
            <h2 id="minimal-notes">工作手记 <span>最近写下的几篇。</span></h2>
            <a className="minimal-link" href={notesHref} onClick={(event) => follow(event, () => onNavigate('notes'))}>
              全部手记 <span aria-hidden="true">→</span>
            </a>
          </header>
          {cards.length > 0 ? (
            <ul className="minimal-notes" data-reveal="">
              {cards.slice(0, 3).map((card) => (
                <li key={card.id}>
                  <button type="button" aria-haspopup="dialog" onClick={() => onSelectCard(card)}>
                    <strong>{card.title}</strong>
                    <span>{CATEGORY_META[card.category].shortLabel}</span>
                    <time dateTime={card.updatedAt}>{card.updatedAt.slice(0, 10)}</time>
                    <i aria-hidden="true">↗</i>
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <p role="status">
              {loading ? '正在加载手记…' : loadError ? '暂时无法加载手记。' : '手记还没有公开。'}
            </p>
          )}
        </div>
      </section>

      <section id="contact" className="minimal-band minimal-cta tone-ink" data-tone="ink" aria-labelledby="contact-title">
        <div className="minimal-frame" data-reveal="">
          <h2 id="contact-title">有想法？一起把它做出来。</h2>
          <div className="minimal-cta__actions">
            <a className="btn btn--light" href={GITHUB_PROFILE} target="_blank" rel="noreferrer">
              前往 GitHub <i aria-hidden="true">↗</i>
            </a>
            <button type="button" className="btn btn--ghost" aria-haspopup="dialog" disabled={!cards.length} onClick={onRandomNote}>
              随手抽一篇手记 <i aria-hidden="true">→</i>
            </button>
          </div>
          <a className="minimal-link" href={chaoticHref} onClick={(event) => follow(event, onChooseChaotic)}>
            想看热闹的版本？切到 Chaotic <span aria-hidden="true">→</span>
          </a>
        </div>
      </section>

      <footer className="minimal-footer" data-tone="paper">
        <div className="minimal-frame">
          <div className="minimal-footer__columns">
            <div>
              <a className="minimal-footer__brand" href={studioHref('home', 'quiet')} onClick={(event) => follow(event, () => onNavigate('home'))}>
                continuing<span>!</span>
              </a>
              <p>做独立作品，写开发手记。</p>
            </div>
            <nav aria-label="页脚导航">
              <h2 className="minimal-eyebrow">页面</h2>
              {PAGES.map((page) => (
                <a key={page} href={studioHref(page, 'quiet')} onClick={(event) => follow(event, () => onNavigate(page))}>
                  {STUDIO_PAGE_LABELS[page]}
                </a>
              ))}
            </nav>
            <div>
              <h2 className="minimal-eyebrow">版本</h2>
              <p><strong aria-current="true">Minimal</strong> · <a href={chaoticHref} onClick={(event) => follow(event, onChooseChaotic)}>Chaotic</a></p>
            </div>
            <div>
              <h2 className="minimal-eyebrow">联系</h2>
              <a href={GITHUB_PROFILE} target="_blank" rel="noreferrer">GitHub <span aria-hidden="true">↗</span></a>
              {REPOSITORIES.map((repository) => (
                <a key={repository} href={`${GITHUB_PROFILE}/${repository}`} target="_blank" rel="noreferrer">{repository}</a>
              ))}
            </div>
          </div>
          <div className="minimal-footer__base">
            <span>© {new Date().getFullYear()} Continuing Studio</span>
            <span>Made with care and a little madness</span>
            <FooterSettings {...settings} />
          </div>
        </div>
      </footer>
      {projectDialog}
    </div>
  );
}
