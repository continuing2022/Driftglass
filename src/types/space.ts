export type CardCategory =
  | 'frontend'
  | 'agent'
  | 'engineering'
  | 'architecture'
  | 'question'
  | 'inspiration'
  | 'life';

export type DepthLayer = -1 | 0 | 1; // -1: Far (misty), 0: Mid, 1: Near (crisp)

export interface KnowledgeCard {
  id: string;
  title: string;
  summary: string;
  content: string;
  category: CardCategory;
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

export type AmbientMood = 'aurora' | 'vitality' | 'wander' | 'deepnight';

export interface CityFootprint {
  id: string;
  city: string;
  provinceOrCountry: string;
  countryCode?: string;
  photos?: string[];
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

interface CraftProjectInfo {
  id: 'foliora' | 'foodnote' | 'stomplike' | 'feishu-blocks' | 'dailo' | 'agent-skills';
  title: string;
  subtitle: string;
  domain: string;
  coverTexture: string;
  description: string;
  highlights: string[];
  techStack: string[];
  repoUrls: { label: string; url: string }[];
  experienceLabel: string;
}

export type CraftScreenshot =
  | { title: string; src: string; alt: string }
  | { title: string; mock: 'journal' | 'illustration' };

export type WebCraftProject = CraftProjectInfo & {
  type: 'web';
  iframeUrl?: string;
  coverImage?: { src: string; alt: string };
  requireReadyMessage?: boolean;
};

export type MobileCraftProject = CraftProjectInfo & {
  type: 'mobile';
  demoVideo?: string;
  screenshots: [CraftScreenshot, CraftScreenshot, CraftScreenshot, CraftScreenshot, CraftScreenshot];
};

export type CraftProject = WebCraftProject | MobileCraftProject;
