import { useCallback, useEffect, useRef, useState } from 'react';
import { contentDate } from '@/lib/content-summary';
import type { ApiResponse } from '@/types';
import { ensureApiSuccess, getErrorMessage } from '@/utils/api-response';

export type BlogComment = { id: number; author: string; body: string; created_at: string };
export type CommentPage<T> = { data: T[]; next: number | null };

export function commentTime(value: string) {
  const date = contentDate(value);
  return date ? new Date(date).toLocaleString('ko-KR', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Seoul' }) : '';
}

export function useCommentList<T extends BlogComment>(
  fetchPage: (before?: number) => Promise<ApiResponse<T[]>>,
  initial?: CommentPage<T>,
  fallback = '댓글을 불러오지 못했습니다.',
) {
  const [rows, setRows] = useState<T[]>(initial?.data ?? []);
  const [next, setNext] = useState<number | null>(initial?.next ?? null);
  const [busy, setBusy] = useState(!initial);
  const [error, setError] = useState('');
  const version = useRef(0);

  const load = useCallback(async (before?: number) => {
    const request = ++version.current;
    setBusy(true);
    setError('');
    try {
      const result = ensureApiSuccess(await fetchPage(before), fallback);
      if (request !== version.current) return;
      const data = result.data;
      if (!Array.isArray(data)) throw new Error(fallback);
      setRows(current => before ? [...current, ...data] : data);
      setNext(result.next ?? null);
    } catch (reason) {
      if (request === version.current) setError(getErrorMessage(reason, fallback));
    } finally {
      if (request === version.current) setBusy(false);
    }
  }, [fetchPage, fallback]);

  const invalidate = useCallback(() => { ++version.current; }, []);
  useEffect(() => {
    if (initial) {
      setRows(initial.data);
      setNext(initial.next);
      setBusy(false);
      setError('');
    } else {
      void load();
    }
    return invalidate;
  }, [load, invalidate, initial]);

  return { rows, busy, error, next, load, remove: (id: number) => setRows(current => current.filter(row => row.id !== id)) };
}
