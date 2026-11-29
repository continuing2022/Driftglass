import React, { useState, useMemo } from 'react';
import { motion, AnimatePresence, MotionConfig } from 'framer-motion';
import {
  ArrowUpRight,
  Award,
  Check,
  Code2,
  Compass,
  Dumbbell,
  Flame,
  Plus,
  Sparkles,
  Timer,
  Trash2,
  X,
} from 'lucide-react';
import type { WorkoutRecord } from '../types/space';
import { localDateKey } from '../lib/localDate';
import { ChapterOpener } from './ChapterOpener';

interface WorkoutLogProps {
  workouts: WorkoutRecord[];
  counts: { projects: number; notes: number; cities: number; workouts: number };
  onAddWorkout: (wk: WorkoutRecord) => void;
  onDeleteWorkout: (id: string) => void;
}

const QUARTERLY_MILESTONES = [
  {
    quarter: '2026 · Q1',
    season: '春 · 检索与架构',
    tone: 'blue',
    title: 'CuproAgent 混合 RAG 闭环',
    detail: '打通 Vue 3 流式对话、Express + LangGraph 多模型编排与 BM25/向量双路重排；亮马河夜谈定下全年 Agent 工具链方向。',
    city: '北京 · 胡同与夜谈',
    href: '#project-cupro',
    linkLabel: '查看 CuproAgent',
  },
  {
    quarter: '2026 · Q2',
    season: '夏 · 编辑器与插件',
    tone: 'periwinkle',
    title: 'Feishu-Lite-Blocks 发布',
    detail: '深入 CodeMirror 6 视图装饰器，在不破坏本地纯正 Markdown 的前提下，把飞书级段落呼吸感与「+」快捷块菜单带进 Obsidian。',
    city: '上海 · 徐汇滨江',
    href: '#project-feishu-blocks',
    linkLabel: '查看插件展板',
  },
  {
    quarter: '2026 · Q3',
    season: '秋 · 游戏与多模态',
    tone: 'sand',
    title: 'Stomplike 与食光日记上线',
    detail: '零外部美术音频资产写出像素肉鸽《跃迁王国》，青城山青苔石阶化作第一关配色；同期完成四餐 AI 插画手账小程序。',
    city: '成都 · 青城后山',
    href: '#project-stomplike',
    linkLabel: '试玩像素跳跃',
  },
  {
    quarter: '2026 · Q4',
    season: '冬 · 原生与数字花园',
    tone: 'pink',
    title: 'Dailo 原生小组件 & Zine OS',
    detail: '用 SwiftUI + WidgetKit 打造凌晨 04:00 日界线的纯本机打卡应用；年末重构这座孔版印刷风个人空间，沉淀 50+ 双链笔记。',
    city: '杭州 · 北山街夜跑',
    href: '#project-dailo',
    linkLabel: '查看 Dailo',
  },
] as const;

const CRAFT_STACK = [
  {
    area: 'Frontend & Design Engineering',
    tools: 'TypeScript · React 19 · Vue 3 · Tailwind v4',
    pct: 94,
    tone: 'pink',
  },
  {
    area: 'AI Agent & Hybrid RAG',
    tools: 'LangGraph · LlamaIndex · FastAPI · Prompt Eval',
    pct: 88,
    tone: 'blue',
  },
  {
    area: 'Native & Cross-Platform',
    tools: 'SwiftUI · WidgetKit · Expo React Native · MiniProgram',
    pct: 84,
    tone: 'ink',
  },
  {
    area: 'Creative & Editor Internals',
    tools: 'Canvas 2D · Procedural Web Audio · CodeMirror 6',
    pct: 86,
    tone: 'periwinkle',
  },
] as const;

const MAKER_PRINCIPLES = [
  {
    num: '01',
    title: '本地优先，数据归己',
    body: '无论是 Dailo 沙盒 JSON 还是本站空间快照，优先让软件在断网与零云端依赖下依然可靠、轻快、可迁移。',
  },
  {
    num: '02',
    title: '用工程约束激发审美',
    body: '没有美术包就用代码实时合成像素与音效；厌倦千篇一律的模板就亲手调校纸张网点、墨线与排版节奏。',
  },
  {
    num: '03',
    title: '输出即最深度的输入',
    body: '每次跨端排障、架构取舍乃至夜跑时的灵光一闪，只有写成可检索的双链卡片，才算真正长在自己的知识树上。',
  },
] as const;

const PR_RECORDS = [
  { label: '杠铃卧推', value: '82.5 kg × 5', sub: '上肢推拉复合' },
  { label: '杠铃深蹲', value: '105 kg × 5', sub: '下肢力量基准' },
  { label: '传统硬拉', value: '125 kg × 3', sub: '后链爆发力' },
  { label: '10K 节奏跑', value: "49'00\"", sub: '配速 4\'54"/km' },
] as const;

export function WorkoutLog({ workouts, counts, onAddWorkout, onDeleteWorkout }: WorkoutLogProps) {
  const [showAddWk, setShowAddWk] = useState(false);
  const [showAllLogs, setShowAllLogs] = useState(false);

  const [wkType, setWkType] = useState<'strength' | 'run' | 'sport'>('strength');
  const [wkDate, setWkDate] = useState(() => localDateKey());
  const [wkTitle, setWkTitle] = useState('');
  const [wkDuration, setWkDuration] = useState(60);
  const [wkCalories, setWkCalories] = useState(420);
  const [wkMetric, setWkMetric] = useState('');
  const [wkFeeling, setWkFeeling] = useState('');

  const today = localDateKey();
  const sortedWorkouts = useMemo(
    () => [...workouts].sort((a, b) => b.date.localeCompare(a.date)),
    [workouts]
  );

  // Anchor the 7-day & 84-day telemetry window to today (or the latest logged date if viewing in future)
  const anchorDateKey = useMemo(() => {
    const latest = sortedWorkouts[0]?.date;
    if (!latest) return today;
    const todayMs = new Date(`${today}T12:00:00`).getTime();
    const latestMs = new Date(`${latest}T12:00:00`).getTime();
    return todayMs - latestMs > 7 * 86400_000 ? latest : today;
  }, [sortedWorkouts, today]);

  const stats = useMemo(() => {
    const weekStart = new Date(`${anchorDateKey}T12:00:00`);
    weekStart.setDate(weekStart.getDate() - 6);
    const startKey = localDateKey(weekStart);
    const recent = sortedWorkouts.filter(
      (workout) => workout.date >= startKey && workout.date <= anchorDateKey
    );
    const totalCal = recent.reduce((sum, workout) => sum + workout.calories, 0);
    const totalMin = recent.reduce((sum, workout) => sum + workout.durationMin, 0);
    const strengthCount = recent.filter((workout) => workout.type === 'strength').length;
    return {
      totalCal,
      totalMin,
      calPct: Math.min(1, totalCal / 2200),
      minPct: Math.min(1, totalMin / 260),
      sessionPct: Math.min(1, recent.length / 5),
      strengthCount,
      cardioCount: recent.length - strengthCount,
    };
  }, [anchorDateKey, sortedWorkouts]);

  const heatmapCells = useMemo(() => {
    const byDate = new Map<string, { count: number; intensity: number }>();
    for (const workout of sortedWorkouts) {
      const previous = byDate.get(workout.date);
      byDate.set(workout.date, {
        count: (previous?.count ?? 0) + 1,
        intensity: Math.max(previous?.intensity ?? 0, workout.intensity),
      });
    }
    const date = new Date(`${anchorDateKey}T12:00:00`);
    date.setDate(date.getDate() - 83);
    return Array.from({ length: 84 }, () => {
      const key = localDateKey(date);
      date.setDate(date.getDate() + 1);
      return { date: key, ...byDate.get(key) };
    });
  }, [anchorDateKey, sortedWorkouts]);

  const handleCreateWorkout = (e: React.FormEvent) => {
    e.preventDefault();
    const defaultTitle =
      wkType === 'strength'
        ? '力量训练 · 复合肌群推进'
        : wkType === 'run'
        ? '户外有氧耐力跑'
        : '综合球类 / 骑行训练';

    const newWk: WorkoutRecord = {
      id: `wk-${crypto.randomUUID()}`,
      type: wkType,
      title: wkTitle.trim() || defaultTitle,
      date: wkDate,
      durationMin: wkDuration,
      calories: wkCalories,
      primaryMetric: wkMetric.trim() || '指标未记录',
      feeling: wkFeeling.trim(),
      intensity: wkDuration >= 60 ? 4 : 3,
    };

    onAddWorkout(newWk);
    setWkTitle('');
    setWkMetric('');
    setWkFeeling('');
    setShowAddWk(false);
  };

  const visibleWorkouts = showAllLogs ? sortedWorkouts : sortedWorkouts.slice(0, 5);

  return (
    <MotionConfig reducedMotion="user">
      <section id="pulse" className="pulse-section" aria-labelledby="pulse-title">
        <ChapterOpener
          num="04"
          kicker="ANNUAL SUMMARY & TRAINING PULSE"
          titleId="pulse-title"
          title="总结与脉冲"
          display={['YEAR IN', 'MOTION.']}
          tone="pink"
          lead="把一整年的造物里程碑、技术武器库与身体训练装订在同一册年鉴里——保持思考，也保持心率。"
          stats={[
            { value: `${counts.projects} 项`, label: '年度造物' },
            { value: `${counts.notes} 篇`, label: '沉淀手记' },
            { value: `${workouts.length} 次`, label: '运动打卡' },
          ]}
          actions={
            <button
              type="button"
              className="poster-button poster-button-primary"
              aria-expanded={showAddWk}
              onClick={() => setShowAddWk((value) => !value)}
            >
              {showAddWk ? <X size={17} aria-hidden="true" /> : <Plus size={18} aria-hidden="true" />}
              <span>{showAddWk ? '收起打卡表单' : '记录今日训练'}</span>
            </button>
          }
        />

        <div className="page-width content-page">
          {/* Part 1: 2026 Four-Quarter Maker Almanac */}
          <div className="almanac-block">
            <div className="chapter-subhead">
              <span>2026 ALMANAC // 年度四季造物纪事</span>
              <i />
              <span>Q1 — Q4 TIMELINE</span>
            </div>

            <div className="almanac-quarter-grid">
              {QUARTERLY_MILESTONES.map((item) => (
                <article key={item.quarter} className="almanac-quarter-card" data-tone={item.tone}>
                  <div className="almanac-quarter-head">
                    <strong>{item.quarter}</strong>
                    <span>{item.season}</span>
                  </div>
                  <div className="almanac-quarter-body">
                    <h3>{item.title}</h3>
                    <p>{item.detail}</p>
                  </div>
                  <footer className="almanac-quarter-foot">
                    <span className="almanac-city-chip">
                      <Compass size={12} aria-hidden="true" /> {item.city}
                    </span>
                    <a href={item.href} className="almanac-jump-link">
                      {item.linkLabel} <ArrowUpRight size={14} aria-hidden="true" />
                    </a>
                  </footer>
                </article>
              ))}
            </div>
          </div>

          {/* Part 2: Craft Stack Radar & Indie Maker Manifesto */}
          <div className="almanac-dual-spread">
            <div className="pulse-card almanac-stack-card">
              <div className="pulse-card-head">
                <span>
                  <Code2 size={15} aria-hidden="true" /> TECH ARSENAL // 常用技术武器库
                </span>
                <em>FULL-STACK &amp; NATIVE</em>
              </div>
              <div className="almanac-stack-list">
                {CRAFT_STACK.map((row) => (
                  <div key={row.area} className="almanac-stack-item">
                    <div className="almanac-stack-meta">
                      <strong>{row.area}</strong>
                      <span>{row.pct}%</span>
                    </div>
                    <p>{row.tools}</p>
                    <div className="almanac-meter" aria-hidden="true">
                      <i data-tone={row.tone} style={{ width: `${row.pct}%` }} />
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="pulse-card almanac-manifesto-card">
              <div className="pulse-card-head">
                <span>
                  <Sparkles size={15} aria-hidden="true" /> MAKER NOTES // 独立开发三条信条
                </span>
                <em>PRINCIPLES</em>
              </div>
              <div className="almanac-principles-list">
                {MAKER_PRINCIPLES.map((p) => (
                  <div key={p.num} className="almanac-principle-row">
                    <span className="almanac-principle-num">{p.num}</span>
                    <div>
                      <strong>{p.title}</strong>
                      <p>{p.body}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Part 3: Training Pulse & 12-Week Logbook */}
          <div className="chapter-subhead almanac-pulse-subhead">
            <span>TRAINING PULSE // 身体脉冲与 12 周热力矩阵</span>
            <i />
            <span>84-DAY CADENCE</span>
          </div>

          <AnimatePresence>
            {showAddWk && (
              <motion.div
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: 'auto' }}
                exit={{ opacity: 0, height: 0 }}
                className="pulse-form-drawer"
              >
                <form onSubmit={handleCreateWorkout} className="pulse-form-card">
                  <div className="pulse-form-head">
                    <span>CHECK-IN // 新增训练打卡</span>
                    <span>保存后自动同步至笔记目录</span>
                  </div>

                  <div className="pulse-form-grid">
                    <div className="zine-field">
                      <label htmlFor="pulse-wkType">TYPE // 运动类型</label>
                      <select
                        id="pulse-wkType"
                        value={wkType}
                        onChange={(e) => setWkType(e.target.value as 'strength' | 'run' | 'sport')}
                      >
                        <option value="strength">力量举铁 / 健身房</option>
                        <option value="run">户外跑步 / 有氧</option>
                        <option value="sport">骑行 / 球类 / 徒步</option>
                      </select>
                    </div>

                    <div className="zine-field">
                      <label htmlFor="pulse-wkTitle">WORKOUT // 训练名称</label>
                      <input
                        type="text"
                        id="pulse-wkTitle"
                        value={wkTitle}
                        onChange={(e) => setWkTitle(e.target.value)}
                        placeholder="如：练背+二头容量日 / 10km 夜跑"
                      />
                    </div>

                    <div className="zine-field">
                      <label htmlFor="pulse-wkMetric">METRIC // 核心指标（重量 / 配速）</label>
                      <input
                        type="text"
                        id="pulse-wkMetric"
                        value={wkMetric}
                        onChange={(e) => setWkMetric(e.target.value)}
                        placeholder="如：卧推 85kg×5 或 5.2km 4'55&quot;"
                      />
                    </div>

                    <div className="pulse-form-split">
                      <div className="zine-field">
                        <label htmlFor="pulse-wkDuration">MIN // 时长</label>
                        <input
                          type="number"
                          min={5}
                          max={360}
                          required
                          id="pulse-wkDuration"
                          value={wkDuration}
                          onChange={(e) => setWkDuration(Number(e.target.value))}
                        />
                      </div>
                      <div className="zine-field">
                        <label htmlFor="pulse-wkCalories">KCAL // 千卡</label>
                        <input
                          type="number"
                          min={0}
                          max={2500}
                          required
                          id="pulse-wkCalories"
                          value={wkCalories}
                          onChange={(e) => setWkCalories(Number(e.target.value))}
                        />
                      </div>
                    </div>

                    <div className="zine-field">
                      <label htmlFor="pulse-wkDate">DATE // 训练日期</label>
                      <input
                        id="pulse-wkDate"
                        type="date"
                        required
                        max={today}
                        value={wkDate}
                        onChange={(event) => setWkDate(event.target.value)}
                      />
                    </div>

                    <div className="zine-field pulse-form-span2">
                      <label htmlFor="pulse-wkFeeling">FEELING // 训练体感与突破记录</label>
                      <input
                        id="pulse-wkFeeling"
                        type="text"
                        value={wkFeeling}
                        onChange={(e) => setWkFeeling(e.target.value)}
                        placeholder="记录体感、心率区间或突破的新 PR…"
                      />
                    </div>

                    <div className="pulse-form-submit">
                      <button
                        type="button"
                        onClick={() => setShowAddWk(false)}
                        className="poster-button"
                      >
                        取消
                      </button>
                      <button type="submit" className="poster-button poster-button-primary">
                        <Check size={15} aria-hidden="true" />
                        <span>打卡同步</span>
                      </button>
                    </div>
                  </div>
                </form>
              </motion.div>
            )}
          </AnimatePresence>

          <div className="pulse-pr-strip" aria-label="个人最佳运动表现">
            <span className="pulse-pr-badge">
              <Award size={15} aria-hidden="true" /> PERSONAL BESTS // 年度关键指标
            </span>
            <div className="pulse-pr-items">
              {PR_RECORDS.map((pr) => (
                <div key={pr.label} className="pulse-pr-cell">
                  <small>{pr.label}</small>
                  <strong>{pr.value}</strong>
                  <em>{pr.sub}</em>
                </div>
              ))}
            </div>
          </div>

          <div className="pulse-spread">
            {/* Left Panel: Poster Concentric Dial & 12-Week Stamp Matrix */}
            <div className="pulse-card pulse-scorecard">
              <div className="pulse-card-head">
                <span>
                  <Flame size={15} aria-hidden="true" /> WEEKLY TELEMETRY // 近 7 日运动负荷
                </span>
                <em>ACTIVE WINDOW</em>
              </div>

              <div className="pulse-scorecard-body">
                <div className="pulse-dial-row">
                  <div className="pulse-dial-wrap">
                    <svg viewBox="0 0 140 140" className="pulse-dial-svg" aria-hidden="true">
                      <circle cx="70" cy="70" r="56" fill="none" stroke="#e4dac8" strokeWidth="11" />
                      <motion.circle
                        cx="70"
                        cy="70"
                        r="56"
                        fill="none"
                        stroke="#e75287"
                        strokeWidth="11"
                        strokeLinecap="butt"
                        strokeDasharray={2 * Math.PI * 56}
                        initial={{ strokeDashoffset: 2 * Math.PI * 56 }}
                        animate={{ strokeDashoffset: 2 * Math.PI * 56 * (1 - stats.calPct) }}
                        transition={{ duration: 0.9, ease: 'easeOut' }}
                      />
                      <circle cx="70" cy="70" r="41" fill="none" stroke="#e4dac8" strokeWidth="11" />
                      <motion.circle
                        cx="70"
                        cy="70"
                        r="41"
                        fill="none"
                        stroke="#3450db"
                        strokeWidth="11"
                        strokeLinecap="butt"
                        strokeDasharray={2 * Math.PI * 41}
                        initial={{ strokeDashoffset: 2 * Math.PI * 41 }}
                        animate={{ strokeDashoffset: 2 * Math.PI * 41 * (1 - stats.minPct) }}
                        transition={{ duration: 1.0, ease: 'easeOut' }}
                      />
                      <circle cx="70" cy="70" r="26" fill="none" stroke="#e4dac8" strokeWidth="11" />
                      <motion.circle
                        cx="70"
                        cy="70"
                        r="26"
                        fill="none"
                        stroke="#1a1919"
                        strokeWidth="11"
                        strokeLinecap="butt"
                        strokeDasharray={2 * Math.PI * 26}
                        initial={{ strokeDashoffset: 2 * Math.PI * 26 }}
                        animate={{ strokeDashoffset: 2 * Math.PI * 26 * (1 - stats.sessionPct) }}
                        transition={{ duration: 1.1, ease: 'easeOut' }}
                      />
                    </svg>
                  </div>

                  <div className="pulse-metrics">
                    <div className="pulse-metric-item">
                      <span className="pulse-metric-label">
                        <i data-swatch="pink" /> 运动消耗
                      </span>
                      <strong>
                        {stats.totalCal.toLocaleString()} <small>kcal</small>
                      </strong>
                    </div>
                    <div className="pulse-metric-item">
                      <span className="pulse-metric-label">
                        <i data-swatch="blue" /> 训练时长
                      </span>
                      <strong>
                        {stats.totalMin} <small>min</small>
                      </strong>
                    </div>
                    <div className="pulse-metric-item">
                      <span className="pulse-metric-label">
                        <i data-swatch="ink" /> 力量 / 有氧
                      </span>
                      <strong className="pulse-metric-sub">
                        {stats.strengthCount} 次举铁 · {stats.cardioCount} 次有氧
                      </strong>
                    </div>
                  </div>
                </div>

                <div className="pulse-heatmap-box">
                  <div className="pulse-heatmap-head">
                    <span>近 12 周打卡矩阵 (84D · 活跃 {heatmapCells.filter((c) => c.count).length} 天)</span>
                    <span className="pulse-heatmap-legend" aria-label="强度图例 0 到 4">
                      <i>休</i>
                      <b data-lv="0" />
                      <b data-lv="1" />
                      <b data-lv="2" />
                      <b data-lv="3" />
                      <b data-lv="4" />
                      <i>高</i>
                    </span>
                  </div>

                  <div className="pulse-heatmap-grid">
                    {heatmapCells.map(({ date, count, intensity }) => (
                      <div
                        key={date}
                        role="img"
                        data-lv={intensity ?? 0}
                        aria-label={
                          count
                            ? `${date}，${count} 次训练，最高强度 ${intensity}`
                            : `${date}，无训练`
                        }
                        title={
                          count
                            ? `${date} · ${count} 次训练 · 强度 ${intensity}`
                            : `${date} · 无训练`
                        }
                        className="pulse-heat-cell"
                      />
                    ))}
                  </div>
                </div>
              </div>
            </div>

            {/* Right Panel: Punch-Card Logbook */}
            <div className="pulse-card pulse-logbook">
              <div className="pulse-card-head">
                <span>
                  <Dumbbell size={15} aria-hidden="true" /> PUNCH CARDS // 训练手账记录
                </span>
                <em>{sortedWorkouts.length} RECORDS</em>
              </div>

              <div className="pulse-log-list">
                {sortedWorkouts.length === 0 && (
                  <div className="pulse-empty">
                    <p>还没有训练打卡记录。</p>
                    <button
                      type="button"
                      className="poster-button"
                      onClick={() => setShowAddWk(true)}
                    >
                      新建第一条训练
                    </button>
                  </div>
                )}

                {visibleWorkouts.map((wk) => (
                  <article key={wk.id} className="pulse-ticket">
                    <div className="pulse-ticket-main">
                      <div className="pulse-ticket-top">
                        <span className="pulse-type-stamp" data-type={wk.type}>
                          {wk.type === 'strength'
                            ? '力量举铁'
                            : wk.type === 'run'
                            ? '跑步有氧'
                            : '户外运动'}
                        </span>
                        <h3>{wk.title}</h3>
                        <time dateTime={wk.date}>{wk.date.replaceAll('-', '.')}</time>
                      </div>
                      {wk.feeling && <p className="pulse-ticket-note">{wk.feeling}</p>}
                    </div>

                    <div className="pulse-ticket-side">
                      <span className="pulse-metric-stamp">{wk.primaryMetric}</span>
                      <div className="pulse-ticket-meta">
                        <span>
                          <Timer size={12} aria-hidden="true" /> {wk.durationMin}m
                        </span>
                        <span>·</span>
                        <span>{wk.calories} kcal</span>
                        <button
                          type="button"
                          onClick={() => onDeleteWorkout(wk.id)}
                          className="pulse-del-btn"
                          title="删除记录"
                          aria-label={`删除训练 ${wk.title}`}
                        >
                          <Trash2 size={13} />
                        </button>
                      </div>
                    </div>
                  </article>
                ))}

                {sortedWorkouts.length > 5 && (
                  <button
                    type="button"
                    className="pulse-more-btn"
                    onClick={() => setShowAllLogs((v) => !v)}
                  >
                    {showAllLogs
                      ? '收起较早记录'
                      : `查看全部 ${sortedWorkouts.length} 条训练打卡 ↓`}
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      </section>
    </MotionConfig>
  );
}
