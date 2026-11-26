import { useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { ImagePlus, X } from 'lucide-react';
import { PRESET_CITY_COORDS } from '../data/curatedData';
import { localDateKey } from '../lib/localDate';
import { countryLabel, footprintPhotoRefs, resolvePhoto } from '../lib/travelGeography';
import type { MappedFootprint, MapShape } from '../lib/travelGeography';
import type { CityFootprint } from '../types/space';

interface EditorProps {
  entry?: MappedFootprint;
  countries: MapShape[];
  onClose: () => void;
  onSave: (entry: CityFootprint) => void;
}

const photoLimit = 5;

async function resizePhoto(file: File) {
  if (!file.type.startsWith('image/')) throw new Error('需要图片文件');
  const url = URL.createObjectURL(file);
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    const canvas = document.createElement('canvas');
    const ratio = Math.min(1, 1100 / Math.max(image.naturalWidth, image.naturalHeight));
    canvas.width = Math.max(1, Math.round(image.naturalWidth * ratio));
    canvas.height = Math.max(1, Math.round(image.naturalHeight * ratio));
    const context = canvas.getContext('2d');
    if (!context) throw new Error('无法处理照片');
    context.fillStyle = '#fff';
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(image, 0, 0, canvas.width, canvas.height);
    let photo = canvas.toDataURL('image/jpeg', 0.8);
    if (photo.length > 180_000) photo = canvas.toDataURL('image/jpeg', 0.55);
    if (photo.length > 350_000) throw new Error('图片压缩后仍然过大');
    return photo;
  } finally {
    URL.revokeObjectURL(url);
  }
}

export function TravelEntryEditor({ entry, countries, onClose, onSave }: EditorProps) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [location, setLocation] = useState({
    city: entry?.city ?? '',
    province: entry?.mappedProvince ?? '',
    country: entry?.mappedCountry === 'ZZ' ? '' : entry?.mappedCountry ?? 'CN',
    lat: entry?.lat.toString() ?? '',
    lng: entry?.lng.toString() ?? '',
  });
  const [photos, setPhotos] = useState(() => entry ? footprintPhotoRefs(entry) : []);
  const [uploading, setUploading] = useState(false);
  const [photoError, setPhotoError] = useState('');
  const [saveError, setSaveError] = useState('');
  const options = new Map(countries.map(([code, name]) => [code, name]));
  for (const code of ['CN', 'JP', 'KR', 'SG', location.country].filter(Boolean)) {
    if (!options.has(code)) options.set(code, countryLabel(code, countries));
  }

  useEffect(() => {
    const surface = dialog.current;
    surface?.showModal();
    return () => surface?.close();
  }, []);

  function updateCity(city: string) {
    const name = city.trim();
    const preset = Object.hasOwn(PRESET_CITY_COORDS, name) ? PRESET_CITY_COORDS[name] : undefined;
    setLocation((previous) => preset ? {
      city, province: preset.province, country: preset.countryCode ?? 'CN',
      lat: String(preset.lat), lng: String(preset.lng),
    } : { ...previous, city });
  }

  async function addPhotos(files: File[]) {
    const available = photoLimit - photos.length;
    if (available <= 0) return;
    setUploading(true);
    const results = await Promise.allSettled(files.slice(0, available).map(resizePhoto));
    const succeeded = results.flatMap((result) => result.status === 'fulfilled' ? [result.value] : []);
    setPhotos((current) => [...current, ...succeeded].slice(0, photoLimit));
    setPhotoError(succeeded.length < results.length
      ? '部分照片无法读取或压缩，请试试较小的 JPG、PNG 或 WebP 文件。'
      : files.length > available ? `每条记录最多保留 ${photoLimit} 张照片。` : '');
    setUploading(false);
  }

  function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (uploading) return;
    const form = new FormData(event.currentTarget);
    const value = (field: string) => String(form.get(field) ?? '').trim();
    const city = location.city.trim();
    if (!city) {
      setSaveError('请输入城市名称。');
      return;
    }
    const date = value('visitedAt');
    try {
      onSave({
        id: entry?.id ?? `fp-${crypto.randomUUID()}`,
        city,
        provinceOrCountry: location.province.trim(),
        countryCode: location.country,
        lat: Number(location.lat),
        lng: Number(location.lng),
        visitedAt: entry?.visitedAt.length === 7 && date === `${entry.visitedAt}-01` ? entry.visitedAt : date,
        weather: value('weather'),
        vibeTag: value('title') || '旅行随记',
        note: value('note'),
        accent: entry?.accent ?? '#ebce89',
        photos,
      });
    } catch {
      setSaveError('浏览器存储空间不足，请减少照片后再试。');
    }
  }

  return (
    <dialog ref={dialog} className="travel-editor" aria-labelledby="travel-editor-title"
      onCancel={(event) => { event.preventDefault(); onClose(); }}>
      <header>
        <h3 id="travel-editor-title">{entry ? '编辑旅行记录' : '记录一次旅行'}</h3>
        <button className="icon-button" type="button" aria-label="关闭编辑器" onClick={onClose}><X size={19} /></button>
      </header>
      <form onSubmit={save}>
        <div className="travel-editor-fields">
          <label>城市<input required autoFocus list="travel-preset-cities" value={location.city} onChange={(event) => updateCity(event.target.value)} placeholder="输入城市，或选择常用地点" maxLength={70} /></label>
          <datalist id="travel-preset-cities">{Object.keys(PRESET_CITY_COORDS).map((city) => <option value={city} key={city} />)}</datalist>
          <label>到访时间<input name="visitedAt" type="date" required defaultValue={entry?.visitedAt.length === 7 ? `${entry.visitedAt}-01` : entry?.visitedAt ?? localDateKey()} /></label>
          <label>国家 / 地区<select required value={location.country} onChange={(event) => setLocation({ ...location, country: event.target.value })}>
            <option value="">选择国家或地区</option>
            {[...options.entries()].sort(([, a], [, b]) => a.localeCompare(b, 'zh-CN')).map(([code, name]) => <option key={code} value={code}>{name}</option>)}
          </select></label>
          <label>省份 / 州<input value={location.province} onChange={(event) => setLocation({ ...location, province: event.target.value })} placeholder="可选" maxLength={70} /></label>
          <label>纬度<input required type="number" min="-90" max="90" step="any" value={location.lat} onChange={(event) => setLocation({ ...location, lat: event.target.value })} /></label>
          <label>经度<input required type="number" min="-180" max="180" step="any" value={location.lng} onChange={(event) => setLocation({ ...location, lng: event.target.value })} /></label>
          <label>游记标题<input name="title" defaultValue={entry?.vibeTag} placeholder="湖畔的一个傍晚" maxLength={100} /></label>
          <label>天气<input name="weather" defaultValue={entry?.weather} placeholder="可选" maxLength={70} /></label>
          <label className="travel-editor-wide">游记与回忆<textarea name="note" defaultValue={entry?.note} rows={4} placeholder="那天发生了什么？" /></label>
        </div>
        <div className="travel-editor-photos">
          {photos.map((photo, index) => {
            const url = resolvePhoto(photo);
            return (
              <div key={index}>
                {url
                  ? <img src={url} alt={`待保存照片 ${index + 1}`} />
                  : <span>示例照片暂不可用</span>}
                <button type="button" aria-label={`移除照片 ${index + 1}`} onClick={() => setPhotos((current) => current.filter((_, i) => i !== index))}><X size={15} /></button>
              </div>
            );
          })}
          <label className="travel-upload">
            <ImagePlus size={17} aria-hidden="true" /> {uploading ? '正在处理照片…' : `上传照片（${photos.length}/${photoLimit}）`}
            <input type="file" multiple accept="image/*" disabled={uploading || photos.length >= photoLimit} onChange={(event) => {
              if (event.target.files?.length) void addPhotos([...event.target.files]);
              event.target.value = '';
            }} />
          </label>
        </div>
        {(photoError || saveError) && <p role="alert" className="travel-editor-error">{saveError || photoError}</p>}
        <footer>
          <button className="site-button" type="button" onClick={onClose}>取消</button>
          <button className="travel-add" type="submit" disabled={uploading}>保存旅行记录</button>
        </footer>
      </form>
    </dialog>
  );
}
