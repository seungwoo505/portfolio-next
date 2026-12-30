import { displayOptions } from '@/lib/display-options';
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { cache } from "react";
import ProjectDetailClient from "./ProjectDetailClient";
import { contentImage, generateMetadata as createMetadata, pageAuthor, pageKeywords } from "@/lib/seo";
import { getPublicPage, type PublicSite } from "@/lib/public-site-data";
import { contentDate, projectText, summaryText } from "@/lib/content-summary";
import { serverFetch, ServerFetchError } from "@/lib/server-fetch";
import { renderProjectArticle } from "@/lib/server-rich-text";
import { projectLinks, technologyNames } from "@/utils/project-state";
import { publicOrigin, publicText, settingEnabled, siteLabel } from "@/lib/public-settings";
import { pageCopy } from "@/lib/site-content";
import { managedImage, mediaPath } from "@/lib/media";
import type { Project } from "@/types";

type ProjectDetailPageProps = {
  params: Promise<{
    slug: string;
  }>;
};

// 캐시된 재생기도 실행이 늦어질 수 있어 작은 표지의 재방문만 본문에서 먼저 처리한다.
const preloadSmallCover = String.raw`(function preload() {
  if (typeof customElements === 'undefined' || customElements.get('noonday-gif') || !performance.getEntriesByType) return;
  const net = navigator.connection;
  if (net?.saveData || ['slow-2g','2g','3g'].includes(net?.effectiveType) || (net?.downlink > 0 && net.downlink <= 1)) return;
  const page = performance.getEntriesByType('navigation')[0];
  if (page && !page.responseEnd && document.readyState === 'loading') {
    document.addEventListener('readystatechange', preload, { once: true });
    return;
  }
  if (!(page?.transferSize > 300 && page.encodedBodySize >= 8192 && page.responseStart > 0 &&
      page.responseEnd > page.responseStart && page.encodedBodySize * 0.008 / (page.responseEnd - page.responseStart) >= 10)) return;
  const cached = performance.getEntriesByType('resource').some(e => e.transferSize === 0 && e.encodedBodySize >= 14000 &&
    e.name.startsWith(location.origin + '/_next/static/') && e.name.endsWith('.css'));
  const src = document.querySelector('meta[name="noonday-cover"]')?.content;
  if (!cached || !/^\/api\/media\/[a-f0-9]{64}(?:-p)?\.gif$/.test(src)) return;
  const link = document.createElement('link');
  link.rel = 'preload';
  link.as = 'image';
  link.fetchPriority = 'high';
  link.href = src;
  link.dataset.cover = '';
  document.head.appendChild(link);
})();`;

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

function getDescription(project: Project, site: PublicSite): string {
  return publicText(project.meta_description) || publicText(project.excerpt) || publicText(project.description)
    || summaryText(projectText(project), displayOptions(site.settings.display_options).seoLength) || project.title;
}

async function getProject(slug: string): Promise<Project | null> {
  try {
    const response = await serverFetch<Project>(
      `/public/projects/${encodeURIComponent(slug)}`, { searchParams: { projection: 'detail' } }
    );
    if (!response?.success || !response.data) {
      throw new Error(response?.message || "프로젝트 정보를 불러오지 못했습니다.");
    }
    return response.data;
  } catch (error) {
    if (error instanceof ServerFetchError && error.status === 404) return null;
    throw error;
  }
}

const getPage = cache((slug: string) => getPublicPage(() => getProject(slug)));

function toJsonLd(data: unknown): string {
  return JSON.stringify(data).replace(/</g, "\\u003c");
}

function createProjectStructuredData(project: Project, slug: string, site: PublicSite) {
  const origin = publicOrigin(site.settings);
  const url = origin + getProjectUrl(slug);
  const author = pageAuthor(site);
  const { projectUrl, githubUrl } = projectLinks(project);
  const image = contentImage(publicText(project.featured_image) || project.image_url);
  const tags = technologyNames(project.tags);
  const keywords = pageKeywords(project.meta_keywords, tags);

  return {
    "@context": "https://schema.org",
    "@type": "CreativeWork",
    name: project.title,
    description: getDescription(project, site),
    author: author ? { "@type": "Person", name: author } : undefined,
    url,
    image: image ? { "@type": "ImageObject", url: image } : undefined,
    keywords: keywords.length ? keywords : undefined,
    dateCreated: contentDate(project.start_date),
    dateModified: contentDate(project.updated_at),
    about: tags.length ? tags : undefined,
    isPartOf: { "@type": "WebSite", name: siteLabel(site.settings), url: origin },
    mainEntity: {
      "@type": "CreativeWork",
      name: project.title,
      url: projectUrl,
      sameAs: githubUrl,
      screenshot: image,
    },
  };
}

export async function generateMetadata({
  params,
}: ProjectDetailPageProps): Promise<Metadata> {
  const { slug: rawSlug } = await params;
  const slug = decodeSlug(rawSlug);
  const { site, content: project } = await getPage(slug);
  if (site.settings.maintenance_mode) return createMetadata({ url: getProjectUrl(slug) }, site);

  if (!project) {
    return createMetadata({
      title: pageCopy(site.settings).notFoundProject,
      description: pageCopy(site.settings).notFoundHint,
      noIndex: true,
      url: getProjectUrl(slug),
    }, site);
  }

  const tags = technologyNames(project.tags);

  return createMetadata({
    title: publicText(project.meta_title) || project.title,
    description: getDescription(project, site),
    keywords: project.meta_keywords,
    image: contentImage(publicText(project.featured_image) || project.image_url),
    url: getProjectUrl(slug),
    tags,
  }, site);
}

export default async function ProjectDetailPage({
  params,
}: ProjectDetailPageProps) {
  const { slug: rawSlug } = await params;
  const slug = decodeSlug(rawSlug);
  const { site, content: project } = await getPage(slug);
  if (site.settings.maintenance_mode) return null;

  if (!project) {
    notFound();
  }

  const display = displayOptions(site.settings.display_options);
  const { html, items } = renderProjectArticle(project, display);
  const cover = mediaPath(project.featured_image?.trim() || '');
  const bytes = project.featured_image_bytes ?? 0;
  return (
    <>
      {managedImage(cover)?.extension === 'gif' && (
        <>
          <meta name="noonday-cover" content={cover} data-bytes={project.featured_image_bytes} />
          {bytes > 0 && bytes <= 2 * 1024 * 1024 && (
            <script dangerouslySetInnerHTML={{ __html: preloadSmallCover }} />
          )}
        </>
      )}
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: toJsonLd(createProjectStructuredData(project, slug, site)),
        }}
      />
      <ProjectDetailClient
        key={slug}
        slug={slug}
        display={display}
        copy={pageCopy(site.settings)}
        showRelated={settingEnabled(site.settings.enable_blog)}
        initialProject={{
          ...project, content_html: undefined, content_json: undefined, content: undefined,
          content_text: summaryText(projectText(project), display.projectLength), detailed_description: undefined, long_description: undefined,
        }}
        initialContentHtml={html}
        initialContents={items}
        hasInitialContent={Boolean(project.content_html?.trim() || project.content?.trim())}
      />
    </>
  );
}
