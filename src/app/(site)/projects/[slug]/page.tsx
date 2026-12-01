import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { cache } from "react";
import ProjectDetailClient from "./ProjectDetailClient";
import { generateMetadata as createMetadata } from "@/lib/seo";
import { serverFetch, ServerFetchError } from "@/lib/server-fetch";
import { renderServerRichText } from "@/lib/server-rich-text";
import { normalizeImageUrl } from "@/utils/image-url";
import type { Project } from "@/types";

const SITE_URL = "https://seungwoo.i234.me";

type ProjectDetailPageProps = {
  params: Promise<{
    slug: string;
  }>;
};

function decodeSlug(slug: string): string {
  try {
    return decodeURIComponent(slug);
  } catch {
    return slug;
  }
}

function getProjectUrl(slug: string): string {
  return `/projects/${encodeURIComponent(slug)}`;
}

function getTagNames(tags: Project["tags"]): string[] {
  return Array.isArray(tags)
    ? tags.map((tag) => (typeof tag === "string" ? tag : tag.name)).filter(Boolean)
    : [];
}

function getDescription(project: Project): string {
  return (
    project.excerpt ||
    project.meta_description ||
    project.description ||
    project.content_text?.slice(0, 160) ||
    "웹 개발자 승우의 프로젝트입니다."
  );
}

function getProjectImage(project: Project): string | undefined {
  const image = normalizeImageUrl(project.featured_image || project.image_url);
  if (!image) return undefined;

  try {
    const url = new URL(image, SITE_URL);
    return url.protocol === "http:" || url.protocol === "https:"
      ? url.toString()
      : undefined;
  } catch {
    return undefined;
  }
}

const getProject = cache(async (slug: string): Promise<Project | null> => {
  try {
    const response = await serverFetch<Project>(
      `/public/projects/${encodeURIComponent(slug)}`
    );
    if (!response?.success || !response.data) {
      throw new Error(response?.message || "프로젝트 정보를 불러오지 못했습니다.");
    }
    return response.data;
  } catch (error) {
    if (error instanceof ServerFetchError && error.status === 404) return null;
    throw error;
  }
});

function toJsonLd(data: unknown): string {
  return JSON.stringify(data).replace(/</g, "\\u003c");
}

function createProjectStructuredData(project: Project, slug: string) {
  const path = getProjectUrl(slug);
  const url = `${SITE_URL}${path}`;
  const image = getProjectImage(project);
  const tagNames = getTagNames(project.tags);

  return {
    "@context": "https://schema.org",
    "@type": "CreativeWork",
    name: project.title,
    description: getDescription(project),
    author: {
      "@type": "Person",
      name: "승우",
      url: SITE_URL,
    },
    url,
    image: image
      ? {
          "@type": "ImageObject",
          url: image,
          width: 1200,
          height: 630,
        }
      : undefined,
    dateCreated: project.start_date,
    dateModified: project.updated_at,
    keywords: project.meta_keywords
      ? project.meta_keywords.split(",").map((keyword) => keyword.trim())
      : tagNames,
    about: tagNames,
    isPartOf: {
      "@type": "WebSite",
      name: "승우의 포트폴리오",
      url: SITE_URL,
    },
    mainEntity: {
      "@type": "SoftwareApplication",
      name: project.title,
      description: getDescription(project),
      applicationCategory: "WebApplication",
      operatingSystem: "Web Browser",
      offers: {
        "@type": "Offer",
        price: "0",
        priceCurrency: "KRW",
      },
      url: project.demo_url || project.project_url,
      downloadUrl: project.github_url,
      screenshot: image,
    },
  };
}

export async function generateMetadata({
  params,
}: ProjectDetailPageProps): Promise<Metadata> {
  const { slug: rawSlug } = await params;
  const slug = decodeSlug(rawSlug);
  const project = await getProject(slug);

  if (!project) {
    return createMetadata({
      title: "프로젝트 상세",
      description: "요청한 프로젝트를 찾을 수 없습니다.",
      image: "/og-image.svg",
      url: getProjectUrl(slug),
    });
  }

  const tags = getTagNames(project.tags);

  return createMetadata({
    title: project.title,
    description: getDescription(project),
    keywords:
      project.meta_keywords ||
      (tags.length ? tags.join(", ") : "웹개발, 프로젝트, React, Next.js"),
    image: getProjectImage(project) || "/og-image.svg",
    url: getProjectUrl(slug),
    tags,
  });
}

export default async function ProjectDetailPage({
  params,
}: ProjectDetailPageProps) {
  const { slug: rawSlug } = await params;
  const slug = decodeSlug(rawSlug);
  const project = await getProject(slug);

  if (!project) {
    notFound();
  }

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: toJsonLd(createProjectStructuredData(project, slug)),
        }}
      />
      <ProjectDetailClient
        key={slug}
        slug={slug}
        initialProject={{ ...project, content_html: undefined, content_json: undefined, content: undefined }}
        initialContentHtml={renderServerRichText(project)}
        hasInitialContent={Boolean(project.content_html?.trim() || project.content?.trim())}
      />
    </>
  );
}
