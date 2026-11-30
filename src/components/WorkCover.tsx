import foodPhoto from '../assets/resource/foodnote-sample.jpg';
import type { CraftProject } from '../types/space';

export function WorkCover({ project }: { project: CraftProject }) {
  if (project.type === 'mobile') {
    const food = project.id === 'foodnote';
    const left = project.screenshots[food ? 1 : 3];
    const center = project.screenshots[2];
    const right = project.screenshots[food ? 4 : 1];
    return (
      <div className="work-cover" data-cover={project.id} aria-hidden="true">
        <span className="cover-accent">{food ? '食光' : 'Dailo'}</span>
        {food && <img className="cover-meal" src={foodPhoto} alt="" loading="lazy" />}
        {[left, right, center].map((shot, index) => 'src' in shot && (
          <div className="cover-device" data-device={['left', 'right', 'center'][index]} key={shot.title}>
            <img src={shot.src} alt="" loading="lazy" decoding="async" />
          </div>
        ))}
      </div>
    );
  }

  if (project.coverImage) {
    return (
      <div className="work-cover" data-cover={project.id} aria-hidden="true">
        <img className="cover-full" src={project.coverImage.src} alt="" loading="lazy" decoding="async" />
        <span className="cover-game-title">STOMP<span>LIKE</span><small>跃迁王国</small></span>
      </div>
    );
  }

  switch (project.id) {
    case 'foliora':
      return (
        <div className="work-cover" data-cover="foliora" aria-hidden="true">
          <span className="cover-accent">foliora.</span>
          <div className="cover-window foliora-window">
            <div className="cover-window-bar"><i /><i /><i /><span>Foliora</span></div>
            <div className="cover-app">
              <div className="cover-app-side"><strong>Foliora</strong><span>＋ 新建对话</span><span>个人知识库</span></div>
              <div className="cover-app-main"><span>知识库问答</span><b>团队代码评审有哪些约定？</b><p>根据《团队协作手册》，评审从理解上下文开始。</p><i /><i /><div>问问 Foliora</div></div>
            </div>
          </div>
        </div>
      );
    case 'feishu-blocks':
      return (
        <div className="work-cover" data-cover="feishu-blocks" aria-hidden="true">
          <div className="cover-window blocks-window">
            <div className="cover-window-bar"><i /><i /><i /><span>Obsidian / 编辑器</span></div>
            <div className="cover-editor"><b>从一段开始。</b><p>项目交付清单</p><span>＋ 插入 Markdown 块</span><div><i>H₂ 标题</i><i>☑ 待办</i><i>❝ 引用</i></div></div>
          </div>
        </div>
      );
    default:
      return (
        <div className="work-cover" data-cover="agent-skills" aria-hidden="true">
          <div className="cover-terminal">
            <p>engineering / agent-skills</p>
            <strong>从改动<br />到测试。</strong>
            <div><span>✓ 影响面分析</span><span>✓ 回归范围</span><span>✓ 用例交付</span></div>
          </div>
        </div>
      );
  }
}
