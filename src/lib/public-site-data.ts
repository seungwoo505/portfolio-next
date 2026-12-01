import { cache } from 'react';
import { serverFetch } from '@/lib/server-fetch';
import type { AboutPersonalInfo, ApiResponse, SitePublicSettings, SiteSettings } from '@/types';

type PublicSettings = SitePublicSettings & SiteSettings & Record<string, unknown>;

export const getPublicSettings = cache(() => serverFetch<PublicSettings>('/public/settings'));
export const getPublicProfile = cache(() => serverFetch<AboutPersonalInfo>('/public/profile'));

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

export function mergePublicProfile(profile: AboutPersonalInfo = {}, settings: Partial<PublicSettings> = {}): AboutPersonalInfo {
  const merged = { ...profile };
  for (const field of Object.keys(PROFILE_FIELDS) as (keyof typeof PROFILE_FIELDS)[]) {
    const alias = PROFILE_FIELDS[field];
    const value = [settings[`personal_${alias}`], settings[`intro_${alias}`]]
      .find(setting => typeof setting === 'string' && setting.trim());
    if (typeof value === 'string') merged[field] = value;
  }
  merged.email ||= settings.contact_email;
  return merged;
}
