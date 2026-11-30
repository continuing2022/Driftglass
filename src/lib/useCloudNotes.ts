import { useEffect, useState } from 'react';
import {
  archiveCloudNote,
  cloudNotesConfigured,
  getNotesClient,
  importCloudNotes,
  noteError,
  readCloudNotes,
  saveCloudNote,
  supabaseClient,
  type CloudNote,
  type NoteVisibility,
} from './cloudNotes';
import type { KnowledgeCard } from '../types/space';

interface Catalog {
  userId: string | null;
  attempt: number;
  owner: boolean;
  records: Map<string, CloudNote>;
  error: string;
}

const emptyRecords = new Map<string, CloudNote>();

export function useCloudNotes() {
  const [userId, setUserId] = useState<string | null>();
  const [attempt, setAttempt] = useState(0);
  const [catalog, setCatalog] = useState<Catalog>();
  const [authError, setAuthError] = useState('');

  useEffect(() => {
    let active = true;
    let unsubscribe: (() => void) | undefined;
    void supabaseClient?.then((client) => {
      if (!active) return;
      const { data } = client.auth.onAuthStateChange((_event, session) => {
        if (active) setUserId(session?.user.id ?? null);
      });
      unsubscribe = () => data.subscription.unsubscribe();
    }).catch(() => {
      if (active) setAuthError('无法初始化云端笔记客户端，请刷新页面后重试。');
    });
    return () => {
      active = false;
      unsubscribe?.();
    };
  }, []);

  useEffect(() => {
    if (!supabaseClient || userId === undefined) return;
    const controller = new AbortController();
    const { signal } = controller;

    async function load(id: string | null) {
      try {
        let owner = false;
        if (id !== null) {
          const client = await getNotesClient();
          const { data, error } = await client.rpc('is_space_owner').abortSignal(signal);
          if (error) throw error;
          owner = data === true;
        }
        if (signal.aborted) return;
        const notes = await readCloudNotes(owner, signal);
        if (!signal.aborted) {
          setCatalog({ userId: id, attempt, owner, records: new Map(notes.map((note) => [note.card.id, note])), error: '' });
        }
      } catch (error) {
        if (!signal.aborted) {
          setCatalog({ userId: id, attempt, owner: false, records: emptyRecords,
            error: noteError(error, '暂时无法读取云端笔记，请检查网络或 Supabase 建表配置。') });
        }
      }
    }

    void load(userId);
    return () => controller.abort();
  }, [userId, attempt]);

  const view = catalog?.userId === userId && catalog?.attempt === attempt ? catalog : undefined;
  const isOwner = view?.owner === true;
  const records = view?.records ?? emptyRecords;

  function updateRecords(update: (next: Map<string, CloudNote>) => void) {
    setCatalog((current) => {
      if (!current?.owner || current.userId !== userId || current.attempt !== attempt) return current;
      const next = new Map(current.records);
      update(next);
      return { ...current, records: next };
    });
  }

  async function save(card: KnowledgeCard, status: NoteVisibility, isNew: boolean) {
    const existing = records.get(card.id);
    if (!isOwner || (!isNew && !existing)) throw new Error('请重新登录站长账号后再保存。');
    const note = await saveCloudNote(card, status, isNew ? undefined : existing?.revision);
    updateRecords((next) => next.set(card.id, note));
  }

  async function remove(id: string) {
    const note = records.get(id);
    if (!isOwner || !note) throw new Error('请重新登录站长账号后再删除。');
    await archiveCloudNote(note);
    updateRecords((next) => next.delete(id));
  }

  async function importNotes(cards: KnowledgeCard[], status: NoteVisibility) {
    if (!isOwner) throw new Error('请先登录站长账号。');
    const batchSize = 100;
    let count = 0;
    for (let offset = 0; offset < cards.length; offset += batchSize) {
      try {
        const added = await importCloudNotes(cards.slice(offset, offset + batchSize), status);
        updateRecords((next) => {
          for (const note of added) next.set(note.card.id, note);
        });
        count += added.length;
      } catch (error) {
        if (count === 0) throw error;
        throw new Error(`已导入 ${count} 篇笔记，后续批次未完成。重试时会跳过已有笔记。`);
      }
    }
    return count;
  }

  return {
    enabled: cloudNotesConfigured,
    userId,
    isOwner,
    records,
    loading: Boolean(supabaseClient && !view && !authError),
    error: authError || view?.error || (cloudNotesConfigured && !supabaseClient ? '请检查 Supabase URL 和公开密钥配置。' : ''),
    retry: () => {
      if (authError) window.location.reload();
      else setAttempt((current) => current + 1);
    },
    save,
    remove,
    importNotes,
  };
}
