import ProjectsListClient from './ProjectsListClient';
import { displayOptions } from '@/lib/display-options';
import { loadListPage, readListQuery, type FetchListBatch, type ListSearchParams } from '@/lib/public-content-list';
import { serverFetch } from '@/lib/server-fetch';
import { projectSummary, textMatcher } from '@/lib/content-summary';
import { resolveTechnologyFilters } from '@/lib/site-content';
import { profileGithub, searchEnabled } from '@/lib/public-settings';
import { getPublicProfile, getPublicSettings } from '@/lib/public-site-data';
import type { Project } from '@/types';
import { PROJECT_DEFAULT_SORT, PROJECT_SORT_LABELS } from './list-sort';

export default async function ProjectsPage({ searchParams }: { searchParams: Promise<ListSearchParams> }) {
  const settingsRequest = getPublicSettings();
  const response = await settingsRequest.catch(() => null);
  if (response?.success && response.data?.maintenance_mode) return null;
  const display = displayOptions(response?.success ? response.data?.display_options : undefined);
  const requested = readListQuery(await searchParams, PROJECT_SORT_LABELS, display.projectSort);
  // 기술명 변경 전에 공유한 목록 주소도 같은 프로젝트를 가리킨다.
  requested.filters = resolveTechnologyFilters(requested.filters, response?.success ? response.data?.technology_aliases : undefined);
  const hasQuery = requested.search.trim() && searchEnabled(response?.success ? response.data : undefined);
  const fetchProjects: FetchListBatch<Project> = params => serverFetch<Project[]>('/public/projects', {
    searchParams: { ...params, view: hasQuery ? 'search' : 'list', sort: PROJECT_DEFAULT_SORT, order: 'desc', status: 'published' },
  });
  const [{ list, query, settings }, profile] = await Promise.all([
    loadListPage(fetchProjects, requested, PROJECT_DEFAULT_SORT, settingsRequest,
      params => serverFetch<Project[]>('/public/projects', { searchParams: params })),
    getPublicProfile().catch(() => null),
  ]);
  const matches = query.search.trim() ? textMatcher(query.search) : undefined;
  const initialList = list && { ...list, items: list.items.map(project => projectSummary(project, matches, display.projectLength)) };
  const initialSettings = settings && {
    display_options: settings.display_options,
    enable_search: searchEnabled(settings),
    enable_blog: settings.enable_blog, enable_rss: settings.enable_rss,
    canonical_scope: settings.canonical_scope, canonical_url: settings.canonical_url,
    projects_per_page: settings.projects_per_page,
    page_content: settings.page_content,
    technology_aliases: settings.technology_aliases,
  };
  const githubUrl = profileGithub(profile?.success ? profile.data?.github_url : undefined);

  return <ProjectsListClient key={JSON.stringify(query)} initialList={initialList} initialQuery={query} initialSettings={initialSettings} initialGithubUrl={githubUrl} />;
}
