import { useEffect, useRef, useState, type FormEvent } from 'react';
import { X } from 'lucide-react';
import { getNotesClient, noteError } from '../lib/cloudNotes';
import { builtInNotesForImport, legacyNotesForImport } from '../lib/noteMigration';
import { parseSpaceSnapshot, type PersistedSpaceState } from '../lib/spaceStorage';
import type { useCloudNotes } from '../lib/useCloudNotes';

interface NotesAdminDialogProps {
  cloud: ReturnType<typeof useCloudNotes>;
  localSnapshot: PersistedSpaceState;
  onClose: () => void;
}

export function NotesAdminDialog({ cloud, localSnapshot, onClose }: NotesAdminDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<{ text: string; error?: boolean }>();

  useEffect(() => {
    const dialog = dialogRef.current;
    dialog?.showModal();
    return () => dialog?.close();
  }, []);

  async function run(action: () => Promise<string>, fallback: string) {
    if (busy) return;
    setBusy(true);
    setNotice(undefined);
    try {
      setNotice({ text: await action() });
    } catch (error) {
      setNotice({ text: noteError(error, fallback), error: true });
    } finally {
      setBusy(false);
    }
  }

  function signIn(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    void run(async () => {
      const client = await getNotesClient();
      const { error } = await client.auth.signInWithPassword({
        email: String(form.get('email')).trim(),
        password: String(form.get('password')),
      });
      if (error) throw new Error('登录失败，请检查邮箱、密码和网络连接。');
      return '已登录。';
    }, '登录失败。');
  }

  function signOut() {
    void run(async () => {
      const client = await getNotesClient();
      const { error } = await client.auth.signOut({ scope: 'local' });
      if (error) throw error;
      return '已退出登录。';
    }, '退出失败，请稍后重试。');
  }

  async function importLocal(snapshot: PersistedSpaceState) {
    const notes = legacyNotesForImport(snapshot);
    if (!notes.length) return '没有可导入的旧笔记。';
    const added = await cloud.importNotes(notes, 'draft');
    return `已导入 ${added} 篇私有草稿，跳过 ${notes.length - added} 篇已有笔记。`;
  }

  return (
    <dialog
      ref={dialogRef}
      className="note-dialog-shell"
      aria-labelledby="notes-admin-title"
      onCancel={(event) => {
        event.preventDefault();
        if (!busy) onClose();
      }}
    >
      <div className="note-dialog">
        <header className="note-dialog-head">
          <h2 id="notes-admin-title" className="note-dialog-mode-title">笔记管理</h2>
          <button type="button" className="note-tool-btn note-tool-close" aria-label="关闭笔记管理" disabled={busy} onClick={onClose}>
            <X size={16} aria-hidden="true" />
          </button>
        </header>
        <div className="note-dialog-body notes-admin-body">
          {cloud.error && <p role="alert">{cloud.error}</p>}
          {cloud.loading && <p role="status">正在连接云端笔记…</p>}
          {cloud.userId === null && !cloud.loading && (
            <form className="zine-form" onSubmit={signIn}>
              <div className="zine-field">
                <label htmlFor="owner-email">站长邮箱</label>
                <input id="owner-email" name="email" type="email" autoComplete="username" required />
              </div>
              <div className="zine-field">
                <label htmlFor="owner-password">密码</label>
                <input id="owner-password" name="password" type="password" autoComplete="current-password" required />
              </div>
              <div className="zine-form-actions">
                <button type="submit" className="poster-button poster-button-primary" disabled={busy}>登录</button>
              </div>
            </form>
          )}
          {cloud.userId && !cloud.loading && !cloud.isOwner && !cloud.error && <p>当前账号没有站长权限。</p>}
          {cloud.isOwner && (
            <div className="zine-form">
              <div className="zine-field">
                <p>首次接入时，可将项目内原有的公开笔记导入云端并直接发布。</p>
                <button type="button" className="poster-button" disabled={busy} onClick={() => {
                  if (!window.confirm('将项目内原有的公开笔记发布到云端吗？')) return;
                  void run(async () => {
                    const notes = await builtInNotesForImport();
                    const count = await cloud.importNotes(notes, 'published');
                    return `已发布 ${count} 篇预置笔记，跳过 ${notes.length - count} 篇已有笔记。`;
                  }, '导入预置笔记失败，请稍后重试。');
                }}>发布预置笔记</button>
              </div>
              <div className="zine-field">
                <p>旧浏览器笔记和备份会导入为私有草稿。</p>
                <div className="notes-admin-actions">
                  <button type="button" className="poster-button" disabled={busy} onClick={() => {
                    void run(() => importLocal(localSnapshot), '导入旧笔记失败，请稍后重试。');
                  }}>导入当前浏览器笔记</button>
                  <button type="button" className="poster-button" disabled={busy} onClick={() => fileRef.current?.click()}>从备份导入笔记</button>
                </div>
                <input ref={fileRef} type="file" accept=".json,application/json" hidden onChange={(event) => {
                  const file = event.target.files?.[0];
                  event.target.value = '';
                  if (!file) return;
                  void run(async () => {
                    let snapshot;
                    try {
                      snapshot = parseSpaceSnapshot(await file.text());
                    } catch {
                      throw new Error('请选择本站导出的空间备份 JSON。');
                    }
                    return importLocal(snapshot);
                  }, '导入备份笔记失败，请稍后重试。');
                }} />
              </div>
            </div>
          )}
          {cloud.userId && <button type="button" className="poster-button" disabled={busy} onClick={signOut}>退出登录</button>}
          {busy ? <p role="status">正在处理…</p> : notice && <p role={notice.error ? 'alert' : 'status'}>{notice.text}</p>}
        </div>
      </div>
    </dialog>
  );
}
