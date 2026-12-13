"use client";

import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Dialog, DialogBackdrop, DialogPanel, DialogTitle } from '@headlessui/react';
import { GitPullRequest, Plus } from 'lucide-react';
import toast from 'react-hot-toast';
import ConfirmModal from '@/components/ConfirmModal';
import { Button } from '@/components/ui/button';
import { usePermission } from '@/contexts/AdminContext';
import { authApi } from '@/lib/api';
import { contributionStatusLabels, type Contribution } from '@/types/contribution';
import { ensureApiSuccess, getErrorMessage } from '@/utils/api-response';
import { AdminEmptyState, AdminErrorState, AdminListSkeleton } from '../components/AdminState';

const endpoint = '/admin/contributions';
const inputClass = 'mt-1.5 block w-full border px-3 py-2 font-normal';

export default function ContributionsPage() {
  const canCreate = usePermission('contributions.create');
  const canUpdate = usePermission('contributions.update');
  const canDelete = usePermission('contributions.delete');
  const [contributions, setContributions] = useState<Contribution[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [editor, setEditor] = useState<Contribution | 'new' | null>(null);
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState<Contribution | null>(null);
  const editing = editor && editor !== 'new' ? editor : null;

  const load = useCallback(async () => {
    setLoading(true);
    setLoadError('');
    try {
      const response = await authApi.get<Contribution[]>(endpoint);
      ensureApiSuccess(response, '기여 목록을 불러오지 못했습니다.');
      setContributions(response.data ?? []);
    } catch (error) {
      setLoadError(getErrorMessage(error, '기여 목록을 불러오지 못했습니다.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void load(); }, [load]);

  function openEditor(value: Contribution | 'new') {
    setFormError('');
    setEditor(value);
  }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving || !editor) return;
    const data = Object.fromEntries(new FormData(event.currentTarget).entries());
    setSaving(true);
    setFormError('');
    try {
      const response = editing
        ? await authApi.put<Contribution>(`${endpoint}/${editing.id}`, data)
        : await authApi.post<Contribution>(endpoint, data);
      ensureApiSuccess(response, '기여를 저장하지 못했습니다.');
      setEditor(null);
      toast.success(editing ? '기여를 수정했습니다.' : '기여를 등록했습니다.');
      await load();
    } catch (error) {
      setFormError(getErrorMessage(error, '기여를 저장하지 못했습니다.'));
    } finally {
      setSaving(false);
    }
  }

  async function remove() {
    if (!deleting) return;
    try {
      const response = await authApi.delete(`${endpoint}/${deleting.id}`);
      ensureApiSuccess(response, '기여를 삭제하지 못했습니다.');
      toast.success('기여를 삭제했습니다.');
      await load();
    } catch (error) {
      toast.error(getErrorMessage(error, '기여를 삭제하지 못했습니다.'));
    }
  }

  return (
    <section className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-semibold">오픈소스 기여 관리</h1>
        {canCreate && (
          <Button color="teal" onClick={() => openEditor('new')} disabled={loading || !!loadError}>
            <Plus data-slot="icon" />기여 추가
          </Button>
        )}
      </div>
      {loading ? <AdminListSkeleton rows={3} /> : loadError ? (
        <AdminErrorState heading="h2" title="기여 목록을 불러오지 못했습니다" description={loadError} onRetry={load} />
      ) : contributions.length === 0 ? (
        <AdminEmptyState heading="h2" title="등록된 기여가 없습니다" icon={GitPullRequest} />
      ) : (
        <ul className="divide-y divide-zinc-200 border-y border-zinc-200 dark:divide-zinc-800 dark:border-zinc-800">
          {contributions.map(item => (
            <li key={item.id} className="flex flex-col justify-between gap-3 py-5 sm:flex-row">
              <div className="min-w-0 space-y-1">
                <p className="break-words text-sm text-zinc-500 dark:text-zinc-400">
                  {item.repository} · {contributionStatusLabels[item.status]}
                </p>
                <h2 className="break-words font-semibold">{item.title}</h2>
                <p className="whitespace-pre-line break-words text-sm text-zinc-600 dark:text-zinc-300">{item.description}</p>
              </div>
              {(canUpdate || canDelete) && (
                <div className="flex shrink-0 items-start gap-2">
                  {canUpdate && <Button outline aria-label={`${item.title} 수정`} onClick={() => openEditor(item)}>수정</Button>}
                  {canDelete && <Button plain aria-label={`${item.title} 삭제`} onClick={() => setDeleting(item)}>삭제</Button>}
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
      {editor && (editing ? canUpdate : canCreate) && (
        <Dialog open onClose={() => { if (!saving) setEditor(null); }} className="admin-shell relative z-50">
          <DialogBackdrop className="fixed inset-0 bg-black/55" />
          <div className="fixed inset-0 overflow-y-auto p-4">
            <div className="flex min-h-full items-center justify-center">
              <DialogPanel className="w-full max-w-lg rounded-xl bg-white p-6 shadow-lg dark:bg-zinc-900">
                <DialogTitle className="mb-5 text-xl font-semibold">{editing ? '기여 수정' : '기여 추가'}</DialogTitle>
                <form onSubmit={save}>
                  <fieldset disabled={saving} className="space-y-4 text-sm font-medium">
                    <label className="block">저장소
                      <input autoFocus className={inputClass} name="repository" defaultValue={editing?.repository}
                        placeholder="nodejs/node" required maxLength={255} />
                    </label>
                    <label className="block">기여 제목
                      <input className={inputClass} name="title" defaultValue={editing?.title} required maxLength={255} />
                    </label>
                    <label className="block">설명
                      <textarea className={inputClass} name="description" defaultValue={editing?.description}
                        rows={4} required maxLength={4000} />
                    </label>
                    <label className="block">PR 링크
                      <input className={inputClass} type="url" name="pr_url" defaultValue={editing?.pr_url}
                        placeholder="https://github.com/…" required maxLength={512} pattern="https://.+" title="HTTPS 주소를 입력해 주세요." />
                    </label>
                    <label className="block">PR 상태
                      <select className={inputClass} name="status" defaultValue={editing?.status ?? 'open'}>
                        {Object.entries(contributionStatusLabels).map(([value, label]) => (
                          <option key={value} value={value}>{label}</option>
                        ))}
                      </select>
                    </label>
                    {formError && <p role="alert" className="text-red-700 dark:text-red-400">{formError}</p>}
                    <div className="flex justify-end gap-2 pt-2">
                      <Button type="button" outline disabled={saving} onClick={() => setEditor(null)}>취소</Button>
                      <Button type="submit" color="teal" disabled={saving}>{saving ? '저장 중…' : '저장'}</Button>
                    </div>
                  </fieldset>
                </form>
              </DialogPanel>
            </div>
          </div>
        </Dialog>
      )}
      <ConfirmModal
        isOpen={!!deleting && canDelete}
        onClose={() => setDeleting(null)}
        onConfirm={remove}
        title="오픈소스 기여 삭제"
        message={`‘${deleting?.title ?? ''}’ 기여를 포트폴리오에서 삭제할까요?`}
        confirmText="삭제"
        isDestructive
      />
    </section>
  );
}
