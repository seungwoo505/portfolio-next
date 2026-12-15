import type { SiteSettings } from '@/types';

export function publicText(value: unknown) {
  return typeof value === 'string' ? value.trim() : '';
}

export function siteLabel(settings?: SiteSettings) {
  return publicText(settings?.site_title) || '포트폴리오';
}

export function contactDescription(settings?: SiteSettings) {
  return publicText(settings?.contact_description) || '궁금한 점이나 협업하고 싶은 일이 있다면 메시지를 남겨주세요.';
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

export const unsupportedSettings = new Set([
  'enable_comments', 'maintenance_mode', 'enable_rss', 'primary_color', 'secondary_color', 'dark_mode', 'font_family',
  'max_login_attempts', 'session_timeout', 'enable_2fa', 'allowed_file_types', 'contact_phone', 'contact_address',
]);

export const toggleSettings = new Set([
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
