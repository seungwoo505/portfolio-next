import { displayOptions } from '@/lib/display-options';
import ClientHome from "../components/ClientHome";
import { readLayout, readLimit, type SectionId } from "@/lib/site-content";
import { siteLabel } from "@/lib/public-settings";
import type { Metadata } from "next";
import { serverFetch } from "@/lib/server-fetch";
import { homeContributions } from "@/lib/contribution-showcase";
import { toHomePersonalInfo, toHomePost, toHomeProject, toHomeSkill } from "@/lib/home-payload";
import { generateMetadata as createMetadata } from "@/lib/seo";
import { getPublicProfile, getPublicSettings, getPublicSite, mergePublicProfile } from "@/lib/public-site-data";
import type { BlogPost, Contribution } from "@/types";
import type { HomePageData, HomeSection } from "../components/home/homeTypes";

async function loadHomeSettings() {
  const response = await getPublicSettings().catch(() => null);
  return response?.success ? response.data : undefined;
}

export async function generateMetadata(): Promise<Metadata> {
  return createMetadata({ url: '/' }, await getPublicSite());
}

async function getHomeData(): Promise<HomePageData | null> {
  const settings = await loadHomeSettings();
  if (settings?.maintenance_mode) return null;
  const sections = readLayout(settings?.home_layout);
  const visible = (section: SectionId) => sections.some(item => item.id === section && item.visible);
  const showBlog = settings?.enable_blog !== false;
  const showProjects = settings?.enable_projects !== false;
  const display = displayOptions(settings?.display_options);
  const homeSettings = {
    display_options: settings?.display_options,
    enable_rss: settings?.enable_rss, canonical_scope: settings?.canonical_scope, canonical_url: settings?.canonical_url,
    page_content: settings?.page_content, home_layout: settings?.home_layout,
    hero_image_light: settings?.hero_image_light, hero_image_dark: settings?.hero_image_dark,
    home_technology_limit: settings?.home_technology_limit,
    home_post_limit: settings?.home_post_limit, home_project_limit: settings?.home_project_limit,
  };
  const failedSections: HomeSection[] = [];

  async function loadItems<T>(key: HomeSection, path: string, enabled = true): Promise<T[]> {
    if (!enabled) return [];
    const limit = key === 'blog' ? readLimit('home_post_limit', settings?.home_post_limit)
      : readLimit('home_project_limit', settings?.home_project_limit);
    const searchParams = { limit, featured: true, view: 'list', projection: 'home' };
    const response = await serverFetch<T[]>(path, key === 'skills' ? undefined : { searchParams }).catch(() => null);
    if (response?.success && Array.isArray(response.data)) return response.data;
    failedSections.push(key);
    return [];
  }

  const [posts, projects, skills, profile, contributions] = await Promise.all([
    loadItems<BlogPost>('blog', '/public/posts', showBlog && visible('blog')),
    loadItems<unknown>('projects', '/public/projects', showProjects && visible('projects')),
    loadItems<HomePageData['skills'][number]>('skills', '/public/skills/featured', visible('skills')),
    visible('hero') ? getPublicProfile().catch(() => null) : null,
    visible('contributions') ? serverFetch<Contribution[]>('/public/contributions').catch(() => null) : null,
  ]);
  if (visible('hero') && !profile?.success) failedSections.push('profile');
  const personalInfo = toHomePersonalInfo(mergePublicProfile(profile?.success ? profile.data : null, settings));
  return {
    homeSettings,
    blogPosts: posts.map(post => toHomePost(post, display.homeLength)),
    projects: projects.map(toHomeProject),
    skills: skills.map(toHomeSkill).filter(skill => skill.name),
    ...homeContributions(contributions),
    personalInfo: profile?.success || Object.values(personalInfo ?? {}).some(Boolean) ? personalInfo : undefined,
    siteTitle: siteLabel(settings),
    settingsUnavailable: !settings,
    failedSections, showBlog, showProjects,
  };
}

export default async function Home() {
  const data = await getHomeData();
  return data && <ClientHome {...data} loading={false} />;
}
