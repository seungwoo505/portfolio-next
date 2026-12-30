'use client';

import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import toast from 'react-hot-toast';
import { usePermission } from '@/contexts/AdminContext';
import { authApi } from '@/lib/api';
import { publicLink } from '@/lib/public-settings';
import type { SocialLink } from '@/types';
import { ensureApiSuccess, getErrorMessage } from '@/utils/api-response';

const endpoint = '/admin/social-links';
const blank = { id: 0, platform: '', url: '', is_active: true, display_order: 1 };

export default function SocialLinksPanel() {
  const canRead = usePermission('social_links.read');
  const canEdit = usePermission('social_links.update');
  const canAdd = usePermission('social_links.create');
  const canDelete = usePermission('social_links.delete');
  const [links, setLinks] = useState<SocialLink[]>();
  const [draft, setDraft] = useState(blank);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const pending = useRef(false);
  const editor = useRef<HTMLInputElement>(null);
  const load = useCallback(async () => {
    setError('');
    try {
      const result = await authApi.get<SocialLink[]>(endpoint);
      ensureApiSuccess(result, '링크를 불러오지 못했습니다.');
      if (!Array.isArray(result.data)) throw new Error('링크 목록을 확인할 수 없습니다.');
      setLinks(result.data);
      setDraft({ ...blank, display_order: (result.data.at(-1)?.display_order ?? 0) + 1 });
    } catch (cause) {
      setLinks(undefined);
      setError(getErrorMessage(cause, '링크를 불러오지 못했습니다.'));
    }
  }, []);
  useEffect(() => { if (canRead) void load(); }, [canRead, load]);

  async function save(event: FormEvent, remove?: SocialLink) {
    event.preventDefault();
    if (pending.current) return;
    const platform = draft.platform.trim();
    const url = publicLink(draft.url);
    if (!remove && (!platform || !url)) {
      setError('플랫폼과 http 또는 https로 시작하는 주소를 입력해 주세요.');
      return;
    }
    if (remove && !window.confirm(remove.platform + ' 링크를 삭제할까요?')) return;
    pending.current = true;
    setBusy(true);
    setError('');
    try {
      const body = { platform, url, display_order: draft.display_order, is_active: draft.is_active };
      const result = remove ? await authApi.delete(endpoint + '/' + remove.id)
        : draft.id ? await authApi.put(endpoint + '/' + draft.id, body) : await authApi.post(endpoint, body);
      ensureApiSuccess(result, '링크 변경을 저장하지 못했습니다.');
      toast.success(remove ? '링크를 삭제했습니다.' : '링크를 저장했습니다.');
      await load();
    } catch (cause) {
      setError(getErrorMessage(cause, '링크 변경을 저장하지 못했습니다.'));
    } finally {
      pending.current = false;
      setBusy(false);
    }
  }

  if (!canRead) return <p className="py-6">소셜 링크 조회 권한이 필요합니다.</p>;
  if (!links) return error ? <div role="alert" className="py-6">{error}
    <button type="button" className="action-secondary ml-3" onClick={load}>다시 시도</button>
  </div> : <p role="status" className="py-6">링크를 불러오고 있습니다.</p>;

  return <section className="space-y-6 py-5" aria-label="소셜 링크 관리">
    {!links.length && <p className="muted-text">등록한 소셜 링크가 없습니다.</p>}
    <ol className="divide-y divide-zinc-200 dark:divide-zinc-700">
      {links.map(link => <li key={link.id} className="flex flex-wrap items-center justify-between gap-3 py-4">
        <div className="min-w-0 flex-1 basis-56">
          <span className="mr-2 text-sm tabular-nums">{link.display_order}</span>
          <strong className="break-all">{link.platform}</strong>
          <span className="tag ml-2">{link.is_active ? '공개' : '비공개'}</span>
          <p className="muted-text mt-1 break-all text-sm">{link.url}</p>
        </div>
        <div className="flex gap-2">
          {canEdit && <button type="button" className="action-secondary" disabled={busy} aria-label={link.platform + ' 수정'}
            onClick={() => {
              setDraft({ id: link.id, platform: link.platform, url: link.url, display_order: link.display_order ?? 0, is_active: !!link.is_active });
              setError('');
              editor.current?.focus();
            }}>수정</button>}
          {canDelete && <button type="button" disabled={busy} className="action-secondary" aria-label={link.platform + ' 삭제'}
            onClick={event => save(event, link)}>삭제</button>}
        </div>
      </li>)}
    </ol>
    {error && <p role="alert" className="text-sm text-red-600 dark:text-red-400">{error}</p>}
    {(draft.id ? canEdit : canAdd) && <form onSubmit={event => save(event)} className="surface-card space-y-4 p-5">
      <h3 className="font-semibold">{draft.id ? '소셜 링크 수정' : '새 소셜 링크'}</h3>
      <fieldset disabled={busy} className="grid min-w-0 gap-4 sm:grid-cols-[2fr_1fr]">
        <label className="text-sm">플랫폼 이름<input className="field-input mt-2" required ref={editor} maxLength={50}
          value={draft.platform} onChange={e => setDraft({ ...draft, platform: e.target.value })} /></label>
        <label className="text-sm">표시 순서<input className="field-input mt-2" type="number" required min={0} max={2147483647}
          value={draft.display_order} onChange={e => setDraft({ ...draft, display_order: Number(e.target.value) })} /></label>
        <label className="text-sm sm:col-span-2">주소<input className="field-input mt-2" type="url" required maxLength={255}
          placeholder="https://…" value={draft.url} onChange={e => setDraft({ ...draft, url: e.target.value })} /></label>
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={draft.is_active}
          onChange={e => setDraft({ ...draft, is_active: e.target.checked })} />공개</label>
      </fieldset>
      <p className="muted-text text-sm">작은 번호부터 표시합니다. 같은 번호에서는 먼저 등록한 링크가 앞에 나옵니다.</p>
      <div className="flex justify-end gap-2">
        {!!draft.id && <button type="button" className="action-secondary" disabled={busy}
          onClick={() => { setDraft({ ...blank, display_order: (links.at(-1)?.display_order ?? 0) + 1 }); setError(''); }}>취소</button>}
        <button className="action-primary" type="submit" disabled={busy}>{busy ? '저장 중…' : draft.id ? '링크 저장' : '링크 추가'}</button>
      </div>
    </form>}
  </section>;
}
