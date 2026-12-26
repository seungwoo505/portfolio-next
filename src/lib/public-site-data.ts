import { cache } from 'react';
import { listSize, profileGithub, publicText, settingEnabled, toggleSettings } from './public-settings';
import { serverFetch } from '@/lib/server-fetch';
import type { AboutPersonalInfo, ApiResponse, SitePublicSettings, SiteSettings } from '@/types';

export type PublicSettings = SitePublicSettings & SiteSettings & Record<string, unknown>;

export const getPublicSettings = cache(async () => {
  const result = await serverFetch<PublicSettings>('/public/settings');
  if (!result.success || !result.data) return result;
  const data = { ...result.data };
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

const PROFILE_FIELDS = {
  full_name: 'name',
  title: 'title',
  bio: 'bio',
  about: 'about',
  location: 'location',
  email: 'email',
  phone: 'phone',
  avatar_url: 'avatar_url',
  resume_url: 'resume_url',
  linkedin_url: 'linkedin_url',
  twitter_url: 'twitter_url',
  instagram_url: 'instagram_url',
} as const;

export function mergePublicProfile(profile?: AboutPersonalInfo | null, settings: Partial<PublicSettings> = {}): AboutPersonalInfo {
  const merged = { ...profile };
  if (merged.name != null) merged.name = publicText(merged.name);
  for (const field of Object.keys(PROFILE_FIELDS) as (keyof typeof PROFILE_FIELDS)[]) {
    const alias = PROFILE_FIELDS[field];
    // 저장된 빈 값은 관리자가 지운 값이다. 이전 설정은 필드가 없을 때만 읽는다.
    if (Object.hasOwn(merged, field)) {
      merged[field] = publicText(merged[field]);
      continue;
    }
    if (field === 'full_name' && merged.name) continue;
    const legacy = field === 'bio' ? '' : publicText(settings[`personal_${alias}`]);
    const fallback = legacy || publicText(settings[`intro_${alias}`]);
    if (fallback) merged[field] = fallback;
  }
  merged.email = publicText(settings.contact_email) || merged.email;
  merged.github_url = profileGithub(settings, profile?.github_url);
  merged.linkedin_url ||= publicText(settings.social_linkedin) || publicText(settings.linkedin_url);
  merged.twitter_url ||= publicText(settings.social_twitter) || publicText(settings.twitter_url);
  merged.instagram_url ||= publicText(settings.social_instagram) || publicText(settings.instagram_url);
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
