'use client';

import { useCallback, useRef, useState } from 'react';
import Link from 'next/link';
import toast from 'react-hot-toast';
import { authApi } from '@/lib/api';
import { usePermission } from '@/contexts/AdminContext';
import { commentTime, useCommentList, type BlogComment } from '@/hooks/useCommentList';
import ConfirmModal from '@/components/ConfirmModal';
import { ensureApiSuccess, getErrorMessage } from '@/utils/api-response';
import { AdminEmptyState, AdminErrorState } from '../components/AdminState';

const statuses = { pending: '승인 대기', approved: '승인됨', hidden: '숨김' };
type Status = keyof typeof statuses;
type CommentRow = BlogComment & { title: string; slug: string; status: Status; is_published: boolean | number };
const labels = { approved: '승인', hidden: '숨김', delete: '삭제' };

function ModerationQueue({ status }: { status: Status }) {
  const canDelete = usePermission('blog.delete');
  const fetchPage = useCallback((before?: number) => authApi.get<CommentRow[]>('/admin/comments',
    { status, ...(before ? { before } : {}) }), [status]);
  const { rows, busy, error, next, load, remove } = useCommentList(fetchPage);
  const [deleting, setDeleting] = useState<CommentRow>();
  const [saving, setSaving] = useState(false);
  const processing = useRef(false);

  async function moderate(id: number, action: keyof typeof labels) {
    if (processing.current) return;
    processing.current = true;
    setSaving(true);
    const path = '/admin/comments/' + id;
    const fallback = '댓글을 변경하지 못했습니다.';
    try {
      const response = action === 'delete' ? await authApi.delete(path) : await authApi.put(path, { status: action });
      ensureApiSuccess(response, fallback);
      remove(id);
      toast.success('댓글 ' + labels[action] + ' 처리가 완료되었습니다.');
    } catch (reason) {
      toast.error(getErrorMessage(reason, fallback));
    } finally {
      processing.current = false;
      setSaving(false);
      setDeleting(undefined);
    }
  }

  return (
    <div className="mt-6" aria-busy={busy || saving}>
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-lg font-semibold">{statuses[status]} 댓글</h2>
        <button type="button" className="action-secondary" disabled={busy || saving} onClick={() => load()}>새로고침</button>
      </div>
      {error && <AdminErrorState title="댓글을 불러오지 못했습니다" description={error} onRetry={() => load(next ?? undefined)} />}
      {!busy && !error && !rows.length && !next && <AdminEmptyState title={statuses[status] + ' 댓글이 없습니다.'} />}
      <ul className="mt-3 divide-y divide-zinc-200 dark:divide-zinc-800">
        {rows.map(row => <li key={row.id} className="min-w-0 space-y-3 py-5">
          <p className="flex flex-wrap items-center gap-3 text-sm">
            <strong className="break-all">{row.author}</strong>
            <span className="muted-text">{commentTime(row.created_at)}</span>
            {!row.is_published && <span className="tag">비공개 글</span>}
          </p>
          <p className="whitespace-pre-wrap leading-7 [overflow-wrap:anywhere]">{row.body}</p>
          <div className="flex flex-wrap items-center justify-between gap-3">
            {row.is_published
              ? <Link className="text-link max-w-full break-all" href={'/blog/' + encodeURIComponent(row.slug)} prefetch={false}>{row.title}</Link>
              : <span className="muted-text break-all text-sm">{row.title}</span>}
            <div className="flex flex-wrap gap-2">
              {row.status !== 'approved' && <button type="button" disabled={saving || busy} className="action-primary"
                onClick={() => moderate(row.id, 'approved')}>승인</button>}
              {row.status !== 'hidden' && <button type="button" disabled={saving || busy} className="action-secondary"
                onClick={() => moderate(row.id, 'hidden')}>숨김</button>}
              {canDelete && <button type="button" className="action-secondary text-red-700 dark:text-red-300"
                disabled={saving || busy} onClick={() => setDeleting(row)}>삭제</button>}
            </div>
          </div>
        </li>)}
      </ul>
      {busy && <p role="status" className="muted-text py-5 text-sm">댓글을 불러오고 있습니다.</p>}
      {next && !error && <button type="button" className="action-secondary" disabled={busy || saving} onClick={() => load(next)}>더 보기</button>}
      <ConfirmModal isOpen={!!deleting} onClose={() => setDeleting(undefined)}
        onConfirm={async () => { if (deleting) await moderate(deleting.id, 'delete'); }}
        title="댓글을 삭제할까요?" message={(deleting?.author ?? '') + '님의 댓글이 영구적으로 삭제됩니다. 다시 표시할 수 있도록 보관하려면 숨김을 선택하세요.'}
        isDestructive confirmText="삭제" />
    </div>
  );
}

export default function CommentsPage() {
  const [status, setStatus] = useState<Status>('pending');
  const canPublish = usePermission('blog.publish');
  return (
    <section>
      <h1 className="text-2xl font-semibold tracking-tight">댓글 관리</h1>
      <p className="muted-text mt-2 text-sm leading-6">사이트 설정에서 댓글을 켜면 공개된 글에 승인한 댓글만 표시됩니다. 댓글을 꺼도 기존 내용은 보관됩니다.</p>
      {canPublish ? <>
        <div className="mt-5 flex flex-wrap gap-2" role="group" aria-label="댓글 상태">
          {(Object.keys(statuses) as Status[]).map(value =>
            <button key={value} type="button" aria-pressed={status === value} onClick={() => setStatus(value)} className="filter-chip min-h-11">
              {statuses[value]}
            </button>)}
        </div>
        <ModerationQueue key={status} status={status} />
      </> : <p className="muted-text mt-6">댓글을 검토하려면 블로그 발행 권한이 필요합니다.</p>}
    </section>
  );
}
