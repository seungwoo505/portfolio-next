import { SITE_URL } from './site-config';
import { pageCopy, contactDefaults } from './site-content';
import type { SiteSettings } from '@/types';

export function publicText(value: unknown) {
  return typeof value === 'string' ? value.trim() : '';
}

export function siteLabel(settings?: SiteSettings) {
  return publicText(settings?.site_title) || pageCopy(settings).siteName;
}

export function contactDescription(settings?: SiteSettings) {
  return publicText(settings?.contact_description) || contactDefaults.contact_description;
}

export const contactNoticeKeys = new Set(['contact_form_success_message', 'contact_form_error_message']);

export function contactNoticeText(value: unknown) {
  // 기존 한 줄 입력란에 저장된 줄바꿈 표기도 지원한다.
  return typeof value === 'string' ? value.replace(/\\r\\n|\\n|\r\n?/g, '\n') : '';
}

export function publicLink(value: unknown) {
  const text = publicText(value);
  if (!/^https?:\/\//i.test(text)) return;
  try {
    const url = new URL(text);
    if (!url.username && !url.password) return text;
  } catch {
    return;
  }
}

export const themeLabels = { system: '기기 설정', light: '라이트', dark: '다크' };
export const fontLabels = { system: '사이트 기본', sans: '고딕', serif: '명조', mono: '고정폭' };

export const toggleSettings = new Set([
  'enable_comments', 'enable_rss', 'maintenance_mode',
  'enable_blog', 'enable_projects', 'enable_search', 'search_enabled', 'show_animations',
  'enable_contact_form', 'contact_enabled', 'robots_index', 'robots_follow',
]);

export function settingEnabled(value: unknown) {
  return value !== false && value !== 0 && value !== '0' && value !== 'false';
}

export function searchEnabled(settings?: SiteSettings) {
  return settingEnabled(settings?.enable_search ?? settings?.search_enabled);
}

export function listSize(value?: unknown) {
  const size = typeof value === 'string' && /^\d+$/.test(value.trim()) ? Number(value) : value;
  return typeof size === 'number' && Number.isInteger(size) && size >= 1 && size <= 50 ? size : 6;
}

export function profileGithub(settings?: SiteSettings, profileUrl?: string) {
  const legacy = profileUrl === undefined ? [settings?.personal_github_url, settings?.intro_github_url] : [];
  const values = [profileUrl, settings?.social_github, settings?.github_url, ...legacy];
  return values.map(publicLink).find(value => {
    if (!value) return false;
    const url = new URL(value);
    return !(/^(www\.)?github\.com$/i.test(url.hostname) && url.pathname === '/');
  });
}

export function publicAsset(value?: unknown) {
  if (typeof value !== 'string') return;
  const src = value.trim();
  if (/^\/(?![/\\])/.test(src)) return src;
  try {
    const url = new URL(src);
    if (url.protocol === 'https:' && !url.username && !url.password) return url.href;
  } catch {
    return;
  }
}

export function canonicalOrigin(value: unknown) {
  const input = publicText(value);
  if (!/^https:\/\/[^/\\?#\s]+\/?$/i.test(input)) return;
  try {
    const url = new URL(input);
    if (!url.username && !url.password && url.protocol === 'https:') return url.origin;
  } catch {
    return;
  }
}

// 검색용 주소는 공개 링크에만 적용한다. API와 이미지 저장소의 신뢰 기준은 배포 설정을 유지한다.
export function publicOrigin(settings?: Pick<SiteSettings, 'canonical_url' | 'canonical_scope'>) {
  return (settings?.canonical_scope === 'site' && canonicalOrigin(settings.canonical_url)) || SITE_URL;
}
