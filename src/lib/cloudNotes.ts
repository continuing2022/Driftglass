import type { KnowledgeCard } from '../types/space';

const url = import.meta.env.VITE_SUPABASE_URL?.trim();
const key = (import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY || import.meta.env.VITE_SUPABASE_ANON_KEY)?.trim();

export const cloudNotesConfigured = Boolean(url || key);
export const supabaseClient = url && /^https?:\/\//.test(url) && URL.canParse(url) && key && !key.startsWith('sb_secret_')
  ? import('@supabase/supabase-js').then(({ createClient }) => createClient(url, key, { auth: { detectSessionInUrl: false } }))
  : null;

export type NoteVisibility = 'draft' | 'published';

export interface CloudNote {
  card: KnowledgeCard;
  status: NoteVisibility;
  revision: number;
}

function toRow(card: KnowledgeCard, status: NoteVisibility) {
  return {
    id: card.id,
    title: card.title,
    summary: card.summary,
    content: card.content,
    category: card.category,
    depth: card.depth,
    x: card.x,
    y: card.y,
    tags: card.tags,
    related_ids: card.relatedIds,
    updated_at: card.updatedAt,
    source: card.source ?? null,
    featured_seed: Boolean(card.featuredSeed),
    pinned_recommend: Boolean(card.pinnedRecommend),
    meta: card.meta ?? null,
    status,
  };
}

type NoteRow = ReturnType<typeof toRow> & { revision: number };

function toNote(row: NoteRow): CloudNote {
  const { related_ids, updated_at, featured_seed, pinned_recommend, meta, source, status, revision, ...card } = row;
  return {
    card: {
      ...card,
      relatedIds: related_ids,
      updatedAt: updated_at,
      featuredSeed: featured_seed,
      pinnedRecommend: pinned_recommend,
      meta: meta ?? undefined,
      source: source ?? undefined,
    },
    status,
    revision,
  };
}

const table = 'knowledge_cards';
const fields = 'id,title,summary,content,category,depth,x,y,tags,related_ids,updated_at,source,featured_seed,pinned_recommend,meta,status,revision';

export async function getNotesClient() {
  if (!supabaseClient) throw new Error('请检查 Supabase 连接配置。');
  return supabaseClient;
}

export function noteError(error: unknown, fallback: string) {
  return error instanceof Error ? error.message : fallback;
}

export async function readCloudNotes(isOwner: boolean, signal: AbortSignal) {
  const client = await getNotesClient();
  const notes: CloudNote[] = [];
  const pageSize = 100;
  let after: string | undefined;
  for (;;) {
    let query = client.from(table).select(fields)
      .in('status', isOwner ? ['published', 'draft'] : ['published'])
      .order('id').limit(pageSize).abortSignal(signal);
    if (after !== undefined) query = query.gt('id', after);
    const { data, error } = await query;
    if (error) throw error;
    if (data.length === 0) return notes;
    notes.push(...(data as NoteRow[]).map(toNote));
    after = data[data.length - 1].id;
  }
}

export async function saveCloudNote(card: KnowledgeCard, status: NoteVisibility, revision?: number) {
  const client = await getNotesClient();
  const cards = client.from(table);
  const row = toRow(card, status);
  const write = revision === undefined
    ? cards.insert(row)
    : cards.update(row).eq('id', card.id).eq('revision', revision);
  const { data, error } = await write.select(fields).maybeSingle();
  if (error) throw error;
  if (!data) throw new Error('笔记已在其他设备修改，或编辑权限已变更。请复制本次修改，再刷新页面重试。');
  return toNote(data as NoteRow);
}

export async function archiveCloudNote(note: CloudNote) {
  const client = await getNotesClient();
  const { data, error } = await client.from(table).update({ status: 'archived' })
    .eq('id', note.card.id).eq('revision', note.revision).select('id').maybeSingle();
  if (error) throw error;
  if (!data) throw new Error('笔记已在其他设备修改，或编辑权限已变更。请刷新后重试。');
}

export async function importCloudNotes(cards: KnowledgeCard[], status: NoteVisibility) {
  if (!cards.length) return [];
  const client = await getNotesClient();
  const { data, error } = await client.from(table)
    .upsert(cards.map((card) => toRow(card, status)), { onConflict: 'id', ignoreDuplicates: true })
    .select(fields);
  if (error) throw error;
  return (data as NoteRow[]).map(toNote);
}
