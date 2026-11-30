import { ArrowDown, ArrowUpRight, Play, Terminal, Utensils } from 'lucide-react';
import { terminalCutout } from '../lib/siteArtwork';
import foodNotePhoto from '../assets/resource/foodnote-sample.jpg';
import type { CraftProject } from '../types/space';

interface PosterHomeProps {
  featuredProjects: CraftProject[];
  onExperience: (project: CraftProject) => void;
}

const EXPERIENCE = [
  {
    company: '微购科技', role: '前端开发工程师', period: '2026.03 – 至今',
    summary: '负责 Kuikly H5 宿主重构与首屏加载优化。',
  },
  {
    company: '海康威视', role: '前端工程师', period: '2025.11 – 2026.03',
    summary: '开发可视化证卡编辑器，实现大文件断点续传。',
  },
  {
    company: '嘉为科技', role: '前端实习生', period: '2025.05 – 2025.09',
    summary: '重构业务表单组件，改进实时数据同步。',
  },
];

export function PosterHome({ featuredProjects, onExperience }: PosterHomeProps) {
  return (
    <>
      <section id="home" className="poster-hero" aria-labelledby="home-title">
        <div className="poster-hero-inner page-width">
          <div className="poster-copy">
            <div className="poster-byline">前端与跨端开发</div>
            <div className="poster-intro">
              <h1 id="home-title">张凯能 <span>Continuing</span></h1>
              <p>我主要做 Web 工程化和复杂交互，也做独立项目、写技术笔记。</p>
            </div>
            <section className="poster-experience" aria-labelledby="experience-title">
              <h2 id="experience-title">工作与实习经历</h2>
              <ul>
                {EXPERIENCE.map(({ company, role, period, summary }) => (
                  <li key={company}>
                    <div className="poster-experience-header">
                      <p><strong>{company}</strong><span>{role}</span></p>
                      <span className="poster-experience-period">{period}</span>
                    </div>
                    <p className="poster-experience-summary">{summary}</p>
                  </li>
                ))}
              </ul>
            </section>
            <div className="poster-actions">
              <a className="poster-button poster-button-primary" href="#selected-work">
                体验精选作品 <ArrowDown size={18} aria-hidden="true" />
              </a>
              <a className="poster-button poster-button-plain" href="https://github.com/continuing2022" target="_blank" rel="noreferrer">
                GitHub <ArrowUpRight size={16} aria-hidden="true" />
              </a>
            </div>
          </div>

          <div className="poster-visual" aria-hidden="true">
            <div className="poster-art">
              <div className="poster-art-grid" />
              <div className="poster-zigzag" />
              <div className="poster-star poster-star-top" />
              <div className="poster-art-circle" />
              {terminalCutout
                ? <img className="poster-terminal" src={terminalCutout} alt="" width="960" height="960" fetchPriority="high" />
                : <Terminal className="poster-terminal poster-terminal-fallback" strokeWidth={1.2} />}
              <div className="poster-star poster-star-bottom" />
              <div className="poster-orbit" />
            </div>
            <p className="poster-title">
              <span>MAKE.</span><span className="poster-title-offset">BREAK.</span><span className="poster-title-pink">REPEAT.</span>
            </p>
          </div>
        </div>
      </section>

      <section className="poster-work" id="selected-work" aria-labelledby="selected-title">
        <div className="page-width">
          <header className="poster-section-head">
            <h2 id="selected-title">精选作品<span>.</span></h2>
            <a className="poster-inline-link" href="#work">全部作品</a>
          </header>
          <div className="poster-projects">
            {featuredProjects.map((project) => (
              <button className="poster-project" type="button" key={project.id} onClick={() => onExperience(project)} aria-haspopup="dialog">
                <span className="poster-project-art" data-project={project.id} aria-hidden="true">
                  {project.id === 'foliora' && (
                    <span className="poster-chat-cover">
                      <span><Terminal size={15} /> Foliora</span>
                      <i /><i /><i />
                    </span>
                  )}
                  {project.id === 'foodnote' && (
                    <span className="poster-food-cover">
                      <img src={foodNotePhoto} alt="" loading="lazy" />
                      <span><Utensils size={12} /> 食光手账</span>
                    </span>
                  )}
                  {project.id === 'stomplike' && <span className="pixel-stage"><span /><span /><span /><i /></span>}
                </span>
                <span className="poster-project-caption">
                  <span><strong>{project.title}</strong><small>{project.experienceLabel}</small></span>
                  <Play size={21} aria-hidden="true" />
                </span>
              </button>
            ))}
          </div>
        </div>
      </section>
    </>
  );
}
