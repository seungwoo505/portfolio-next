export interface ContactMessage {
  name: string;
  email: string;
  subject?: string;
  message: string;
  [key: string]: unknown;
}
export interface Interest {
  id: string;
  title: string;
  description?: string;
  icon?: string;
  category: 'technical' | 'personal';
  display_order: number;
  created_at: string;
  updated_at: string;
}
export interface ActivityLog {
  id: string;
  user_id: string;
  username: string;
  action: string;
  resource_type: string;
  resource_id?: string;
  resource_name?: string;
  details?: string;
  ip_address?: string;
  user_agent?: string;
  created_at: string;
}
export interface ApiResponse<T> {
  success: boolean;
  data?: T;
  message?: string;
  error?: string;
  code?: string;
  retryAfter?: number;
  needsOtp?: boolean;
  next?: number | null;
  pagination?: {
    page: number;
    limit: number;
    total: number;
    totalPages?: number;
  };
}
export interface SiteSettings {
  display_options?: Partial<import('@/lib/display-options').DisplayOptions>;
  page_content?: Partial<import('@/lib/site-content').PageCopy>;
  home_layout?: import('@/lib/site-content').HomeLayout;
  header_links?: import('@/lib/site-content').MenuItem[];
  footer_links?: import('@/lib/site-content').MenuItem[];
  technology_aliases?: import('@/lib/site-content').TechnologyAlias[];
  home_project_limit?: number;
  home_post_limit?: number;
  home_technology_limit?: number;
  blog_tag_limit?: number;
  blog_featured_limit?: number;
  hero_image_light?: string;
  hero_image_dark?: string;
  rss_item_limit?: number;
  canonical_scope?: 'home' | 'site';
  canonical_url?: string;
  site_title?: string;
  site_logo?: string;
  show_animations?: boolean;
  business_hours?: string;
  site_description?: string;
  meta_keywords?: string;
  meta_author?: string;
  primary_color?: string;
  secondary_color?: string;
  font_family?: string;
  dark_mode?: 'light' | 'dark' | 'system';
  contact_phone?: string;
  contact_address?: string;
  enable_comments?: boolean;
  maintenance_mode?: boolean;
  enable_rss?: boolean;
  contact_email?: string;
  posts_per_page?: number;
  projects_per_page?: number;
  enable_blog?: boolean;
  enable_projects?: boolean;
  enable_search?: boolean;
  personal_bio?: string;
  personal_github_url?: string;
  intro_github_url?: string;
  social_github?: string;
  search_enabled?: boolean;
  github_url?: string;
  linkedin_url?: string;
  twitter_url?: string;
  instagram_url?: string;
  contact_description?: string;
  enable_contact_form?: boolean | null;
  contact_enabled?: boolean | null;
  contact_form_name_placeholder?: string;
  contact_form_email_placeholder?: string;
  contact_form_subject_placeholder?: string;
  contact_form_message_placeholder?: string;
  contact_form_submit_text?: string;
  contact_form_success_message?: string;
  contact_form_error_message?: string;
}
