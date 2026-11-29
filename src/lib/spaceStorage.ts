import { INITIAL_FOOTPRINTS, INITIAL_WORKOUTS } from '../data/curatedData';
import type { AmbientMood, CityFootprint, KnowledgeCard, WorkoutRecord } from '../types/space';

export const STORAGE_KEY = 'continuing.spatial.os.v1';

export interface PersistedSpaceState {
  customOrEditedCards: Record<string, KnowledgeCard>;
  deletedCardIds: string[];
  readCardIds: string[];
  footprints: CityFootprint[];
  workouts: WorkoutRecord[];
  mood: AmbientMood;
}

export const DEFAULT_PERSISTED: PersistedSpaceState = {
  customOrEditedCards: {},
  deletedCardIds: [],
  readCardIds: [],
  footprints: INITIAL_FOOTPRINTS,
  workouts: INITIAL_WORKOUTS,
  mood: 'aurora',
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isString(value: unknown): value is string {
  return typeof value === 'string';
}

function isId(value: unknown): value is string {
  return isString(value) && value.trim().length > 0;
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value);
}

function isArrayOf<T>(value: unknown, valid: (item: unknown) => item is T): value is T[] {
  return Array.isArray(value) && value.every(valid);
}

function isUniqueRecords<T extends { id: string }>(
  value: unknown,
  valid: (item: unknown) => item is T,
): value is T[] {
  return isArrayOf(value, valid) && new Set(value.map((item) => item.id)).size === value.length;
}

function isMood(value: unknown): value is AmbientMood {
  return value === 'aurora' || value === 'vitality' || value === 'wander' || value === 'deepnight';
}

function isCard(value: unknown): value is KnowledgeCard & { orientation?: 'horizontal' | 'vertical' } {
  if (!isRecord(value)) return false;
  const { category, orientation, depth, source, meta } = value;
  return isId(value.id) && isId(value.title) && isString(value.summary) && isString(value.content) &&
    ['frontend', 'agent', 'engineering', 'architecture', 'question', 'inspiration', 'life'].some((item) => item === category) &&
    (orientation === undefined || orientation === 'horizontal' || orientation === 'vertical') &&
    (depth === -1 || depth === 0 || depth === 1) &&
    isFiniteNumber(value.x) && isFiniteNumber(value.y) &&
    isArrayOf(value.tags, isString) && isArrayOf(value.relatedIds, isId) && isString(value.updatedAt) &&
    (source === undefined || ['obsidian', 'curated', 'user', 'pulse'].some((item) => item === source)) &&
    (value.featuredSeed === undefined || typeof value.featuredSeed === 'boolean') &&
    (value.pinnedRecommend === undefined || typeof value.pinnedRecommend === 'boolean') &&
    (meta === undefined || (isRecord(meta) && ['coordinates', 'metric', 'projectSlug'].every(
      (key) => meta[key] === undefined || isString(meta[key])
    )));
}

function isFootprint(value: unknown): value is CityFootprint {
  return isRecord(value) && isId(value.id) && isId(value.city) &&
    isFiniteNumber(value.lat) && Math.abs(value.lat) <= 90 &&
    isFiniteNumber(value.lng) && Math.abs(value.lng) <= 180 &&
    (value.countryCode === undefined || (isString(value.countryCode) && /^[A-Z]{2,3}$/.test(value.countryCode))) &&
    (value.photos === undefined || isArrayOf(value.photos, (photo): photo is string =>
      isString(photo) && (/^data:image\/(jpeg|png|webp);base64,/.test(photo) ||
        /^sample:(hz|sz|gz|cd|sh|bj|kyoto|tokyo|singapore)$/.test(photo)))) &&
    ['provinceOrCountry', 'visitedAt', 'weather', 'note', 'vibeTag', 'accent'].every(
      (key) => isString(value[key])
    );
}

function isWorkout(value: unknown): value is WorkoutRecord {
  if (!isRecord(value)) return false;
  const { type, intensity, durationMin, calories } = value;
  return isId(value.id) && isId(value.title) && isString(value.date) &&
    (type === 'strength' || type === 'run' || type === 'sport') &&
    isFiniteNumber(durationMin) && durationMin >= 0 && isFiniteNumber(calories) && calories >= 0 &&
    isString(value.primaryMetric) && isString(value.feeling) &&
    (intensity === 1 || intensity === 2 || intensity === 3 || intensity === 4);
}

export function parseSpaceSnapshot(raw: string, requireComplete = false): PersistedSpaceState {
  const value: unknown = JSON.parse(raw);
  if (!isRecord(value)) throw new Error('Invalid space snapshot');
  const knownFields = Object.keys(DEFAULT_PERSISTED);
  const hasExpectedFields = requireComplete
    ? knownFields.every((key) => Object.hasOwn(value, key))
    : knownFields.some((key) => Object.hasOwn(value, key));
  if (!hasExpectedFields) throw new Error('Missing snapshot fields');

  const { customOrEditedCards, deletedCardIds, readCardIds, footprints, workouts, mood } = {
    ...DEFAULT_PERSISTED,
    ...value,
  };
  if (!isRecord(customOrEditedCards) ||
      !isArrayOf(deletedCardIds, isId) ||
      !isArrayOf(readCardIds, isId) ||
      !isUniqueRecords(footprints, isFootprint) ||
      !isUniqueRecords(workouts, isWorkout) ||
      !isMood(mood)) {
    throw new Error('Invalid space snapshot');
  }

  const cards: Record<string, KnowledgeCard> = {};
  for (const [id, card] of Object.entries(customOrEditedCards)) {
    if (!isCard(card) || id !== card.id) throw new Error('Invalid card ID');
    const { orientation: _legacyOrientation, ...currentCard } = card;
    Object.defineProperty(cards, id, { value: currentCard, enumerable: true, configurable: true, writable: true });
  }
  const shouldUpgradeSeedWorkouts =
    !requireComplete &&
    workouts.length === 5 &&
    workouts.every((item) => /^wk-[1-5]$/.test(item.id));
  return {
    customOrEditedCards: cards,
    deletedCardIds,
    readCardIds,
    footprints,
    workouts: shouldUpgradeSeedWorkouts ? INITIAL_WORKOUTS : workouts,
    mood,
  };
}

export function loadSpaceState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return { state: raw === null ? DEFAULT_PERSISTED : parseSpaceSnapshot(raw), error: '' };
  } catch {
    return {
      state: DEFAULT_PERSISTED,
      error: '无法读取本地空间数据，已打开示例空间。原有快照会保留到你进行修改。',
    };
  }
}
