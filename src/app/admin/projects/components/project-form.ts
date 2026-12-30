import type { AdminProjectForm, AdminTagOption } from '@/types';

export const initialFormData: AdminProjectForm = {
  title: "",
  slug: "",
  description: "",
  content: "",
  content_json: null,
  content_html: "",
  content_text: "",
  excerpt: "",
  meta_title: "",
  meta_description: "",
  featured_image: "",
  thumbnail_image: "",
  project_url: "",
  github_url: "",
  tags: [],
  start_date: "",
  end_date: "",
  is_featured: false,
  is_published: false,
  status: "completed",
  is_operating: false,
  period_label: "",
  legacy_cover_file: "",
  display_order: 0,
  meta_keywords: "",
};

export function requiresStartDate(status: AdminProjectForm['status']) {
  return status === 'in_progress' || status === 'completed';
}

export function projectFormError(form: AdminProjectForm) {
  if (!form.title.trim()) return '제목을 입력해 주세요.';
  if (![form.description, form.excerpt, form.content_text, form.content, form.meta_description].some(value => value?.trim())) {
    return '한 줄 소개, 요약, 상세 내용, 검색 설명 중 하나를 입력해 주세요.';
  }
  if (requiresStartDate(form.status) && !form.start_date) return '시작일을 입력해 주세요.';
  if (form.status === 'completed' && !form.end_date) return '종료일을 입력해 주세요.';
}

export function projectPayload(formData: AdminProjectForm, selectedTags: AdminTagOption[], originalSlug?: string) {
  return {
    title: formData.title,
    ...(formData.slug !== originalSlug && { slug: formData.slug }),
    description: formData.description.trim() || null,
    content: formData.content,
    content_json: formData.content_json ?? null,
    content_html: formData.content_html || null,
    content_text: formData.content_text || null,
    excerpt: formData.excerpt.trim() || null,
    meta_title: formData.meta_title.trim() || null,
    meta_description: formData.meta_description.trim() || null,
    featured_image: formData.featured_image || null,
    thumbnail_image: formData.thumbnail_image.trim() || null,
    images: formData.gallery?.filter(item => item.image_url.trim()).map(({ image_url, alt_text }) => ({ image_url, alt_text })),
    project_url: formData.project_url || null,
    github_url: formData.github_url || null,
    tags: selectedTags.map((tag) => tag.name),
    start_date: formData.start_date || null,
    end_date: formData.status === 'in_progress' ? null : formData.end_date || null,
    is_featured: formData.is_featured,
    is_published: formData.is_published,
    status: formData.status,
    is_ongoing: formData.status === 'in_progress',
    is_operating: formData.is_operating,
    period_label: formData.period_label.trim() || null,
    legacy_cover_file: formData.legacy_cover_file.trim() || null,
    display_order: formData.display_order,
    meta_keywords: formData.meta_keywords || null,
  };
}
