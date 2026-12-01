import ProjectsListClient from './ProjectsListClient';
import { needsCompleteList, readListQuery, startPublicList, completePublicList, type FetchListBatch, type ListSearchParams } from '@/lib/public-content-list';
import { serverFetch } from '@/lib/server-fetch';
import { getPublicSettings } from '@/lib/public-site-data';
import type { BlogTag, Project } from '@/types';
import { PROJECT_DEFAULT_SORT, PROJECT_SORT_LABELS } from './list-sort';

const fetchProjects: FetchListBatch<Project> = params => serverFetch<Project[]>('/public/projects', {
  searchParams: { ...params, sort: PROJECT_DEFAULT_SORT, order: 'desc', status: 'published' },
  revalidateSeconds: 0,
}).then(response => ({
  ...response,
  data: Array.isArray(response?.data) ? response.data.map(project => ({
    ...project, content_html: undefined, content_json: undefined, content: undefined, images: undefined,
  })) : undefined,
}));

export default async function ProjectsPage({ searchParams }: { searchParams: Promise<ListSearchParams> }) {
  const query = readListQuery(await searchParams, PROJECT_SORT_LABELS, PROJECT_DEFAULT_SORT);
  const [list, projectTags, generalTags, settings] = await Promise.all([
    startPublicList(fetchProjects).then(seed => needsCompleteList(query, PROJECT_DEFAULT_SORT) ? completePublicList(seed, fetchProjects) : seed).catch(() => null),
    serverFetch<BlogTag[]>('/public/tags', { searchParams: { type: 'project', popular: true } }).catch(() => null),
    serverFetch<BlogTag[]>('/public/tags', { searchParams: { type: 'general', popular: true } }).catch(() => null),
    getPublicSettings().catch(() => null),
  ]);
  const tagNames = [...(Array.isArray(projectTags?.data) ? projectTags.data : []), ...(Array.isArray(generalTags?.data) ? generalTags.data : [])].map(tag => tag.name);
  const settingsData = settings?.success ? settings.data : undefined;
  const githubUrl = settingsData?.github_url || settingsData?.personal_github_url;

  return <ProjectsListClient key={JSON.stringify(query)} initialList={list} initialQuery={query} initialTechs={projectTags?.success && generalTags?.success ? [...new Set(tagNames)].sort() : undefined} initialGithubUrl={typeof githubUrl === 'string' && githubUrl ? githubUrl : undefined} />;
}
