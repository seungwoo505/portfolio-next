import { useCallback, useEffect, useState } from 'react';
import { authApi } from '@/lib/api';
import { ensureApiSuccess, getErrorMessage } from '@/utils/api-response';

export function useAdminPage<T>(
  enabled: boolean, endpoint: string, filters: Record<string, string>, search: string, limit: number,
) {
  const [cursor, setCursor] = useState({ filters, query: '', page: 1 });
  const { query } = cursor;
  const [result, setResult] = useState<{ items: T[]; total: number; totalPages: number }>({ items: [], total: 0, totalPages: 0 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [revision, setRevision] = useState(0);
  const refresh = useCallback(() => setRevision(value => value + 1), []);
  const page = cursor.filters === filters ? cursor.page : 1;
  const setPage = useCallback((page: number) => setCursor({ filters, query, page }), [filters, query]);
  const pending = search.trim() !== query;

  useEffect(() => {
    if (!pending) return;
    const timer = setTimeout(() => setCursor({ filters, query: search.trim(), page: 1 }), 250);
    return () => clearTimeout(timer);
  }, [filters, search, pending]);

  useEffect(() => {
    if (!enabled || pending) return;
    let active = true;
    setLoading(true);
    setError(null);
    authApi.get<T[]>(endpoint, { ...filters, search: query, page, limit }).then(response => {
      if (!active) return;
      ensureApiSuccess(response, '목록을 불러오지 못했습니다.');
      const items = response.data ?? [];
      const total = Number(response.pagination?.total ?? items.length);
      const totalPages = Math.ceil(total / limit);
      if (page > Math.max(1, totalPages)) {
        setPage(Math.max(1, totalPages));
        return;
      }
      setResult({ items, total, totalPages });
    }).catch(reason => {
      if (active) setError(getErrorMessage(reason, '목록을 불러오지 못했습니다.'));
    }).finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [enabled, endpoint, filters, pending, query, page, limit, revision, setPage]);

  return { ...result, loading: loading || pending, error, page, setPage, refresh };
}
