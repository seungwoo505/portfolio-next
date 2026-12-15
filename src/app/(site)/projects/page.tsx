import ProjectsListClient from './ProjectsListClient';
import { loadListPage, readListQuery, type FetchListBatch, type ListSearchParams } from '@/lib/public-content-list';
import { serverFetch } from '@/lib/server-fetch';
import { projectSummary } from '@/lib/content-summary';
import { profileGithub, searchEnabled } from '@/lib/public-settings';
import { getPublicProfile, getPublicSettings } from '@/lib/public-site-data';
import type { BlogTag, Project } from '@/types';
import { PROJECT_DEFAULT_SORT, PROJECT_SORT_LABELS } from './list-sort';

const fetchProjects: FetchListBatch<Project> = params => serverFetch<Project[]>('/public/projects', {
  searchParams: { ...params, view: 'list', sort: PROJECT_DEFAULT_SORT, order: 'desc', status: 'published' },
  revalidateSeconds: 0,
}).then(response => ({
  ...response,
  data: Array.isArray(response?.data) ? response.data.map(projectSummary) : undefined,
}));

export default async function ProjectsPage({ searchParams }: { searchParams: Promise<ListSearchParams> }) {
  const settingsRequest = getPublicSettings();
  const response = await settingsRequest.catch(() => null);
  if (response?.success && response.data?.maintenance_mode) return null;
  const requested = readListQuery(await searchParams, PROJECT_SORT_LABELS, PROJECT_DEFAULT_SORT);
  const [{ list, query, settings }, projectTags, generalTags, profile] = await Promise.all([
    loadListPage(fetchProjects, requested, PROJECT_DEFAULT_SORT, settingsRequest),
    serverFetch<BlogTag[]>('/public/tags', { searchParams: { type: 'project', popular: true } }).catch(() => null),
    serverFetch<BlogTag[]>('/public/tags', { searchParams: { type: 'general', popular: true } }).catch(() => null),
    getPublicProfile().catch(() => null),
  ]);
  const tagNames = [...(Array.isArray(projectTags?.data) ? projectTags.data : []), ...(Array.isArray(generalTags?.data) ? generalTags.data : [])].map(tag => tag.name);
  const initialSettings = settings && {
    enable_search: searchEnabled(settings),
    projects_per_page: settings.projects_per_page,
  };
  const githubUrl = profileGithub(settings, profile?.success ? profile.data?.github_url : undefined);

  return <ProjectsListClient key={JSON.stringify(query)} initialList={list} initialQuery={query} initialTechs={projectTags?.success && generalTags?.success ? [...new Set(tagNames)].sort() : undefined} initialSettings={initialSettings} initialGithubUrl={githubUrl} />;
}
