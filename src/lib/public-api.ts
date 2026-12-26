import type {
  ApiResponse,
  BlogPost,
  BlogTag,
  ContactMessage,
  Contribution,
  Interest,
  PersonalInfo,
  Project,
  Skill,
  SkillCategory,
} from "@/types";
import { api } from "@/lib/api-client";
import { fetchAllPages } from "@/lib/paginated-api";

export { api };

const PUBLIC_LIST_PAGE_SIZE = 50;

type ViewCountResult = { counted: boolean; view_count: number | null };

type BlogPostListParams = {
  limit?: number;
  page?: number;
  featured?: boolean;
  projection?: 'home' | 'body';
  view?: 'list';
  search?: string;
  tags?: string[];
  status?: "published" | "draft" | "all";
  sort?: "published_at" | "created_at" | "title" | "view_count" | "reading_time";
  order?: "asc" | "desc";
};

type ProjectListParams = {
  limit?: number;
  page?: number;
  featured?: boolean;
  projection?: 'home' | 'body';
  view?: 'list' | 'search';
  search?: string;
  tags?: string[];
  skills?: string[];
  status?: "published" | "draft" | "all";
  sort?: "created_at" | "title" | "view_count" | "display_order";
  order?: "asc" | "desc";
};

const getPosts = (params?: BlogPostListParams): Promise<ApiResponse<BlogPost[]>> => {
  const searchParams: Record<string, string | number | boolean> = {};
  if (params?.view) searchParams.view = params.view;
  if (params?.projection) searchParams.projection = params.projection;
  if (params?.limit) searchParams.limit = params.limit;
  if (params?.page) searchParams.page = params.page;
  if (params?.featured !== undefined) searchParams.featured = params.featured;
  if (params?.search) searchParams.search = params.search;
  if (params?.tags?.length) searchParams.tags = params.tags.join(",");
  if (params?.status) searchParams.status = params.status;
  if (params?.sort) searchParams.sort = params.sort;
  if (params?.order) searchParams.order = params.order;

  return api.get<BlogPost[]>("/public/posts", searchParams);
};

const getProjects = (params?: ProjectListParams): Promise<ApiResponse<Project[]>> => {
  const searchParams: Record<string, string | number | boolean> = {};
  if (params?.view) searchParams.view = params.view;
  if (params?.projection) searchParams.projection = params.projection;
  if (params?.limit) searchParams.limit = params.limit;
  if (params?.page) searchParams.page = params.page;
  if (params?.featured !== undefined) searchParams.featured = params.featured;
  if (params?.search) searchParams.search = params.search;
  if (params?.tags?.length) searchParams.tags = params.tags.join(",");
  if (params?.skills?.length) searchParams.skills = params.skills.join(",");
  if (params?.status) searchParams.status = params.status;
  if (params?.sort) searchParams.sort = params.sort;
  if (params?.order) searchParams.order = params.order;

  return api.get<Project[]>("/public/projects", searchParams);
};

export const blogApi = {
  getPosts,
  getAllPosts: (params?: Omit<BlogPostListParams, "limit" | "page">) =>
    fetchAllPages<BlogPost>(
      ({ page, limit }) => getPosts({ ...params, page, limit }),
      { pageSize: PUBLIC_LIST_PAGE_SIZE }
    ),
  getPostBySlug: (slug: string) => api.get<BlogPost>(`/public/posts/${encodeURIComponent(slug)}`),
  searchPosts: (query: string, limit?: number) =>
    api.get<BlogPost[]>("/public/posts", {
      search: query,
      ...(limit && { limit }),
    }),
  getTags: (popular?: boolean) =>
    api.get<BlogTag[]>("/public/tags", popular ? { popular: "true" } : undefined),
  getPostsByTag: (tagSlug: string, params?: { limit?: number; page?: number }) =>
    api.get<BlogPost[]>(`/public/posts/tag/${encodeURIComponent(tagSlug)}`, params),
  incrementViewCount: (slug: string) =>
    api.post<ViewCountResult>(`/public/posts/${encodeURIComponent(slug)}/view?t=${Date.now()}`),
};

export const projectApi = {
  getProjects,
  getAllProjects: (params?: Omit<ProjectListParams, "limit" | "page">) =>
    fetchAllPages<Project>(
      ({ page, limit }) => getProjects({ ...params, page, limit }),
      { pageSize: PUBLIC_LIST_PAGE_SIZE }
    ),
  getProject: (slug: string) => api.get<Project>(`/public/projects/${encodeURIComponent(slug)}`),
  getFeaturedProjects: () =>
    api.get<Project[]>("/public/projects", { featured: "true" }),
  incrementViewCount: (projectSlug: string) =>
    api.post<ViewCountResult>(
      `/public/projects/${encodeURIComponent(projectSlug)}/view?t=${Date.now()}`
    ),
};

export const contactApi = {
  sendMessage: (message: ContactMessage) =>
    api.post<{ id: number }>("/contact", message),
};

export const personalApi = {
  getPersonalInfo: () => api.get<PersonalInfo>("/public/profile"),
  getContributions: () => api.get<Contribution[]>("/public/contributions"),
  getSkills: () =>
    api.get<{
      skills: Skill[];
      categories: SkillCategory[];
      skillsByCategory: SkillCategory[];
    }>("/public/skills"),
  getFeaturedSkills: () => api.get<Skill[]>("/public/skills/featured"),
  getInterests: () => api.get<Interest[]>("/public/interests"),
  getInterestsByCategory: (category: "technical" | "personal") =>
    api.get<Interest[]>("/public/interests", { category }),
  getExperiencesTimeline: () =>
    api.get<unknown[]>("/public/experiences/timeline"),
};

export const generalApi = {
  async healthCheck() {
    const response: unknown = await api.get("/health");
    if (!response || typeof response !== "object"
      || !("status" in response) || response.status !== "healthy"
      || !("timestamp" in response) || typeof response.timestamp !== "string"
      || !("uptime" in response) || typeof response.uptime !== "string") {
      throw new Error("서버 상태 응답을 확인할 수 없습니다.");
    }
    return { status: response.status, timestamp: response.timestamp, uptime: response.uptime };
  },
};
