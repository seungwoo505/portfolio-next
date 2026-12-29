'use client';

import { useCallback, useRef, useState, type FormEvent } from 'react';
import { defaultCopy, type PageCopy } from '@/lib/site-content';
import { api } from '@/lib/public-api';
import { commentTime, useCommentList, type BlogComment, type CommentPage } from '@/hooks/useCommentList';
import { ensureApiSuccess, getErrorMessage } from '@/utils/api-response';

export default function BlogComments({ slug, initial, copy = defaultCopy }: { slug: string; copy?: PageCopy; initial?: CommentPage<BlogComment> }) {
  const endpoint = '/public/posts/' + encodeURIComponent(slug) + '/comments';
  const fetchPage = useCallback((before?: number) => api.get<BlogComment[]>(endpoint, before ? { before } : undefined), [endpoint]);
  const { rows, busy, error, next, load } = useCommentList(fetchPage, initial);
  const [sending, setSending] = useState(false);
  const [notice, setNotice] = useState('');
  const [failure, setFailure] = useState('');
  const submitting = useRef(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting.current) return;
    const form = event.currentTarget;
    const fields = new FormData(form);
    const author = String(fields.get('author') ?? '').trim();
    const body = String(fields.get('body') ?? '').trim();
    setNotice('');
    if (!author || !body) {
      setFailure('이름과 댓글을 모두 입력해 주세요.');
      return;
    }
    const fallback = '댓글을 전송하지 못했습니다. 잠시 후 다시 시도해 주세요.';
    submitting.current = true;
    setSending(true);
    setFailure('');
    try {
      ensureApiSuccess(await api.post(endpoint, { author, body }), fallback);
      form.reset();
      setNotice(copy.blogCommentsNotice);
    } catch (reason) {
      setFailure(getErrorMessage(reason, fallback));
    } finally {
      submitting.current = false;
      setSending(false);
    }
  }

  return (
    <section aria-labelledby="comments-title" className="border-t border-zinc-200 py-8 dark:border-zinc-800">
      <h2 id="comments-title" className="text-xl font-semibold">{copy.blogCommentsTitle}</h2>
      {copy.blogCommentsGuide && <p className="muted-text mt-2 whitespace-pre-line text-sm leading-6">{copy.blogCommentsGuide}</p>}
      <form onSubmit={submit} method="post" className="mt-5 space-y-4" aria-busy={sending}>
        <label className="block max-w-xs text-sm font-medium">이름
          <input name="author" className="field-input mt-2" maxLength={40} autoComplete="nickname" readOnly={sending} required />
        </label>
        <label className="block text-sm font-medium">댓글 내용
          <textarea name="body" rows={4} maxLength={1500} placeholder={copy.blogCommentsPlaceholder}
            className="field-input mt-2 resize-y" readOnly={sending} required />
        </label>
        <div className="flex flex-wrap items-center gap-3">
          <button type="submit" className="action-primary" disabled={sending}>{sending ? '전송 중…' : copy.blogCommentsSubmit}</button>
          {notice && <p role="status" className="muted-text text-sm">{notice}</p>}
          {failure && <p role="alert" className="text-sm text-red-700 dark:text-red-300">{failure}</p>}
        </div>
      </form>
      <ul className="mt-8 divide-y divide-zinc-200 dark:divide-zinc-800">
        {rows.map(comment => <li key={comment.id} className="py-5">
          <p className="flex flex-wrap items-center gap-3 text-sm"><strong className="break-all">{comment.author}</strong>
            <span className="muted-text text-xs">{commentTime(comment.created_at)}</span>
          </p>
          <p className="mt-2 whitespace-pre-wrap leading-7">{comment.body}</p>
        </li>)}
      </ul>
      {busy && <p className="muted-text text-sm" role="status">댓글을 불러오고 있습니다.</p>}
      {error && <p className="muted-text text-sm" role="alert">{error}</p>}
      {!rows.length && !busy && !error && copy.blogCommentsEmpty && <p className="muted-text text-sm">{copy.blogCommentsEmpty}</p>}
      {(next || error) && <button type="button" className="action-secondary mt-3" disabled={busy} onClick={() => load(next ?? undefined)}>
        {error ? '다시 시도' : '이전 댓글 더 보기'}
      </button>}
    </section>
  );
}
