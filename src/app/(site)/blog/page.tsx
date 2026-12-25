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
});

export default async function BlogPage({ searchParams }: { searchParams: Promise<ListSearchParams> }) {
  const settingsRequest = getPublicSettings();
  const response = await settingsRequest.catch(() => null);
  if (response?.success && response.data?.maintenance_mode) return null;
  const requested = readListQuery(await searchParams, POST_SORT_LABELS, BLOG_DEFAULT_SORT);
  const { list, query, settings } = await loadListPage(fetchPosts, requested, BLOG_DEFAULT_SORT, settingsRequest,
    params => serverFetch<RawBlogPost[]>('/public/posts', { searchParams: params }));
  // 구형 API에서는 이름만 내려오므로 태그의 슬러그를 별도로 확인한다.
  const tags = list?.items.some(post => !post.tag_details && post.tags?.some(tag => typeof tag === 'string'))
    ? await serverFetch<BlogTag[]>('/public/tags').catch(() => null)
    : { success: true, data: [] };
  const matches = query.search.trim() && !list?.facets ? textMatcher(query.search) : undefined;
  const initialList = list?.facets ? list : list && { ...list, items: list.items.map(post => postSummary(post, matches)) };
  const initialTags = tags?.success && Array.isArray(tags.data) ? tags.data : undefined;
  const initialSettings = settings && {
    enable_search: searchEnabled(settings),
    posts_per_page: settings.posts_per_page,
  };

  return <BlogListClient key={JSON.stringify(query)} initialList={initialList} initialQuery={query} initialTags={initialTags} initialSettings={initialSettings} />;
}
