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
  github_url: 'github_url',
  linkedin_url: 'linkedin_url',
  twitter_url: 'twitter_url',
  instagram_url: 'instagram_url',
} as const;

export function mergePublicProfile(profile?: AboutPersonalInfo | null, settings: Partial<PublicSettings> = {}): AboutPersonalInfo {
  const merged = { ...profile };
  if (merged.name != null) merged.name = publicText(merged.name);
  for (const field of Object.keys(PROFILE_FIELDS) as (keyof typeof PROFILE_FIELDS)[]) {
    const alias = PROFILE_FIELDS[field];
    const value = publicText(settings[`personal_${alias}`]) || publicText(settings[`intro_${alias}`]);
    if (value || merged[field] != null) merged[field] = value || publicText(merged[field]);
  }
  merged.email ||= publicText(settings.contact_email);
  merged.github_url = profileGithub(settings, profile?.github_url);
  merged.linkedin_url ||= publicText(settings.social_linkedin) || publicText(settings.linkedin_url);
  merged.twitter_url ||= publicText(settings.social_twitter) || publicText(settings.twitter_url);
  merged.instagram_url ||= publicText(settings.social_instagram) || publicText(settings.instagram_url);
  return merged;
}

export const getPublicSite = cache(async () => {
  const [settingsResponse, profileResponse] = await Promise.allSettled([getPublicSettings(), getPublicProfile()]);
  const settings = getPublicData(settingsResponse) ?? {};
  return { settings, profile: mergePublicProfile(getPublicData(profileResponse), settings) };
});

export type PublicSite = Awaited<ReturnType<typeof getPublicSite>>;
