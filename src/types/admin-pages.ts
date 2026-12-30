import type { ExperienceDates } from '@/lib/experience';
import { AdminUser } from './user';
import { Skill } from './skill';

export interface AdminBlogPostForm {
  home_order: number;
  heading_mode: 'auto' | 'hide' | 'keep';
  title: string;
  content: string;
  content_json?: unknown;
  content_html?: string;
  content_text?: string;
  excerpt: string;
  slug: string;
  meta_title: string;
  meta_description: string;
  meta_keywords: string;
  featured_image: string;
  is_published: boolean;
  is_featured: boolean;
  tags: string[];
}

export interface AdminTagOption {
  id: string;
  name: string;
  color: string;
  type?: 'blog' | 'project' | 'general';
}

export interface AdminBlogTag {
  id: string;
  name: string;
  slug: string;
  description?: string;
  color?: string;
  type: 'blog' | 'project' | 'general';
  usage_count?: number;
  created_at: string;
  updated_at: string;
}

export interface AdminContactMessage {
  id: string;
  name: string;
  email: string;
  subject?: string;
  message: string;
  is_read?: 0 | 1 | boolean;
  status: 'unread' | 'read';
  created_at: string;
  ip_address?: string;
  user_agent?: string;
}

export interface AdminExperience extends ExperienceDates {
  type?: string;
  id: string;
  title: string;
  company?: string | null;
  company_or_institution?: string | null;
  description?: string;
  achievements?: string[];
  created_at: string;
  updated_at: string;
}

export interface AdminInterest {
  id: string;
  title: string;
  description?: string;
  icon?: string;
  category: 'technical' | 'personal';
  display_order: number;
  created_at: string;
  updated_at: string;
}

export interface AdminActivityLog {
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

export interface AdminProjectForm {
  title: string;
  slug: string;
  description: string;
  content: string;
  content_json?: unknown;
  content_html?: string;
  content_text?: string;
  excerpt: string;
  meta_title: string;
  meta_description: string;
  featured_image: string;
  thumbnail_image: string;
  gallery?: Array<{ key: string; image_url: string; alt_text: string }>;
  project_url: string;
  github_url: string;
  tags: string[];
  start_date: string;
  end_date: string;
  is_featured: boolean;
  is_published: boolean;
  status: 'planned' | 'in_progress' | 'on_hold' | 'completed';
  is_operating: boolean;
  period_label: string;
  legacy_cover_file: string;
  display_order: number;
  meta_keywords?: string;
}

export interface AdminProjectSummary {
  id: string;
  title: string;
  description: string;
  content: string;
  content_json?: unknown;
  content_html?: string;
  content_text?: string;
  excerpt?: string;
  meta_title?: string;
  meta_description?: string;
  meta_keywords?: string;
  featured_image: string;
  project_url: string;
  github_url: string;
  tags: string[];
  start_date: string;
  end_date: string;
  featured: boolean;
  is_published: boolean;
  slug: string;
  created_at: string;
  updated_at: string;
  view_count?: number;
}

export interface AdminSettingEntry {
  revision?: string | null;
  inactive?: boolean;
  value: string | number | boolean | string[] | Record<string, unknown> | null;
  type: 'string' | 'number' | 'boolean' | 'json';
  is_public: boolean | 0 | 1 | null;
  description: string;
  updated_at: string;
}

export type AdminSettingsMap = Record<string, AdminSettingEntry>;

export interface AdminEditUserForm {
  username: string;
  email: string;
  role: 'super_admin' | 'admin' | 'editor';
  status: 'active' | 'inactive';
  is_active: number | boolean;
  newPassword?: string;
  confirmPassword?: string;
}

export interface AdminDashboardStats {
  blog: {
    total: number;
    published: number;
    drafts: number;
  };
  projects: {
    total: number;
    featured: number;
  };
  contacts: {
    total: number;
    unread: number;
  };
  activities: {
    total: number;
    today: number;
  };
}

export interface AdminNewUserModalProps {
  isOpen: boolean;
  onClose: () => void;
  onUserCreated: (user: AdminUser) => void;
}

export interface AdminUserForm {
  username: string;
  email: string;
  password: string;
  confirmPassword: string;
  role: 'super_admin' | 'admin' | 'editor';
  status: 'active' | 'inactive';
}

export interface AdminSkillModalProps {
  isOpen: boolean;
  onClose: () => void;
  skill?: Skill | null;
  onSave: (skill: Partial<Skill>) => Promise<{ success: boolean; message?: string }>;
  categories: Array<{ id: string; name: string }>;
  keepOpenOnSuccess?: boolean;
}
