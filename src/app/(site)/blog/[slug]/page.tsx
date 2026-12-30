import { displayOptions } from '@/lib/display-options';
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { cache, Suspense } from "react";
import BlogPostClient from "./BlogPostClient";
import BlogComments from "./BlogComments";
import type { BlogComment } from "@/hooks/useCommentList";
import { getReadingTimeMinutes } from "@/lib/blog-reading-time";
import { contentImage, generateMetadata as createMetadata, pageAuthor, pageKeywords } from "@/lib/seo";
import { getPublicPage, type PublicSite } from "@/lib/public-site-data";
import { contentDate, contentText, postDate, summaryText } from "@/lib/content-summary";
import { serverFetch, ServerFetchError } from "@/lib/server-fetch";
import { renderServerArticle } from "@/lib/server-rich-text";
import { publicOrigin, publicText, settingEnabled, siteLabel } from "@/lib/public-settings";
import { pageCopy, type PageCopy } from "@/lib/site-content";
import type { BlogPost } from "@/types";

type BlogPostPageProps = {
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

function getBlogPostUrl(slug: string): string {
  return `/blog/${encodeURIComponent(slug)}`;
}

function getTagNames(tags: BlogPost["tags"]): string[] {
  return Array.isArray(tags)
    ? tags.map((tag) => (typeof tag === "string" ? tag : tag.name)).filter(Boolean)
    : [];
}

function getDescription(post: BlogPost, site: PublicSite): string {
  return publicText(post.meta_description) || publicText(post.excerpt)
    || summaryText(contentText(post), displayOptions(site.settings.display_options).seoLength) || post.title;
}

async function getPost(slug: string): Promise<BlogPost | null> {
  try {
    const response = await serverFetch<BlogPost>(
      `/public/posts/${encodeURIComponent(slug)}`, { searchParams: { projection: 'detail' } }
    );
    if (!response?.success || !response.data) {
      throw new Error(response?.message || "블로그 글을 불러오지 못했습니다.");
    }
    return response.data;
  } catch (error) {
    if (error instanceof ServerFetchError && error.status === 404) return null;
    throw error;
  }
}

const getPage = cache((slug: string) => getPublicPage(() => getPost(slug)));

async function RecentComments({ slug, copy }: { slug: string; copy: PageCopy }) {
  const result = await serverFetch<BlogComment[]>(`/public/posts/${encodeURIComponent(slug)}/comments`, {
    revalidateSeconds: 0,
    init: { signal: AbortSignal.timeout(800) },
  }).catch(() => null);
  const initial = result?.success && Array.isArray(result.data)
    ? { data: result.data, next: result.next ?? null }
    : undefined;
  return <BlogComments copy={copy} key={slug} slug={slug} initial={initial} />;
}

function toJsonLd(data: unknown): string {
  return JSON.stringify(data).replace(/</g, "\\u003c");
}

function createBlogPostStructuredData(post: BlogPost, slug: string, site: PublicSite) {
  const origin = publicOrigin(site.settings);
  const url = origin + getBlogPostUrl(slug);
  const author = pageAuthor(site);
  const image = contentImage(post.featured_image);
  const tags = getTagNames(post.tags);
  const keywords = pageKeywords(post.meta_keywords, tags);
  const readingTime = getReadingTimeMinutes(post);
  const text = contentText(post);

  return {
    "@context": "https://schema.org",
    "@type": "BlogPosting",
    headline: post.title,
    description: getDescription(post, site),
    author: author ? { "@type": "Person", name: author } : undefined,
    url,
    image: image ? { "@type": "ImageObject", url: image } : undefined,
    keywords: keywords.length ? keywords : undefined,
    datePublished: postDate(post),
    dateModified: contentDate(post.updated_at),
    mainEntityOfPage: { "@type": "WebPage", "@id": url },
    wordCount: text ? text.split(/\s+/).length : undefined,
    timeRequired: readingTime ? `PT${readingTime}M` : undefined,
    isPartOf: {
      "@type": "Blog",
      name: `${siteLabel(site.settings)} ${pageCopy(site.settings).blogMetaTitle}`,
      url: `${origin}/blog`,
    },
  };
}

export async function generateMetadata({
  params,
}: BlogPostPageProps): Promise<Metadata> {
  const { slug: rawSlug } = await params;
  const slug = decodeSlug(rawSlug);
  const { site, content: post } = await getPage(slug);
  if (site.settings.maintenance_mode) return createMetadata({ url: getBlogPostUrl(slug) }, site);

  if (!post) {
    return createMetadata({
      title: pageCopy(site.settings).notFoundBlog,
      description: pageCopy(site.settings).notFoundHint,
      noIndex: true,
      url: getBlogPostUrl(slug),
      type: "article",
    }, site);
  }

  const tags = getTagNames(post.tags);

  return createMetadata({
    title: publicText(post.meta_title) || post.title,
    description: getDescription(post, site),
    keywords: post.meta_keywords,
    image: contentImage(post.featured_image),
    url: getBlogPostUrl(slug),
    type: "article",
    publishedTime: postDate(post),
    modifiedTime: contentDate(post.updated_at),
    tags,
  }, site);
}

export default async function BlogPostPage({ params }: BlogPostPageProps) {
  const { slug: rawSlug } = await params;
  const slug = decodeSlug(rawSlug);
  const { site, content: post } = await getPage(slug);
  if (site.settings.maintenance_mode) return null;

  if (!post) {
    notFound();
  }

  const display = displayOptions(site.settings.display_options);
  const copy = pageCopy(site.settings);
  const { html, items } = renderServerArticle(post, display);
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: toJsonLd(createBlogPostStructuredData(post, slug, site)),
        }}
      />
      <BlogPostClient
        key={slug}
        slug={slug}
        display={display}
        copy={copy}
        showRelated={settingEnabled(site.settings.enable_projects)}
        comments={site.settings.enable_comments === true && site.settings.enable_blog !== false && (
          <Suspense fallback={<p className="muted-text text-sm" role="status">{copy.blogCommentsLoading}</p>}>
            <RecentComments slug={slug} copy={copy} />
          </Suspense>
        )}
        initialPost={{ ...post, content_html: undefined, content_json: undefined, content_text: undefined, content: '' }}
        initialContentHtml={html}
        initialContents={items}
      />
    </>
  );
}
