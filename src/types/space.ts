export type CardCategory =
  | 'frontend'
  | 'agent'
  | 'engineering'
  | 'architecture'
  | 'question'
  | 'inspiration'
  | 'life';

export type CardOrientation = 'horizontal' | 'vertical';

export type DepthLayer = -1 | 0 | 1; // -1: Far (misty), 0: Mid, 1: Near (crisp)

export interface KnowledgeCard {
  id: string;
  title: string;
  summary: string;
  content: string;
  category: CardCategory;
  orientation: CardOrientation;
  depth: DepthLayer;
  x: number;
  y: number;
  tags: string[];
  relatedIds: string[];
  updatedAt: string;
  source?: 'obsidian' | 'curated' | 'user' | 'pulse';
  featuredSeed?: boolean;
  pinnedRecommend?: boolean;
  meta?: {
    coordinates?: string;
    metric?: string;
    projectSlug?: string;
  };
}

export type SpaceCard = Omit<KnowledgeCard, 'content'> & { content?: string };

export type ActiveSpaceView = 'drift' | 'craft' | 'pulse';

export type AmbientMood = 'aurora' | 'vitality' | 'wander' | 'deepnight';

export interface CityFootprint {
  id: string;
  city: string;
  provinceOrCountry: string;
  lat: number;
  lng: number;
  visitedAt: string;
  weather: string;
  note: string;
  vibeTag: string;
  accent: string;
}

export interface WorkoutRecord {
  id: string;
  type: 'strength' | 'run' | 'sport';
  title: string;
  date: string;
  durationMin: number;
  calories: number;
  primaryMetric: string; // e.g., "6.4 t 容量" or "5.2 km · 4'52\"/km"
  feeling: string;
  intensity: 1 | 2 | 3 | 4;
}

export interface CraftProject {
  id: string;
  title: string;
  subtitle: string;
  tier: 'flagship' | 'wip';
  statusBadge: string;
  domain: string;
  description: string;
  highlights: string[];
  techStack: string[];
  repoUrls: { label: string; url: string }[];
  interactiveDemo?: 'cupro-rag' | 'dailo-widget' | 'stomplike-canvas' | 'feishu-slash';
  accentGradient: string;
}
