import { useEffect, useRef, useState, type CSSProperties, type FormEvent } from 'react';
import { STUDIO_PAGE_LABELS, studioHref, type StudioMode, type StudioPage } from '../lib/studioLocation';
import type { mountAboutSculpture } from './aboutSculpture';

const APPROACH = [
  ['观察', '先找到真实的使用场景。看一件工具在哪里省力，在哪里让人停顿。'],
  ['试做', '把问题缩到可以马上验证的一步，用可运行的原型检验交互和工程选择。'],
  ['打磨', '反复验证边界、性能和手感，把交付后的发现整理成可复用的手记。'],
] as const;

export function AboutPage({ mode, reducedMotion }: { mode: StudioMode; reducedMotion: boolean }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const scope = useRef<HTMLElement>(null);
  const [ready, setReady] = useState(false);
  const [hit, setHit] = useState(0);
  const [activeStep, setActiveStep] = useState(0);
  const sculpture = useRef<ReturnType<typeof mountAboutSculpture> | null>(null);
  const interactive = mode === 'play' && !reducedMotion;

  useEffect(() => {
    if (!interactive || !canvas.current) return;
    let alive = true;
    const element = canvas.current;
    setReady(false);
    void import('./aboutSculpture').then(({ mountAboutSculpture: mount }) => {
      if (!alive) return;
      sculpture.current = mount(element);
      setReady(true);
    }).catch(() => {});
    return () => {
      alive = false;
      sculpture.current?.dispose();
      sculpture.current = null;
    };
  }, [interactive]);

  useEffect(() => {
    const root = scope.current;
    if (!root) return;
    const timeline = root.querySelector<HTMLElement>('.approach');
    if (!timeline) return;
    let frame = 0;
    const update = () => {
      frame = 0;
      const bounds = timeline.getBoundingClientRect();
      const progress = Math.max(0, Math.min(1, (window.innerHeight * 0.72 - bounds.top) / bounds.height));
      timeline.style.setProperty('--approach-progress', String(progress));
      setActiveStep(Math.min(APPROACH.length - 1, Math.floor(progress * APPROACH.length)));
    };
    const schedule = () => { if (!frame) frame = requestAnimationFrame(update); };
    update();
    window.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('resize', schedule);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('scroll', schedule);
      window.removeEventListener('resize', schedule);
    };
  }, [mode]);

  return (
    <section id="about" ref={scope} className={`studio-interior studio-about ${mode === 'play' ? 'tone-ink' : 'tone-paper'}`}
      data-tone={mode === 'play' ? 'ink' : 'paper'} data-mode={mode} aria-labelledby="about-title">
      <header className="studio-interior__intro" data-reveal="">
        <p className="label">Continuing Studio</p>
        <h1 id="about-title">从好奇心<br />到可运行的作品。</h1>
        <p data-words=""><span className="w">一个人的造物室，</span> <span className="w">在界面、工程和日常生活之间，</span> <span className="w">把值得再试一次的问题做成工具。</span></p>
      </header>
      {mode === 'play' && (
        <div className="about-art" data-ready={interactive && ready}>
          <button type="button" className="about-art__figure" data-cursor="打散"
            aria-label="打散并重组造物球" disabled={reducedMotion}
            onClick={() => { sculpture.current?.smash(); setHit((current) => current + 1); }}
            onPointerMove={(event) => {
              const rect = event.currentTarget.getBoundingClientRect();
              sculpture.current?.point((event.clientX - rect.left) / rect.width * 2 - 1,
                1 - (event.clientY - rect.top) / rect.height * 2);
            }}
            onPointerLeave={() => sculpture.current?.clear()}>
            {interactive && <canvas ref={canvas} aria-hidden="true" />}
            <span className="about-art__fallback" key={hit} data-hit={hit > 0} aria-hidden="true" />
          </button>
          {!reducedMotion && <p>轻触造物球，让它散开再重组。</p>}
        </div>
      )}
      <ol className="approach" aria-label="造物过程">
        {APPROACH.map(([title, description], index) => (
          <li key={title} data-active={index === activeStep} data-reveal="">
            <span>0{index + 1}</span><div><h2>{title}</h2><p>{description}</p></div>
          </li>
        ))}
      </ol>
    </section>
  );
}

const BRIEF_TYPES = ['网页与交互', '原生应用', 'AI 与工具', '其他'] as const;
const NEXT_PAGE = { work: 'about', about: 'contact', contact: 'home' } as const;

function vibeLabel(value: number) {
  if (value < 20) return '安静';
  if (value < 45) return '克制';
  if (value < 65) return '平衡';
  if (value < 85) return '活泼';
  return '大胆';
}

export function ContactPage({ mode, reducedMotion }: { mode: StudioMode; reducedMotion: boolean }) {
  const form = useRef<HTMLFormElement>(null);
  const [presses, setPresses] = useState(0);
  const [vibe, setVibe] = useState(42);
  const [copied, setCopied] = useState('');
  const [burst, setBurst] = useState<CSSProperties[]>([]);
  const scrollTimer = useRef(0);
  const feedbackTimer = useRef(0);
  const burstTimer = useRef(0);
  useEffect(() => () => window.clearTimeout(scrollTimer.current), [mode]);
  useEffect(() => () => {
    window.clearTimeout(feedbackTimer.current);
    window.clearTimeout(burstTimer.current);
  }, []);

  function press() {
    setPresses(presses + 1);
    if (reducedMotion) {
      form.current?.scrollIntoView({ behavior: 'instant' });
      return;
    }
    const amount = window.innerWidth < 760 ? (presses ? 16 : 30) : presses ? 24 : 46;
    setBurst(Array.from({ length: amount }, (_, index) => {
      const angle = (index / amount) * Math.PI * 2 + Math.random() * 0.14;
      const radius = 140 + Math.random() * 325;
      return {
        '--burst-x': `${Math.cos(angle) * radius}px`, '--burst-y': `${Math.sin(angle) * radius - 28}px`,
        '--piece-spin': `${Math.round(Math.random() * 570 - 285)}deg`,
        '--piece-delay': `${index * 8}ms`, '--piece-color': ['#ffd377', '#edede1', '#222220', '#f06b51'][index % 4],
        '--piece-radius': index % 3 === 0 ? '50%' : index % 3 === 1 ? '6px' : '2px',
      } as CSSProperties;
    }));
    window.clearTimeout(burstTimer.current);
    burstTimer.current = window.setTimeout(() => setBurst([]), 1850);
    if (presses === 0) {
      scrollTimer.current = window.setTimeout(() => {
        if (form.current && window.scrollY < form.current.offsetTop - window.innerHeight * 0.45) {
          form.current.scrollIntoView({ behavior: 'smooth' });
        }
      }, 1900);
    }
  }

  async function copyBrief(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    const brief = [
      'Continuing Studio · 项目简报',
      `项目类型：${fields.getAll('type').join('、') || '待定'}`,
      `风格强度：${vibe}/100 · ${vibeLabel(vibe)}`,
      `预算：${fields.get('budget') || '待定'}`,
      `项目说明：${fields.get('message')}`,
      `联系邮箱：${fields.get('email')}`,
    ].join('\n');
    try {
      await navigator.clipboard.writeText(brief);
      setCopied('简报已复制。');
    } catch {
      const url = URL.createObjectURL(new Blob([brief], { type: 'text/plain;charset=utf-8' }));
      const link = document.createElement('a');
      link.href = url;
      link.download = 'continuing-project-brief.txt';
      link.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      setCopied('简报已下载。');
    }
    window.clearTimeout(feedbackTimer.current);
    feedbackTimer.current = window.setTimeout(() => setCopied(''), 3000);
  }

  return (
    <section id="contact" className={`studio-interior studio-contact ${mode === 'play' ? 'tone-red' : 'tone-paper'}`}
      data-mode={mode} data-tone={mode === 'play' ? 'red' : 'paper'} aria-labelledby="contact-title">
      <header className="studio-interior__intro" data-reveal="">
        <p className="label">Continuing Studio</p>
        <h1 id="contact-title">一起做点<br />新东西。</h1>
        <p>有想试的方向，或一个需要一起拆解的问题？</p>
      </header>
      {mode === 'play' && (
        <div className="contact-press">
          <div className="contact-press__pieces" key={presses} aria-hidden="true">
            {burst.map((style, index) => <i key={index} style={style} />)}
          </div>
          <button type="button" className="contact-press__button" data-cursor="按下"
            aria-label="按下红按钮，前往项目简报" onClick={press}>
            <span key={presses} data-hit={presses > 0}>按下</span>
          </button>
          <p aria-live="polite">{['按一下，开始。', '好，来聊聊你的想法。', '还有别的点子吗？'][Math.min(presses, 2)]}</p>
        </div>
      )}
      <form className="studio-brief" ref={form} id="brief" onSubmit={copyBrief}>
        <h2>项目简报</h2>
        <fieldset>
          <legend>想一起做什么</legend>
          <div className="studio-brief__chips">
            {BRIEF_TYPES.map((type) => <label key={type}><input type="checkbox" name="type" value={type} /><span>{type}</span></label>)}
          </div>
        </fieldset>
        <label className="studio-brief__field" htmlFor="brief-vibe">
          风格强度 <output>{vibe}/100 · {vibeLabel(vibe)}</output>
          <input id="brief-vibe" type="range" min="0" max="100" value={vibe}
            style={{ '--vibe': `${vibe}%` } as CSSProperties}
            onChange={(event) => setVibe(event.currentTarget.valueAsNumber)} />
        </label>
        <label className="studio-brief__field">预算（选填）
          <select name="budget" defaultValue="">
            <option value="">待定</option><option>小型试做</option><option>完整项目</option><option>持续合作</option>
          </select>
        </label>
        <label className="studio-brief__field">项目说明<textarea name="message" rows={4} required /></label>
        <label className="studio-brief__field">联系邮箱<input name="email" type="email" autoComplete="email" required /></label>
        <div className="studio-brief__actions">
          <button className="btn" type="submit">复制项目简报</button>
          <a href="https://github.com/continuing2022" target="_blank" rel="noreferrer">GitHub ↗</a>
          <span role="status">{copied}</span>
        </div>
      </form>
    </section>
  );
}

export function NextStudioPage({ page, mode, automatic, onNavigate }: {
  page: Exclude<StudioPage, 'home'>;
  mode: StudioMode;
  automatic: boolean;
  onNavigate: (page: StudioPage) => void;
}) {
  const next = NEXT_PAGE[page];
  const rail = useRef<HTMLElement>(null);
  useEffect(() => {
    const element = rail.current;
    if (!element) return;
    let frame = 0;
    let timer = 0;
    let armed = false;
    function update() {
      frame = 0;
      if (!element || window.scrollY < 4) return;
      const top = element.getBoundingClientRect().top;
      const progress = Math.max(0, Math.min(1, 1 - top / (window.innerHeight * 0.86)));
      element.style.setProperty('--next-progress', String(progress));
      const atBottom = window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 4;
      if (automatic && armed && atBottom && progress > 0.65 && !document.querySelector('dialog[open]')) {
        if (!timer) timer = window.setTimeout(() => onNavigate(next), 450);
      } else {
        window.clearTimeout(timer);
        timer = 0;
      }
    }
    function schedule() {
      if (!frame) frame = requestAnimationFrame(update);
    }
    function onScroll() {
      armed = true;
      schedule();
    }
    update();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', schedule);
    return () => {
      window.clearTimeout(timer);
      cancelAnimationFrame(frame);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', schedule);
    };
  }, [automatic, next, onNavigate]);
  return (
    <footer className="studio-next" ref={rail} data-tone={mode === 'play' ? 'red' : 'paper'}>
      <a href={studioHref(next, mode)} onClick={(event) => {
        if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
        event.preventDefault();
        onNavigate(next);
      }}>
        <small>下一站</small><strong>{STUDIO_PAGE_LABELS[next]}</strong><span>{next === 'home' ? '↑' : '↓'}</span><i />
      </a>
    </footer>
  );
}
