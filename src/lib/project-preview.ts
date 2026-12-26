import type { ApiResponse, Project } from '@/types';
import { isProjectFlagEnabled } from '@/utils/project-state';
import previews from './project-previews.json';
import { publicText } from './public-settings';

type Cover = { preview: string; portrait: boolean; slug?: string; sha256?: string };
const sources = new Map<string, Cover>(Object.entries(previews));
const thumbnails = new Map([...sources.values()].map(cover => [cover.preview, cover]));

export function projectCover(src: string) {
  return sources.get(src) ?? thumbnails.get(src);
}

export function projectGif(src: string, slug?: string) {
  const cover = sources.get(src);
  if (cover?.sha256 && cover.slug === slug) return `/api/project-covers/${cover.sha256}.gif`;
}

export function projectImageOrigins(src: string, slug: string, saveData = false) {
  if (saveData || !sources.has(src) || projectGif(src, slug)) return [];
  return ['https://github.com', 'https://github-production-user-asset-6210df.s3.amazonaws.com'];
}

export async function isCurrentProjectCover(base: string, slug: string, src: string) {
  const response = await fetch(`${base}/public/projects/${encodeURIComponent(slug)}?projection=detail`, {
    cache: 'no-store', signal: AbortSignal.timeout(3000), redirect: 'error',
  });
  if (response.status === 404) return false;
  if (!response.ok) throw new Error('공개 프로젝트 조회 실패');
  const { success, data: project }: ApiResponse<Project> = await response.json();
  return success && project?.slug === slug && isProjectFlagEnabled(project.is_published)
    && publicText(project.featured_image) === src;
}

export function projectPreview(thumbnail: unknown, original?: string | null): string | undefined {
  const src = publicText(thumbnail) || publicText(original);
  if (!src) return undefined;
  return sources.get(src)?.preview ?? src;
}
