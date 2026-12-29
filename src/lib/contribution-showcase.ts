import type { ApiResponse, Contribution, ContributionShowcase } from '@/types';
import { publicText } from './public-settings';

export const DEFAULT_FEATURED_CONTRIBUTIONS = 3;
export const MAX_FEATURED_CONTRIBUTIONS = 20;

export function contributionLimit(value?: number) {
  return typeof value === 'number' && Number.isInteger(value) && value > 0 && value <= MAX_FEATURED_CONTRIBUTIONS
    ? value : DEFAULT_FEATURED_CONTRIBUTIONS;
}

export function featuredIds(items: Contribution[], showcase: ContributionShowcase | null) {
  return showcase?.featured_ids ?? items.slice(0, DEFAULT_FEATURED_CONTRIBUTIONS).map(item => item.id);
}

export function pullRequestTarget(value: string) {
  if (value.length > 512 || !/^https:\/\/github\.com\//i.test(value) || /[\\\r\n\t]/.test(value)) return;
  try {
    const url = new URL(value);
    const repository = url.pathname.match(/^\/([a-z0-9-]+\/[\w.-]+)\/pulls\/?$/i)?.[1];
    if (!repository || url.hash || url.searchParams.size !== 1) return;
    const terms = url.searchParams.get('q')?.trim().split(/\s+/) ?? [];
    const author = terms.find(term => /^author:[a-z0-9][a-z0-9-]*$/i.test(term))?.slice('author:'.length);
    if (terms.length === 2 && terms.includes('is:pr') && author) return { repository, author };
  } catch {
    return;
  }
}

type LinkSettings = Pick<ContributionShowcase, 'pulls_url' | 'project_name' | 'limit'>;

export function pullRequestLink(settings?: LinkSettings | null) {
  const href = publicText(settings?.pulls_url);
  const target = pullRequestTarget(href);
  if (!target) return;
  const project = publicText(settings?.project_name);
  return { ...target, href, label: project ? `${project} 전체 PR 보기` : 'GitHub에서 전체 PR 보기' };
}

export function homeContributions(response: (ApiResponse<Contribution[]> & { showcase?: LinkSettings }) | null) {
  if (!response?.success || !Array.isArray(response.data)) return;
  const link = pullRequestLink(response.showcase);
  return {
    contributions: response.data.slice(0, contributionLimit(response.showcase?.limit)),
    allPullRequests: link && { href: link.href, label: link.label },
  };
}
