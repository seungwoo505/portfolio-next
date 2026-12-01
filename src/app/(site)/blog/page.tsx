import BlogListClient from './BlogListClient';
import { needsCompleteList, readListQuery, startPublicList, completePublicList, type FetchListBatch, type ListSearchParams } from '@/lib/public-content-list';
import { serverFetch } from '@/lib/server-fetch';
import { getPublicSettings } from '@/lib/public-site-data';
import type { BlogTag, RawBlogPost } from '@/types';
import { BLOG_DEFAULT_SORT, POST_SORT_LABELS } from './list-sort';

const fetchPosts: FetchListBatch<RawBlogPost> = params => serverFetch<RawBlogPost[]>('/public/posts', {
  searchParams: { ...params, sort: BLOG_DEFAULT_SORT, order: 'desc' },
  revalidateSeconds: 0,
}).then(response => ({
  ...response,
  data: Array.isArray(response?.data) ? response.data.map(post => ({ ...post, content_html: undefined, content_json: undefined })) : undefined,
}));

export default async function BlogPage({ searchParams }: { searchParams: Promise<ListSearchParams> }) {
  const query = readListQuery(await searchParams, POST_SORT_LABELS, BLOG_DEFAULT_SORT);
  const [list, tags, settings] = await Promise.all([
    startPublicList(fetchPosts).then(seed => needsCompleteList(query, BLOG_DEFAULT_SORT) ? completePublicList(seed, fetchPosts) : seed).catch(() => null),
    serverFetch<BlogTag[]>('/public/tags', { searchParams: { popular: true } }).catch(() => null),
    getPublicSettings().catch(() => null),
  ]);
  const initialTags = tags?.success && Array.isArray(tags.data) ? tags.data : undefined;
  const initialSettings = settings?.success && settings.data
    ? { enable_search: settings.data.enable_search, search_enabled: settings.data.search_enabled }
    : undefined;

  return <BlogListClient key={JSON.stringify(query)} initialList={list} initialQuery={query} initialTags={initialTags} initialSettings={initialSettings} />;
}
