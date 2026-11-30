import { useRef, useState, type CSSProperties } from 'react';

const LEVELS = [['宁静', 0], ['平衡', 48], ['高能', 100]] as const;
const SETTINGS = [['motion', '动态'], ['color', '色彩'], ['depth', '景深']] as const;

export function MinimalMotionLab({ reducedMotion }: { reducedMotion: boolean }) {
  const [level, setLevel] = useState(27);
  const [settings, setSettings] = useState({ motion: true, color: true, depth: true });
  const [kicks, setKicks] = useState(0);
  const card = useRef<HTMLDivElement>(null);
  const lively = settings.motion && !reducedMotion;
  const color = settings.color ? `oklch(${0.95 - level * 0.002} ${0.022 + level * 0.0019} ${61 + level * 0.56})` : '#edebe6';

  return (
    <section className="minimal-lab tone-paper" data-tone="paper" aria-labelledby="lab-title">
      <header data-reveal="">
        <h2 id="lab-title">调一调手感</h2>
        <p>用同一个界面试试不同的动感、颜色和层次。</p>
      </header>
      <div className="minimal-lab__body">
        <div className="minimal-lab__controls">
          <div role="group" aria-label="强度预设">
            {LEVELS.map(([label, value]) => (
              <button type="button" key={label} className="chip" aria-pressed={level === value}
                onClick={() => setLevel(value)}>{label}</button>
            ))}
          </div>
          <label className="studio-brief__field">强度 <output>{level}/100</output>
            <input type="range" min="0" max="100" value={level}
              onChange={(event) => setLevel(event.currentTarget.valueAsNumber)} />
          </label>
          <div role="group" aria-label="预览效果">
            {SETTINGS.map(([flag, label]) => (
              <button type="button" key={flag} className="chip" aria-pressed={settings[flag]}
                onClick={() => setSettings({ ...settings, [flag]: !settings[flag] })}>{label}</button>
            ))}
          </div>
        </div>
        <div ref={card} className="minimal-lab__preview"
          data-lively={lively} data-depth={settings.depth}
          style={{ '--lab-color': color, '--lab-level': level / 100 } as CSSProperties}
          onPointerMove={(event) => {
            if (reducedMotion || !settings.depth || event.pointerType === 'touch') return;
            const rect = event.currentTarget.getBoundingClientRect();
            card.current?.style.setProperty('--lab-ry', `${((event.clientX - rect.x) / rect.width - 0.5) * 8}deg`);
            card.current?.style.setProperty('--lab-rx', `${(0.5 - (event.clientY - rect.y) / rect.height) * 7}deg`);
          }}
          onPointerLeave={() => {
            card.current?.style.removeProperty('--lab-rx');
            card.current?.style.removeProperty('--lab-ry');
          }}>
          <p>Continuing · 交互实验</p>
          <b>每一步<br />都有回音。</b>
          <button className="minimal-lab__kick" type="button" onClick={() => setKicks(kicks + 1)}>
            <i key={kicks} data-kicked={kicks > 0} aria-hidden="true" />
            {lively ? '踢一下' : '点亮'} <span>{kicks || ''}</span>
          </button>
        </div>
      </div>
    </section>
  );
}
