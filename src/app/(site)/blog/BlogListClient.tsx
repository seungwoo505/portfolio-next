"use client";
import { formatRange, pageCopy, readLimit } from '@/lib/site-content';
import { displayOptions } from '@/lib/display-options';
import { summaryText } from '@/lib/content-summary';
import Link from "next/link";
import ContentTitle from "@/components/site/ContentTitle";
import { useState, useEffect, useMemo, useCallback, useRef } from "react";
import { contentText, compareCards, isViewCount, postDate, textMatcher, type PostSummary } from "@/lib/content-summary";
import { listSize, searchEnabled } from "@/lib/public-settings";
import { api, blogApi } from "@/lib/public-api";
import { getReadingTimeMinutes } from "@/lib/blog-reading-time";
import type { BlogPost, BlogTag, SiteSettings } from "@/types";
import ScrollProgress from "@/components/ScrollProgress";
import { AnimatedList } from '@/components/site/AnimatedList';
import ResponsiveListFilters, { EmptyList, ListResultsStatus } from '@/components/site/ResponsiveListFilters';
import Pagination from "@/components/Pagination";
import { scrollToPageStart } from '@/lib/page-scroll';
import { useCardPage } from '@/lib/use-card-page';
import { completePublicList, listPageHref, needsCompleteList, type ListQuery, type ListSeed } from '@/lib/public-content-list';
import { listDetailLink, listenForListHistory, pushListPage, replaceListQuery, restoredListQuery, restoreDetailFocus } from '@/lib/public-list-history';
import { BLOG_DEFAULT_SORT, POST_SORT_LABELS } from './list-sort';

const RESULTS_ID = 'blog-list-results';

interface BlogListProps {
  featured?: { title: string; slug: string }[];
  initialList?: ListSeed<PostSummary> | null;
  initialQuery?: ListQuery;
  initialTags?: BlogTag[];
  initialSettings?: SiteSettings;
}

export default function BlogListClient({ featured = [], initialList, initialQuery, initialTags, initialSettings }: BlogListProps) {
  const [tagOptions, setTagOptions] = useState<BlogTag[]>(initialTags ?? []);
  const [loadingList, setLoading] = useState(initialList === undefined);
  const [listError, setError] = useState<'listConnection' | 'listFetchFailure' | null>(initialList === null ? 'listConnection' : null);
  const [remaining, setRemaining] = useState(Boolean(initialList?.remaining.length));
  const [remainingError, setRemainingError] = useState(false);
  const [settings, setSettings] = useState<SiteSettings>(initialSettings ?? {});
  const copy = pageCopy(settings);
  const tagLimit = readLimit('blog_tag_limit', settings.blog_tag_limit);
  const display = displayOptions(settings.display_options);
  const defaultSort = display.blogSort;
  const hasSearch = searchEnabled(settings);
  const pageSize = listSize(settings.posts_per_page);
  const [startQuery] = useState(() => restoredListQuery('/blog', POST_SORT_LABELS, defaultSort) ?? initialQuery);
  const [searchInput, setSearchQuery] = useState(startQuery?.search ?? '');
  const searchQuery = hasSearch ? searchInput : '';
  const [selectedTags, setSelectedTags] = useState<string[]>(startQuery?.filters ?? []);
  const [selectedSort, setSortOrder] = useState(startQuery?.sort as keyof typeof POST_SORT_LABELS | undefined);
  const sortOrder = selectedSort ?? defaultSort;
  const sortLabels = { published_at: copy.sortPublished, created_at: copy.sortCreated,
    title: copy.sortTitle, view_count: copy.sortViews };
  const sortLabel = sortLabels[sortOrder];
  const [requestedPage, setCurrentPage] = useState(startQuery?.page ?? 1);
  const resultsHeading = useRef<HTMLHeadingElement>(null);
  const movedPage = useRef(false);

  const [rawPosts, setRawPosts] = useState<PostSummary[]>(initialList?.items ?? []);
  const query = { page: requestedPage, search: searchQuery, sort: sortOrder, filters: selectedTags };
  const remote = useCardPage('/public/posts', initialList, initialQuery, query, pageSize);
  const needsFullList = needsCompleteList(query, BLOG_DEFAULT_SORT);
  const [bodies, setBodies] = useState<Map<string, string> | null>(null);
  const [bodyError, setBodyError] = useState(false);
  const sameQuery = searchQuery.trim() === (initialQuery?.search ?? '').trim();
  const needsBodies = !remote && Boolean(searchQuery.trim()) && !sameQuery && !bodies && rawPosts.some(post => post.deferredBody);
  const loading = remote?.loading || (needsBodies && !bodyError && !remainingError) || loadingList || (remaining && needsFullList && !remainingError);
  const error = remote?.error ? copy.listFetchFailure : listError ? copy[listError]
    : needsBodies && bodyError ? copy.listBodyFailure : needsFullList && remainingError ? copy.listMoreFailure : null;
  const getPageHref = (page: number) => listPageHref('/blog', { ...query, page }, defaultSort, RESULTS_ID);
  const visiblePosts = remote?.items ?? rawPosts;
  const allPosts = useMemo<(BlogPost & Pick<PostSummary, 'deferredBody' | 'bodyMatched'>)[]>(() => visiblePosts.map(post => ({
    ...post,
    tags: post.tag_details ?? post.tags?.map(tag => typeof tag === 'string'
      ? tagOptions.find(option => option.name === tag) || { id: tag, name: tag, slug: tag }
      : tag),
  })), [visiblePosts, tagOptions]);

  const globalTags = remote?.facets?.tags;
  const tags = useMemo(() => {
    if (globalTags) return [...globalTags].sort((a, b) =>
      (b.post_count ?? 0) - (a.post_count ?? 0) || a.name.localeCompare(b.name, 'ko')
    );
    const bySlug = new Map<string, BlogTag>();
    for (const post of allPosts) {
      for (const tag of post.tags ?? []) {
        const count = bySlug.get(tag.slug)?.post_count ?? 0;
        bySlug.set(tag.slug, { ...tag, post_count: count + 1 });
      }
    }
    return [...bySlug.values()].sort((a, b) =>
      (b.post_count ?? 0) - (a.post_count ?? 0) || a.name.localeCompare(b.name, 'ko')
    );
  }, [allPosts, globalTags]);

  // 프론트엔드에서 검색, 필터, 정렬, 페이지네이션 처리
  const filteredPosts = useMemo(() => {
    if (remote) return allPosts;
    let filtered = [...allPosts];

    // 검색어 필터링 (대소문자 구분 없음, 초성 검색 포함)
    if (searchQuery.trim()) {
      const matches = textMatcher(searchQuery);
      filtered = filtered.filter(post =>
        matches(post.title) || matches(post.excerpt) || matches(post.meta_description) || matches(post.meta_keywords) ||
        (sameQuery && post.bodyMatched) || matches(bodies?.get(post.id) ?? contentText(post))
      );
    }

    // 태그 필터링
    if (selectedTags.length > 0) {
      filtered = filtered.filter(post => {
        const postTagSlugs = post.tags?.map(tag => typeof tag === 'string' ? tag : tag.slug) || [];
        return selectedTags.some(selectedSlug => postTagSlugs.includes(selectedSlug));
      });
    }

    return filtered.sort(compareCards(sortOrder));
  }, [allPosts, searchQuery, selectedTags, sortOrder, bodies, sameQuery, remote]);

  const resultCount = remote?.total ?? (remaining && !needsFullList ? initialList?.total ?? filteredPosts.length : filteredPosts.length);
  const totalPages = Math.max(1, Math.ceil(resultCount / pageSize));
  const currentPage = Math.min(requestedPage, totalPages);
  const paginatedPosts = useMemo(() => {
    const startIndex = remote ? 0 : (currentPage - 1) * pageSize;
    const endIndex = startIndex + pageSize;
    return filteredPosts.slice(startIndex, endIndex);
  }, [filteredPosts, currentPage, pageSize, remote]);

  const activeHref = getPageHref(loading || error ? requestedPage : currentPage);
  useEffect(() => replaceListQuery(activeHref), [activeHref]);
  useEffect(() => {
    if (!loading && !error) return restoreDetailFocus();
  }, [loading, error]);

  // 첫 응답에는 미리보기와 현재 검색의 일치 여부만 담는다. 새 검색어부터 본문을 재사용한다.
  useEffect(() => {
    if (!needsBodies || remaining || bodyError) return;
    let active = true;
    const request = initialList?.facets
      ? blogApi.getPosts({ view: 'list', projection: 'body', page: 1, limit: 50, sort: 'published_at', order: 'desc' })
      : blogApi.getAllPosts({ view: 'list', sort: 'published_at', order: 'desc' });
    request.then(response => {
      if (!active) return;
      if (!response.success || !response.data) throw new Error();
      setBodies(new Map(response.data.map(post => [post.id, contentText(post)])));
    }).catch(() => { if (active) setBodyError(true); });
    return () => { active = false; };
  }, [needsBodies, remaining, bodyError, initialList]);

  useEffect(() => {
    if (initialSettings) return;
    const fetchSettings = async () => {
      try {
        const response = await api.get<SiteSettings>('/settings');
        setSettings(response.data ?? {});
      } catch {
      }
    };
    fetchSettings();
  }, [initialSettings]);
  useEffect(() => {
    let active = true;
    if (initialList?.remaining.length) {
      completePublicList<PostSummary>(initialList, params => blogApi.getPosts({ ...params, view: 'list', sort: BLOG_DEFAULT_SORT, order: 'desc' })).then(result => {
        if (!active) return;
        setRawPosts(result.items);
        setRemaining(false);
      }).catch(() => { if (active) setRemainingError(true); });
    }
    const fetchData = async () => {
      try {
        setLoading(true);
        const postsResponse = await blogApi.getAllPosts({ view: 'list', sort: 'published_at', order: 'desc' });
        if (!active) return;
        if (postsResponse.success && postsResponse.data) {
          setRawPosts(postsResponse.data as PostSummary[]);
          setError(null);
        } else {
          setError('listFetchFailure');
        }
      } catch {
        if (active) setError('listConnection');
      } finally {
        if (active) setLoading(false);
      }
    };
    const fetchTags = async () => {
      try {
        const response = await blogApi.getTags();
        if (active && response.success && response.data) setTagOptions(response.data);
      } catch { /* 태그를 불러오지 못해도 글과 검색은 사용할 수 있다. */ }
    };
    if (initialList === undefined) fetchData();
    if (!initialTags) fetchTags();
    return () => { active = false; };
  }, [initialList, initialTags]);

  useEffect(() => {
    if (!movedPage.current) return;
    movedPage.current = false;
    scrollToPageStart();
    resultsHeading.current?.focus({ preventScroll: true });
  }, [currentPage]);

  useEffect(() => listenForListHistory('/blog', POST_SORT_LABELS, defaultSort, restored => {
    setSearchQuery(restored.search);
    setSelectedTags(restored.filters);
    setSortOrder(restored.sort as keyof typeof POST_SORT_LABELS);
    setCurrentPage(restored.page);
  }), [defaultSort]);

  const handlePageChange = (page: number, label: string) => {
    if (page === currentPage) return;
    pushListPage(getPageHref(currentPage), getPageHref(page), label);
    movedPage.current = true;
    setCurrentPage(page);
  };
  const handleSearch = useCallback((query: string) => {
    setSearchQuery(query);
    setCurrentPage(1);
  }, []);
  const handleTagToggle = useCallback((tagSlug: string) => {
    setSelectedTags(prev => prev.includes(tagSlug) ? prev.filter(slug => slug !== tagSlug) : [...prev, tagSlug]);
    setCurrentPage(1);
  }, []);
  const clearAllTags = useCallback(() => {
    setSelectedTags([]);
    setCurrentPage(1);
  }, []);
  return (
    <>
      <ScrollProgress />
      <div className="site-container site-section">
        <header className="content-list-header">
          <h1>{copy.blogTitle}</h1>
          {copy.blogIntro && <p className="whitespace-pre-line">{copy.blogIntro}</p>}
        </header>
        {featured.length > 0 && !searchQuery && !selectedTags.length && currentPage === 1 && (
          <section className="mb-8 rounded-2xl border border-zinc-200 p-5 dark:border-zinc-800" aria-labelledby="featured-posts">
            <h2 id="featured-posts" className="mb-3 text-sm font-semibold muted-text">{copy.blogFeatured}</h2>
            <ul className="space-y-2">{featured.map(({ title, slug }) => (
              <li key={slug}><Link prefetch={false} href={'/blog/' + encodeURIComponent(slug)} className="text-link">{title}</Link></li>
            ))}</ul>
          </section>
        )}
        <section aria-label={copy.blogFilters} className="mb-6 border-y border-zinc-200 py-4 sm:mb-8 sm:py-5 dark:border-zinc-800">
          <form action={`/blog#${RESULTS_ID}`} method="get" onSubmit={event => { if (!remaining && !error) event.preventDefault(); }}>
          <button type="submit" hidden />
          {selectedTags.map(tag => <input key={tag} type="hidden" name="filter" value={tag} />)}
          <ResponsiveListFilters copy={copy} id="blog-list-filters" hasSearch={hasSearch} sortLabel={sortLabel}
            selectedFilters={selectedTags.map(slug => tags.find(tag => tag.slug === slug)?.name)}>
            <div className="field-with-hint">
            {hasSearch && (
              <label className="block w-full">
                <span className="sr-only">{copy.blogSearchLabel}</span>
                <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                  <circle cx="10.5" cy="10.5" r="7.5" /><path d="m16 16 5 5" />
                </svg>
                <input type="search" name="q" value={searchQuery} onChange={e => handleSearch(e.target.value)}
                  placeholder={copy.blogSearch} className="field-input w-full" />
              </label>
            )}
            {hasSearch && <span className="field-hint" aria-hidden="true">{copy.blogSearch}</span>}
            </div>
            <label className="block md:w-40"><span className="sr-only">{copy.listSort}</span><select name="sort" value={sortOrder} onChange={e => { setSortOrder(e.target.value as typeof sortOrder); setCurrentPage(1); }} aria-label={copy.blogSortLabel} className="field-input w-full">{Object.entries(sortLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>
          <div role="group" aria-label={copy.blogTagsLabel}>
            <button type="submit" name="reset" value="1" onClick={event => { event?.preventDefault(); clearAllTags(); }} data-all-posts="true" aria-pressed={selectedTags.length === 0} className="filter-chip">{copy.blogAll}</button>
            {tags.map(tag => <button type="submit" name="toggle" value={tag.slug} key={tag.id} onClick={event => { event?.preventDefault(); handleTagToggle(tag.slug); }} data-blog-tag="true" aria-pressed={selectedTags.includes(tag.slug)} className="filter-chip">{tag.name}{!remaining && tag.post_count ? ` (${tag.post_count})` : ''}</button>)}
          </div>
          </ResponsiveListFilters>
          <button type="submit" className="list-filter-native-submit filter-chip mt-4">{copy.listApply}</button>
          </form>
        </section>
        <ListResultsStatus pageUnit={copy.pageUnit} ready={!loading && !error} itemLabel={copy.blogItem} unit={copy.blogUnit} count={resultCount} sortLabel={sortLabel} searchQuery={searchQuery} selectedFilters={selectedTags} page={currentPage} />
        <section aria-label={copy.blogListLabel} aria-busy={loading}>
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3"><h2 id={RESULTS_ID} ref={resultsHeading} tabIndex={-1} className="text-lg font-semibold">{copy.blogItem} <span className="muted-text ml-1 text-sm font-normal">{loading ? copy.listLoading : `${resultCount}${copy.blogUnit}`}</span></h2>{selectedTags.length > 0 && <p className="muted-text text-sm">{copy.tagSelection}</p>}</div>
          {loading ? <div className="divide-y divide-zinc-200 dark:divide-zinc-800"><span className="sr-only">{copy.blogLoading}</span>{[0, 1, 2].map(index => <div key={index} className="space-y-4 py-9 motion-safe:animate-pulse"><div className="h-3 w-24 rounded bg-zinc-100 dark:bg-zinc-800" /><div className="h-6 w-2/3 rounded bg-zinc-100 dark:bg-zinc-800" /><div className="h-4 w-4/5 rounded bg-zinc-100 dark:bg-zinc-800" /></div>)}</div> : error ? <div className="surface-card p-8 sm:p-12" role="alert"><h3 className="text-xl font-semibold">{copy.blogListFailure}</h3><p className="muted-text mt-3">{error} {copy.listRetryHint}</p><a href={getPageHref(requestedPage).split('#')[0]} className="action-secondary mt-6">{copy.retryAction}</a></div> : paginatedPosts.length > 0 ? (
            <AnimatedList items={paginatedPosts.map(post => post.id)} className="divide-y divide-zinc-200 dark:divide-zinc-800">
              {paginatedPosts.map(post => {
                const href = `/blog/${encodeURIComponent(post.slug)}`;
                const date = display.showDate && postDate(post);
                const readingTime = display.showReadingTime && getReadingTimeMinutes(post);
                const stats = [
                  readingTime && `${readingTime}${copy.readingSuffix}`,
                  display.showViews && isViewCount(post.view_count) && `${copy.viewsLabel} ${post.view_count}`,
                ].filter(Boolean).join(' · ');
                return (
                  <article data-reveal data-layout-id={post.id} key={post.id} className={'group grid min-w-0 gap-2 py-6 sm:py-8' + (date ? ' sm:grid-cols-[146px_minmax(0,1fr)] sm:gap-8 lg:grid-cols-[170px_minmax(0,1fr)]' : '')}>
                    {date && <div className="muted-text text-sm sm:pt-1"><time dateTime={date}>{new Date(date).toLocaleDateString('ko-KR', { year: 'numeric', month: 'long', day: 'numeric', timeZone: 'Asia/Seoul' })}</time><div className="mt-2 hidden h-5 border-l border-zinc-200 sm:block dark:border-zinc-800" /></div>}
                    <div className="min-w-0 max-w-[720px]">
                      <h3 className="text-balance text-xl font-semibold tracking-tight sm:text-2xl">
                        <Link {...listDetailLink(href, 'title')} className="transition-colors hover:text-teal-700 dark:hover:text-teal-400">
                          <ContentTitle>{post.title}</ContentTitle>
                        </Link>
                      </h3>
                      <p className="muted-text mt-3 line-clamp-3 text-sm leading-7">{post.excerpt || post.meta_description || summaryText(contentText(post), display.blogLength)}</p>
                      {tagLimit > 0 && post.tags && post.tags.length > 0 && <div className="mt-4 flex flex-wrap gap-2">{post.tags.slice(0, tagLimit).map(tag => <span key={`${post.id}-${tag.id}`} className="tag">{tag.name}</span>)}</div>}
                      <div className="mt-2 flex flex-wrap items-center justify-between gap-3"><Link {...listDetailLink(href, 'action')} aria-label={`${copy.readPost}: ${post.title}`} className="inline-flex min-h-11 items-center gap-1 text-sm font-semibold text-teal-700 hover:underline dark:text-teal-400">{copy.readPost} <span aria-hidden="true">→</span></Link>{stats && <span className="muted-text text-xs">{stats}</span>}</div>
                    </div>
                  </article>
                );
              })}
            </AnimatedList>
          ) : <EmptyList copy={copy} href="/blog" filtered={Boolean(searchQuery.trim() || selectedTags.length)} hasSearch={hasSearch} />}
          {!loading && !error && totalPages > 1 && <div className="mt-10 border-t border-zinc-200 pt-10 dark:border-zinc-800"><Pagination navigationLabel={copy.pageNavigation} pageUnit={copy.pageUnit} previousLabel={copy.listPrev} nextLabel={copy.listNext} currentPage={currentPage} totalPages={totalPages} getPageHref={getPageHref} onPageChange={remaining ? undefined : handlePageChange} /><p className="muted-text mt-4 text-center text-sm">{formatRange(copy.blogRange, resultCount, currentPage, pageSize)}</p></div>}
        </section>
      </div>
    </>
  );
}
