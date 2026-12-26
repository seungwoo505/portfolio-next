import type { ApiResponse, Project } from '@/types';
import { isProjectFlagEnabled } from '@/utils/project-state';
import { managedImage } from './media';
import { publicText } from './public-settings';

export function projectCover(src: string) {
  const asset = managedImage(src);
  if (!asset) return;
  return { preview: asset.preview ? src : src + '.preview.webp', portrait: asset.portrait };
}

export async function isCurrentProjectCover(base: string, slug: string, src: string) {
  const response = await fetch(`${base}/public/projects/${encodeURIComponent(slug)}?projection=cover`, {
    cache: 'no-store', signal: AbortSignal.timeout(3000), redirect: 'error',
  });
  if (response.status === 404) return false;
  if (!response.ok) throw new Error('공개 프로젝트 조회 실패');
  const { success, data: project }: ApiResponse<Pick<Project, 'slug' | 'is_published' | 'featured_image'>> = await response.json();
  return success && project?.slug === slug && isProjectFlagEnabled(project.is_published)
    && publicText(project.featured_image) === src;
}

export function projectPreview(thumbnail: unknown, original?: string | null): string | undefined {
  const src = publicText(thumbnail) || publicText(original);
  if (!src) return undefined;
  return projectCover(src)?.preview ?? src;
}
