import ClientHome from "../components/ClientHome";
import { siteLabel } from "@/lib/public-settings";
import type { Metadata } from "next";
import { serverFetch } from "@/lib/server-fetch";
import { homeContributions } from "@/lib/contribution-showcase";
import { toHomePersonalInfo, toHomePost, toHomeProject, toHomeSkill } from "@/lib/home-payload";
import { generateMetadata as createMetadata } from "@/lib/seo";
import { getPublicProfile, getPublicSettings, getPublicSite, mergePublicProfile } from "@/lib/public-site-data";
import type { BlogPost, Contribution } from "@/types";
import type { HomePageData, HomeSection } from "../components/home/homeTypes";

async function homeSettings() {
  const response = await getPublicSettings().catch(() => null);
  return response?.success ? response.data : undefined;
}

export async function generateMetadata(): Promise<Metadata> {
  return createMetadata({ url: '/' }, await getPublicSite());
}

async function getHomeData(): Promise<HomePageData | null> {
  const settings = await homeSettings();
  if (settings?.maintenance_mode) return null;
  const showBlog = settings?.enable_blog !== false;
  const showProjects = settings?.enable_projects !== false;
  const searchParams = { limit: 2, featured: true, view: 'list', projection: 'home' };
  const failedSections: HomeSection[] = [];

  async function loadItems<T>(key: HomeSection, path: string, enabled = true): Promise<T[]> {
    if (!enabled) return [];
    const response = await serverFetch<T[]>(path, key === 'skills' ? undefined : { searchParams }).catch(() => null);
    if (response?.success && Array.isArray(response.data)) return response.data;
    failedSections.push(key);
    return [];
  }

  const [posts, projects, skills, profile, contributions] = await Promise.all([
    loadItems<BlogPost>('blog', '/public/posts', showBlog),
    loadItems<unknown>('projects', '/public/projects', showProjects),
    loadItems<HomePageData['skills'][number]>('skills', '/public/skills/featured'),
    getPublicProfile().catch(() => null),
    serverFetch<Contribution[]>('/public/contributions').catch(() => null),
  ]);
  if (!profile?.success) failedSections.push('profile');
  const personalInfo = toHomePersonalInfo(mergePublicProfile(profile?.success ? profile.data : null, settings));
  return {
    blogPosts: posts.map(toHomePost),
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
