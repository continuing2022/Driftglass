import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { KeyboardEvent, PointerEvent } from 'react';
import { Compass, Globe2, MapPin, Minus, Plus, Scan, X } from 'lucide-react';
import { animate } from 'framer-motion';
import { cityKey, footprintPhotos, loadTravelTerrain } from '../lib/travelGeography';
import type { CityFootprint } from '../types/space';
import type { MappedFootprint, TravelGeography } from '../lib/travelGeography';
import { createMapPaths, drawTravelMap, projectMapPoint as project } from '../lib/travelMapDrawing';
import type { MapCamera as Camera, MapPoint as Point, MapSize as Size } from '../lib/travelMapDrawing';

type Gesture = { points: Point[]; camera: Camera; moved: boolean };
type MapMarker = Point & { flipped: boolean; photoY: number; records: MappedFootprint[] };

interface TravelMapProps {
  geography?: TravelGeography;
  records: MappedFootprint[];
  selectedId?: string;
  focus?: { record: CityFootprint };
  reduceMotion: boolean;
  onSelect: (id: string) => void;
}

const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value));
const initialCamera = { lng: 117, lat: 23, scale: 9 };
const emptySize = { width: 0, height: 0 };

function fitCamera(records: MappedFootprint[], size: Size): Camera {
  if (!records.length) return { lng: 0, lat: 0, scale: Math.min(size.width / 366, size.height / 184) };
  const bounds = records.reduce((acc, { lat, lng }) => ({
    west: Math.min(lng, acc.west), east: Math.max(lng, acc.east),
    south: Math.min(lat, acc.south), north: Math.max(lat, acc.north),
  }), { west: 180, east: -180, south: 90, north: -90 });
  return {
    lng: (bounds.west + bounds.east) / 2,
    lat: (bounds.south + bounds.north) / 2 + (records.length > 1 ? 1.5 : 0),
    scale: Math.min(size.width / Math.max(14, bounds.east - bounds.west + 13), size.height / Math.max(14, bounds.north - bounds.south + 11), 27),
  };
}

function placeMarkers(cities: MappedFootprint[], camera: Camera, size: Size) {
  const markers: MapMarker[] = [];
  for (const city of cities) {
    const point = project(city.lng, city.lat, camera, size);
    if (point.x < 18 || point.y < 16 || point.x > size.width - 18 || point.y > size.height - 15) continue;
    const x = clamp(point.x, 34, size.width - 34);
    const { y } = point;
    const flipped = y < 53;
    const photoY = y + (flipped ? 28 : -28);
    const nearby = markers.find((marker) => Math.abs(marker.x - x) < 62 && Math.abs(marker.photoY - photoY) < 47);
    if (nearby) nearby.records.push(city);
    else markers.push({ x, y, flipped, photoY, records: [city] });
  }
  return markers;
}

function mapRoute(a: MappedFootprint, b: MappedFootprint, camera: Camera, size: Size) {
  const diff = b.lng - a.lng;
  const wrap = Math.abs(diff) > 180 ? Math.sign(diff) * 360 : 0;
  return (wrap ? [0, wrap] : [0]).map((offset) => {
    const start = project(a.lng + offset, a.lat, camera, size);
    const end = project(b.lng - wrap + offset, b.lat, camera, size);
    const bend = Math.min(camera.scale * 8, Math.hypot(end.x - start.x, end.y - start.y) * 0.28);
    return `M ${start.x} ${start.y} Q ${(start.x + end.x) / 2} ${(start.y + end.y) / 2 - bend} ${end.x} ${end.y}`;
  });
}

function midpoint(points: Point[]) {
  return points.length === 1 ? points[0] : { x: (points[0].x + points[1].x) / 2, y: (points[0].y + points[1].y) / 2 };
}

function spacing(points: Point[]) {
  return points.length < 2 ? 1 : Math.max(1, Math.hypot(points[0].x - points[1].x, points[0].y - points[1].y));
}

export function TravelMap({ geography, records, selectedId, focus, reduceMotion, onSelect }: TravelMapProps) {
  const viewport = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const pointers = useRef(new Map<number, Point>());
  const gesture = useRef<Gesture | undefined>(undefined);
  const animation = useRef<{ stop: () => void } | undefined>(undefined);
  const cameraRef = useRef(initialCamera);
  const [size, setSize] = useState(emptySize);
  const [camera, setCamera] = useState(initialCamera);
  const [hoveredId, setHoveredId] = useState<string>();
  const [openedCluster, setOpenedCluster] = useState<string>();
  const [terrain, setTerrain] = useState<HTMLImageElement>();
  const canLoadTerrain = Boolean(geography);

  useEffect(() => {
    if (!canLoadTerrain) return;
    let cancelled = false;
    void loadTravelTerrain().then((image) => {
      if (!cancelled) setTerrain(image);
    }).catch(() => {});
    return () => { cancelled = true; };
  }, [canLoadTerrain]);
  const [dragging, setDragging] = useState(false);
  const minScale = Math.min(size.width / 360, size.height / 180) * 0.85 || 0.8;

  const visitedCountries = useMemo(() => new Set(records.map((entry) => entry.mappedCountry)), [records]);
  const visitedProvinces = useMemo(() => new Set(records.map((entry) => `${entry.mappedCountry}/${entry.mappedProvince}`)), [records]);
  const countries = useMemo(() => createMapPaths(geography?.countries ?? []), [geography]);
  const provinces = useMemo(() => {
    const visibleCodes = new Set(['CN', 'JP', 'KR', ...visitedCountries]);
    return createMapPaths((geography?.provinces ?? []).filter(([code]) => visibleCodes.has(code)));
  }, [geography, visitedCountries]);
  const ordered = useMemo(() => [...records].sort((a, b) => a.visitedAt.localeCompare(b.visitedAt)), [records]);
  const cities = useMemo(() => {
    const byCity = new Map<string, MappedFootprint>();
    for (const record of records) {
      const key = cityKey(record);
      if (!byCity.has(key) || record.id === selectedId) byCity.set(key, record);
    }
    return [...byCity.values()].sort((a, b) => Number(b.id === selectedId) - Number(a.id === selectedId));
  }, [records, selectedId]);

  const updateCamera = useCallback((next: Camera) => {
    const bounded = { lng: clamp(next.lng, -180, 180), lat: clamp(next.lat, -90, 90), scale: clamp(next.scale, minScale, 76) };
    cameraRef.current = bounded;
    setCamera(bounded);
  }, [minScale]);

  const moveCamera = useCallback((next: Camera, immediate = false) => {
    animation.current?.stop();
    setHoveredId(undefined);
    setOpenedCluster(undefined);
    if (immediate || reduceMotion) {
      updateCamera(next);
      return;
    }
    const previous = cameraRef.current;
    const scale = clamp(next.scale, minScale, 76);
    animation.current = animate(0, 1, {
      duration: 0.47,
      ease: [0.22, 1, 0.36, 1],
      onUpdate: (t) => updateCamera({
        lng: previous.lng + (next.lng - previous.lng) * t,
        lat: previous.lat + (next.lat - previous.lat) * t,
        scale: previous.scale * (scale / previous.scale) ** t,
      }),
    });
  }, [minScale, reduceMotion, updateCamera]);

  useEffect(() => {
    const node = viewport.current;
    if (!node) return;
    const resize = new ResizeObserver(([entry]) => {
      const { width, height } = entry.contentRect;
      setSize({ width, height });
    });
    resize.observe(node);
    return () => { resize.disconnect(); animation.current?.stop(); };
  }, []);

  const firstFit = useRef(true);
  const recordSignature = useMemo(() => records.map(({ id, lng, lat }) => `${id}:${lng}:${lat}`).join('|'), [records]);
  const fitRecords = useRef(records);
  fitRecords.current = records;
  const activeFocus = useRef(focus);
  activeFocus.current = focus;
  useEffect(() => {
    if (!size.width || !size.height) return;
    const target = activeFocus.current?.record;
    moveCamera(target ? { lng: target.lng, lat: target.lat, scale: Math.max(cameraRef.current.scale, 31) } : fitCamera(fitRecords.current, size), firstFit.current);
    firstFit.current = false;
  }, [recordSignature, size, moveCamera, focus]);

  const zoomAt = useCallback((factor: number, point: Point, immediate = false) => {
    const current = cameraRef.current;
    const scale = clamp(current.scale * factor, minScale, 76);
    const offsetX = point.x - size.width / 2;
    const offsetY = point.y - size.height / 2;
    moveCamera({
      scale,
      lng: current.lng + offsetX / current.scale - offsetX / scale,
      lat: current.lat - offsetY / current.scale + offsetY / scale,
    }, immediate);
  }, [minScale, moveCamera, size]);

  useEffect(() => {
    const node = viewport.current;
    if (!node) return;
    function wheel(event: WheelEvent) {
      if (!event.ctrlKey && !event.metaKey) return;
      event.preventDefault();
      const rect = node!.getBoundingClientRect();
      const delta = event.deltaY * (event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? size.height : 1);
      zoomAt(Math.exp(-delta * 0.007), { x: event.clientX - rect.left, y: event.clientY - rect.top }, true);
    }
    node.addEventListener('wheel', wheel, { passive: false });
    return () => node.removeEventListener('wheel', wheel);
  }, [size, zoomAt]);

  const markers = useMemo(() => placeMarkers(cities, camera, size), [cities, camera, size]);

  useEffect(() => {
    if (!canvas.current || !size.width || !size.height) return;
    drawTravelMap(canvas.current, {
      size, camera, terrain, countries, provinces, visitedCountries, visitedProvinces,
      labels: geography?.labels, markerPositions: markers.map(({ x, photoY }) => ({ x, y: photoY })),
    });
  }, [camera, countries, provinces, size, visitedCountries, visitedProvinces, geography, terrain, markers]);

  function startPointer(event: PointerEvent<HTMLDivElement>) {
    if (event.button !== 0 || (event.target as HTMLElement).closest('.travel-map-tools, .travel-map-caption, .travel-cluster-popover') || pointers.current.size >= 2) return;
    animation.current?.stop();
    const rect = event.currentTarget.getBoundingClientRect();
    pointers.current.set(event.pointerId, { x: event.clientX - rect.left, y: event.clientY - rect.top });
    const ids = [...pointers.current.keys()];
    gesture.current = { points: [...pointers.current.values()], camera: cameraRef.current, moved: ids.length > 1 };
    if (ids.length > 1) {
      for (const id of ids) event.currentTarget.setPointerCapture(id);
      setHoveredId(undefined);
    }
  }

  function movePointer(event: PointerEvent<HTMLDivElement>) {
    const start = gesture.current;
    if (!start || !pointers.current.has(event.pointerId)) return;
    const rect = event.currentTarget.getBoundingClientRect();
    pointers.current.set(event.pointerId, { x: event.clientX - rect.left, y: event.clientY - rect.top });
    const points = [...pointers.current.values()];
    const from = midpoint(start.points);
    const to = midpoint(points);
    if (!start.moved && Math.hypot(to.x - from.x, to.y - from.y) < 5) return;
    if (!start.moved) event.currentTarget.setPointerCapture(event.pointerId);
    start.moved = true;
    setDragging(true);
    setHoveredId(undefined);
    setOpenedCluster(undefined);
    const scale = clamp(start.camera.scale * spacing(points) / spacing(start.points), minScale, 76);
    updateCamera({
      scale,
      lng: start.camera.lng + (from.x - rect.width / 2) / start.camera.scale - (to.x - rect.width / 2) / scale,
      lat: start.camera.lat - (from.y - rect.height / 2) / start.camera.scale + (to.y - rect.height / 2) / scale,
    });
  }

  function endPointer(event: PointerEvent<HTMLDivElement>) {
    if (!pointers.current.delete(event.pointerId)) return;
    if (pointers.current.size) {
      gesture.current = { points: [...pointers.current.values()], camera: cameraRef.current, moved: true };
    } else {
      setDragging(false);
    }
  }

  const center = { x: size.width / 2, y: size.height / 2 };
  function keyboardMap(event: KeyboardEvent<HTMLDivElement>) {
    if (event.target !== event.currentTarget) return;
    const { lng, lat, scale } = cameraRef.current;
    const step = 85 / scale;
    switch (event.key) {
      case 'ArrowLeft': moveCamera({ lng: lng - step, lat, scale }); break;
      case 'ArrowRight': moveCamera({ lng: lng + step, lat, scale }); break;
      case 'ArrowUp': moveCamera({ lng, lat: lat + step, scale }); break;
      case 'ArrowDown': moveCamera({ lng, lat: lat - step, scale }); break;
      case '+': case '=': zoomAt(1.45, center); break;
      case '-': zoomAt(1 / 1.45, center); break;
      default: return;
    }
    event.preventDefault();
  }

  function openMarker(marker: MapMarker) {
    const [first] = marker.records;
    if (marker.records.length === 1) {
      onSelect(first.id);
      return;
    }
    if (camera.scale >= 75) {
      setOpenedCluster((id) => id === first.id ? undefined : first.id);
      setHoveredId(undefined);
      return;
    }
    const center = marker.records.reduce((sum, record) => ({
      lng: sum.lng + record.lng / marker.records.length,
      lat: sum.lat + record.lat / marker.records.length,
    }), { lng: 0, lat: 0 });
    moveCamera({ ...center, scale: Math.min(76, camera.scale * 2.5) });
  }

  const marker = markers.find(({ records }) => records[0].id === hoveredId);
  const preview = marker ? footprintPhotos(marker.records[0])[0] : undefined;
  const cluster = markers.find(({ records }) => records.length > 1 && records[0].id === openedCluster);

  return (
    <div className="travel-map" ref={viewport} tabIndex={0} role="region" aria-label="旅行地图，使用方向键平移，加号或减号缩放"
      data-dragging={dragging || undefined} onKeyDown={keyboardMap} onPointerDown={startPointer} onPointerMove={movePointer}
      onPointerUp={endPointer} onPointerCancel={endPointer} onLostPointerCapture={endPointer} onPointerLeave={(event) => {
        if (event.pointerType === 'mouse' && !event.currentTarget.hasPointerCapture(event.pointerId)) endPointer(event);
      }}>
      <canvas ref={canvas} aria-hidden="true" />
      <svg className="travel-route" width={size.width} height={size.height} aria-hidden="true">
        {ordered.slice(1).flatMap((record, i) => mapRoute(ordered[i], record, camera, size).map((d, index) => (
          <path key={`${ordered[i].id}-${record.id}-${index}`} d={d} />
        )))}
      </svg>
      <div className="travel-map-compass" aria-hidden="true"><span>N</span><Compass size={22} /></div>
      {markers.map((item) => {
        const { x, y, flipped, records } = item;
        const [record] = records;
        const grouped = records.length > 1;
        const selected = records.some((entry) => entry.id === selectedId);
        const cover = footprintPhotos(record)[0];
        const label = grouped ? `${records.length} 座城市：${records.map((entry) => entry.city).join('、')}` : `${record.city}，${record.visitedAt}`;
        return (
          <button type="button" className="travel-pin" key={record.id}
            style={{ left: x, top: y }} data-flipped={flipped || undefined}
            data-selected={selected || undefined} aria-label={label} aria-pressed={grouped ? undefined : selected}
            onPointerEnter={(event) => { if (event.pointerType === 'mouse' && !dragging) setHoveredId(record.id); }}
            onPointerLeave={() => setHoveredId((id) => id === record.id ? undefined : id)}
            onFocus={(event) => { if (event.currentTarget.matches(':focus-visible')) setHoveredId(record.id); }}
            onBlur={() => setHoveredId((id) => id === record.id ? undefined : id)}
            onClick={(event) => { if (!gesture.current?.moved || event.detail === 0) openMarker(item); }}>
            <span className="travel-pin-cover">
              {cover ? <img src={cover} alt="" draggable={false} /> : <MapPin size={18} aria-hidden="true" />}
              {grouped && <span className="travel-pin-count" aria-hidden="true">{records.length}</span>}
            </span>
            {!grouped && <span className="travel-pin-label" aria-hidden="true">{record.city}</span>}
          </button>
        );
      })}
      {marker && !cluster && !dragging && (
        <div className="travel-map-tooltip"
          style={{ left: clamp(marker.x, 89, size.width - 89), top: marker.y, transform: marker.y > 194 ? 'translate(-50%, calc(-100% - 57px))' : `translate(-50%, ${marker.flipped ? 59 : 17}px)` }} aria-hidden="true">
          {preview && <img src={preview} alt="" />}
          <div><strong>{marker.records.map((record) => record.city).join('、')}</strong>
            {marker.records.length === 1 && <time>{marker.records[0].visitedAt}</time>}
          </div>
        </div>
      )}
      {cluster && <div className="travel-cluster-popover" role="group" aria-label="这一带的旅行记录"
        style={{ left: clamp(cluster.x, 94, size.width - 94), top: clamp(cluster.y + 16, 15, size.height - 185) }}
        onKeyDown={(event) => { if (event.key === 'Escape') setOpenedCluster(undefined); }}>
        <button type="button" className="travel-cluster-close" aria-label="关闭城市列表" onClick={() => setOpenedCluster(undefined)}><X size={16} /></button>
        {cluster.records.map((record) => <button type="button" key={record.id} onClick={() => onSelect(record.id)}>
          {record.city}<time>{record.visitedAt}</time>
        </button>)}
      </div>}
      <div className="travel-map-tools" role="group" aria-label="地图控制">
        <button type="button" aria-label="放大地图" title="放大地图" onClick={() => zoomAt(1.5, center)} disabled={camera.scale >= 76}><Plus size={19} /></button>
        <button type="button" aria-label="缩小地图" title="缩小地图" onClick={() => zoomAt(1 / 1.5, center)} disabled={camera.scale <= minScale}><Minus size={19} /></button>
        <button type="button" aria-label="查看当前足迹全景" title="查看当前足迹全景" onClick={() => moveCamera(fitCamera(records, size))}><Scan size={17} /></button>
        <button type="button" aria-label="查看世界地图" title="查看世界地图" onClick={() => moveCamera(fitCamera([], size))}><Globe2 size={17} /></button>
      </div>
      <div className="travel-map-caption">
        <span><i /> 已到访</span>
        <a href="https://www.naturalearthdata.com/" target="_blank" rel="noreferrer">Natural Earth</a>
      </div>
    </div>
  );
}
