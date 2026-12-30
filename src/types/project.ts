export interface ProjectForm {
  title: string;
  slug: string;
  description: string;
  content: string;
  content_json?: unknown;
  content_html?: string;
  content_text?: string;
  featured_image: string;
  project_url: string;
  github_url: string;
  tags: string[];
  start_date: string;
  end_date: string;
  is_featured: boolean;
  is_published: boolean;
  is_ongoing: boolean;
  meta_keywords?: string;
}
export interface AvailableTag {
  id: string;
  name: string;
  color: string;
  type: string;
}
export interface Project {
  id: string;
  title: string;
  description: string | null;
  short_description?: string;
  long_description?: string;
  detailed_description?: string;
  content?: string; 
  content_json?: unknown;
  content_html?: string;
  content_text?: string;
  excerpt?: string; 
  meta_title?: string;
  meta_description?: string; 
  meta_keywords?: string; 
  technologies?: string;
  github_url?: string;
  demo_url?: string;
  project_url?: string;
  image_url?: string;
  featured_image?: string;
  featured_image_bytes?: number | null;
  thumbnail_image?: string | null;
  slug: string;
  status: 'planned' | 'planning' | 'in_progress' | 'completed' | 'on_hold';
  featured: boolean;
  is_featured?: boolean | 0 | 1;
  is_published?: boolean | 0 | 1;
  is_ongoing?: boolean | 0 | 1;
  is_operating?: boolean | 0 | 1;
  period_label?: string | null;
  legacy_cover_file?: string | null;
  start_date?: string;
  end_date?: string;
  view_count?: number;
  display_order: number;
  created_at: string;
  updated_at: string;
  tags?: Array<{ 
    id: string; 
    name: string; 
    slug: string; 
    description?: string; 
    color?: string; 
    type?: string; 
    usage_count?: number; 
    created_at?: string; 
    updated_at?: string; 
  }> | string[];
  skills?: Array<{ 
    id: string; 
    name: string; 
    slug?: string; 
    description?: string; 
    color?: string; 
    type?: string; 
    usage_count?: number; 
    created_at?: string; 
    updated_at?: string; 
  }> | string[];
  images?: Array<string | { id?: number; image_url: string; alt_text?: string | null }>;
}
