import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowUpRight, CalendarDays, ChevronDown, MapPin, Pencil, Plus, Trash2, X } from 'lucide-react';
import type { CityFootprint } from '../types/space';
import { cityKey, countryLabel, footprintCountry, footprintPhotos, footprintProvince, loadTravelGeography } from '../lib/travelGeography';
import type { MappedFootprint, TravelGeography } from '../lib/travelGeography';
import { TravelMap } from './TravelMap';
import { TravelEntryEditor } from './TravelEntryEditor';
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
        return (
          (!activeYear || entry.visitedAt.slice(0, 4) === activeYear) &&
          (!activeRegion ||
            entry.mappedCountry === activeRegion ||
            `${entry.mappedCountry}/${entry.mappedProvince}` === activeRegion)
        );
      }),
    [activeRegion, activeYear, allRecords]
  );
  const selected = filtered.find((entry) => entry.id === selectedId) ?? filtered[0];
  const stats = {
    cities: new Set(filtered.map(cityKey)).size,
    provinces: new Set(
      filtered
        .filter((item) => item.mappedProvince)
        .map((item) => `${item.mappedCountry}/${item.mappedProvince}`)
    ).size,
    countries: new Set(filtered.map((item) => item.mappedCountry).filter((id) => id !== 'ZZ')).size,
  };

  useEffect(() => {
    if (!linkedFootprint) return;
    setYear('');
    setRegion('');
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
    setFocus({ record: entry });
    setSelectedId(entry.id);
    setEditor(undefined);
  }

  const photos = selected ? footprintPhotos(selected) : [];
  const focusRecord =
    focus && filtered.some(({ id }) => id === focus.record.id) ? focus : undefined;

  return (
    <section id="life" ref={sectionRef} className="travel-section" aria-labelledby="travel-title">
      <div className="page-width content-page">
        <header className="content-heading travel-header">
          <div>
            <div className="section-eyebrow">03 / FIELD ATLAS &amp; POSTCARDS</div>
            <h2 id="travel-title">旅行足迹<span>.</span></h2>
            <p>翻开地图册上的城市邮戳，查看走过的街巷、天气与旅途照片。</p>
          </div>
          <button
            className="poster-button poster-button-primary"
            type="button"
            onClick={() => setEditor({})}
          >
            <Plus size={18} aria-hidden="true" /> 记录新足迹
          </button>
        </header>

        <div className="travel-atlas">
          <div className="travel-toolbar">
            <dl className="travel-stats" aria-label="当前旅行统计" aria-live="polite">
              <div>
                <dt>CITIES 城市</dt>
                <dd>{String(stats.cities).padStart(2, '0')}</dd>
              </div>
              <div>
                <dt>REGIONS 省/州</dt>
                <dd>{String(stats.provinces).padStart(2, '0')}</dd>
              </div>
              <div>
                <dt>NATIONS 国家/地区</dt>
                <dd>{String(stats.countries).padStart(2, '0')}</dd>
              </div>
            </dl>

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
                <div className="travel-story-meta">
                  <span className="travel-postmark">
                    POSTMARK // <time dateTime={selected.visitedAt}>{selected.visitedAt.replaceAll('-', '.')}</time>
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

                <footer>
                  <span>{coord(selected.lat, 'N', 'S')} · {coord(selected.lng, 'E', 'W')}</span>
                  {selected.weather && <span>{selected.weather}</span>}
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
                <h3>CONTACT SHEET // 旅途底片索引</h3>
                <span>{filtered.length} STAMPS</span>
              </div>
              <ul aria-label="旅行记录">
                {filtered.map((entry) => {
                  const cover = footprintPhotos(entry)[0];
                  return (
                    <li key={entry.id}>
                      <button
                        type="button"
                        aria-pressed={entry.id === selected?.id}
                        onClick={() => select(entry.id)}
                      >
                        {cover ? (
                          <img src={cover} alt="" loading="lazy" />
                        ) : (
                          <span className="travel-film-placeholder">
                            <MapPin size={16} />
                          </span>
                        )}
                        <span>
                          <strong>{entry.city}</strong>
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
