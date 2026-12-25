import type { ApiResponse, BlogTag, SiteSettings } from '@/types';
import { listSize, searchEnabled } from './public-settings';

const BATCH_SIZE = 50;
const BATCH_CONCURRENCY = 4;

export type ListSearchParams = Record<string, string | string[] | undefined>;
export type ListQuery = { page: number; search: string; sort: string; filters: string[] };
type Batch = { featured: boolean; page: number; limit: number };
export type CardFacets = { complete?: boolean; tags?: BlogTag[]; technologies?: string[] };
export type ListSeed<T> = {
  items: T[]; total: number; remaining: Batch[]; featuredCount: number;
  facets?: CardFacets;
};
type FetchCards<T> = (params: Record<string, string | number>) => Promise<ApiResponse<T[]> & { facets?: CardFacets }>;
export type FetchListBatch<T> = (params: Batch) => Promise<ApiResponse<T[]>>;

export function readListQuery(params: ListSearchParams, sortLabels: Record<string, string>, defaultSort: string): ListQuery {
  const { page, q, sort, toggle, reset } = params;
  const number = typeof page === 'string' && /^\d+$/.test(page) ? Number(page) : 1;
  const filters = reset ? [] : [...new Set([params.filter].flat().filter((value): value is string => typeof value === 'string' && value !== ''))];
  if (!reset && typeof toggle === 'string' && toggle) {
    const index = filters.indexOf(toggle);
    if (index < 0) filters.push(toggle);
    else filters.splice(index, 1);
  }

  return {
    page: Number.isSafeInteger(number) ? Math.max(1, number) : 1,
    search: typeof q === 'string' ? q : '',
    sort: typeof sort === 'string' && Object.hasOwn(sortLabels, sort) ? sort : defaultSort,
    filters,
  };
}

export function listPageHref(path: string, query: ListQuery, defaultSort: string, target: string): string {
  const params = new URLSearchParams();
  if (query.search.trim()) params.set('q', query.search);
  if (query.sort !== defaultSort) params.set('sort', query.sort);
  for (const filter of query.filters) params.append('filter', filter);
  if (query.page > 1) params.set('page', String(query.page));
  return `${path}${params.size ? `?${params}` : ''}#${target}`;
}

export function needsCompleteList(query: ListQuery, defaultSort: string): boolean {
  return query.page > 1 || Boolean(query.search.trim()) || query.sort !== defaultSort || query.filters.length > 0;
}

export function cardParams(query: ListQuery, limit: number) {
  const params: Record<string, string | number> = {
    view: 'list', projection: 'cards', page: query.page, limit, sort: query.sort,
    order: ['title', 'display_order'].includes(query.sort) ? 'asc' : 'desc',
  };
  if (query.search.trim()) params.search = query.search.trim();
  if (query.filters.length) params.filter = JSON.stringify(query.filters);
  return params;
}

export async function loadListPage<T extends { id: string }>(
  fetchBatch: FetchListBatch<T>,
  requested: ListQuery,
  defaultSort: string,
  settingsRequest: Promise<ApiResponse<SiteSettings>>,
  fetchCards: FetchCards<T>,
) {
  const response = await settingsRequest.catch(() => null);
  const settings = response?.success ? response.data : undefined;
  const query = searchEnabled(settings) ? requested : { ...requested, search: '' };
  const pageSize = listSize(defaultSort === 'published_at' ? settings?.posts_per_page : settings?.projects_per_page);
  const limit = needsCompleteList(query, defaultSort) ? pageSize : BATCH_SIZE;
  const cards = await fetchCards(cardParams(query, limit)).catch(() => null);
  if (!cards?.success) return { list: null, query, settings };
  if (cards.facets && cards.pagination && Array.isArray(cards.data)) {
    const { page, total } = cards.pagination;
    const items = cards.facets.complete ? cards.data : cards.data.slice(0, pageSize);
    const list: ListSeed<T> = { items, total, remaining: [], featuredCount: 0, facets: cards.facets };
    return { list, query: { ...query, page }, settings };
  }

  // 이전 API와 함께 배포되는 동안에는 대표·일반 두 그룹을 기존 방식으로 병합한다.
  const seed = await startPublicList(fetchBatch).catch(() => null);
  const list = seed && needsCompleteList(query, defaultSort)
    ? await completePublicList(seed, fetchBatch).catch(() => null)
    : seed;
  return { list, query, settings };
}

function requireItems<T>(response: ApiResponse<T[]>): T[] {
  if (!response?.success || !Array.isArray(response.data)) throw new Error(response?.message || '목록을 불러오지 못했습니다.');
  return response.data;
}

function readPaginationTotal(value: unknown, fallback: number): number {
  // Older API versions exposed the database's COUNT value as a string.
  const total = typeof value === 'string' && /^\d+$/.test(value) ? Number(value) : value;
  return typeof total === 'number' && Number.isSafeInteger(total) && total >= 0 ? total : fallback;
}

export async function startPublicList<T>(fetchBatch: FetchListBatch<T>): Promise<ListSeed<T>> {
  // The API ranks featured entries first. Merge the two groups before showing the date-sorted UI.
  const firstBatches = [true, false].map(featured => ({ featured, page: 1, limit: BATCH_SIZE }));
  const responses = await Promise.all(firstBatches.map(fetchBatch));
  const [featuredItems, otherItems] = responses.map(requireItems);
  const items = [...featuredItems, ...otherItems];
  const totals = [
    readPaginationTotal(responses[0].pagination?.total, featuredItems.length),
    readPaginationTotal(responses[1].pagination?.total, otherItems.length),
  ];
  const remaining = responses.flatMap(({ pagination }, index) => {
    const limit = pagination?.limit || BATCH_SIZE;
    const pages = pagination?.totalPages ?? Math.ceil(totals[index] / limit);
    if (pages > 500) throw new Error('페이지 수가 너무 많아 전체 목록을 불러오지 못했습니다.');
    return Array.from({ length: Math.max(0, pages - 1) }, (_, offset) => ({ featured: firstBatches[index].featured, page: offset + 2, limit }));
  });
  return { items, total: totals[0] + totals[1], remaining, featuredCount: featuredItems.length };
}

export async function completePublicList<T extends { id: string }>(seed: ListSeed<T>, fetchBatch: FetchListBatch<T>): Promise<ListSeed<T>> {
  const featured = seed.items.slice(0, seed.featuredCount);
  const standard = seed.items.slice(seed.featuredCount);
  for (let start = 0; start < seed.remaining.length; start += BATCH_CONCURRENCY) {
    const batches = seed.remaining.slice(start, start + BATCH_CONCURRENCY);
    const responses = await Promise.all(batches.map(fetchBatch));
    responses.forEach((response, index) => (batches[index].featured ? featured : standard).push(...requireItems(response)));
  }
  const known = new Set<string>();
  const items = [...featured, ...standard].filter(item => {
    if (known.has(item.id)) return false;
    known.add(item.id);
    return true;
  });
  return { items, total: items.length, remaining: [], featuredCount: featured.length };
}
