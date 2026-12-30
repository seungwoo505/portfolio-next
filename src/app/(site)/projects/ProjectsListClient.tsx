"use client";
import { displayOptions } from '@/lib/display-options';
import { keepCountsTogether } from '@/lib/article-contents';
import { summaryText } from '@/lib/content-summary';
import Link from "next/link";

import ContentTitle from "@/components/site/ContentTitle";
import { useState, useEffect, useMemo, useCallback, useRef } from "react";
import { isProjectFlagEnabled, projectLinks, projectTechnologyNames } from '@/utils/project-state';
import { contentDate, compareCards, isViewCount, projectSearchFields, projectSummary, textMatcher, type ProjectSummary } from "@/lib/content-summary";
import { formatRange, visibleCopy, resolveTechnologyFilters } from "@/lib/site-content";
import { listSize, profileGithub, searchEnabled } from "@/lib/public-settings";
import ScrollProgress from "@/components/ScrollProgress";
import { projectPreview } from "@/lib/project-preview";
import ProjectCoverImage from "@/components/ProjectCoverImage";
import ProjectPoster from "@/components/site/ProjectPoster";
import { projectApi, api } from "@/lib/public-api";
import type { SiteSettings } from "@/types";
import { AnimatedList } from '@/components/site/AnimatedList';
import ResponsiveListFilters, { EmptyList, ListResultsStatus } from '@/components/site/ResponsiveListFilters';
import Pagination from "@/components/Pagination";
import { scrollToPageStart } from '@/lib/page-scroll';
import { useCardPage } from '@/lib/use-card-page';
import { completePublicList, listPageHref, needsCompleteList, type ListQuery, type ListSeed } from '@/lib/public-content-list';
import { listDetailLink, listenForListHistory, pushListPage, replaceListQuery, restoredListQuery, restoreDetailFocus } from '@/lib/public-list-history';
import { PROJECT_DEFAULT_SORT, PROJECT_SORT_LABELS } from './list-sort';

const RESULTS_ID = 'project-list-results';

interface ProjectsListProps {
  initialList?: ListSeed<ProjectSummary> | null;
  initialQuery?: ListQuery;
  initialGithubUrl?: string;
  initialSettings?: SiteSettings;
}

export default function ProjectsListClient({ initialList, initialQuery, initialGithubUrl, initialSettings }: ProjectsListProps) {
  const [loadingList, setLoading] = useState(initialList === undefined);
  const [listError, setError] = useState<'listConnection' | 'listFetchFailure' | null>(initialList === null ? 'listConnection' : null);
  const [remaining, setRemaining] = useState(Boolean(initialList?.remaining.length));
  const [remainingError, setRemainingError] = useState(false);
  const [settings, setSettings] = useState<SiteSettings>(initialSettings ?? {});
  const copy = visibleCopy(settings);
  const display = displayOptions(settings.display_options);
  const defaultSort = display.projectSort;
  const hasSearch = searchEnabled(settings);
  const pageSize = listSize(settings.projects_per_page);
  const [startQuery] = useState(() => restoredListQuery('/projects', PROJECT_SORT_LABELS, defaultSort) ?? initialQuery);
  const [searchInput, setSearchQuery] = useState(startQuery?.search ?? '');
  const searchQuery = hasSearch ? searchInput : '';
  const [selectedTechs, setSelectedTechs] = useState<string[]>(() => resolveTechnologyFilters(startQuery?.filters ?? [], settings.technology_aliases));
  const [selectedSort, setSortOrder] = useState(startQuery?.sort as keyof typeof PROJECT_SORT_LABELS | undefined);
  const sortOrder = selectedSort ?? defaultSort;
  const sortLabels = { created_at: copy.sortRegistered, title: copy.sortTitle,
    view_count: copy.sortViews, display_order: copy.sortOrder };
  const sortLabel = sortLabels[sortOrder];
  const githubUrl = profileGithub(initialGithubUrl);
  const [requestedPage, setCurrentPage] = useState(startQuery?.page ?? 1);
  const resultsHeading = useRef<HTMLHeadingElement>(null);
  const movedPage = useRef(false);

  const [allProjects, setAllProjects] = useState<ProjectSummary[]>(initialList?.items ?? []);
  const query = { page: requestedPage, search: searchQuery, sort: sortOrder, filters: selectedTechs };
  const remote = useCardPage('/public/projects', initialList, initialQuery, query, pageSize);
  const needsFullList = needsCompleteList(query, PROJECT_DEFAULT_SORT);
  const [bodies, setBodies] = useState<Map<string, ReturnType<typeof projectSearchFields>> | null>(null);
  const [bodyError, setBodyError] = useState(false);
  const sameQuery = searchQuery.trim() === (initialQuery?.search ?? '').trim();
  const needsBodies = !remote && Boolean(searchQuery.trim()) && !sameQuery && !bodies && allProjects.some(item => item.deferredBody);
  const loading = remote?.loading || (needsBodies && !bodyError && !remainingError) || loadingList || (remaining && needsFullList && !remainingError);
  const error = remote?.error ? copy.listFetchFailure : listError ? copy[listError]
    : needsBodies && bodyError ? copy.listBodyFailure : needsFullList && remainingError ? copy.listMoreFailure : null;
  const getPageHref = (page: number) => listPageHref('/projects', { ...query, page }, defaultSort, RESULTS_ID);

  const technologies = remote?.facets?.technologies;
  const filterOptions = useMemo(() => {
    const names = new Set([...(technologies ?? allProjects.flatMap(projectTechnologyNames)), ...selectedTechs]);
    return [...names].sort((left, right) => left.localeCompare(right, 'ko'));
  }, [allProjects, selectedTechs, technologies]);
  const filteredProjects = useMemo(() => {
    if (remote) return remote.items;
    let filtered = [...allProjects];

    // 검색어 필터링 (대소문자 구분 없음, 초성 검색 포함)
    if (searchQuery.trim()) {
      const matches = textMatcher(searchQuery);
      filtered = filtered.filter(project =>
        matches(project.title) || matches(project.description) || matches(project.excerpt) ||
        matches(project.short_description) || matches(project.technologies) ||
        projectTechnologyNames(project).some(matches) ||
        (sameQuery && project.bodyMatched) || bodies?.get(project.id)?.some(matches)
      );
    }

    // 기술 스택 필터링
    if (selectedTechs.length > 0) {
      filtered = filtered.filter(project => {
        const allTechs = projectTechnologyNames(project);
        return selectedTechs.some(tech => allTechs.includes(tech));
      });
    }

    return filtered.sort(compareCards(sortOrder));
  }, [allProjects, searchQuery, selectedTechs, sortOrder, bodies, sameQuery, remote]);

  const resultCount = remote?.total ?? (remaining && !needsFullList ? initialList?.total ?? filteredProjects.length : filteredProjects.length);
  const totalPages = Math.max(1, Math.ceil(resultCount / pageSize));
  const currentPage = Math.min(requestedPage, totalPages);
  const paginatedProjects = useMemo(() => {
    const startIndex = remote ? 0 : (currentPage - 1) * pageSize;
    const endIndex = startIndex + pageSize;
    return filteredProjects.slice(startIndex, endIndex);
  }, [filteredProjects, currentPage, pageSize, remote]);

  const activeHref = getPageHref(loading || error ? requestedPage : currentPage);
  useEffect(() => replaceListQuery(activeHref), [activeHref]);
  useEffect(() => {
    if (!loading && !error) return restoreDetailFocus();
  }, [loading, error]);

  const handleSearch = useCallback((query: string) => {
    setSearchQuery(query);
    setCurrentPage(1);
  }, []);
  const handleTechFilter = useCallback((tech: string) => {
    setSelectedTechs(prev => prev.includes(tech) ? prev.filter(t => t !== tech) : [...prev, tech]);
    setCurrentPage(1);
  }, []);
  useEffect(() => {
    if (!needsBodies || remaining || bodyError) return;
    let active = true;
    const request = initialList?.facets
      ? projectApi.getProjects({ view: 'search', projection: 'body', page: 1, limit: 50, sort: PROJECT_DEFAULT_SORT, order: 'desc' })
      : projectApi.getAllProjects({ view: 'search', sort: PROJECT_DEFAULT_SORT, order: 'desc' });
    request.then(response => {
      if (!active) return;
      if (!response.success || !response.data) throw new Error();
      setBodies(new Map(response.data.map(project => [project.id, projectSearchFields(project)])));
    }).catch(() => { if (active) setBodyError(true); });
    return () => { active = false; };
  }, [needsBodies, remaining, bodyError, initialList]);
  useEffect(() => {
    if (initialList === null) return;
    let active = true;
    if (initialList) {
      if (!initialList.remaining.length) return;
      completePublicList(initialList, params => projectApi.getProjects({ ...params, view: 'list', status: 'published', sort: PROJECT_DEFAULT_SORT, order: 'desc' })).then(result => {
        if (!active) return;
        setAllProjects(result.items.map(project => projectSummary(project, undefined, display.projectLength)));
        setRemaining(false);
      }).catch(() => { if (active) setRemainingError(true); });
      return () => { active = false; };
    }
    const fetchData = async () => {
      try {
        setLoading(true);
        const projectsResponse = await projectApi.getAllProjects({
          view: 'list',
          status: 'published',
          sort: 'created_at',
          order: 'desc'
        });
        if (!active) return;
        if (projectsResponse.success && projectsResponse.data) {
          setAllProjects(projectsResponse.data.map(project => projectSummary(project, undefined, display.projectLength)));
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
    fetchData();
    return () => { active = false; };
  }, [initialList, display.projectLength]);

  // 부가 설정이 느려도 프로젝트 목록은 먼저 표시한다.
  useEffect(() => {
    if (initialSettings || initialGithubUrl) return;
    let active = true;
    const fetchSettings = async () => {
      try {
        const response = await api.get<SiteSettings>('/settings');
        if (active && response.success && response.data) setSettings(response.data);
      } catch { /* 설정을 읽지 못해도 목록은 그대로 표시한다. */ }
    };
    fetchSettings();
    return () => { active = false; };
  }, [initialSettings, initialGithubUrl]);

  useEffect(() => {
    if (!movedPage.current) return;
    movedPage.current = false;
    scrollToPageStart();
    resultsHeading.current?.focus({ preventScroll: true });
  }, [currentPage]);

  useEffect(() => listenForListHistory('/projects', PROJECT_SORT_LABELS, defaultSort, restored => {
    setSearchQuery(restored.search);
    setSelectedTechs(resolveTechnologyFilters(restored.filters, settings.technology_aliases));
    setSortOrder(restored.sort as keyof typeof PROJECT_SORT_LABELS);
    setCurrentPage(restored.page);
  }), [defaultSort, settings.technology_aliases]);

  const handlePageChange = (page: number, label: string) => {
    if (page === currentPage) return;
    pushListPage(getPageHref(currentPage), getPageHref(page), label);
    movedPage.current = true;
    setCurrentPage(page);
  };
  return (
    <>
      <ScrollProgress />
      <div className="site-container site-section">
        <header className="content-list-header">
          <h1>{copy.projectsTitle}</h1>
          {copy.projectsIntro && <p className="whitespace-pre-line">{copy.projectsIntro}</p>}
        </header>
        <section aria-label={copy.projectsFilters} className="mb-6 border-y border-zinc-200 py-4 sm:mb-8 sm:py-5 dark:border-zinc-800">
          <form action={`/projects#${RESULTS_ID}`} method="get" onSubmit={event => { if (!remaining && !error) event.preventDefault(); }}>
          <button type="submit" hidden />
          {selectedTechs.map(tech => <input key={tech} type="hidden" name="filter" value={tech} />)}
          <ResponsiveListFilters copy={copy} id="project-list-filters" hasSearch={hasSearch} selectedFilters={selectedTechs} sortLabel={sortLabel}>
            <div className="field-with-hint">
            {hasSearch && (
              <label className="block w-full">
                <span className="sr-only">{copy.projectsSearchLabel}</span>
                <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                  <circle cx="10.5" cy="10.5" r="7.5" /><path d="m16 16 5 5" />
                </svg>
                <input type="search" name="q" value={searchQuery} onChange={e => handleSearch(e.target.value)}
                  placeholder={copy.projectsSearch} className="field-input w-full" />
              </label>
            )}
            {hasSearch && <span className="field-hint" aria-hidden="true">{copy.projectsSearch}</span>}
            </div>
            <label className="block md:w-40">
              <span className="sr-only">{copy.listSort}</span>
              <select name="sort" value={sortOrder} onChange={e => { setSortOrder(e.target.value as typeof sortOrder); setCurrentPage(1); }} className="field-input w-full" aria-label={copy.projectsSortLabel}>
                {Object.entries(sortLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
              </select>
            </label>
          <div role="group" aria-label={copy.projectsTechLabel}>
            <button type="submit" name="reset" value="1" data-all-projects="true" aria-pressed={selectedTechs.length === 0} onClick={event => { event?.preventDefault(); setSelectedTechs([]); setCurrentPage(1); }} className="filter-chip">{copy.projectsAll}</button>
            {filterOptions.map(tech => <button type="submit" name="toggle" value={tech} key={tech} aria-pressed={selectedTechs.includes(tech)} onClick={event => { event?.preventDefault(); handleTechFilter(tech); }} className="filter-chip">{tech}</button>)}
          </div>
          </ResponsiveListFilters>
          <button type="submit" className="list-filter-native-submit filter-chip mt-4">{copy.listApply}</button>
          </form>
        </section>

        <ListResultsStatus pageUnit={copy.pageUnit} ready={!loading && !error} itemLabel={copy.projectsItem} unit={copy.projectsUnit} count={resultCount} sortLabel={sortLabel} searchQuery={searchQuery} selectedFilters={selectedTechs} page={currentPage} />
        <section aria-label={copy.projectsListLabel} aria-busy={loading}>
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <h2 id={RESULTS_ID} ref={resultsHeading} tabIndex={-1} className="text-lg font-semibold">{copy.projectsItem} <span className="muted-text ml-1 text-sm font-normal">{loading ? copy.listLoading : `${resultCount}${copy.projectsUnit}`}</span></h2>
            {selectedTechs.length > 0 && <p className="muted-text text-sm">{copy.techSelection}</p>}
          </div>
          {loading ? (
            <div className="grid gap-8 md:grid-cols-2">
              <span className="sr-only">{copy.projectsLoading}</span>
              {[0, 1].map(index => <div key={index} className="surface-card overflow-hidden motion-safe:animate-pulse">
                <div className="space-y-4 p-5 sm:p-6">
                  <div className="h-6 w-2/3 rounded bg-zinc-100 dark:bg-zinc-800" />
                  <div className="h-4 rounded bg-zinc-100 dark:bg-zinc-800" />
                  <div className="h-4 w-3/4 rounded bg-zinc-100 dark:bg-zinc-800" />
                </div>
                <div className="aspect-[16/10] bg-zinc-100 dark:bg-zinc-800" />
              </div>)}
            </div>
          ) : error ? (
            <div className="surface-card p-8 sm:p-12" role="alert"><h3 className="text-xl font-semibold">{copy.projectListFailure}</h3><p className="muted-text mt-3">{error} {copy.listRetryHint}</p><a href={getPageHref(requestedPage).split('#')[0]} className="action-secondary mt-6">{copy.retryAction}</a></div>
          ) : filteredProjects.length === 0 ? (
            <EmptyList copy={copy} href="/projects" filtered={Boolean(searchQuery.trim() || selectedTechs.length)} hasSearch={hasSearch} />
          ) : (
            <AnimatedList items={paginatedProjects.map(project => project.id)} className="grid gap-8 md:grid-cols-2">
              {paginatedProjects.map((project, index) => {
                const techList = projectTechnologyNames(project);
                const summary = project.excerpt?.trim() || project.description?.trim() || summaryText(project.content_text || '', display.projectLength);
                const { projectUrl, githubUrl } = projectLinks(project);
                const date = display.showDate && contentDate(project.created_at);
                const featured = isProjectFlagEnabled(project.is_featured ?? project.featured);
                const href = `/projects/${encodeURIComponent(project.slug)}`;
                const original = project.featured_image?.trim() || project.image_url?.trim() || '';
                return (
                  <article data-reveal data-layout-id={project.id} data-project-card={project.slug} key={project.id}
                    className="project-card surface-card group flex min-w-0 flex-col overflow-hidden md:row-span-3 md:grid md:grid-rows-subgrid md:gap-y-0">
                    <div className="min-w-0 p-5 sm:p-6">
                      <h3 className="text-balance text-xl font-semibold tracking-tight sm:text-2xl">
                        <Link data-project-link={project.slug} {...listDetailLink(href, 'title')} className="transition-colors hover:text-teal-700 dark:hover:text-teal-400">
                          <ContentTitle>{project.title}</ContentTitle>
                        </Link>
                      </h3>
                      <p className="muted-text mt-3 line-clamp-3 text-balance text-sm leading-7">{keepCountsTogether(summary)}</p>
                    </div>
                    <Link data-project-link={project.slug} {...listDetailLink(href, 'cover')} aria-label={`${project.title} ${copy.projectsCoverAction}`} className="block overflow-hidden border-y border-zinc-200 dark:border-zinc-800">
                      <ProjectCoverImage transitionKey={project.slug} src={projectPreview(project.thumbnail_image, original)} alt=""
                        className="project-cover aspect-[16/10] w-full" fitPortrait
                        sizes="(min-width: 1440px) 600px, (min-width: 1024px) calc(43vw - 1rem), (min-width: 768px) calc(45vw - 1rem), 88vw"
                        priority={index === 0} fallback={<ProjectPoster slug={project.slug} />} />
                    </Link>
                    <div className="flex min-w-0 flex-1 flex-col p-5 sm:p-6">
                      {(date || featured) && <div className="muted-text flex items-center justify-between gap-3 text-xs">
                        {date && <span>{copy.registeredLabel} <time dateTime={date}>{new Date(date).toLocaleDateString('ko-KR', { timeZone: 'Asia/Seoul' })}</time></span>}
                        {featured && copy.projectFeatured && <span className="font-medium text-teal-700 dark:text-teal-400">{copy.projectFeatured}</span>}
                      </div>}
                      {techList.length > 0 && <div className="mt-5 flex flex-wrap gap-2">{techList.map((tech, techIndex) => <span key={`${tech}-${techIndex}`} className="tag">{tech}</span>)}</div>}
                      <div className="flex-1 min-h-5" /><div className="flex flex-wrap items-center justify-between gap-3 border-t border-zinc-200 pt-2 text-sm dark:border-zinc-800">
                        <Link data-project-link={project.slug} {...listDetailLink(href, 'action')} aria-label={`${copy.projectAction}: ${project.title}`} className="inline-flex min-h-11 items-center gap-1 font-semibold text-teal-700 hover:underline dark:text-teal-400">{copy.projectAction} <span aria-hidden="true">→</span></Link>
                        {display.showViews && isViewCount(project.view_count) && <span className="muted-text text-xs">{copy.viewsLabel} {project.view_count}</span>}
                      </div>
                      {(projectUrl || githubUrl) && <div className="mt-4 flex flex-wrap gap-x-5 gap-y-2 text-sm">
                        {projectUrl && <a href={projectUrl} target="_blank" rel="noopener noreferrer" aria-label={`${copy.projectLink}: ${project.title}`} className="muted-text hover:text-teal-700 dark:hover:text-teal-400">{copy.projectLink} ↗</a>}
                        {githubUrl && <a href={githubUrl} target="_blank" rel="noopener noreferrer" aria-label={`${copy.projectSource}: ${project.title}`} className="muted-text hover:text-teal-700 dark:hover:text-teal-400">{copy.projectSource} ↗</a>}
                      </div>}
                    </div>
                  </article>
                );
              })}
            </AnimatedList>
          )}
          {!loading && !error && totalPages > 1 && <div className="mt-12"><Pagination navigationLabel={copy.pageNavigation} pageUnit={copy.pageUnit} previousLabel={copy.listPrev} nextLabel={copy.listNext} currentPage={currentPage} totalPages={totalPages} getPageHref={getPageHref} onPageChange={remaining ? undefined : handlePageChange} /><p className="muted-text mt-4 text-center text-sm">{formatRange(copy.projectsRange, resultCount, currentPage, pageSize)}</p></div>}
        </section>
        {copy.projectsContactTitle && <section className="mt-20 flex flex-col gap-6 border-t border-zinc-200 pt-10 sm:flex-row sm:items-center sm:justify-between dark:border-zinc-800">
          <div>
            {copy.projectsContactLabel && <p className="section-label">{copy.projectsContactLabel}</p>}
            <h2 className="mt-3 text-2xl font-semibold tracking-tight">{copy.projectsContactTitle}</h2>
            {copy.projectsContactDescription && <p className="muted-text mt-3 whitespace-pre-line">{copy.projectsContactDescription}</p>}
          </div>
          <div className="flex flex-wrap gap-3">
            {copy.projectsContactLink && copy.projectsContactUrl && <Link href={copy.projectsContactUrl} prefetch={false} className="action-primary">{copy.projectsContactLink}</Link>}
            {githubUrl && copy.projectsGithub && <a href={githubUrl} target="_blank" rel="noopener noreferrer" className="action-secondary">{copy.projectsGithub}</a>}
          </div>
        </section>}
      </div>
    </>
  );
}
