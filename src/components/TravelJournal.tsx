import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  CalendarDays,
  ChevronDown,
  MapPin,
  Pencil,
  Plus,
  Stamp,
  Trash2,
  X,
} from 'lucide-react';
import type { CityFootprint } from '../types/space';
import { cityKey, countryLabel, footprintCountry, footprintPhotos, footprintProvince, loadTravelGeography } from '../lib/travelGeography';
import type { MappedFootprint, TravelGeography } from '../lib/travelGeography';
import { TravelMap } from './TravelMap';
import { TravelEntryEditor } from './TravelEntryEditor';
import { ChapterOpener } from './ChapterOpener';
import './travelJournal.css';

interface TravelJournalProps {
  footprints: CityFootprint[];
  linkedFootprint?: { id: string };
  reduceMotion: boolean;
  onSave: (entry: CityFootprint) => void;
  onDelete: (id: string) => void;
}

const emptyGeography: TravelGeography = { countries: [], provinces: [] };
const coord = (value: number, positive: string, negative: string) =>
  `${Math.abs(value).toFixed(2)}°${value < 0 ? negative : positive}`;

function PhotoPreview({ photos, city }: { photos: string[]; city: string }) {
  const [active, setActive] = useState(0);
  const preview = useRef<HTMLDialogElement>(null);
  const photo = photos[active] ?? photos[0];
  if (!photo) {
    return (
      <div className="travel-photo-empty" aria-hidden="true">
        <MapPin size={34} strokeWidth={1.4} />
        <span>NO PHOTO // 暂无现场照片</span>
      </div>
    );
  }

  return (
    <>
      <button
        type="button"
        className="travel-photo"
        aria-label={`放大${city}照片`}
        onClick={() => preview.current?.showModal()}
      >
        <img src={photo} alt={`${city}旅行照片`} loading="lazy" />
        <span className="travel-photo-zoom" aria-hidden="true">
          放大查看 <ArrowUpRight size={13} />
        </span>
      </button>
      {photos.length > 1 && (
        <div className="travel-photo-thumbnails" aria-label="旅行照片">
          {photos.map((item, index) => (
            <button
              type="button"
              key={index}
              aria-label={`照片 ${index + 1}`}
              aria-pressed={active === index}
              onClick={() => setActive(index)}
            >
              <img src={item} alt="" loading="lazy" />
            </button>
          ))}
        </div>
      )}
      <dialog ref={preview} className="travel-lightbox" aria-label={`${city}旅行照片`}>
        <button
          className="icon-button"
          type="button"
          aria-label="关闭照片"
          onClick={() => preview.current?.close()}
        >
          <X size={22} />
        </button>
        <img src={photo} alt={`${city}旅行照片`} loading="lazy" />
      </dialog>
    </>
  );
}

export function TravelJournal({
  footprints,
  linkedFootprint,
  reduceMotion,
  onSave,
  onDelete,
}: TravelJournalProps) {
  const sectionRef = useRef<HTMLElement>(null);
  const [geography, setGeography] = useState<TravelGeography>();
  const [mapError, setMapError] = useState(false);
  const [loadAttempt, setLoadAttempt] = useState(0);
  const [year, setYear] = useState('');
  const [region, setRegion] = useState('');
  const [scope, setScope] = useState<'all' | 'domestic' | 'abroad'>('all');
  const [selectedId, setSelectedId] = useState<string>();
  const [focus, setFocus] = useState<{ record: CityFootprint }>();
  const [editor, setEditor] = useState<{ entry?: MappedFootprint }>();
  const [deleteEntry, setDeleteEntry] = useState<MappedFootprint>();
  const confirmDialog = useRef<HTMLDialogElement>(null);
  const { countries, provinces } = geography ?? emptyGeography;

  useEffect(() => {
    const section = sectionRef.current;
    if (!section) return;
    let cancelled = false;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        observer.disconnect();
        setMapError(false);
        void loadTravelGeography()
          .then((data) => {
            if (!cancelled) setGeography(data);
          })
          .catch(() => {
            if (!cancelled) setMapError(true);
          });
      },
      { rootMargin: '500px' }
    );
    observer.observe(section);
    return () => {
      cancelled = true;
      observer.disconnect();
    };
  }, [loadAttempt]);

  const allRecords = useMemo(
    () =>
      footprints
        .map((entry): MappedFootprint => {
          const mappedCountry = footprintCountry(entry, countries);
          return {
            ...entry,
            mappedCountry,
            mappedProvince: footprintProvince(entry, mappedCountry, provinces),
          };
        })
        .sort((a, b) => b.visitedAt.localeCompare(a.visitedAt)),
    [countries, footprints, provinces]
  );
  const years = [...new Set(allRecords.map(({ visitedAt }) => visitedAt.slice(0, 4)))].filter(Boolean);
  const regions = new Map<string, Set<string>>();
  for (const record of allRecords) {
    const names = regions.get(record.mappedCountry) ?? new Set<string>();
    if (record.mappedProvince) names.add(record.mappedProvince);
    regions.set(record.mappedCountry, names);
  }
  const regionOptions = [...regions.keys()].flatMap((code) => [
    code,
    ...[...regions.get(code)!].map((province) => `${code}/${province}`),
  ]);
  const activeYear = years.includes(year) ? year : '';
  const activeRegion = regionOptions.includes(region) ? region : '';
  const filtered = useMemo(
    () =>
      allRecords.filter((entry) => {
        const matchScope =
          scope === 'all' ||
          (scope === 'domestic' ? entry.mappedCountry === 'CN' : entry.mappedCountry !== 'CN');
        return (
          matchScope &&
          (!activeYear || entry.visitedAt.slice(0, 4) === activeYear) &&
          (!activeRegion ||
            entry.mappedCountry === activeRegion ||
            `${entry.mappedCountry}/${entry.mappedProvince}` === activeRegion)
        );
      }),
    [activeRegion, activeYear, allRecords, scope]
  );
  const selected = filtered.find((entry) => entry.id === selectedId) ?? filtered[0];
  const selectedIndex = selected ? filtered.findIndex((entry) => entry.id === selected.id) : -1;
  const totalCountries = new Set(
    allRecords.map((item) => item.mappedCountry).filter((id) => id !== 'ZZ')
  ).size;

  useEffect(() => {
    if (!linkedFootprint) return;
    setYear('');
    setRegion('');
    setScope('all');
    setSelectedId(linkedFootprint.id);
    const record = footprints.find(({ id }) => id === linkedFootprint.id);
    if (record) setFocus({ record });
  }, [linkedFootprint, footprints]);

  useEffect(() => {
    if (!deleteEntry) return;
    const dialog = confirmDialog.current;
    dialog?.showModal();
    return () => dialog?.close();
  }, [deleteEntry]);

  function select(id: string) {
    const record = filtered.find((item) => item.id === id);
    if (!record) return;
    setSelectedId(record.id);
    setFocus({ record });
  }

  function save(entry: CityFootprint) {
    onSave(entry);
    setYear('');
    setRegion('');
    setScope('all');
    setFocus({ record: entry });
    setSelectedId(entry.id);
    setEditor(undefined);
  }

  function stepCity(delta: number) {
    if (filtered.length < 2 || selectedIndex < 0) return;
    const nextIdx = (selectedIndex + delta + filtered.length) % filtered.length;
    select(filtered[nextIdx].id);
  }

  const photos = selected ? footprintPhotos(selected) : [];
  const focusRecord =
    focus && filtered.some(({ id }) => id === focus.record.id) ? focus : undefined;

  return (
    <section id="life" ref={sectionRef} className="travel-section" aria-labelledby="travel-title">
      <ChapterOpener
        num="03"
        kicker="FIELD ATLAS & POSTCARDS"
        titleId="travel-title"
        title="旅行足迹"
        display={['GO', 'OUTSIDE.']}
        tone="sand"
        lead="翻开地图册上的城市邮戳，看看走过的街巷、当天的天气，还有顺手拍下的照片。"
        stats={[
          { value: String(new Set(allRecords.map(cityKey)).size).padStart(2, '0'), label: '到访城市' },
          { value: String(totalCountries).padStart(2, '0'), label: '国家/地区' },
          { value: allRecords[0]?.city ?? '—', label: '最近邮戳' },
        ]}
        actions={
          <button
            className="poster-button poster-button-primary"
            type="button"
            onClick={() => setEditor({})}
          >
            <Plus size={18} aria-hidden="true" /> 记录新足迹
          </button>
        }
      />
      <div className="page-width content-page">
        <div className="travel-atlas">
          <div className="travel-toolbar">
            <div className="travel-scope-tabs" role="group" aria-label="航线范围">
              {(
                [
                  { id: 'all', label: '全部航线', count: allRecords.length },
                  {
                    id: 'domestic',
                    label: '国内城市',
                    count: allRecords.filter((r) => r.mappedCountry === 'CN').length,
                  },
                  {
                    id: 'abroad',
                    label: '海外漫游',
                    count: allRecords.filter((r) => r.mappedCountry !== 'CN').length,
                  },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  aria-pressed={scope === tab.id}
                  onClick={() => {
                    setScope(tab.id);
                    setRegion('');
                    setFocus(undefined);
                  }}
                  className="travel-scope-btn"
                >
                  <span>{tab.label}</span>
                  <em>{String(tab.count).padStart(2, '0')}</em>
                </button>
              ))}
            </div>

            <div className="travel-filters">
              <label>
                <CalendarDays size={15} aria-hidden="true" />
                <select
                  aria-label="筛选年份"
                  value={activeYear}
                  onChange={(event) => {
                    setYear(event.target.value);
                    setFocus(undefined);
                  }}
                >
                  <option value="">全部年份</option>
                  {years.map((value) => (
                    <option key={value} value={value}>
                      {value} 年
                    </option>
                  ))}
                </select>
                <ChevronDown size={14} aria-hidden="true" />
              </label>

              <label>
                <MapPin size={15} aria-hidden="true" />
                <select
                  aria-label="筛选地区"
                  value={activeRegion}
                  onChange={(event) => {
                    setRegion(event.target.value);
                    setFocus(undefined);
                  }}
                >
                  <option value="">全部地区</option>
                  {[...regions].map(([code, names]) => {
                    const name = countryLabel(code, countries);
                    return (
                      <optgroup key={code} label={name}>
                        <option value={code}>{name} · 全部</option>
                        {[...names].map((province) => (
                          <option key={province} value={`${code}/${province}`}>
                            {province}
                          </option>
                        ))}
                      </optgroup>
                    );
                  })}
                </select>
                <ChevronDown size={14} aria-hidden="true" />
              </label>
            </div>
          </div>

          <div className="travel-spread">
            <div className="travel-map-shell">
              <TravelMap
                geography={geography}
                records={filtered}
                selectedId={selected?.id}
                focus={focusRecord}
                reduceMotion={reduceMotion}
                onSelect={select}
              />
              {mapError && (
                <button
                  type="button"
                  className="travel-map-retry"
                  onClick={() => setLoadAttempt((attempt) => attempt + 1)}
                >
                  地图加载失败，点击重试
                </button>
              )}
            </div>

            {selected ? (
              <article
                key={selected.id}
                className="travel-story"
                aria-label={`${selected.city}旅行游记`}
              >
                <div className="travel-airmail-bar" aria-hidden="true" />
                <div className="travel-story-meta">
                  <span className="travel-postmark">
                    <Stamp size={12} aria-hidden="true" />
                    <span>PAR AVION · </span>
                    <time dateTime={selected.visitedAt}>{selected.visitedAt.replaceAll('-', '.')}</time>
                  </span>
                  <div className="travel-story-tools">
                    <button
                      type="button"
                      className="travel-tool-btn"
                      aria-label={`编辑${selected.city}记录`}
                      title="编辑记录"
                      onClick={() => setEditor({ entry: selected })}
                    >
                      <Pencil size={14} />
                    </button>
                    <button
                      type="button"
                      className="travel-tool-btn travel-tool-danger"
                      aria-label={`删除${selected.city}记录`}
                      title="删除记录"
                      onClick={() => setDeleteEntry(selected)}
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>

                <div className="travel-story-location">
                  <h3>{selected.city}</h3>
                  <span>
                    {[selected.mappedProvince, countryLabel(selected.mappedCountry, countries)]
                      .filter(Boolean)
                      .join(' · ')}
                  </span>
                </div>

                <PhotoPreview key={photos.length} photos={photos} city={selected.city} />

                <div className="travel-story-copy">
                  <span className="travel-vibe-stamp">{selected.vibeTag || '旅行随记'}</span>
                  <p>{selected.note || '这段旅途还没有写下回忆。'}</p>
                </div>

                <footer className="travel-story-footer">
                  <div className="travel-story-coords">
                    <span>{coord(selected.lat, 'N', 'S')} · {coord(selected.lng, 'E', 'W')}</span>
                    {selected.weather && <span>{selected.weather}</span>}
                  </div>
                  {filtered.length > 1 && (
                    <div className="travel-story-pager">
                      <button
                        type="button"
                        onClick={() => stepCity(-1)}
                        className="travel-pager-btn"
                        aria-label="上一座城市"
                      >
                        <ArrowLeft size={13} aria-hidden="true" /> 上一站
                      </button>
                      <span>
                        {selectedIndex + 1}/{filtered.length}
                      </span>
                      <button
                        type="button"
                        onClick={() => stepCity(1)}
                        className="travel-pager-btn"
                        aria-label="下一座城市"
                      >
                        下一站 <ArrowRight size={13} aria-hidden="true" />
                      </button>
                    </div>
                  )}
                </footer>
              </article>
            ) : (
              <div className="travel-story travel-story-empty">
                <MapPin size={30} strokeWidth={1.5} aria-hidden="true" />
                <p>{allRecords.length ? '当前筛选没有匹配的旅行记录。' : '从你去过的一座城市开始。'}</p>
                {allRecords.length > 0 && (
                  <button
                    type="button"
                    className="poster-button"
                    onClick={() => {
                      setYear('');
                      setRegion('');
                      setScope('all');
                      setFocus(undefined);
                    }}
                  >
                    清除筛选
                  </button>
                )}
              </div>
            )}
          </div>

          {filtered.length > 0 && (
            <div className="travel-film">
              <div className="travel-film-head">
                <h3>POSTCARD RACK // 拍立得明信片索引</h3>
                <span>点击切换地图坐标 · 共 {filtered.length} 枚邮戳</span>
              </div>
              <ul aria-label="旅行记录">
                {filtered.map((entry, idx) => {
                  const cover = footprintPhotos(entry)[0];
                  return (
                    <li key={entry.id}>
                      <button
                        type="button"
                        aria-pressed={entry.id === selected?.id}
                        onClick={() => select(entry.id)}
                        className="travel-polaroid-card"
                      >
                        <span className="travel-polaroid-thumb">
                          {cover ? (
                            <img src={cover} alt="" loading="lazy" />
                          ) : (
                            <span className="travel-film-placeholder">
                              <MapPin size={18} />
                            </span>
                          )}
                          <i>#{String(idx + 1).padStart(2, '0')}</i>
                        </span>
                        <span className="travel-polaroid-caption">
                          <strong>{entry.city}</strong>
                          <small>{entry.vibeTag || entry.weather}</small>
                          <time dateTime={entry.visitedAt}>{entry.visitedAt.replaceAll('-', '.')}</time>
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </div>
          )}
        </div>
      </div>

      {editor && (
        <TravelEntryEditor
          entry={editor.entry}
          countries={countries}
          onClose={() => setEditor(undefined)}
          onSave={save}
        />
      )}

      {deleteEntry && (
        <dialog
          className="travel-editor travel-confirm"
          ref={confirmDialog}
          aria-labelledby="travel-confirm-title"
          onCancel={(event) => {
            event.preventDefault();
            setDeleteEntry(undefined);
          }}
        >
          <header>
            <h3 id="travel-confirm-title">删除{deleteEntry.city}的旅行记录？</h3>
          </header>
          <p>{deleteEntry.visitedAt} 的这次到访及其照片将被移除。</p>
          <footer>
            <button
              type="button"
              className="poster-button"
              autoFocus
              onClick={() => setDeleteEntry(undefined)}
            >
              取消
            </button>
            <button
              type="button"
              className="travel-add"
              onClick={() => {
                onDelete(deleteEntry.id);
                setFocus(undefined);
                setDeleteEntry(undefined);
              }}
            >
              确认删除
            </button>
          </footer>
        </dialog>
      )}
    </section>
  );
}
