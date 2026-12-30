import { BLOG_DEFAULT_SORT, POST_SORT_LABELS } from '@/app/(site)/blog/list-sort';
import { PROJECT_DEFAULT_SORT, PROJECT_SORT_LABELS } from '@/app/(site)/projects/list-sort';

export const statusColors = {
  completedColor: '개발 완료', ongoingColor: '진행 중', plannedColor: '기획 단계', pausedColor: '진행 보류', operatingColor: '운영 중',
};

export interface DisplayOptions {
  blogSort: keyof typeof POST_SORT_LABELS;
  projectSort: keyof typeof PROJECT_SORT_LABELS;
  homeLength: number;
  blogLength: number;
  projectLength: number;
  rssLength: number;
  showDate: boolean;
  showViews: boolean;
  showReadingTime: boolean;
  completedColor: string;
  ongoingColor: string;
  plannedColor: string;
  pausedColor: string;
  operatingColor: string;
}

export const defaultDisplay: DisplayOptions = {
  blogSort: BLOG_DEFAULT_SORT, projectSort: PROJECT_DEFAULT_SORT,
  homeLength: 140, blogLength: 180, projectLength: 160, rssLength: 240,
  showDate: true, showViews: true, showReadingTime: true,
  completedColor: '', ongoingColor: '', plannedColor: '', pausedColor: '', operatingColor: '',
};

export function displayOptions(input?: Partial<DisplayOptions>): DisplayOptions {
  if (!input || typeof input !== 'object') return defaultDisplay;
  const result = { ...defaultDisplay };
  for (const key of ['homeLength', 'blogLength', 'projectLength', 'rssLength'] as const) {
    const value = input[key];
    if (typeof value === 'number' && Number.isInteger(value) && value >= 30 && value <= 500) result[key] = value;
  }
  for (const key of ['showDate', 'showViews', 'showReadingTime'] as const) {
    if (typeof input[key] === 'boolean') result[key] = input[key];
  }
  for (const key of Object.keys(statusColors) as (keyof typeof statusColors)[]) {
    const value = input[key];
    if (typeof value === 'string' && /^#[0-9a-f]{6}$/i.test(value)) result[key] = value;
  }
  if (typeof input.blogSort === 'string' && Object.hasOwn(POST_SORT_LABELS, input.blogSort)) result.blogSort = input.blogSort;
  if (typeof input.projectSort === 'string' && Object.hasOwn(PROJECT_SORT_LABELS, input.projectSort)) result.projectSort = input.projectSort;
  return result;
}
