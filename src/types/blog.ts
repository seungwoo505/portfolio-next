export interface BlogPost {
  home_order?: number;
  heading_mode?: 'auto' | 'hide' | 'keep';
  id: string;
  title: string;
  content: string;
  content_json?: unknown;
  content_html?: string;
  content_text?: string;
  excerpt?: string;
  slug: string;
  is_published: boolean;
  featured?: boolean;
  is_featured?: boolean | 0 | 1 | null;
  featured_image?: string;
  meta_title?: string;
  meta_description?: string;
  meta_keywords?: string;
  view_count?: number;
  reading_time?: number | null;
  read_time_minutes?: number;
  created_at: string;
  updated_at: string;
  published_at?: string;
  tags?: BlogTag[];
  tag_details?: BlogTag[];
}
export interface BlogTag {
  id: string;
  name: string;
  slug: string;
  description?: string;
  color?: string;
  type?: 'blog' | 'project' | 'general';
  post_count?: number;
}

export type RawBlogPost = Omit<BlogPost, 'tags'> & { tags?: Array<string | BlogTag> };
