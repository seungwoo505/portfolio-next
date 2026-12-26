"use client";

import { useEffect, useState } from 'react';
import { api } from '@/lib/public-api';
import { cardParams, type CardFacets, type ListQuery, type ListSeed } from './public-content-list';

type Page<T> = { items: T[]; total: number; facets: CardFacets };
type Result<T> = { key: string; page?: Page<T>; error?: string };

export function useCardPage<T>(
  endpoint: string, seed: ListSeed<T> | null | undefined,
  initialQuery: ListQuery | undefined, query: ListQuery, pageSize: number,
) {
  const [result, setResult] = useState<Result<T>>();
  const remote = seed?.facets && !seed.facets.complete;
  const key = remote ? JSON.stringify(cardParams(query, pageSize)) : '';
  const initial = !remote || (initialQuery && key === JSON.stringify(cardParams(initialQuery, pageSize)));
  const delay = query.search.trim() ? 160 : 0;

  useEffect(() => {
    if (initial) return;
    let active = true;
    const timer = setTimeout(async () => {
      try {
        const response = await api.get<T[]>(endpoint, JSON.parse(key));
        if (!active) return;
        const facets = (response as { facets?: CardFacets }).facets;
        if (!response.success || !Array.isArray(response.data) || !response.pagination || !facets) throw new Error();
        const page = { items: response.data, total: response.pagination.total, facets };
        setResult({ key, page });
      } catch {
        if (active) setResult({ key, error: '목록을 불러오지 못했습니다.' });
      }
    }, delay);
    return () => { active = false; clearTimeout(timer); };
  }, [delay, endpoint, initial, key]);

  if (!remote || !seed) return;
  const current = result?.key === key ? result : undefined;
  const page = initial ? seed : current?.page;
  return {
    items: page?.items ?? [],
    total: page?.total ?? seed.total,
    facets: page?.facets?.complete ? seed.facets : page?.facets ?? seed.facets,
    loading: !page && !current?.error,
    error: initial ? undefined : current?.error,
  };
}
