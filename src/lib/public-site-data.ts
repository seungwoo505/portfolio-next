import { cache } from 'react';
import { listSize, profileGithub, publicLink, publicText, settingEnabled, toggleSettings } from './public-settings';
import { serverFetch } from '@/lib/server-fetch';
import type { AboutPersonalInfo, ApiResponse, SitePublicSettings, SiteSettings } from '@/types';

export type PublicSettings = SitePublicSettings & SiteSettings & Record<string, unknown>;

export const getPublicSettings = cache(async () => {
  const result = await serverFetch<PublicSettings>('/public/settings');
  if (!result.success || !result.data) return result;
  const data = { ...result.data };
  for (const key of Object.keys(data)) {
    if (key !== 'personal_bio' && /^(personal_|intro_|social_|(?:github|twitter|linkedin|instagram)_url$)/i.test(key)) delete data[key];
  }
  for (const key of toggleSettings) {
    if (data[key] != null) data[key] = settingEnabled(data[key]);
  }
  for (const key of ['posts_per_page', 'projects_per_page'] as const) {
    if (data[key] != null) data[key] = listSize(data[key]);
  }
  if (typeof data.site_title !== 'string') delete data.site_title;
  return { ...result, data };
});
export const getPublicProfile = cache(() => serverFetch<AboutPersonalInfo | null>('/public/profile'));

export function getPublicData<T>(result: PromiseSettledResult<ApiResponse<T>>): T | undefined {
  return result.status === 'fulfilled' && result.value.success ? result.value.data : undefined;
}

export function mergePublicProfile(profile?: AboutPersonalInfo | null, settings: Partial<PublicSettings> = {}): AboutPersonalInfo {
  const merged = { ...profile };
  if (merged.name != null) merged.name = publicText(merged.name);
  if (merged.full_name != null) merged.full_name = publicText(merged.full_name);
  merged.email = publicText(settings.contact_email) || undefined;
  merged.phone = publicText(settings.contact_phone) || undefined;
  if (Array.isArray(profile?.social_links)) {
    merged.social_links = profile.social_links.filter(link => link && link.is_active !== false && link.is_active !== 0 &&
      publicText(link.platform) && publicLink(link.url));
    merged.github_url = profileGithub(merged.social_links.find(link => link.platform.trim().toLowerCase() === 'github')?.url);
  } else {
    merged.github_url = profileGithub(profile?.github_url);
  }
  return merged;
}

export async function getPublicPage<T>(loadContent?: () => Promise<T>) {
  const response = await getPublicSettings().catch(() => null);
  const settings: Partial<PublicSettings> = response?.success && response.data ? response.data : {};
  const [profile, content] = settings.maintenance_mode
    ? [null, null]
    : await Promise.all([getPublicProfile().catch(() => null), loadContent?.()]);
  const site = { settings, profile: mergePublicProfile(profile?.success ? profile.data : null, settings) };
  return { site, content };
}

export const getPublicSite = cache(async () => (await getPublicPage()).site);
export type PublicSite = Awaited<ReturnType<typeof getPublicSite>>;
