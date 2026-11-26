import { ArrowDown, ArrowUpRight, ListChecks, Terminal } from 'lucide-react';
import { CRAFT_PROJECTS } from '../data/curatedData';
import { terminalCutout, todayPreviewUrl } from '../lib/siteArtwork';

const featuredProjects = [
  { id: 'dailo', label: '本地习惯打卡' },
  { id: 'stomplike', label: '像素跳跃游戏' },
  { id: 'feishu-blocks', label: 'Obsidian 编辑器插件' },
];

export function PosterHome() {
  return (
    <>
      <section id="home" className="poster-hero" aria-labelledby="home-title">
        <div className="poster-hero-inner page-width">
          <div className="poster-copy">
            <div className="poster-byline">CONTINUING / 独立开发</div>
            <h1 className="poster-title" id="home-title">
              <span>MAKE.</span><span className="poster-title-offset">BREAK.</span><span className="poster-title-pink">REPEAT.</span>
            </h1>
            <p>做应用、插件和游戏，也写下过程里学到的东西。</p>
            <div className="poster-actions">
              <a className="poster-button poster-button-primary" href="#work">看看作品 <ArrowDown size={18} aria-hidden="true" /></a>
              <a className="poster-button poster-button-plain" href="#notes">读笔记</a>
              <a className="poster-button poster-button-plain" href="#life">旅行足迹</a>
            </div>
          </div>

          <div className="poster-art" aria-hidden="true">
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
        </div>
      </section>

      <section className="poster-work" id="selected-work" aria-labelledby="selected-title">
        <div className="page-width">
          <header className="poster-section-head">
            <h2 id="selected-title">选集<span>.</span></h2>
            <a className="poster-inline-link" href="#work">全部作品</a>
          </header>
          <div className="poster-projects">
            {featuredProjects.map(({ id, label }) => {
              const project = CRAFT_PROJECTS.find((item) => item.id === id);
              if (!project) return null;
              return (
                <a className="poster-project" key={id} href={`#project-${id}`}>
                  <span className="poster-project-art" data-project={id} aria-hidden="true">
                    {id === 'dailo' && (todayPreviewUrl
                      ? <img src={todayPreviewUrl} alt="" loading="lazy" />
                      : <ListChecks size={62} strokeWidth={1.5} />)}
                    {id === 'stomplike' && <span className="pixel-stage"><span /><span /><span /><i /></span>}
                    {id === 'feishu-blocks' && <span className="editor-graphic"><span>+</span><i /><i /><i /></span>}
                  </span>
                  <span className="poster-project-caption">
                    <span><strong>{project.title}</strong><small>{label}</small></span>
                    <ArrowUpRight size={23} aria-hidden="true" />
                  </span>
                </a>
              );
            })}
          </div>
        </div>
      </section>

    </>
  );
}
