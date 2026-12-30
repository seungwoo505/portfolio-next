import type { SiteSettings } from '@/types';
import type { Contribution, PullRequestLink } from '@/types/contribution';

export interface HomePost {
  id: string;
  title: string;
  excerpt?: string;
  slug: string;
  created_at: string;
  published_at?: string;
  view_count?: number;
}

export interface HomeProject {
  id: string;
  title: string;
  description: string;
  excerpt?: string;
  slug: string;
  featured: boolean;
  image_url?: string;
  tags?: string[];
  skills?: string[];
  view_count?: number;
}

export interface HomeSkill {
  id: string;
  name: string;
  category_name?: string;
}

export interface HomePersonalInfo {
  full_name?: string;
  title?: string;
  name?: string;
  bio?: string;
  about?: string;
  github_url?: string;
}

export type HomeSection = 'profile' | 'blog' | 'projects' | 'skills';

export interface HomePageData {
  homeSettings?: Pick<SiteSettings, 'display_options' | 'page_content' | 'enable_rss' | 'canonical_scope' | 'canonical_url' | 'home_layout' | 'hero_image_light' | 'hero_image_dark' | 'home_project_limit' | 'home_post_limit' | 'home_technology_limit'>;
  siteTitle?: string;
  settingsUnavailable?: boolean;
  failedSections: HomeSection[];
  showBlog: boolean;
  showProjects: boolean;
  blogPosts: HomePost[];
  projects: HomeProject[];
  skills: HomeSkill[];
  contributions?: Contribution[];
  allPullRequests?: PullRequestLink;
  personalInfo?: HomePersonalInfo;
}

export interface ClientHomeProps extends Partial<HomePageData> {
  loading?: boolean;
  error?: string;
}
