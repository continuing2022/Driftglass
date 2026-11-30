import { CURATED_EXTRA_CARDS } from '../data/curatedData';
import { OBSIDIAN_SEED_CARDS } from '../data/generatedCards';
import type { KnowledgeCard, SpaceCard } from '../types/space';
import type { PersistedSpaceState } from './spaceStorage';

const builtIns = new Map<string, SpaceCard>(
  [...CURATED_EXTRA_CARDS, ...OBSIDIAN_SEED_CARDS].map((card) => [card.id, card]),
);
export const BUILT_IN_CARDS = [...builtIns.values()];
export const BUILT_IN_IDS = new Set(builtIns.keys());

export function isLocalLifeCard(card: SpaceCard) {
  return card.source === 'pulse' && card.id.startsWith('card-') && !BUILT_IN_IDS.has(card.id);
}

export function isLegacyTravelNote({ id }: SpaceCard) {
  return id.startsWith('cur-life-') || id.startsWith('legacy-cur-life-') || id.startsWith('card-fp-');
}

export async function builtInNotesForImport(): Promise<KnowledgeCard[]> {
  const { default: generatedBodies } = await import('../data/generatedCardContent.json');
  const bodies: Readonly<Record<string, string | undefined>> = generatedBodies;
  return BUILT_IN_CARDS.map((card) => {
    const content = card.content ?? bodies[card.id];
    if (content === undefined) throw new Error(`预置笔记「${card.title}」缺少正文。`);
    return { ...card, content };
  });
}

export function legacyNotesForImport(snapshot: PersistedSpaceState) {
  const deleted = new Set(snapshot.deletedCardIds);
  const cards = Object.values(snapshot.customOrEditedCards)
    .filter((card) => !deleted.has(card.id) && !isLocalLifeCard(card) && !isLegacyTravelNote(card));
  const ids = new Map(cards.map((card) => [card.id, BUILT_IN_IDS.has(card.id) ? `legacy-${card.id}` : card.id]));
  return cards.map((card) => ({
    ...card,
    id: ids.get(card.id)!,
    relatedIds: card.relatedIds.map((id) => ids.get(id) ?? id),
  }));
}
