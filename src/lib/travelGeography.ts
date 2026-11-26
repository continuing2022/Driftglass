import { PRESET_CITY_COORDS } from '../data/curatedData';
import type { CityFootprint } from '../types/space';

type Point = [longitude: number, latitude: number];
export type MapShape = [code: string, name: string, polygons: Point[][][]];
export type MapLabel = [name: string, lng: number, lat: number, rank: number];
export type TravelGeography = {
  countries: MapShape[];
  provinces: MapShape[];
  labels?: { cities: MapLabel[]; countries: MapLabel[] };
};

const basePath = `${import.meta.env.BASE_URL}travel/`;
declare const __TRAVEL_MEDIA__: string[];
const travelMedia = new Set(__TRAVEL_MEDIA__);
const displayNames = new Intl.DisplayNames(['zh-CN'], { type: 'region' });
const samplePhotos = new Set(['hz', 'sz', 'gz', 'cd', 'sh', 'bj', 'kyoto', 'tokyo', 'singapore']);
const legacyCountries: Record<string, string> = { 中国: 'CN', 中国香港: 'CN', 日本: 'JP', 韩国: 'KR', 新加坡: 'SG' };

export function footprintPhotoRefs(footprint: CityFootprint) {
  if (footprint.photos) return footprint.photos;
  const name = footprint.id.slice(3);
  return footprint.id.startsWith('fp-') && samplePhotos.has(name) ? [`sample:${name}`] : [];
}

export function resolvePhoto(photo: string) {
  if (!photo.startsWith('sample:')) return photo;
  const path = `photos/${photo.slice(7)}.jpg`;
  return travelMedia.has(path) ? `${basePath}${path}` : undefined;
}

export function footprintPhotos(footprint: CityFootprint) {
  return footprintPhotoRefs(footprint).map(resolvePhoto).filter((photo) => photo !== undefined);
}

export async function loadTravelGeography(): Promise<TravelGeography> {
  async function layer(name: string) {
    const response = await fetch(`${basePath}${name}.json`);
    if (!response.ok) throw new Error(`Map layer unavailable: ${name}`);
    return response.json();
  }
  // Natural Earth v5.1.2, simplified offline for the site.
  const [countries, provinces, labels] = await Promise.all([
    layer('countries'), layer('provinces'), layer('labels').catch(() => undefined),
  ]);
  return { countries, provinces, labels };
}

export async function loadTravelTerrain() {
  if (!travelMedia.has('terrain.jpg')) return;
  const image = new Image();
  image.src = `${basePath}terrain.jpg`;
  await image.decode();
  return image;
}

export function countryLabel(code: string, countries: MapShape[]) {
  return countries.find(([id]) => id === code)?.[1] ??
    (code.length === 2 && code !== 'ZZ' ? displayNames.of(code) : '其他地区') ?? code;
}

function ringContains(ring: Point[], lng: number, lat: number) {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i];
    const [xj, yj] = ring[j];
    if ((yi > lat) !== (yj > lat) && lng < (xj - xi) * (lat - yi) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

function contains(shape: MapShape, lng: number, lat: number) {
  return shape[2].some(([outer, ...holes]) =>
    ringContains(outer, lng, lat) && !holes.some((hole) => ringContains(hole, lng, lat)));
}

export function footprintCountry(footprint: CityFootprint, countries: MapShape[]) {
  if (footprint.countryCode) return footprint.countryCode;
  if (Object.hasOwn(legacyCountries, footprint.provinceOrCountry)) return legacyCountries[footprint.provinceOrCountry];
  if (Object.hasOwn(PRESET_CITY_COORDS, footprint.city)) return PRESET_CITY_COORDS[footprint.city].countryCode ?? 'CN';
  return countries.find((shape) => contains(shape, footprint.lng, footprint.lat))?.[0] ?? 'ZZ';
}

function normalizeProvince(name: string) {
  return name.replace(/(?:特别行政区|自治区|特别市|省|市|府)$/u, '').trim();
}

export function footprintProvince(footprint: CityFootprint, code: string, provinces: MapShape[]) {
  if (code === 'SG') return '';
  const savedName = footprint.provinceOrCountry.trim();
  const name = !savedName || savedName === '自定义地点' || Object.hasOwn(legacyCountries, savedName) && savedName !== '中国香港'
    ? '' : savedName;
  const candidates = provinces.filter(([country]) => country === code);
  const byName = name && candidates.find(([, label]) => normalizeProvince(label) === normalizeProvince(name));
  return (byName || candidates.find((shape) => contains(shape, footprint.lng, footprint.lat)))?.[1] ?? name;
}

export type MappedFootprint = CityFootprint & { mappedCountry: string; mappedProvince: string };

export function cityKey(footprint: MappedFootprint) {
  return [footprint.mappedCountry, footprint.mappedProvince, footprint.city.trim().toLocaleLowerCase()].join('/');
}
