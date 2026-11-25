import React, { useState, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  MapPin,
  Activity,
  Dumbbell,
  Footprints,
  Flame,
  Plus,
  Trash2,
  Compass,
  Timer,
  Check,
} from 'lucide-react';
import type { CityFootprint, WorkoutRecord } from '../types/space';
import { PRESET_CITY_COORDS } from '../data/curatedData';
import { LiquidGlassSurface } from './LiquidGlassSurface';

interface PulseViewProps {
  footprints: CityFootprint[];
  workouts: WorkoutRecord[];
  onAddFootprint: (fp: CityFootprint) => void;
  onDeleteFootprint: (id: string) => void;
  onAddWorkout: (wk: WorkoutRecord) => void;
  onDeleteWorkout: (id: string) => void;
}

// Project (lng, lat) in East Asia [96..142 E, 16..44 N] onto SVG [0..560, 0..340]
function projectCoord(lng: number, lat: number): { x: number; y: number } {
  const clampedLng = Math.max(95, Math.min(143, lng));
  const clampedLat = Math.max(15, Math.min(45, lat));
  const x = ((clampedLng - 95) / (143 - 95)) * 500 + 30;
  const y = ((45 - clampedLat) / (45 - 15)) * 280 + 30;
  return { x, y };
}

// Stylized Mainland + Coastline & Island Reference Landmarks for clean dot-matrix background
const LAND_DOTS: [number, number][] = [
  [104, 36], [108, 35], [112, 36], [116, 39.9], [119, 39], [122, 41], [126, 43],
  [101, 31], [104, 30.6], [106.5, 29.5], [110, 31], [114.3, 30.6], [117, 32], [120.2, 30.3], [121.5, 31.2],
  [100.3, 25.6], [102.8, 24.9], [107, 26.5], [111, 27], [113, 28.2], [116, 28.6], [118.1, 24.5], [120, 27.5],
  [108.3, 22.8], [110, 20], [113.3, 23.1], [114.1, 22.5], [116.6, 23.3], [121, 24], [109.5, 18.3],
  [127, 37.5], [129, 35.2], [135.5, 34.7], [139.7, 35.7], [114, 35], [118, 36.6], [120.4, 36.1],
];

export const PulseView: React.FC<PulseViewProps> = ({
  footprints,
  workouts,
  onAddFootprint,
  onDeleteFootprint,
  onAddWorkout,
  onDeleteWorkout,
}) => {
  const [selectedFpId, setSelectedFpId] = useState<string>(footprints[0]?.id || '');
  const [showAddFp, setShowAddFp] = useState(false);
  const [showAddWk, setShowAddWk] = useState(false);

  // Footprint Form State
  const [presetCity, setPresetCity] = useState('厦门');
  const [customCity, setCustomCity] = useState('');
  const [fpDate, setFpDate] = useState('2026-11');
  const [fpWeather, setFpWeather] = useState('21°C · 晴朗微风');
  const [fpVibe, setFpVibe] = useState('城市漫步');
  const [fpNote, setFpNote] = useState('');

  // Workout Form State
  const [wkType, setWkType] = useState<'strength' | 'run' | 'sport'>('strength');
  const [wkTitle, setWkTitle] = useState('');
  const [wkDuration, setWkDuration] = useState(60);
  const [wkCalories, setWkCalories] = useState(420);
  const [wkMetric, setWkMetric] = useState('');
  const [wkFeeling, setWkFeeling] = useState('');

  const selectedFp =
    footprints.find((f) => f.id === selectedFpId) || footprints[0] || null;

  // Vitality Ring Metrics
  const stats = useMemo(() => {
    const totalCal = workouts.reduce((s, w) => s + w.calories, 0);
    const totalMin = workouts.reduce((s, w) => s + w.durationMin, 0);
    const strengthCount = workouts.filter((w) => w.type === 'strength').length;
    const cardioCount = workouts.filter((w) => w.type !== 'strength').length;
    return {
      totalCal,
      totalMin,
      calPct: Math.min(1, totalCal / 2800),
      minPct: Math.min(1, totalMin / 360),
      sessionPct: Math.min(1, workouts.length / 6),
      strengthCount,
      cardioCount,
    };
  }, [workouts]);

  // 12-week deterministic + live workout heatmap
  const heatmapCells = useMemo(() => {
    const cells: number[] = [];
    for (let i = 0; i < 84; i++) {
      const seed = Math.sin((i + 7) * 12.9898) * 43758.5453;
      const frac = seed - Math.floor(seed);
      let level = frac > 0.78 ? 3 : frac > 0.56 ? 2 : frac > 0.38 ? 1 : 0;
      if (i >= 78 && workouts.length > 4) level = Math.max(level, (i % 3) + 1);
      cells.push(level);
    }
    return cells;
  }, [workouts.length]);

  const handleCreateFootprint = (e: React.FormEvent) => {
    e.preventDefault();
    const chosenName = customCity.trim() || presetCity;
    const preset = PRESET_CITY_COORDS[chosenName] || PRESET_CITY_COORDS[presetCity];
    const lat = preset ? preset.lat : 28 + (Math.random() - 0.5) * 10;
    const lng = preset ? preset.lng : 114 + (Math.random() - 0.5) * 12;
    const accents = ['#67e8f9', '#5eead4', '#fcd34d', '#c084fc', '#fb7185'];

    const newFp: CityFootprint = {
      id: `fp-${Date.now()}`,
      city: chosenName,
      provinceOrCountry: customCity.trim() ? '探索坐标' : preset?.province || '中国',
      lat: Number(lat.toFixed(2)),
      lng: Number(lng.toFixed(2)),
      visitedAt: fpDate || '2026-11',
      weather: fpWeather || '20°C · 微风',
      vibeTag: fpVibe || '旅途切片',
      note: fpNote.trim() || `抵达${chosenName}，记录一段新的街道气息与灵感。`,
      accent: accents[footprints.length % accents.length],
    };

    onAddFootprint(newFp);
    setSelectedFpId(newFp.id);
    setCustomCity('');
    setFpNote('');
    setShowAddFp(false);
  };

  const handleCreateWorkout = (e: React.FormEvent) => {
    e.preventDefault();
    const defaultTitle =
      wkType === 'strength'
        ? '力量训练 · 复合肌群推进'
        : wkType === 'run'
        ? '户外有氧耐力跑'
        : '综合球类 / 骑行训练';

    const newWk: WorkoutRecord = {
      id: `wk-${Date.now()}`,
      type: wkType,
      title: wkTitle.trim() || defaultTitle,
      date: new Date().toISOString().slice(0, 10),
      durationMin: Number(wkDuration) || 45,
      calories: Number(wkCalories) || 360,
      primaryMetric:
        wkMetric.trim() ||
        (wkType === 'strength' ? '5.8 t 容量' : wkType === 'run' ? '5.0 km · 5\'12"/km' : `${wkDuration} min`),
      feeling: wkFeeling.trim() || '心率与状态在线，身体充能完成。',
      intensity: wkDuration >= 60 ? 4 : 3,
    };

    onAddWorkout(newWk);
    setWkTitle('');
    setWkMetric('');
    setWkFeeling('');
    setShowAddWk(false);
  };

  const projectedFootprints = useMemo(
    () =>
      footprints.map((fp) => ({
        ...fp,
        pos: projectCoord(fp.lng, fp.lat),
      })),
    [footprints]
  );

  return (
    <div className="mx-auto min-h-screen max-w-6xl px-4 pt-28 pb-24 sm:px-8">
      {/* Header */}
      <motion.div
        initial={{ opacity: 0, y: 14 }}
        animate={{ opacity: 1, y: 0 }}
        className="mb-8 flex flex-col justify-between gap-4 sm:flex-row sm:items-end"
      >
        <div>
          <div className="mb-2 inline-flex items-center gap-1.5 rounded-full border border-white/12 bg-white/[0.06] px-3 py-1 text-xs text-amber-200">
            <Activity className="h-3.5 w-3.5" />
            <span>Life & Pulse · 足迹与身体律动</span>
          </div>
          <h1 className="text-3xl font-bold tracking-tight text-white sm:text-4xl">
            代码之外，在真实世界丈量与流汗
          </h1>
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-white/62">
            记录抵达过的城市经纬、山海夜跑与杠铃铁片重量。在这里点亮的新城市与训练打卡，也会同步化作液态玻璃切片漂入主空间。
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => setShowAddFp((v) => !v)}
            className="inline-flex items-center gap-1.5 rounded-full border border-cyan-300/35 bg-cyan-400/15 px-4 py-2 text-xs font-medium text-cyan-100 hover:bg-cyan-400/25 transition cursor-pointer"
          >
            <MapPin className="h-3.5 w-3.5" />
            <span>点亮新足迹</span>
          </button>
          <button
            type="button"
            onClick={() => setShowAddWk((v) => !v)}
            className="inline-flex items-center gap-1.5 rounded-full border border-amber-300/35 bg-amber-400/15 px-4 py-2 text-xs font-medium text-amber-100 hover:bg-amber-400/25 transition cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>记录训练</span>
          </button>
        </div>
      </motion.div>

      {/* Inline Add Footprint Drawer */}
      <AnimatePresence>
        {showAddFp && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            className="mb-6 overflow-hidden"
          >
            <LiquidGlassSurface glassBlur={28} className="rounded-[26px] p-5">
              <form onSubmit={handleCreateFootprint} className="relative z-10 grid grid-cols-1 gap-3 sm:grid-cols-4">
                <div>
                  <label className="mb-1 block text-xs text-white/60">快速选择城市</label>
                  <select
                    value={presetCity}
                    onChange={(e) => setPresetCity(e.target.value)}
                    className="w-full rounded-xl border border-white/15 bg-[#0e1526] px-3 py-2 text-xs text-white"
                  >
                    {Object.keys(PRESET_CITY_COORDS).map((c) => (
                      <option key={c} value={c}>
                        {c} ({PRESET_CITY_COORDS[c].province})
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs text-white/60">或输入任意自定义地名</label>
                  <input
                    type="text"
                    value={customCity}
                    onChange={(e) => setCustomCity(e.target.value)}
                    placeholder="留空则使用左侧城市"
                    className="w-full rounded-xl border border-white/15 bg-white/[0.06] px-3 py-2 text-xs text-white placeholder-white/35"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs text-white/60">抵达年月 / 天气温度</label>
                  <div className="flex gap-1.5">
                    <input
                      type="text"
                      value={fpDate}
                      onChange={(e) => setFpDate(e.target.value)}
                      placeholder="2026-11"
                      className="w-24 rounded-xl border border-white/15 bg-white/[0.06] px-2.5 py-2 text-xs text-white"
                    />
                    <input
                      type="text"
                      value={fpWeather}
                      onChange={(e) => setFpWeather(e.target.value)}
                      placeholder="22°C · 海风"
                      className="flex-1 rounded-xl border border-white/15 bg-white/[0.06] px-2.5 py-2 text-xs text-white"
                    />
                  </div>
                </div>
                <div>
                  <label className="mb-1 block text-xs text-white/60">主题标签</label>
                  <input
                    type="text"
                    value={fpVibe}
                    onChange={(e) => setFpVibe(e.target.value)}
                    placeholder="海岸徒步 / 街巷寻味"
                    className="w-full rounded-xl border border-white/15 bg-white/[0.06] px-3 py-2 text-xs text-white"
                  />
                </div>
                <div className="sm:col-span-3">
                  <input
                    type="text"
                    value={fpNote}
                    onChange={(e) => setFpNote(e.target.value)}
                    placeholder="写下一句当时的画面、运动轨迹或心情…"
                    className="w-full rounded-xl border border-white/15 bg-white/[0.06] px-3.5 py-2 text-xs text-white placeholder-white/35"
                  />
                </div>
                <div className="flex items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setShowAddFp(false)}
                    className="rounded-full bg-white/8 px-3.5 py-2 text-xs text-white/70 cursor-pointer"
                  >
                    取消
                  </button>
                  <button
                    type="submit"
                    className="inline-flex items-center gap-1 rounded-full bg-cyan-400/85 px-4 py-2 text-xs font-semibold text-slate-950 cursor-pointer"
                  >
                    <Check className="h-3.5 w-3.5" />
                    <span>点亮坐标</span>
                  </button>
                </div>
              </form>
            </LiquidGlassSurface>
          </motion.div>
        )}

        {showAddWk && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            className="mb-6 overflow-hidden"
          >
            <LiquidGlassSurface glassBlur={28} className="rounded-[26px] p-5">
              <form onSubmit={handleCreateWorkout} className="relative z-10 grid grid-cols-1 gap-3 sm:grid-cols-4">
                <div>
                  <label className="mb-1 block text-xs text-white/60">运动类型</label>
                  <select
                    value={wkType}
                    onChange={(e) => setWkType(e.target.value as 'strength' | 'run' | 'sport')}
                    className="w-full rounded-xl border border-white/15 bg-[#0e1526] px-3 py-2 text-xs text-white"
                  >
                    <option value="strength">🏋️ 力量举铁 / 健身房</option>
                    <option value="run">🏃 户外跑步 / 有氧</option>
                    <option value="sport">🚴 骑行 / 球类 / 徒步</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs text-white/60">训练名称</label>
                  <input
                    type="text"
                    value={wkTitle}
                    onChange={(e) => setWkTitle(e.target.value)}
                    placeholder="如：练背+二头容量日 / 10km 夜跑"
                    className="w-full rounded-xl border border-white/15 bg-white/[0.06] px-3 py-2 text-xs text-white placeholder-white/35"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs text-white/60">核心指标（重量 / 配速）</label>
                  <input
                    type="text"
                    value={wkMetric}
                    onChange={(e) => setWkMetric(e.target.value)}
                    placeholder="如：卧推 85kg×5 或 5.2km 4'55&quot;"
                    className="w-full rounded-xl border border-white/15 bg-white/[0.06] px-3 py-2 text-xs text-white placeholder-white/35"
                  />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="mb-1 block text-xs text-white/60">时长(min)</label>
                    <input
                      type="number"
                      min={5}
                      max={360}
                      value={wkDuration}
                      onChange={(e) => setWkDuration(Number(e.target.value))}
                      className="w-full rounded-xl border border-white/15 bg-white/[0.06] px-3 py-2 text-xs text-white"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs text-white/60">千卡(kcal)</label>
                    <input
                      type="number"
                      min={20}
                      max={2500}
                      value={wkCalories}
                      onChange={(e) => setWkCalories(Number(e.target.value))}
                      className="w-full rounded-xl border border-white/15 bg-white/[0.06] px-3 py-2 text-xs text-white"
                    />
                  </div>
                </div>
                <div className="sm:col-span-3">
                  <input
                    type="text"
                    value={wkFeeling}
                    onChange={(e) => setWkFeeling(e.target.value)}
                    placeholder="记录体感、心率区间或突破的新 PR…"
                    className="w-full rounded-xl border border-white/15 bg-white/[0.06] px-3.5 py-2 text-xs text-white placeholder-white/35"
                  />
                </div>
                <div className="flex items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setShowAddWk(false)}
                    className="rounded-full bg-white/8 px-3.5 py-2 text-xs text-white/70 cursor-pointer"
                  >
                    取消
                  </button>
                  <button
                    type="submit"
                    className="inline-flex items-center gap-1 rounded-full bg-amber-400/90 px-4 py-2 text-xs font-semibold text-slate-950 cursor-pointer"
                  >
                    <Check className="h-3.5 w-3.5" />
                    <span>打卡同步空间</span>
                  </button>
                </div>
              </form>
            </LiquidGlassSurface>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Top Row: Interactive Geodesic Footprint Map + Selected City Story */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <LiquidGlassSurface
          recommended
          glassBlur={26}
          className="lg:col-span-8 rounded-[28px] p-5 sm:p-6 overflow-hidden"
        >
          <div className="relative z-10 flex items-center justify-between mb-3">
            <div className="flex items-center gap-2">
              <Compass className="h-4 w-4 text-cyan-300" />
              <span className="text-sm font-semibold text-white">
                足迹坐标星图 · {footprints.length} 座点亮城市
              </span>
            </div>
            <span className="font-mono text-[11px] text-white/45">
              点击光点切换旅途记忆
            </span>
          </div>

          <div className="relative z-10 rounded-2xl border border-white/10 bg-[#050914]/80 p-2 overflow-hidden">
            <svg viewBox="0 0 560 330" className="w-full h-auto select-none">
              <defs>
                <radialGradient id="pin-halo" cx="50%" cy="50%" r="50%">
                  <stop offset="0%" stopColor="#67e8f9" stopOpacity="0.65" />
                  <stop offset="100%" stopColor="#67e8f9" stopOpacity="0" />
                </radialGradient>
                <linearGradient id="route-arc" x1="0%" y1="0%" x2="100%" y2="0%">
                  <stop offset="0%" stopColor="rgba(103,232,249,0.55)" />
                  <stop offset="100%" stopColor="rgba(251,191,36,0.55)" />
                </linearGradient>
              </defs>

              {/* Latitude / Longitude Graticules */}
              {[70, 140, 210, 280].map((gy) => (
                <line
                  key={`gy-${gy}`}
                  x1={20}
                  y1={gy}
                  x2={540}
                  y2={gy}
                  stroke="rgba(255,255,255,0.05)"
                  strokeDasharray="3 5"
                />
              ))}
              {[100, 200, 300, 400, 500].map((gx) => (
                <line
                  key={`gx-${gx}`}
                  x1={gx}
                  y1={20}
                  x2={gx}
                  y2={310}
                  stroke="rgba(255,255,255,0.05)"
                  strokeDasharray="3 5"
                />
              ))}

              {/* Stylized Landmass Dot Matrix */}
              {LAND_DOTS.map(([lng, lat], i) => {
                const { x, y } = projectCoord(lng, lat);
                return (
                  <g key={i} opacity={0.22}>
                    <circle cx={x} cy={y} r={14} fill="rgba(148, 163, 184, 0.08)" />
                    <circle cx={x} cy={y} r={2} fill="rgba(148, 163, 184, 0.55)" />
                  </g>
                );
              })}

              {/* Curved Flight / Travel Arcs Connecting Cities */}
              {projectedFootprints.map((fp, i) => {
                if (i === 0) return null;
                const prev = projectedFootprints[i - 1];
                const mx = (prev.pos.x + fp.pos.x) * 0.5;
                const my = Math.min(prev.pos.y, fp.pos.y) - 24;
                return (
                  <path
                    key={`arc-${fp.id}`}
                    d={`M ${prev.pos.x} ${prev.pos.y} Q ${mx} ${my} ${fp.pos.x} ${fp.pos.y}`}
                    fill="none"
                    stroke="url(#route-arc)"
                    strokeWidth={1.35}
                    strokeDasharray="4 4"
                    opacity={0.75}
                  />
                );
              })}

              {/* Glowing City Pins */}
              {projectedFootprints.map((fp) => {
                const isSelected = selectedFp?.id === fp.id;
                return (
                  <g
                    key={fp.id}
                    onClick={() => setSelectedFpId(fp.id)}
                    className="cursor-pointer"
                  >
                    <circle
                      cx={fp.pos.x}
                      cy={fp.pos.y}
                      r={isSelected ? 22 : 13}
                      fill="url(#pin-halo)"
                      opacity={isSelected ? 0.95 : 0.5}
                    />
                    {isSelected && (
                      <circle
                        cx={fp.pos.x}
                        cy={fp.pos.y}
                        r={10}
                        fill="none"
                        stroke={fp.accent}
                        strokeWidth={1.2}
                        opacity={0.85}
                      />
                    )}
                    <circle
                      cx={fp.pos.x}
                      cy={fp.pos.y}
                      r={isSelected ? 5.2 : 4}
                      fill={fp.accent}
                      stroke="#ffffff"
                      strokeWidth={1.2}
                    />
                    <text
                      x={fp.pos.x + 8}
                      y={fp.pos.y + 4}
                      fill={isSelected ? '#ffffff' : 'rgba(255,255,255,0.75)'}
                      fontSize={isSelected ? '12' : '10.5'}
                      fontWeight={isSelected ? '600' : '400'}
                    >
                      {fp.city}
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>

          {/* City Pill Strip */}
          <div className="relative z-10 mt-3.5 flex flex-wrap gap-2">
            {footprints.map((fp) => {
              const active = selectedFp?.id === fp.id;
              return (
                <button
                  key={fp.id}
                  type="button"
                  onClick={() => setSelectedFpId(fp.id)}
                  className={`flex items-center gap-1.5 rounded-full px-3 py-1 text-xs transition cursor-pointer ${
                    active
                      ? 'bg-white/20 text-white font-medium border border-white/30'
                      : 'bg-white/[0.05] text-white/65 hover:bg-white/12 hover:text-white'
                  }`}
                >
                  <span
                    className="h-2 w-2 rounded-full"
                    style={{ backgroundColor: fp.accent }}
                  />
                  <span>{fp.city}</span>
                </button>
              );
            })}
          </div>
        </LiquidGlassSurface>

        {/* Selected Footprint Story Card */}
        <LiquidGlassSurface
          glassBlur={24}
          className="lg:col-span-4 flex flex-col justify-between rounded-[28px] p-6"
        >
          {selectedFp ? (
            <div className="relative z-10 flex h-full flex-col justify-between">
              <div>
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-cyan-400/15 px-3 py-1 text-xs text-cyan-200 border border-cyan-300/25">
                    <Footprints className="h-3.5 w-3.5" />
                    {selectedFp.vibeTag}
                  </span>
                  {footprints.length > 1 && (
                    <button
                      type="button"
                      onClick={() => onDeleteFootprint(selectedFp.id)}
                      className="rounded-full p-1.5 text-white/40 hover:bg-rose-500/20 hover:text-rose-200 transition cursor-pointer"
                      title="删除此足迹"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>

                <div className="mt-4">
                  <div className="text-xs text-white/50">{selectedFp.provinceOrCountry}</div>
                  <h2 className="mt-0.5 text-3xl font-bold text-white">{selectedFp.city}</h2>
                </div>

                <div className="mt-3 flex flex-wrap gap-2 font-mono text-xs text-white/65">
                  <span className="rounded-lg bg-white/[0.06] px-2.5 py-1">
                    {selectedFp.lat.toFixed(2)}°N, {selectedFp.lng.toFixed(2)}°E
                  </span>
                  <span className="rounded-lg bg-white/[0.06] px-2.5 py-1">
                    {selectedFp.visitedAt}
                  </span>
                  <span className="rounded-lg bg-white/[0.06] px-2.5 py-1">
                    {selectedFp.weather}
                  </span>
                </div>

                <p className="mt-5 rounded-2xl border border-white/10 bg-white/[0.04] p-4 text-sm leading-relaxed text-white/82">
                  “{selectedFp.note}”
                </p>
              </div>

              <div className="mt-6 border-t border-white/10 pt-4 text-xs text-white/45 flex items-center justify-between">
                <span>山海与街道是最好的创造力充电桩</span>
                <span className="font-mono text-cyan-200/80">SYNCED</span>
              </div>
            </div>
          ) : null}
        </LiquidGlassSurface>
      </div>

      {/* Bottom Row: Apple Fitness Vitality Rings + Heatmap + Training Feed */}
      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Vitality Rings & 12-Week Matrix */}
        <LiquidGlassSurface
          glassBlur={24}
          className="lg:col-span-5 flex flex-col justify-between rounded-[28px] p-6"
        >
          <div className="relative z-10">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Flame className="h-4 w-4 text-rose-400" />
                <span className="text-sm font-semibold text-white">运动能量三环 · Vitality</span>
              </div>
              <span className="font-mono text-xs text-white/45">近期周期统计</span>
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
                  <div className="text-rose-300 font-medium">动态消耗 MOVE</div>
                  <div className="font-mono text-lg font-bold text-white">
                    {stats.totalCal} <span className="text-xs font-normal text-white/50">kcal</span>
                  </div>
                </div>
                <div>
                  <div className="text-emerald-300 font-medium">训练时长 EXERCISE</div>
                  <div className="font-mono text-lg font-bold text-white">
                    {stats.totalMin} <span className="text-xs font-normal text-white/50">min</span>
                  </div>
                </div>
                <div>
                  <div className="text-sky-300 font-medium">力量 / 有氧分布</div>
                  <div className="font-mono text-sm font-semibold text-white">
                    {stats.strengthCount} 次举铁 · {stats.cardioCount} 次有氧
                  </div>
                </div>
              </div>
            </div>

            {/* 12-Week Consistency Heatmap */}
            <div className="mt-6 border-t border-white/10 pt-4">
              <div className="mb-2 flex items-center justify-between text-[11px] text-white/55">
                <span>12 周多巴胺热力矩阵</span>
                <span className="font-mono">Consistency</span>
              </div>
              <div className="grid grid-cols-12 gap-1.5">
                {heatmapCells.map((lvl, idx) => (
                  <div
                    key={idx}
                    className={`h-3 rounded-[4px] transition ${
                      lvl === 3
                        ? 'bg-emerald-400/85 shadow-[0_0_8px_rgba(52,211,153,0.45)]'
                        : lvl === 2
                        ? 'bg-cyan-400/55'
                        : lvl === 1
                        ? 'bg-cyan-400/25'
                        : 'bg-white/[0.06]'
                    }`}
                  />
                ))}
              </div>
            </div>
          </div>
        </LiquidGlassSurface>

        {/* Workout Telemetry Log */}
        <LiquidGlassSurface
          glassBlur={24}
          className="lg:col-span-7 rounded-[28px] p-6"
        >
          <div className="relative z-10">
            <div className="mb-4 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Dumbbell className="h-4 w-4 text-amber-300" />
                <span className="text-sm font-semibold text-white">训练与运动脉冲日志</span>
              </div>
              <span className="text-xs text-white/45">共 {workouts.length} 条记录</span>
            </div>

            <div className="space-y-3 max-h-[360px] overflow-y-auto pr-1">
              {workouts.map((wk) => (
                <div
                  key={wk.id}
                  className="group flex flex-col justify-between gap-2 rounded-2xl border border-white/10 bg-white/[0.04] p-4 hover:bg-white/[0.07] transition sm:flex-row sm:items-center"
                >
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-medium ${
                          wk.type === 'strength'
                            ? 'bg-amber-400/20 text-amber-200'
                            : wk.type === 'run'
                            ? 'bg-emerald-400/20 text-emerald-200'
                            : 'bg-sky-400/20 text-sky-200'
                        }`}
                      >
                        {wk.type === 'strength' ? '力量举铁' : wk.type === 'run' ? '跑步有氧' : '户外运动'}
                      </span>
                      <h3 className="text-sm font-semibold text-white">{wk.title}</h3>
                      <span className="font-mono text-[11px] text-white/40">{wk.date}</span>
                    </div>
                    <p className="text-xs text-white/68">{wk.feeling}</p>
                  </div>

                  <div className="flex items-center justify-between gap-3 sm:flex-col sm:items-end shrink-0">
                    <span className="rounded-xl bg-white/10 px-2.5 py-1 font-mono text-xs font-medium text-cyan-100">
                      {wk.primaryMetric}
                    </span>
                    <div className="flex items-center gap-2 text-[11px] font-mono text-white/50">
                      <span className="flex items-center gap-0.5">
                        <Timer className="h-3 w-3" />
                        {wk.durationMin}m
                      </span>
                      <span>·</span>
                      <span>{wk.calories} kcal</span>
                      {workouts.length > 1 && (
                        <button
                          type="button"
                          onClick={() => onDeleteWorkout(wk.id)}
                          className="ml-1 opacity-0 group-hover:opacity-100 text-white/40 hover:text-rose-300 transition cursor-pointer"
                          title="删除记录"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </LiquidGlassSurface>
      </div>
    </div>
  );
};
