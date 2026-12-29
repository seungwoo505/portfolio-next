import type { MetadataRoute } from "next";
import { contentDate, postDate } from "@/lib/content-summary";
import { fetchAllPages } from "@/lib/paginated-api";
import { serverFetch } from "@/lib/server-fetch";
import { getPublicSettings } from "@/lib/public-site-data";
import { publicOrigin } from "@/lib/public-settings";
import type { BlogPost, Project } from "@/types";

const PUBLIC_LIST_PAGE_SIZE = 50;

type SitemapEntry = MetadataRoute.Sitemap[number];

function toLastModified(value?: string, fallback?: string) {
  const date = contentDate(value) || fallback;
  return date ? new Date(date) : undefined;
}

async function getBlogPostEntries(origin: string): Promise<SitemapEntry[]> {
  try {
    const response = await fetchAllPages<BlogPost>(
      ({ page, limit }) =>
        serverFetch<BlogPost[]>("/public/posts", {
          searchParams: {
            page,
            limit,
            view: "list",
            status: "published",
          },
        }),
      { pageSize: PUBLIC_LIST_PAGE_SIZE }
    );

    return (response.data || [])
      .filter((post) => post.slug)
      .map((post) => ({
        url: origin + `/blog/${encodeURIComponent(post.slug)}`,
        lastModified: toLastModified(post.updated_at, postDate(post)),
        changeFrequency: "weekly",
        priority: 0.8,
      }));
  } catch {
    return [];
  }
}

async function getProjectEntries(origin: string): Promise<SitemapEntry[]> {
  try {
    const response = await fetchAllPages<Project>(
      ({ page, limit }) =>
        serverFetch<Project[]>("/public/projects", {
          searchParams: {
            page,
            limit,
            view: "list",
            status: "published",
          },
        }),
      { pageSize: PUBLIC_LIST_PAGE_SIZE }
    );

    return (response.data || [])
      .filter((project) => project.slug)
      .map((project) => ({
        url: origin + `/projects/${encodeURIComponent(project.slug)}`,
        lastModified: toLastModified(project.updated_at),
        changeFrequency: "weekly",
        priority: 0.8,
      }));
  } catch {
    return [];
  }
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const response = await getPublicSettings().catch(() => null);
  const settings = response?.success ? response.data : undefined;
  const origin = publicOrigin(settings);
  const createUrl = (path = "") => origin + path;
  if (settings?.maintenance_mode === true) return [];
  const [blogPosts, projects] = await Promise.all([
    settings?.enable_blog === false ? [] : getBlogPostEntries(origin),
    settings?.enable_projects === false ? [] : getProjectEntries(origin),
  ]);

  const entries: SitemapEntry[] = [
    {
      url: createUrl(),
      changeFrequency: "weekly",
      priority: 1,
    },
    {
      url: createUrl("/blog"),
      changeFrequency: "daily",
      priority: 0.9,
    },
    {
      url: createUrl("/projects"),
      changeFrequency: "weekly",
      priority: 0.9,
    },
    {
      url: createUrl("/about"),
      changeFrequency: "monthly",
      priority: 0.7,
    },
    {
      url: createUrl("/contact"),
      changeFrequency: "monthly",
      priority: 0.6,
    },
    ...blogPosts,
    ...projects,
  ];
  return entries.filter(entry =>
    (entry.url !== createUrl('/blog') || settings?.enable_blog !== false)
    && (entry.url !== createUrl('/projects') || settings?.enable_projects !== false)
  );
}
