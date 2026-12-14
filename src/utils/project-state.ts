import { publicAsset, publicLink, publicText } from '@/lib/public-settings';
import type { Project } from '@/types';

/** API boolean과 DB의 0/1을 명시적으로 해석해 문자열 '0'도 false로 유지한다. */
export function isProjectFlagEnabled(value: unknown): boolean {
  return value === true || value === 1 || value === "1" || value === "true";
}

export function projectLinks(project: Pick<Project, 'demo_url' | 'project_url' | 'github_url'>) {
  const projectUrl = [project.demo_url, project.project_url]
    .map(link => publicLink(link) || publicAsset(link)).find(Boolean);
  return { projectUrl, githubUrl: publicLink(project.github_url) };
}

export function technologyNames(values: unknown): string[] {
  if (!Array.isArray(values)) return [];
  const names = values.map(value => publicText(typeof value === 'string' ? value : value?.name));
  return [...new Set(names.filter(Boolean))];
}

export function projectTechnologyNames(project: Pick<Project, 'technologies' | 'skills' | 'tags'>) {
  const values = [
    ...(project.technologies?.split(',') || []),
    ...(project.skills || []),
    ...(project.tags || []),
  ];
  return technologyNames(values);
}
