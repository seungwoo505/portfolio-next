import type { Project, RawBlogPost } from '@/types';

export function isViewCount(value: unknown): value is number {
  return typeof value === 'number' && Number.isSafeInteger(value) && value >= 0;
}

export function isProficiency(value: unknown): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value >= 0 && value <= 100;
}

export function contentDate(value?: string | null, defaultOffset: 'Z' | '+09:00' = 'Z') {
  if (!value) return;
  const parts = /^(\d{4}-\d{2}-\d{2})(?:[ T](\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?)(Z|[+-]\d{2}:\d{2})?)?$/.exec(value);
  if (!parts) return;
  const [, day, time, offset] = parts;
  const date = new Date(day);
  if (!Number.isFinite(date.getTime()) || !date.toISOString().startsWith(day)) return;
  if (!time) return day;
  const iso = `${day}T${time}${offset || defaultOffset}`;
  if (Number.isFinite(Date.parse(iso))) return iso;
}

export function postDate(post: { published_at?: string | null; created_at?: string | null }) {
  // 이전 API의 발행 DATETIME은 한국 시각이고 생성 TIMESTAMP는 UTC다.
  return contentDate(post.published_at, '+09:00') || contentDate(post.created_at);
}

export function contentTimestamp(value?: string | null) {
  const date = contentDate(value);
  return date ? Date.parse(date) : 0;
}

type Card = {
  id: string; title: string; created_at: string; published_at?: string | null;
  view_count?: number; display_order?: number; is_featured?: boolean | 0 | 1 | null;
};

// 한 페이지씩 조회하는 API와 로컬 정렬에서 같은 항목이 같은 위치에 오도록 동률까지 비교한다.
export function compareCards(sort: string) {
  const title = sort === 'title' ? new Intl.Collator('ko') : undefined;
  const date = (item: Card) => contentTimestamp(postDate(item));
  return (a: Card, b: Card) => {
    let primary: number;
    if (title) primary = title.compare(a.title, b.title);
    else if (sort === 'view_count') primary = (b.view_count ?? 0) - (a.view_count ?? 0);
    else if (sort === 'display_order') primary = (a.display_order ?? 0) - (b.display_order ?? 0);
    else if (sort === 'created_at') primary = contentTimestamp(b.created_at) - contentTimestamp(a.created_at);
    else primary = date(b) - date(a);
    // 구형 목록에는 대표 여부 열이 없어 동점일 때 기존 응답 순서를 유지한다.
    if (primary || (a.is_featured === undefined && b.is_featured === undefined)) return primary;
    return Number(b.is_featured ?? -1) - Number(a.is_featured ?? -1)
      || date(b) - date(a) || Number(b.id) - Number(a.id);
  };
}

const INITIALS = 'ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ';

// 사용자가 직접 입력한 초성만 해당 음절 범위로 확장한다.
export function textMatcher(query: string) {
  const term = query.trim().normalize().toLowerCase();
  if (!/[ㄱ-ㅎ]/.test(term)) {
    return (text?: string | null) => Boolean(text?.normalize().toLowerCase().includes(term));
  }
  const pattern = Array.from(term, char => {
    const index = INITIALS.indexOf(char);
    if (index === -1) return char.replace(/[.*+?^$()|[\]{}\\]/g, '\\$&');
    const start = 0xac00 + index * 588;
    return '[' + char + String.fromCharCode(start) + '-' + String.fromCharCode(start + 587) + ']';
  }).join('');
  const matcher = new RegExp(pattern, 'iu');
  return (text?: string | null) => Boolean(text && matcher.test(text.normalize()));
}

const ENTITIES: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' };

export function contentText(value: { content_text?: string; content?: string; content_html?: string }) {
  if (value.content_text?.trim()) return value.content_text.trim();
  return (value.content_html || value.content || '')
    .replace(/<!--[\s\S]*?-->|<(script|style)\b[^>]*>[\s\S]*?<\/\1>/gi, '')
    .replace(/<\/?(?:br|p|div|li|h[1-6]|tr|td)\b[^>]*>/gi, ' ')
    .replace(/<\/?[a-z][^>]*>/gi, '')
    .replace(/&(amp|lt|gt|quot|apos|nbsp|#\d+|#x[\da-f]+);/gi, (entity, key: string) => {
      if (key[0] !== '#') return ENTITIES[key.toLowerCase()] || entity;
      const code = Number(key.slice(1).replace(/^x/i, '0x'));
      return code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : entity;
    })
    .replace(/\s+/g, ' ').trim();
}

export function summaryText(value: string, limit: number) {
  return value.slice(0, limit).replace(/[\uD800-\uDBFF]$/, '');
}

export type PostSummary = RawBlogPost & { deferredBody?: boolean; bodyMatched?: boolean };

export function postSummary(post: RawBlogPost, matches?: ReturnType<typeof textMatcher>, limit = 180): PostSummary {
  const text = contentText(post);
  const deferredBody = text.length > limit;
  return {
    ...post, content: '', content_html: undefined, content_json: undefined,
    content_text: summaryText(text, limit),
    ...(deferredBody && { deferredBody, bodyMatched: matches?.(text) }),
  };
}

export type ProjectSummary = Project & { deferredBody?: boolean; bodyMatched?: boolean };

export function projectSearchFields(project: Project) {
  return [project.content, project.content_text, project.detailed_description];
}

export function projectText(project: Project) {
  return contentText({
    content_text: project.content_text, content_html: project.content_html,
    content: project.content || project.detailed_description || project.long_description,
  }) || project.meta_description?.trim() || '';
}

export function projectSummary(project: Project, matches?: ReturnType<typeof textMatcher>, limit = 160): ProjectSummary {
  const preview = project.excerpt?.trim() || project.description?.trim() ? undefined : summaryText(projectText(project), limit);
  return {
    ...project, content: undefined, content_html: undefined, content_json: undefined,
    deferredBody: true, bodyMatched: matches && projectSearchFields(project).some(matches),
    images: undefined, long_description: undefined, detailed_description: undefined, content_text: preview,
  };
}
