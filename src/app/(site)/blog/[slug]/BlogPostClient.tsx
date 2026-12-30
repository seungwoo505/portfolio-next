"use client";
import { defaultCopy, type PageCopy } from "@/lib/site-content";
import { defaultDisplay, type DisplayOptions } from '@/lib/display-options';
import Link from "next/link";
import Image, { GifPlayer } from "@/components/SiteImage";
import { shouldBypassImageOptimization } from "@/lib/image-policy";
import { useState, useEffect, useRef, type ReactNode } from "react";
import ArticleContents from "@/components/site/ArticleContents";
import ContentTitle from "@/components/site/ContentTitle";
import { keepHeadingCountsTogether, type ArticleContentsItem } from "@/lib/article-contents";
import { withoutRepeatedTitle } from "@/lib/article-title";
import { isViewCount, postDate } from "@/lib/content-summary";
import { blogApi } from "@/lib/public-api";
import { getReadingTimeMinutes } from "@/lib/blog-reading-time";
import { BlogPost as BlogPostType } from "@/types";

interface BlogPostClientProps {
  display?: DisplayOptions;
  copy?: PageCopy;
  slug: string;
  showRelated?: boolean;
  comments?: ReactNode;
  initialPost?: BlogPostType | null;
  initialContentHtml?: string;
  initialContents?: ArticleContentsItem[];
}
/**
 * @component BlogPostContent
 * @description 블로그 상세 데이터를 로딩하고 렌더링하는 클라이언트 컴포넌트.
 * @returns {JSX.Element} 블로그 포스트 상세 콘텐츠.
 */
function BlogPostContent({ slug, display = defaultDisplay, copy = defaultCopy, showRelated = true, comments, initialPost, initialContentHtml, initialContents }: BlogPostClientProps) {
  const [post, setPost] = useState<BlogPostType | null>(initialPost ?? null);
  const [loading, setLoading] = useState(!initialPost);
  const [loadFailed, setLoadFailed] = useState(false);
  const [clientContentHtml, setPostContentHtml] = useState<string | null>(null);
  const postContentHtml = initialContentHtml ?? (
    post && clientContentHtml ? withoutRepeatedTitle(clientContentHtml, post.title, post.heading_mode) : clientContentHtml
  );
  const storedHtml = post?.content_html;
  const markdown = post?.content;
  const contentRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (initialContentHtml === undefined && contentRef.current) keepHeadingCountsTogether(contentRef.current);
  }, [initialContentHtml, postContentHtml]);

  useEffect(() => {
    if (!slug) {
      setPost(null);
      setLoading(false);
      return;
    }

    let cancelled = false;
    const incrementViewCount = async () => {
      try {
        const response = await blogApi.incrementViewCount(slug);
        const viewCount = response?.data?.view_count;
        if (!cancelled && response?.success && isViewCount(viewCount)) {
          setPost(prev => prev ? { ...prev, view_count: viewCount } : prev);
        }
      } catch {
      }
    };

    if (initialPost) {
      setPost(initialPost);
      setLoading(false);
      incrementViewCount();
      return () => {
        cancelled = true;
      };
    }

    /**
     * @function fetchPost
     * @description 슬러그에 해당하는 블로그 포스트를 조회하고 조회수를 갱신한다.
     * @returns {Promise<void>} 포스트 로딩 작업.
     */
    const fetchPost = async () => {
      try {
        setLoading(true);
        setLoadFailed(false);
        setPost(null);
        const response = await blogApi.getPostBySlug(slug);
        if (!cancelled && response.success && response.data) {
          setPost(response.data);
          void incrementViewCount();
        }
      } catch {
        if (!cancelled) setLoadFailed(true);
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    };
    fetchPost();
    return () => {
      cancelled = true;
    };
  }, [slug, initialPost]);
  useEffect(() => {
    if (initialContentHtml !== undefined) return;
    let cancelled = false;
    if (!storedHtml?.trim() && !markdown?.trim()) {
      setPostContentHtml('');
      return;
    }
    setPostContentHtml(null);
    import('@/utils/markdown').then(({ renderRichText }) => {
      if (!cancelled) setPostContentHtml(renderRichText({ content_html: storedHtml, content: markdown }));
    }).catch(() => {
      if (!cancelled) setPostContentHtml('');
    });
    return () => {
      cancelled = true;
    };
  }, [initialContentHtml, storedHtml, markdown]);
  if (loading) {
    return <div className="site-container site-section" role="status"><div className="mx-auto max-w-[720px] space-y-5 motion-safe:animate-pulse"><div className="h-4 w-28 rounded bg-zinc-100 dark:bg-zinc-800" /><div className="h-12 w-3/4 rounded bg-zinc-100 dark:bg-zinc-800" /><div className="h-5 w-full rounded bg-zinc-100 dark:bg-zinc-800" /><p className="muted-text">{copy.blogDetailLoading}</p></div></div>;
  }
  if (!post) {
    return <div className="site-container site-section"><div className="surface-card mx-auto max-w-[720px] p-8 sm:p-12"><p className="section-label">{copy.blogTitle}</p><h1 role="alert" className="mt-4 text-3xl font-semibold tracking-tight">{loadFailed ? copy.detailBlogFailure : copy.notFoundBlog}</h1><p className="muted-text mt-4">{loadFailed ? copy.detailRetryHint : copy.detailMissingHint}</p><Link href="/blog" prefetch={false} className="action-secondary mt-8">{copy.detailBlogBack}</Link></div></div>;
  }

  const publishedAt = display.showDate && postDate(post);
  const formattedDate = publishedAt
    ? new Date(publishedAt).toLocaleDateString('ko-KR', {
        year: 'numeric',
        month: 'long',
        day: 'numeric',
        timeZone: 'Asia/Seoul',
      })
    : '';

  const readingTime = display.showReadingTime && getReadingTimeMinutes(post);

  const tagList = Array.isArray(post.tags)
    ? post.tags.map(tag => (typeof tag === 'string' ? tag : tag.name))
    : [];

  const viewCount = display.showViews ? post.view_count : undefined;

  return (
    <div className="site-container site-section">
      <div className="mx-auto max-w-[720px]">
        <nav aria-label={copy.breadcrumbLabel} className="muted-text mb-6 flex min-w-0 items-baseline gap-2 text-sm sm:mb-8"><Link href="/" prefetch={false} className="shrink-0 hover:text-teal-700 dark:hover:text-teal-400">{copy.breadcrumbHome}</Link><span aria-hidden="true">/</span><Link href="/blog" prefetch={false} className="shrink-0 hover:text-teal-700 dark:hover:text-teal-400">{copy.blogMetaTitle}</Link><span aria-hidden="true">/</span><span aria-current="page" className="min-w-0 truncate">{post.title}</span></nav>
        <header className="border-b border-zinc-200 pb-7 sm:pb-9 dark:border-zinc-800">
          <h1 className="page-heading break-words"><ContentTitle>{post.title}</ContentTitle></h1>
          {(post.excerpt || post.meta_description) && <p className="page-intro mt-4">{post.excerpt || post.meta_description}</p>}
          {(publishedAt || readingTime || isViewCount(viewCount)) && <div className="muted-text mt-5 flex flex-wrap items-center gap-x-4 gap-y-2 text-sm">
            {publishedAt && <time dateTime={publishedAt}>{formattedDate}</time>}
            {readingTime && <span>{readingTime}{copy.readingSuffix}</span>}
            {isViewCount(viewCount) && <span>{copy.viewsLabel} {viewCount}</span>}
          </div>}
          {tagList.length > 0 && <div className="mt-5 flex flex-wrap gap-2">{tagList.map(tag => <span key={tag} className="tag">{tag}</span>)}</div>}
        </header>
          {post.featured_image && <div className="relative mt-7 aspect-[16/9] overflow-hidden rounded-[20px] border border-zinc-200 bg-zinc-100 dark:border-zinc-800 dark:bg-zinc-900"><Image src={post.featured_image} unoptimized={shouldBypassImageOptimization(post.featured_image)} alt={post.title} fill loading="eager" fetchPriority="high" sizes="(min-width: 800px) 720px, (min-width: 480px) 90vw, calc(100vw - 3rem)" className="object-cover" /></div>}
        <article className="py-7 sm:py-10" aria-label={copy.blogBodyLabel}>
          <ArticleContents copy={copy} display={display} initialItems={initialContents} contentRef={contentRef} contentKey={`${slug}:${postContentHtml}`} />
          {postContentHtml?.includes('<noonday-gif') && <GifPlayer />}
          {postContentHtml === null ? (
            <p className="muted-text" role="status">{copy.blogBodyLoading}</p>
          ) : postContentHtml.trim() ? (
            <div ref={contentRef} className="prose-content blog-post-block-content" dangerouslySetInnerHTML={{ __html: postContentHtml }} />
          ) : (
            <p className="muted-text">{copy.bodyFailure}</p>
          )}
        </article>
        {comments}
        <footer className="flex flex-wrap items-center justify-between gap-5 border-t border-zinc-200 pt-8 dark:border-zinc-800">{copy.blogBack && <Link href="/blog" prefetch={false} className="action-secondary">{copy.blogBack}</Link>}{showRelated && copy.blogRelated && <Link href="/projects" prefetch={false} className="text-link min-h-11">{copy.blogRelated}</Link>}</footer>
      </div>
    </div>
  );
}

export default function BlogPostClient(props: BlogPostClientProps) {
  return <BlogPostContent {...props} />;
}
