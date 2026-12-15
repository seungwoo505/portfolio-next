import BlogListClient from './BlogListClient';
import { loadListPage, readListQuery, type FetchListBatch, type ListSearchParams } from '@/lib/public-content-list';
import { serverFetch } from '@/lib/server-fetch';
import { postSummary, textMatcher } from '@/lib/content-summary';
import { searchEnabled } from '@/lib/public-settings';
import { getPublicSettings } from '@/lib/public-site-data';
import type { BlogTag, RawBlogPost } from '@/types';
import { BLOG_DEFAULT_SORT, POST_SORT_LABELS } from './list-sort';

const fetchPosts: FetchListBatch<RawBlogPost> = params => serverFetch<RawBlogPost[]>('/public/posts', {
  searchParams: { ...params, view: 'list', sort: BLOG_DEFAULT_SORT, order: 'desc' },
  revalidateSeconds: 0,
});

export default async function BlogPage({ searchParams }: { searchParams: Promise<ListSearchParams> }) {
  const settingsRequest = getPublicSettings();
  const response = await settingsRequest.catch(() => null);
  if (response?.success && response.data?.maintenance_mode) return null;
  const requested = readListQuery(await searchParams, POST_SORT_LABELS, BLOG_DEFAULT_SORT);
  const [{ list, query, settings }, tags] = await Promise.all([
    loadListPage(fetchPosts, requested, BLOG_DEFAULT_SORT, settingsRequest),
    serverFetch<BlogTag[]>('/public/tags', { searchParams: { popular: true } }).catch(() => null),
  ]);
  const matches = query.search.trim() ? textMatcher(query.search) : undefined;
  const initialList = list && { ...list, items: list.items.map(post => postSummary(post, matches)) };
  const initialTags = tags?.success && Array.isArray(tags.data) ? tags.data : undefined;
  const initialSettings = settings && {
    enable_search: searchEnabled(settings),
    posts_per_page: settings.posts_per_page,
  };

  return <BlogListClient key={JSON.stringify(query)} initialList={initialList} initialQuery={query} initialTags={initialTags} initialSettings={initialSettings} />;
}
