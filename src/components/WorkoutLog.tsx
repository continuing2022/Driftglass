import React, { useState, useMemo } from 'react';
import { motion, AnimatePresence, MotionConfig } from 'framer-motion';
import {
  Dumbbell,
  Flame,
  Plus,
  Trash2,
  Timer,
  Check,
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

  // Workout Form State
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
      <details className="travel-workouts">
        <summary><Dumbbell size={18} aria-hidden="true" /> 运动记录</summary>
        <div className="mb-4">
          <button type="button" className="site-button" aria-expanded={showAddWk} onClick={() => setShowAddWk((value) => !value)}>
            <Plus size={15} aria-hidden="true" /> 记录训练
          </button>
        </div>
        <AnimatePresence>
        {showAddWk && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            className="mb-6 overflow-hidden"
          >
            <div className="life-panel rounded-sm p-5">
              <form onSubmit={handleCreateWorkout} className="relative z-10 grid grid-cols-1 gap-3 sm:grid-cols-4">
                <div>
                  <label htmlFor="pulse-wkType" className="mb-1 block text-xs text-stone-600">运动类型</label>
                  <select
                    id="pulse-wkType" value={wkType}
                    onChange={(e) => setWkType(e.target.value as 'strength' | 'run' | 'sport')}
                    className="w-full rounded-sm border border-black/15 bg-[#fffbf1] px-3 py-2 text-xs text-stone-950"
                  >
                    <option value="strength">🏋️ 力量举铁 / 健身房</option>
                    <option value="run">🏃 户外跑步 / 有氧</option>
                    <option value="sport">🚴 骑行 / 球类 / 徒步</option>
                  </select>
                </div>
                <div>
                  <label htmlFor="pulse-wkTitle" className="mb-1 block text-xs text-stone-600">训练名称</label>
                  <input
                    type="text"
                    id="pulse-wkTitle" value={wkTitle}
                    onChange={(e) => setWkTitle(e.target.value)}
                    placeholder="如：练背+二头容量日 / 10km 夜跑"
                    className="w-full rounded-sm border border-black/15 bg-black/[0.06] px-3 py-2 text-xs text-stone-950 placeholder-stone-500"
                  />
                </div>
                <div>
                  <label htmlFor="pulse-wkMetric" className="mb-1 block text-xs text-stone-600">核心指标（重量 / 配速）</label>
                  <input
                    type="text"
                    id="pulse-wkMetric" value={wkMetric}
                    onChange={(e) => setWkMetric(e.target.value)}
                    placeholder="如：卧推 85kg×5 或 5.2km 4'55&quot;"
                    className="w-full rounded-sm border border-black/15 bg-black/[0.06] px-3 py-2 text-xs text-stone-950 placeholder-stone-500"
                  />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label htmlFor="pulse-wkDuration" className="mb-1 block text-xs text-stone-600">时长(min)</label>
                    <input
                      type="number"
                      min={5}
                      max={360}
                      required
                      id="pulse-wkDuration" value={wkDuration}
                      onChange={(e) => setWkDuration(Number(e.target.value))}
                      className="w-full rounded-sm border border-black/15 bg-black/[0.06] px-3 py-2 text-xs text-stone-950"
                    />
                  </div>
                  <div>
                    <label htmlFor="pulse-wkCalories" className="mb-1 block text-xs text-stone-600">千卡(kcal)</label>
                    <input
                      type="number"
                      min={0}
                      max={2500}
                      required
                      id="pulse-wkCalories" value={wkCalories}
                      onChange={(e) => setWkCalories(Number(e.target.value))}
                      className="w-full rounded-sm border border-black/15 bg-black/[0.06] px-3 py-2 text-xs text-stone-950"
                    />
                  </div>
                </div>
                <label className="block text-xs text-stone-600">
                  训练日期
                  <input type="date" required max={today} value={wkDate} onChange={(event) => setWkDate(event.target.value)}
                    className="mt-1 w-full rounded-sm border border-black/15 bg-black/[0.06] px-3 py-2" />
                </label>
                <div className="sm:col-span-3">
                  <input
                    type="text"
                    value={wkFeeling}
                    aria-label="训练感受"
                    onChange={(e) => setWkFeeling(e.target.value)}
                    placeholder="记录体感、心率区间或突破的新 PR…"
                    className="w-full rounded-sm border border-black/15 bg-black/[0.06] px-3.5 py-2 text-xs text-stone-950 placeholder-stone-500"
                  />
                </div>
                <div className="flex items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setShowAddWk(false)}
                    className="rounded-full bg-black/8 px-3.5 py-2 text-xs text-stone-600 cursor-pointer"
                  >
                    取消
                  </button>
                  <button
                    type="submit"
                    className="inline-flex items-center gap-1 rounded-full bg-[#f47da6] px-4 py-2 text-xs font-semibold text-slate-950 cursor-pointer"
                  >
                    <Check className="h-3.5 w-3.5" />
                    <span>打卡同步空间</span>
                  </button>
                </div>
              </form>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Bottom Row: Apple Fitness Vitality Rings + Heatmap + Training Feed */}
      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Vitality Rings & 12-Week Matrix */}
        <div className="life-panel lg:col-span-5 flex flex-col justify-between rounded-sm p-6">
          <div className="relative z-10">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Flame className="h-4 w-4 text-rose-700" />
                <span className="text-sm font-semibold text-stone-950">运动统计</span>
              </div>
              <span className="font-mono text-xs text-stone-600">最近 7 天</span>
            </div>

            {/* Concentric Rings + Metrics */}
            <div className="mt-5 flex items-center gap-6">
              <div className="relative h-36 w-36 shrink-0">
                <svg viewBox="0 0 140 140" className="h-full w-full -rotate-90">
                  {/* Outer Ring: Calories */}
                  <circle cx="70" cy="70" r="56" fill="none" stroke="rgba(251,113,133,0.16)" strokeWidth="10" />
                  <motion.circle
                    cx="70"
                    cy="70"
                    r="56"
                    fill="none"
                    stroke="#fb7185"
                    strokeWidth="10"
                    strokeLinecap="round"
                    strokeDasharray={2 * Math.PI * 56}
                    initial={{ strokeDashoffset: 2 * Math.PI * 56 }}
                    animate={{ strokeDashoffset: 2 * Math.PI * 56 * (1 - stats.calPct) }}
                    transition={{ duration: 1, ease: 'easeOut' }}
                  />
                  {/* Middle Ring: Exercise Minutes */}
                  <circle cx="70" cy="70" r="42" fill="none" stroke="rgba(52,211,153,0.16)" strokeWidth="10" />
                  <motion.circle
                    cx="70"
                    cy="70"
                    r="42"
                    fill="none"
                    stroke="#34d399"
                    strokeWidth="10"
                    strokeLinecap="round"
                    strokeDasharray={2 * Math.PI * 42}
                    initial={{ strokeDashoffset: 2 * Math.PI * 42 }}
                    animate={{ strokeDashoffset: 2 * Math.PI * 42 * (1 - stats.minPct) }}
                    transition={{ duration: 1.1, ease: 'easeOut' }}
                  />
                  {/* Inner Ring: Sessions */}
                  <circle cx="70" cy="70" r="28" fill="none" stroke="rgba(56,189,248,0.16)" strokeWidth="10" />
                  <motion.circle
                    cx="70"
                    cy="70"
                    r="28"
                    fill="none"
                    stroke="#38bdf8"
                    strokeWidth="10"
                    strokeLinecap="round"
                    strokeDasharray={2 * Math.PI * 28}
                    initial={{ strokeDashoffset: 2 * Math.PI * 28 }}
                    animate={{ strokeDashoffset: 2 * Math.PI * 28 * (1 - stats.sessionPct) }}
                    transition={{ duration: 1.2, ease: 'easeOut' }}
                  />
                </svg>
              </div>

              <div className="space-y-2.5 text-xs">
                <div>
                  <div className="text-rose-800 font-medium">运动消耗</div>
                  <div className="font-mono text-lg font-bold text-stone-950">
                    {stats.totalCal} <span className="text-xs font-normal text-stone-600">kcal</span>
                  </div>
                </div>
                <div>
                  <div className="text-emerald-800 font-medium">训练时长</div>
                  <div className="font-mono text-lg font-bold text-stone-950">
                    {stats.totalMin} <span className="text-xs font-normal text-stone-600">min</span>
                  </div>
                </div>
                <div>
                  <div className="text-indigo-700 font-medium">力量 / 有氧分布</div>
                  <div className="font-mono text-sm font-semibold text-stone-950">
                    {stats.strengthCount} 次举铁 · {stats.cardioCount} 次有氧
                  </div>
                </div>
              </div>
            </div>

            {/* 12-Week Consistency Heatmap */}
            <div className="mt-6 border-t border-black/10 pt-4">
              <div className="mb-2 flex items-center justify-between text-[11px] text-stone-600">
                <span>近 12 周训练热力图</span>
                <span className="font-mono">浅到深 · 强度 1–4</span>
              </div>
              <div className="grid grid-cols-12 gap-1.5">
                {heatmapCells.map(({ date, count, intensity }) => (
                  <div
                    key={date}
                    role="img"
                    aria-label={count ? `${date}，${count} 次训练，最高强度 ${intensity}` : `${date}，无训练`}
                    title={count ? `${date} · ${count} 次训练 · 强度 ${intensity}` : `${date} · 无训练`}
                    className={`h-3 rounded-[4px] transition ${
                      intensity === 4
                        ? 'bg-emerald-400/85 shadow-[0_0_8px_rgba(52,211,153,0.45)]'
                        : intensity === 3
                        ? 'bg-cyan-400/55'
                        : intensity === 2
                        ? 'bg-cyan-400/40'
                        : intensity === 1
                        ? 'bg-cyan-400/25'
                        : 'bg-black/[0.06]'
                    }`}
                  />
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Workout Telemetry Log */}
        <div className="life-panel lg:col-span-7 rounded-sm p-6">
          <div className="relative z-10">
            <div className="mb-4 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Dumbbell className="h-4 w-4 text-amber-800" />
                <span className="text-sm font-semibold text-stone-950">训练记录</span>
              </div>
              <span className="text-xs text-stone-600">共 {workouts.length} 条记录</span>
            </div>

            <div className="space-y-3 max-h-[360px] overflow-y-auto pr-1">
              {workouts.length === 0 && <p className="text-sm text-stone-600">还没有训练记录。</p>}
              {workouts.map((wk) => (
                <div
                  key={wk.id}
                  className="group flex flex-col justify-between gap-2 rounded-sm border border-black/10 bg-black/[0.04] p-4 hover:bg-black/[0.07] transition sm:flex-row sm:items-center"
                >
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-medium ${
                          wk.type === 'strength'
                            ? 'bg-amber-400/20 text-amber-900'
                            : wk.type === 'run'
                            ? 'bg-emerald-400/20 text-emerald-900'
                            : 'bg-sky-400/20 text-indigo-800'
                        }`}
                      >
                        {wk.type === 'strength' ? '力量举铁' : wk.type === 'run' ? '跑步有氧' : '户外运动'}
                      </span>
                      <h3 className="text-sm font-semibold text-stone-950">{wk.title}</h3>
                      <span className="font-mono text-[11px] text-stone-600">{wk.date}</span>
                    </div>
                    {wk.feeling && <p className="text-xs text-stone-600">{wk.feeling}</p>}
                  </div>

                  <div className="flex items-center justify-between gap-3 sm:flex-col sm:items-end shrink-0">
                    <span className="rounded-sm bg-black/10 px-2.5 py-1 font-mono text-xs font-medium text-indigo-900">
                      {wk.primaryMetric}
                    </span>
                    <div className="flex items-center gap-2 text-[11px] font-mono text-stone-600">
                      <span className="flex items-center gap-0.5">
                        <Timer className="h-3 w-3" />
                        {wk.durationMin}m
                      </span>
                      <span>·</span>
                      <span>{wk.calories} kcal</span>
                        <button
                          type="button"
                          onClick={() => onDeleteWorkout(wk.id)}
                          className="ml-1 text-stone-600 hover:text-rose-800 transition cursor-pointer"
                          title="删除记录"
                          aria-label={`删除训练 ${wk.title}`}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
      </details>
    </MotionConfig>
  );
}
