import { useEffect, useRef, useState } from 'react';
import { Check, Plus, RotateCcw } from 'lucide-react';
import foodNotePhoto from '../assets/resource/foodnote-sample.jpg';
import type { CraftProject } from '../types/space';

function StomplikeCanvasDemo({ reducedMotion }: { reducedMotion: boolean }) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [stompScore, setStompScore] = useState(0);
  const boostRef = useRef(false);
  const requestFrame = useRef(() => {});

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let raf = 0;
    let heroX = 52;
    let heroY = 58;
    let vy = -3.2;
    let vx = 1.4;
    const particles: { x: number; y: number; vx: number; vy: number; life: number; color: string }[] = [];

    const platforms = [
      { x: 20, y: 102, w: 74 },
      { x: 118, y: 82, w: 72 },
      { x: 214, y: 98, w: 74 },
    ];

    const spawnBurst = (bx: number, by: number, color: string) => {
      for (let i = 0; i < 10; i++) {
        particles.push({
          x: bx,
          y: by,
          vx: (Math.random() - 0.5) * 3.6,
          vy: -Math.random() * 3.2 - 0.6,
          life: 24,
          color,
        });
      }
    };

    let visible = false;
    let renderedAt = 0;
    const render = (time: number) => {
      raf = 0;
      if (!reducedMotion && renderedAt && time - renderedAt < 15) {
        schedule();
        return;
      }
      renderedAt = time;

      ctx.fillStyle = '#22276f';
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      ctx.fillStyle = 'rgba(197, 205, 255, 0.55)';
      for (let gx = 14; gx < canvas.width; gx += 24) {
        for (let gy = 14; gy < canvas.height - 16; gy += 22) {
          ctx.fillRect(gx, gy, 2, 2);
        }
      }

      if (boostRef.current) {
        vy = -5.2;
        spawnBurst(heroX + 7, heroY + 14, '#fff090');
        boostRef.current = false;
      }

      vy += 0.21;
      heroX += vx;
      heroY += vy;

      if (heroX > canvas.width - 26) vx = -Math.abs(vx);
      if (heroX < 16) vx = Math.abs(vx);

      for (const p of platforms) {
        if (vy > 0 && heroX + 14 > p.x && heroX < p.x + p.w && heroY + 14 >= p.y && heroY + 14 <= p.y + 9) {
          heroY = p.y - 14;
          vy = -4.3;
          spawnBurst(heroX + 7, p.y, '#f47da6');
        }
      }
      if (heroY > 100) {
        heroY = 100;
        vy = -4.5;
      }

      for (const p of platforms) {
        ctx.fillStyle = '#141747';
        ctx.fillRect(p.x + 4, p.y + 4, p.w, 10);
        ctx.fillStyle = '#f785ac';
        ctx.fillRect(p.x, p.y, p.w, 10);
        ctx.fillStyle = '#fffbf1';
        ctx.fillRect(p.x, p.y, p.w, 2);
      }

      ctx.fillStyle = '#fffbf1';
      ctx.fillRect(274, 54, 3, 44);
      ctx.fillStyle = '#f47da6';
      ctx.fillRect(261, 54, 13, 9);

      const hx = Math.round(heroX);
      const hy = Math.round(heroY);
      ctx.fillStyle = '#f785ac';
      ctx.fillRect(hx + 3, hy + 3, 14, 14);
      ctx.fillStyle = '#fff090';
      ctx.fillRect(hx, hy, 14, 14);
      ctx.fillStyle = '#1a1919';
      ctx.fillRect(hx + (vx > 0 ? 9 : 3), hy + 4, 3, 3);

      for (let i = particles.length - 1; i >= 0; i--) {
        const pt = particles[i];
        pt.x += pt.vx;
        pt.y += pt.vy;
        pt.vy += 0.12;
        pt.life--;
        ctx.fillStyle = pt.color;
        ctx.fillRect(Math.round(pt.x), Math.round(pt.y), 3, 3);
        if (pt.life <= 0) particles.splice(i, 1);
      }

      if (!reducedMotion) schedule();
    };

    const schedule = () => {
      if (visible && !document.hidden && !raf) raf = requestAnimationFrame(render);
    };
    const observer = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      if (visible) schedule();
      else {
        cancelAnimationFrame(raf);
        raf = 0;
      }
    });
    requestFrame.current = schedule;
    observer.observe(canvas);
    document.addEventListener('visibilitychange', schedule);
    return () => {
      observer.disconnect();
      document.removeEventListener('visibilitychange', schedule);
      cancelAnimationFrame(raf);
      requestFrame.current = () => {};
    };
  }, [reducedMotion]);

  return (
    <button
      type="button"
      onClick={() => {
        boostRef.current = true;
        setStompScore((s) => s + 1);
        requestFrame.current();
      }}
      className="stage-stomp-frame"
      aria-label="起跳"
    >
      <span className="stage-stomp-hud">
        <span className="stage-stomp-tag">像素跳跃演示</span>
        <span className="stage-stomp-score">起跳 {stompScore} 次</span>
      </span>
      <canvas
        ref={canvasRef}
        width={312}
        height={124}
        className="stage-stomp-canvas"
      />
    </button>
  );
}

const FOLIORA_PROMPT = '团队代码评审有哪些约定？';
const FOLIORA_ANSWER = '按《团队协作手册》，提交 PR 时先说明改动动机、影响范围和验证结果。涉及公共接口时，附上兼容方案，并在合并前请一名模块维护者审阅。';

function FolioraDemo({ reducedMotion }: { reducedMotion: boolean }) {
  const [status, setStatus] = useState<'idle' | 'streaming' | 'stopped' | 'done'>('idle');
  const [answerLength, setAnswerLength] = useState(0);

  useEffect(() => {
    if (status !== 'streaming') return;
    const started = performance.now();
    const timer = window.setInterval(() => {
      const length = Math.min(FOLIORA_ANSWER.length, Math.floor((performance.now() - started) / 48));
      setAnswerLength(length);
      if (length === FOLIORA_ANSWER.length) setStatus('done');
    }, 48);
    return () => window.clearInterval(timer);
  }, [status]);

  return (
    <div className="project-demo stage-window">
      <h3>试一次知识库问答</h3>
      <p className="project-demo-hint">本站预置了一份样例资料和回答，方便预览流式输出与中途停止。</p>
      <div className="demo-document">知识库资料 <strong>团队协作手册.md</strong></div>
      <p className="demo-prompt">{FOLIORA_PROMPT}</p>
      <div className="demo-answer">
        <p>{FOLIORA_ANSWER.slice(0, answerLength) || '开始后，回答会出现在这里。'}</p>
        {status === 'done' && <small>引用资料 · 团队协作手册</small>}
      </div>
      <div className="demo-actions">
        {status === 'streaming' ? (
          <button className="craft-repo-btn" type="button" onClick={() => setStatus('stopped')}>停止生成</button>
        ) : (
          <button className="craft-repo-btn craft-sandbox-btn" type="button" onClick={() => {
            setAnswerLength(reducedMotion ? FOLIORA_ANSWER.length : 0);
            setStatus(reducedMotion ? 'done' : 'streaming');
          }}>{status === 'idle' ? '发送示例问题' : '重新发送'}</button>
        )}
        <span role="status">
          {status === 'streaming' && '正在输出'}
          {status === 'stopped' && '已停止，保留已输出的内容'}
          {status === 'done' && '回答完成'}
        </span>
      </div>
    </div>
  );
}

const MEALS = ['早餐', '午餐', '晚餐', '夜宵'] as const;
type Meal = (typeof MEALS)[number];

function FoodNoteDemo() {
  const [meal, setMeal] = useState<Meal>('晚餐');
  const [photoSelected, setPhotoSelected] = useState(false);
  const [records, setRecords] = useState<Meal[]>([]);
  const [showCalendar, setShowCalendar] = useState(false);
  const saved = records.includes(meal);

  return (
    <div className="project-demo phone-demo foodnote-demo stage-window">
      <h3>食光日记</h3>
      <p className="project-demo-hint">用样例照片制作手账，体验餐次记录和日历回看。</p>
      <div className="stage-seg-group" role="group" aria-label="切换手账视图">
        <button className="stage-seg-btn" type="button" aria-pressed={!showCalendar} onClick={() => setShowCalendar(false)}>手账</button>
        <button className="stage-seg-btn" type="button" aria-pressed={showCalendar} onClick={() => setShowCalendar(true)}>日历</button>
      </div>
      {showCalendar ? (
        <section className="foodnote-calendar" aria-label="日历记录">
          <h4>今天的食光 <small>{records.length} 餐</small></h4>
          {records.length ? MEALS.filter((item) => records.includes(item)).map((item) => (
            <button className="stage-habit-row" type="button" key={item} onClick={() => {
              setMeal(item);
              setPhotoSelected(false);
              setShowCalendar(false);
            }}><Check size={15} aria-hidden="true" /> {item}手账</button>
          )) : <p>选一个餐次制作手账，记录会出现在这里。</p>}
        </section>
      ) : (
        <>
          <div className="stage-meal-tabs" role="group" aria-label="选择餐次">
            {MEALS.map((item) => (
              <button className="stage-meal-tab" key={item} type="button" aria-pressed={meal === item} onClick={() => {
                setMeal(item);
                setPhotoSelected(false);
              }}>{item}</button>
            ))}
          </div>
          <div className="foodnote-preview" aria-live="polite">
            {saved || photoSelected ? (
              <figure className="foodnote-photo" data-styled={saved || undefined} key={saved ? 'result' : 'sample'}>
                <img src={foodNotePhoto} width="219" height="184" alt="红汤面样例照片" />
                <figcaption>{saved ? `${meal}手账 · 风格化效果示意` : '样例照片 · 红汤面'}</figcaption>
              </figure>
            ) : <p>把一张餐食照片加进今天的手账。</p>}
          </div>
          {saved ? (
            <button type="button" className="craft-repo-btn craft-sandbox-btn" onClick={() => setShowCalendar(true)}>在日历回看</button>
          ) : photoSelected ? (
            <button type="button" className="craft-repo-btn craft-sandbox-btn" onClick={() => setRecords((items) => [...items, meal])}>生成样例手账</button>
          ) : (
            <button type="button" className="craft-repo-btn craft-sandbox-btn" onClick={() => setPhotoSelected(true)}>使用样例照片</button>
          )}
        </>
      )}
    </div>
  );
}

const DAILY_TASKS = [
  { label: '喝一杯水', time: '08:30' },
  { label: '整理今日计划', time: '09:00' },
  { label: '睡前阅读', time: '23:15' },
];
const WIDGET_SIZES = ['小', '中', '大'] as const;

function DailoDemo() {
  const [done, setDone] = useState([true, true, false]);
  const [size, setSize] = useState<(typeof WIDGET_SIZES)[number]>('中');
  const completed = done.filter(Boolean).length;

  return (
    <div className="dailo-demo-layout">
      <div className="project-demo phone-demo stage-window">
        <h3>Dailo</h3>
        <p className="project-demo-hint">点一下完成今日事项，看看桌面小组件如何更新。</p>
        <strong role="status">今日完成 {completed}/{DAILY_TASKS.length}</strong>
        <progress className="dailo-demo-progress" value={completed} max={DAILY_TASKS.length} aria-label="今日完成进度" />
        <div className="stage-dailo-list">
          {DAILY_TASKS.map((task, index) => (
            <button className="stage-habit-row" key={task.label} type="button" aria-pressed={done[index]} onClick={() =>
              setDone((tasks) => tasks.map((value, taskIndex) => taskIndex === index ? !value : value))
            }>
              <span className="stage-checkbox" data-checked={done[index] || undefined} aria-hidden="true">
                {done[index] && <Check size={11} strokeWidth={3} />}
              </span>
              <span className="stage-habit-name" data-done={done[index] || undefined}>{task.label}</span>
              <time>{task.time}</time>
            </button>
          ))}
        </div>
      </div>
      <div className="project-demo dailo-widget-demo">
        <h4>桌面小组件</h4>
        <div className="stage-seg-group" role="group" aria-label="切换小组件尺寸">
          {WIDGET_SIZES.map((item) => (
            <button className="stage-seg-btn" key={item} type="button" aria-pressed={size === item} onClick={() => setSize(item)}>{item}</button>
          ))}
        </div>
        <div className="dailo-widget-sample" data-size={size} key={size}>
          <strong>{completed}/{DAILY_TASKS.length}</strong>
          {size !== '小' && <span>{completed === DAILY_TASKS.length ? '今天的事项都已完成' : `下一项 · ${DAILY_TASKS[done.indexOf(false)].label}`}</span>}
          {size === '大' && <ul>{DAILY_TASKS.map((task, index) => (
            <li key={task.label}>{done[index] ? '✓' : '○'} {task.label}</li>
          ))}</ul>}
        </div>
      </div>
    </div>
  );
}

const INSERTABLE_BLOCKS = [
  { label: '标题', markdown: '## 新的小节' },
  { label: '待办', markdown: '- [ ] 核对改动' },
  { label: '引用', markdown: '> 给这段笔记留一个提醒' },
] as const;
const EDITOR_SAMPLE = '在这一行末尾试试 Enter 或 Shift+Enter。';

function FeishuDemo() {
  const [value, setValue] = useState(EDITOR_SAMPLE);
  const [menuOpen, setMenuOpen] = useState(false);
  const input = useRef<HTMLTextAreaElement>(null);
  const toolbarButton = useRef<HTMLButtonElement>(null);

  function insertBlock(text: string, before = '', after = '') {
    const start = input.current?.selectionStart ?? value.length;
    const end = input.current?.selectionEnd ?? start;
    const inserted = before + text + after;
    setValue(value.slice(0, start) + inserted + value.slice(end));
    setMenuOpen(false);
    requestAnimationFrame(() => {
      input.current?.focus();
      input.current?.setSelectionRange(start + inserted.length, start + inserted.length);
    });
  }

  return (
    <div className="project-demo stage-window">
      <h3>编辑一段 Markdown</h3>
      <p className="project-demo-hint">Enter 分段，Shift+Enter 段内换行。空行输入 / 或点击 + 插入块。</p>
      <label className="demo-field">
        Markdown 输入
        <textarea ref={input} rows={5} value={value} onChange={(event) => setValue(event.currentTarget.value)} onKeyDown={(event) => {
          if (event.nativeEvent.isComposing || event.ctrlKey || event.metaKey || event.altKey) return;
          if (event.key === 'Enter') {
            event.preventDefault();
            insertBlock(event.shiftKey ? '\n' : '\n\n');
          } else if (event.key === '/' && value.slice(0, event.currentTarget.selectionStart).split('\n').pop() === '') {
            event.preventDefault();
            setMenuOpen(true);
            toolbarButton.current?.focus();
          }
        }} />
      </label>
      <div className="demo-actions">
        <button ref={toolbarButton} className="craft-repo-btn" type="button" aria-expanded={menuOpen} onClick={() => setMenuOpen((open) => !open)}>
          <Plus size={15} aria-hidden="true" /> 插入块
        </button>
        <button className="craft-repo-btn" type="button" onClick={() => { setValue(EDITOR_SAMPLE); setMenuOpen(false); }}>
          <RotateCcw size={14} aria-hidden="true" /> 重置
        </button>
      </div>
      {menuOpen && (
        <div className="stage-feishu-menu" role="group" aria-label="插入块类型">
          {INSERTABLE_BLOCKS.map(({ label, markdown }) => (
            <button className="stage-feishu-menu-item" type="button" key={label} onClick={() => {
              const before = value.slice(0, input.current?.selectionStart);
              const after = value.slice(input.current?.selectionEnd);
              insertBlock(markdown, before.endsWith('\n') || !before ? '' : '\n\n', after.startsWith('\n') || !after ? '' : '\n\n');
            }}>{label}</button>
          ))}
        </div>
      )}
      <section className="demo-markdown-preview" aria-label="排版预览">
        <h4>排版预览</h4>
        {value.split(/\n{2,}/).map((paragraph, index) => <p key={index}>{paragraph}</p>)}
      </section>
    </div>
  );
}

function AgentSkillsDemo() {
  return (
    <div className="project-demo stage-window">
      <h3>案例 · 切换筛选后，作品卡少了一张</h3>
      <p className="project-demo-hint">用一条假设的改动，看看测试影响分析怎样转成可执行的回归范围。</p>
      <details className="craft-highlights-drawer" open>
        <summary>输入 · 改动描述</summary>
        <p>作品页调整分类规则，允许一个项目同时出现在两个分类里。</p>
      </details>
      <details className="craft-highlights-drawer">
        <summary>分析 · 用户会经过哪些路径</summary>
        <ul className="craft-highlights-list">
          <li>从首页进入某个项目时，当前分类可能隐藏目标卡片。</li>
          <li>同一项目属于两个分类时，「全部作品」仍应只出现一张卡。</li>
          <li>切换到空分类时，选中状态和空态应一致。</li>
        </ul>
      </details>
      <details className="craft-highlights-drawer">
        <summary>产物 · 一条回归用例</summary>
        <p>前置条件是选中一个分类，且目标项目属于另一分类。从首页打开目标项目后，作品详情及体验入口应正常显示。</p>
      </details>
    </div>
  );
}

export default function CraftDemo({ id, reducedMotion }: {
  id: CraftProject['id'];
  reducedMotion: boolean;
}) {
  switch (id) {
    case 'foliora': return <FolioraDemo reducedMotion={reducedMotion} />;
    case 'foodnote': return <FoodNoteDemo />;
    case 'stomplike': return (
      <div className="project-demo stomp-demo">
        <h3>试一次像素跳跃</h3>
        <p className="project-demo-hint">点击舞台或聚焦后按空格起跳。完整游戏上线后会在这里打开。</p>
        <StomplikeCanvasDemo reducedMotion={reducedMotion} />
      </div>
    );
    case 'feishu-blocks': return <FeishuDemo />;
    case 'dailo': return <DailoDemo />;
    case 'agent-skills': return <AgentSkillsDemo />;
  }
}
