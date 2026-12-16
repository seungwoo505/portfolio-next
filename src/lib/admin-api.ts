import type {
  ActivityLog,
  AdminDashboardStats,
  AdminLoginResponse,
  AdminProfileResponse,
  AdminUser,
  BlogPost,
  BlogTag,
  ContactMessage,
  Project,
  Skill,
  SkillCategory,
  ApiResponse,
} from "@/types";
import { api } from "@/lib/api-client";
import { authApi } from "@/lib/auth-api-client";

type ListParams = { page?: number; limit?: number; status?: 'all' | 'draft' | 'published' };
type Count = string | number | null;
type DashboardResponse = {
  blog: { total: Count; published: Count; drafts: Count };
  projects: { total: Count; featured: Count };
  contacts: { total: Count; unread: Count };
  activities: { total_activities: Count; today: Count };
};

async function getDashboard(): Promise<ApiResponse<AdminDashboardStats>> {
  const { data, ...response } = await authApi.get<DashboardResponse>("/admin/dashboard");
  if (!response.success || !data) return response;
  const { blog, projects, contacts, activities } = data;
  return {
    ...response,
    data: {
      blog: { total: Number(blog.total), published: Number(blog.published), drafts: Number(blog.drafts) },
      projects: { total: Number(projects.total), featured: Number(projects.featured) },
      contacts: { total: Number(contacts.total), unread: Number(contacts.unread) },
      activities: { total: Number(activities.total_activities), today: Number(activities.today) },
    },
  };
}

export const skillApi = {
  getSkills: () => authApi.get<Skill[]>("/admin/skills"),
  getCategories: () => authApi.get<SkillCategory[]>("/admin/skills/categories"),
  createSkill: (skill: Partial<Skill>) =>
    authApi.post<Skill>("/admin/skills", skill),
  updateSkill: (id: string, skill: Partial<Skill>) =>
    authApi.put<Skill>(`/admin/skills/${id}`, skill),
  deleteSkill: (id: string) => authApi.delete(`/admin/skills/${id}`),
  toggleFeatured: (id: string, isFeatured: boolean) =>
    authApi.patch<Skill>(`/admin/skills/${id}/featured`, {
      is_featured: isFeatured,
    }),
  updateOrder: (id: string, order: number) =>
    authApi.patch<Skill>(`/admin/skills/${id}/order`, {
      display_order: order,
    }),
};

export const adminApi = {
  login: (username: string, password: string, otp?: string) =>
    api.post<AdminLoginResponse>("/admin/login", { username, password, ...(otp ? { otp } : {}) }),
  logout: () => authApi.post<{ message: string }>("/admin/logout"),
  refresh: (refreshToken: string) =>
    api.post<{ token: string }>("/admin/refresh", { refreshToken }),
  getMe: () => authApi.get<AdminProfileResponse>("/admin/me"),
  changePassword: (oldPassword: string, newPassword: string) =>
    authApi.put<{ message: string }>("/admin/password", {
      oldPassword,
      newPassword,
    }),
  getDashboard,
  getStats: getDashboard,
  blog: {
    getPosts: (params?: ListParams) =>
      authApi.get<BlogPost[]>("/admin/blog/posts", params),
    getPost: (id: string) =>
      authApi.get<BlogPost>(`/admin/blog/posts/slug/${encodeURIComponent(id)}`),
    createPost: (post: Partial<BlogPost>) =>
      authApi.post<BlogPost>("/admin/blog/posts", post),
    updatePost: (id: string, post: Partial<BlogPost>) =>
      authApi.put<BlogPost>(`/admin/blog/posts/slug/${encodeURIComponent(id)}`, post),
    deletePost: (id: string) =>
      authApi.delete<{ message: string }>(`/admin/blog/posts/slug/${encodeURIComponent(id)}`),
    publishPost: (id: string) =>
      authApi.put<{ message: string }>(
        `/admin/blog/posts/slug/${encodeURIComponent(id)}/publish`,
        { is_published: true }
      ),
    unpublishPost: (id: string) =>
      authApi.put<{ message: string }>(
        `/admin/blog/posts/slug/${encodeURIComponent(id)}/publish`,
        { is_published: false }
      ),
  },
  tags: {
    getTags: () => authApi.get<BlogTag[]>("/admin/tags"),
    createTag: (tag: Partial<BlogTag>) =>
      authApi.post<BlogTag>("/admin/tags", tag),
    updateTag: (id: string, tag: Partial<BlogTag>) =>
      authApi.put<BlogTag>(`/admin/tags/${id}`, tag),
    deleteTag: (id: string) =>
      authApi.delete<{ message: string }>(`/admin/tags/${id}`),
  },
  contacts: {
    getMessages: (params?: { page?: number; limit?: number; unread?: boolean }) =>
      authApi.get<ContactMessage[]>("/admin/contacts", params),
    markAsRead: (id: string) =>
      authApi.put<{ message: string }>(`/admin/contacts/${id}/read`),
    deleteMessage: (id: string) =>
      authApi.delete<{ message: string }>(`/admin/contacts/${id}`),
  },
  projects: {
    getProjects: (params?: ListParams & { featured?: boolean }) =>
      authApi.get<Project[]>("/admin/projects", params),
    getProject: (id: string) =>
      authApi.get<Project>(`/admin/projects/slug/${encodeURIComponent(id)}`),
    createProject: (project: Partial<Project>) =>
      authApi.post<Project>("/admin/projects", project),
    updateProject: (id: string, project: Partial<Project>) =>
      authApi.put<Project>(`/admin/projects/slug/${encodeURIComponent(id)}`, project),
    deleteProject: (id: string) =>
      authApi.delete<{ message: string }>(`/admin/projects/slug/${encodeURIComponent(id)}`),
  },
  logs: {
    getLogs: (params?: {
      page?: number;
      limit?: number;
      user_id?: string;
      action?: string;
    }) => authApi.get<ActivityLog[]>("/admin/logs", params),
  },
  users: {
    getUsers: () => authApi.get<AdminUser[]>("/admin/users"),
    createUser: (user: Partial<AdminUser>) =>
      authApi.post<AdminUser>("/admin/users", user),
    updateUser: (id: string, user: Partial<AdminUser>) =>
      authApi.put<AdminUser>(`/admin/users/${id}`, user),
    deleteUser: (id: string) =>
      authApi.delete<{ message: string }>(`/admin/users/${id}`),
  },
};
