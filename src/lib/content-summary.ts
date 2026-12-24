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

export type PostSummary = RawBlogPost & { deferredBody?: boolean; bodyMatched?: boolean };

export function postSummary(post: RawBlogPost, matches?: ReturnType<typeof textMatcher>): PostSummary {
  const text = contentText(post);
  const deferredBody = text.length > 180;
  return {
    ...post, content: '', content_html: undefined, content_json: undefined,
    content_text: text.slice(0, 180),
    ...(deferredBody && { deferredBody, bodyMatched: matches?.(text) }),
  };
}

export type ProjectSummary = Project & { deferredBody?: boolean; bodyMatched?: boolean };

export function projectSearchFields(project: Project) {
  return [project.content, project.content_text, project.detailed_description];
}

export function projectSummary(project: Project, matches?: ReturnType<typeof textMatcher>): ProjectSummary {
  const preview = project.excerpt?.trim() || project.description?.trim() ? undefined : contentText({
    ...project, content: project.content || project.detailed_description || project.long_description,
  }).slice(0, 160);
  return {
    ...project, content: undefined, content_html: undefined, content_json: undefined,
    deferredBody: true, bodyMatched: matches && projectSearchFields(project).some(matches),
    images: undefined, long_description: undefined, detailed_description: undefined, content_text: preview,
  };
}
