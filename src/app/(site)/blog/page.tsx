import BlogListClient from './BlogListClient';
import { displayOptions } from '@/lib/display-options';
import { loadListPage, readListQuery, type FetchListBatch, type ListSearchParams } from '@/lib/public-content-list';
import { serverFetch } from '@/lib/server-fetch';
import { postSummary, textMatcher } from '@/lib/content-summary';
import { readLimit } from '@/lib/site-content';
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
  const display = displayOptions(response?.success ? response.data?.display_options : undefined);
  const requested = readListQuery(await searchParams, POST_SORT_LABELS, display.blogSort);
  const limit = readLimit('blog_featured_limit', response?.success ? response.data?.blog_featured_limit : undefined);
  const picks = limit > 0 ? serverFetch<RawBlogPost[]>('/public/posts', {
    searchParams: { limit, featured: true, view: 'list', projection: 'home' },
  }).catch(() => null) : null;
  const { list, query, settings } = await loadListPage(fetchPosts, requested, BLOG_DEFAULT_SORT, settingsRequest,
    params => serverFetch<RawBlogPost[]>('/public/posts', { searchParams: params }));
  // 구형 API에서는 이름만 내려오므로 태그의 슬러그를 별도로 확인한다.
  const tags = list?.items.some(post => !post.tag_details && post.tags?.some(tag => typeof tag === 'string'))
    ? await serverFetch<BlogTag[]>('/public/tags').catch(() => null)
    : { success: true, data: [] };
  const matches = query.search.trim() && !list?.facets ? textMatcher(query.search) : undefined;
  const initialList = list?.facets ? list : list && { ...list, items: list.items.map(post => postSummary(post, matches, display.blogLength)) };
  const initialTags = tags?.success && Array.isArray(tags.data) ? tags.data : undefined;
  const initialSettings = settings && {
    display_options: settings.display_options,
    enable_search: searchEnabled(settings),
    posts_per_page: settings.posts_per_page,
    page_content: settings.page_content,
    blog_tag_limit: settings.blog_tag_limit,
  };

  const selected = await picks;
  const featured = selected?.success && Array.isArray(selected.data)
    ? selected.data.slice(0, limit).map(({ title, slug }) => ({ title, slug })) : [];
  return <BlogListClient featured={featured} key={JSON.stringify(query)} initialList={initialList} initialQuery={query} initialTags={initialTags} initialSettings={initialSettings} />;
}
