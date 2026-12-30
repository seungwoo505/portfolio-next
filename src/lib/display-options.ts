import { BLOG_DEFAULT_SORT, POST_SORT_LABELS } from '@/app/(site)/blog/list-sort';
import { PROJECT_DEFAULT_SORT, PROJECT_SORT_LABELS } from '@/app/(site)/projects/list-sort';

export const statusColors = {
  completedColor: '개발 완료', ongoingColor: '진행 중', plannedColor: '기획 단계', pausedColor: '진행 보류', operatingColor: '운영 중',
};

export const displayNumbers = {
  homeLength: ['홈 추천 글', 30, 500],
  blogLength: ['블로그 목록', 30, 500],
  projectLength: ['프로젝트 홈·목록·상세', 30, 500],
  rssLength: ['RSS 피드', 30, 500],
  seoLength: ['검색 설명 글자 수', 30, 500],
  ogTitleLength: ['공유 이미지 제목 글자 수', 1, 40],
  tocMinLength: ['목차를 표시할 최소 글자 수', 0, 100000],
  tocMinHeadings: ['최소 소제목 수', 1, 50],
  wordsPerMinute: ['분당 읽는 단어 수', 1, 2000],
  minReadingTime: ['최소 읽는 시간(분)', 1, 30],
  commentsPerPage: ['한 번에 불러올 댓글 수', 1, 50],
} as const;
export type DisplayNumber = keyof typeof displayNumbers;
export const ogLayouts = { left: '왼쪽 제목', center: '가운데 제목', right: '오른쪽 제목' };
export const ogColors = { ogBackground: '배경색', ogForeground: '제목색', ogAccent: '강조색' };

export interface DisplayOptions extends Record<DisplayNumber, number> {
  ogLayout: keyof typeof ogLayouts;
  ogBackground: string;
  ogForeground: string;
  ogAccent: string;
  showToc: boolean;
  blogSort: keyof typeof POST_SORT_LABELS;
  projectSort: keyof typeof PROJECT_SORT_LABELS;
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
  showToc: true, tocMinLength: 1200, tocMinHeadings: 3,
  wordsPerMinute: 200, minReadingTime: 1, commentsPerPage: 20,
  seoLength: 160, ogTitleLength: 18, ogLayout: 'left',
  ogBackground: '#0a0a0b', ogForeground: '#f4f4f1', ogAccent: '#ffad70',
  completedColor: '', ongoingColor: '', plannedColor: '', pausedColor: '', operatingColor: '',
};

export function displayOptions(input?: Partial<DisplayOptions>): DisplayOptions {
  if (!input || typeof input !== 'object') return defaultDisplay;
  const result = { ...defaultDisplay };
  for (const key of Object.keys(displayNumbers) as DisplayNumber[]) {
    const [, min, max] = displayNumbers[key];
    const value = input[key];
    if (typeof value === 'number' && Number.isInteger(value) && value >= min && value <= max) result[key] = value;
  }
  for (const key of ['showDate', 'showViews', 'showReadingTime', 'showToc'] as const) {
    if (typeof input[key] === 'boolean') result[key] = input[key];
  }
  if (typeof input.ogLayout === 'string' && Object.hasOwn(ogLayouts, input.ogLayout)) result.ogLayout = input.ogLayout;
  for (const key of Object.keys({ ...statusColors, ...ogColors }) as (keyof typeof statusColors | keyof typeof ogColors)[]) {
    const value = input[key];
    if (typeof value === 'string' && /^#[0-9a-f]{6}$/i.test(value)) result[key] = value;
  }
  if (typeof input.blogSort === 'string' && Object.hasOwn(POST_SORT_LABELS, input.blogSort)) result.blogSort = input.blogSort;
  if (typeof input.projectSort === 'string' && Object.hasOwn(PROJECT_SORT_LABELS, input.projectSort)) result.projectSort = input.projectSort;
  return result;
}
