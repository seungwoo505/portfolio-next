import { projectPreview } from './project-preview';
import { profileGithub, publicText } from './public-settings';
import { isProjectFlagEnabled, technologyNames } from '@/utils/project-state';
import { contentText, summaryText } from './content-summary';
import type {
  HomePersonalInfo,
  HomePost,
  HomeProject,
  HomeSkill,
} from "@/app/components/home/homeTypes";

// 홈에서는 본문을 사용하지 않으므로 기존 표시용 요약을 데이터 경계에서 계산합니다.
export function toHomePost(post: HomePost & { content?: string; content_html?: string; content_text?: string }, limit = 140): HomePost {
  return {
    id: post.id,
    title: post.title,
    excerpt: post.excerpt?.trim() ? post.excerpt : summaryText(post.content?.replace(/<[^>]*>/g, '') || contentText(post), limit),
    slug: post.slug,
    created_at: post.created_at,
    published_at: post.published_at,
    view_count: post.view_count,
  };
}

export function toHomeProject(project: unknown): HomeProject {
  const value = project as Record<string, unknown>;
  return {
    id: String(value.id || ''),
    title: String(value.title || ''),
    description: String(value.description || ''),
    excerpt: value.excerpt ? String(value.excerpt) : undefined,
    slug: String(value.slug || ''),
    featured: isProjectFlagEnabled(value.is_featured ?? value.featured),
    image_url: projectPreview(value.thumbnail_image, publicText(value.image_url) || publicText(value.featured_image)),
    tags: technologyNames(value.tags),
    skills: technologyNames(value.skills),
    view_count: typeof value.view_count === 'number' ? value.view_count : undefined,
  };
}

export function toHomeSkill(skill: HomeSkill): HomeSkill {
  return { id: skill.id, name: publicText(skill.name), category_name: publicText(skill.category_name) || undefined };
}

export function toHomePersonalInfo(personalInfo?: HomePersonalInfo): HomePersonalInfo | undefined {
  if (!personalInfo) return undefined;
  if (!Object.keys(personalInfo).length) return {};
  return {
    full_name: personalInfo.full_name,
    title: personalInfo.title,
    name: personalInfo.name,
    bio: personalInfo.bio,
    about: personalInfo.about,
    github_url: profileGithub(personalInfo.github_url),
  };
}
