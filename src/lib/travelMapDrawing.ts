import type { MapLabel, MapShape, TravelGeography } from './travelGeography';

export type MapCamera = { lng: number; lat: number; scale: number };
export type MapSize = { width: number; height: number };
export type MapPoint = { x: number; y: number };
type Bounds = [west: number, east: number, top: number, bottom: number];

export function projectMapPoint(lng: number, lat: number, camera: MapCamera, size: MapSize): MapPoint {
  return { x: size.width / 2 + (lng - camera.lng) * camera.scale, y: size.height / 2 + (camera.lat - lat) * camera.scale };
}

export function createMapPaths(shapes: MapShape[]) {
  return shapes.map(([code, name, polygons]) => {
    const path = new Path2D();
    const bounds: Bounds = [180, -180, 90, -90];
    for (const polygon of polygons) {
      for (const ring of polygon) {
        ring.forEach(([x, lat], index) => {
          const y = -lat;
          if (index === 0) path.moveTo(x, y);
          else path.lineTo(x, y);
          bounds[0] = Math.min(x, bounds[0]);
          bounds[1] = Math.max(x, bounds[1]);
          bounds[2] = Math.min(y, bounds[2]);
          bounds[3] = Math.max(y, bounds[3]);
        });
        path.closePath();
      }
    }
    return { code, name, path, bounds };
  });
}

interface MapDrawing {
  camera: MapCamera;
  size: MapSize;
  terrain?: HTMLImageElement;
  countries: ReturnType<typeof createMapPaths>;
  provinces: ReturnType<typeof createMapPaths>;
  visitedCountries: Set<string>;
  visitedProvinces: Set<string>;
  labels?: TravelGeography['labels'];
  markerPositions: MapPoint[];
}

function drawLabels(ctx: CanvasRenderingContext2D, { camera, size, labels, markerPositions }: MapDrawing) {
  if (!labels) return;
  const occupied = markerPositions.map(({ x, y }) => [x - 34, x + 34, y - 26, y + 28]);
  const draw = (entries: MapLabel[], rankLimit: number, city: boolean) => {
    ctx.font = city ? '600 11px system-ui, sans-serif' : '750 13px system-ui, sans-serif';
    ctx.strokeStyle = 'rgba(255, 255, 246, .78)';
    ctx.lineWidth = city ? 2.4 : 3.3;
    ctx.lineJoin = 'round';
    ctx.fillStyle = city ? '#394857' : '#686275';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (const [name, lng, lat, rank] of entries) {
      if (rank > rankLimit) break;
      const { x, y } = projectMapPoint(lng, lat, camera, size);
      if (x < 25 || y < 18 || x > size.width - 25 || y > size.height - 22) continue;
      const halfWidth = ctx.measureText(name).width / 2 + 8;
      const box = [x - halfWidth, x + halfWidth, y - 10, y + 10];
      if (occupied.some(([l, r, t, b]) => box[0] < r && box[1] > l && box[2] < b && box[3] > t)) continue;
      occupied.push(box);
      if (city) {
        ctx.beginPath();
        ctx.arc(x, y + 7, 1.5, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.strokeText(name, x, y);
      ctx.fillText(name, x, y);
    }
  };

  if (camera.scale < 22) draw(labels.countries, camera.scale < 4 ? 2 : camera.scale < 9 ? 4 : 6, false);
  if (camera.scale >= 4) draw(labels.cities, camera.scale < 10 ? 3 : camera.scale < 20 ? 5 : 8, true);
}

export function drawTravelMap(canvas: HTMLCanvasElement, drawing: MapDrawing) {
  const { camera, size, terrain, countries, provinces, visitedCountries, visitedProvinces } = drawing;
  const ratio = Math.min(2, window.devicePixelRatio || 1);
  const width = Math.round(size.width * ratio);
  const height = Math.round(size.height * ratio);
  if (canvas.width !== width) canvas.width = width;
  if (canvas.height !== height) canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx || !width || !height) return;

  ctx.resetTransform();
  ctx.clearRect(0, 0, width, height);
  ctx.scale(ratio, ratio);
  const origin = projectMapPoint(0, 0, camera, size);
  const west = Math.max(-180, -origin.x / camera.scale);
  const east = Math.min(180, (size.width - origin.x) / camera.scale);
  const top = Math.max(-90, -origin.y / camera.scale);
  const bottom = Math.min(90, (size.height - origin.y) / camera.scale);
  ctx.save();
  ctx.translate(origin.x, origin.y);
  ctx.scale(camera.scale, camera.scale);
  if (terrain) {
    const stepX = terrain.naturalWidth / 360;
    const stepY = terrain.naturalHeight / 180;
    ctx.drawImage(terrain, (west + 180) * stepX, (top + 90) * stepY, (east - west) * stepX, (bottom - top) * stepY,
      west, top, east - west, bottom - top);
  }
  const inView = ([left, right, upper, lower]: Bounds) => right >= west && left <= east && lower >= top && upper <= bottom;
  for (const { code, path, bounds } of countries) {
    if (!inView(bounds)) continue;
    const visited = visitedCountries.has(code);
    if (!terrain || visited) {
      ctx.fillStyle = terrain ? '#f5b67b2e' : visited ? '#e8d4a7' : '#e1e6ca';
      ctx.fill(path, 'evenodd');
    }
    ctx.strokeStyle = visited ? '#b07664b3' : '#777a6195';
    ctx.lineWidth = (visited ? 1 : 0.65) / camera.scale;
    ctx.stroke(path);
  }
  for (const { code, name, path, bounds } of provinces) {
    if (!inView(bounds)) continue;
    const visited = visitedProvinces.has(`${code}/${name}`);
    if (visited) {
      ctx.fillStyle = '#f6799b48';
      ctx.fill(path, 'evenodd');
    }
    if (visited || camera.scale >= 11) {
      ctx.lineWidth = (visited ? 1 : 0.55) / camera.scale;
      ctx.strokeStyle = visited ? '#b855778f' : '#7f7c625e';
      ctx.stroke(path);
    }
  }
  ctx.restore();
  drawLabels(ctx, drawing);
}
