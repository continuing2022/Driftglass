import React, { useState, useMemo } from 'react';
import { motion, AnimatePresence, MotionConfig } from 'framer-motion';
import {
  Dumbbell,
  Flame,
  Plus,
  Trash2,
  Timer,
  Check,
  X,
} from 'lucide-react';
import type { WorkoutRecord } from '../types/space';
import { localDateKey } from '../lib/localDate';

interface WorkoutLogProps {
  workouts: WorkoutRecord[];
  onAddWorkout: (wk: WorkoutRecord) => void;
  onDeleteWorkout: (id: string) => void;
}

export function WorkoutLog({ workouts, onAddWorkout, onDeleteWorkout }: WorkoutLogProps) {
  const [showAddWk, setShowAddWk] = useState(false);

  const [wkType, setWkType] = useState<'strength' | 'run' | 'sport'>('strength');
  const [wkDate, setWkDate] = useState(() => localDateKey());
  const [wkTitle, setWkTitle] = useState('');
  const [wkDuration, setWkDuration] = useState(60);
  const [wkCalories, setWkCalories] = useState(420);
  const [wkMetric, setWkMetric] = useState('');
  const [wkFeeling, setWkFeeling] = useState('');

  const today = localDateKey();
  const stats = useMemo(() => {
    const weekStart = new Date(`${today}T12:00:00`);
    weekStart.setDate(weekStart.getDate() - 6);
    const startKey = localDateKey(weekStart);
    const recent = workouts.filter((workout) => workout.date >= startKey && workout.date <= today);
    const totalCal = recent.reduce((sum, workout) => sum + workout.calories, 0);
    const totalMin = recent.reduce((sum, workout) => sum + workout.durationMin, 0);
    const strengthCount = recent.filter((workout) => workout.type === 'strength').length;
    return {
      totalCal,
      totalMin,
      calPct: Math.min(1, totalCal / 2800),
      minPct: Math.min(1, totalMin / 360),
      sessionPct: Math.min(1, recent.length / 6),
      strengthCount,
      cardioCount: recent.length - strengthCount,
    };
  }, [today, workouts]);

  const heatmapCells = useMemo(() => {
    const byDate = new Map<string, { count: number; intensity: number }>();
    for (const workout of workouts) {
      const previous = byDate.get(workout.date);
      byDate.set(workout.date, {
        count: (previous?.count ?? 0) + 1,
        intensity: Math.max(previous?.intensity ?? 0, workout.intensity),
      });
    }
    const date = new Date(`${today}T12:00:00`);
    date.setDate(date.getDate() - 83);
    return Array.from({ length: 84 }, () => {
      const key = localDateKey(date);
      date.setDate(date.getDate() + 1);
      return { date: key, ...byDate.get(key) };
    });
  }, [today, workouts]);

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

  return (
    <MotionConfig reducedMotion="user">
      <section id="pulse" className="pulse-section" aria-labelledby="pulse-title">
        <div className="page-width content-page">
          <header className="content-heading">
            <div>
              <div className="section-eyebrow">04 / TRAINING PULSE &amp; LOGBOOK</div>
              <h2 id="pulse-title">运动脉冲<span>.</span></h2>
              <p>力量训练容量、有氧配速与近 12 周打卡矩阵。新增打卡会自动同步生成笔记条目。</p>
            </div>
            <button
              type="button"
              className="poster-button poster-button-primary"
              aria-expanded={showAddWk}
              onClick={() => setShowAddWk((value) => !value)}
            >
              {showAddWk ? <X size={17} aria-hidden="true" /> : <Plus size={18} aria-hidden="true" />}
              <span>{showAddWk ? '收起表单' : '记录训练'}</span>
            </button>
          </header>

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

          <div className="pulse-spread">
            {/* Left Panel: Poster Concentric Dial & 12-Week Stamp Matrix */}
            <div className="pulse-card pulse-scorecard">
              <div className="pulse-card-head">
                <span>
                  <Flame size={15} aria-hidden="true" /> WEEKLY TELEMETRY // 运动统计
                </span>
                <em>LAST 7 DAYS</em>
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
                    <span>近 12 周打卡矩阵 (84D)</span>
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
                  <Dumbbell size={15} aria-hidden="true" /> PUNCH CARDS // 训练记录
                </span>
                <em>{workouts.length} RECORDS</em>
              </div>

              <div className="pulse-log-list">
                {workouts.length === 0 && (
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

                {workouts.map((wk) => (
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
              </div>
            </div>
          </div>
        </div>
      </section>
    </MotionConfig>
  );
}
