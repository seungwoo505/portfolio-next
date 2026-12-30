"use client";
import { defaultCopy, type PageCopy } from "@/lib/site-content";
import { defaultDisplay, type DisplayOptions } from '@/lib/display-options';
import Link from "next/link";
import { useState, useEffect, useRef } from "react";
import { GifPlayer } from "@/components/SiteImage";
import ProjectCoverImage from "@/components/ProjectCoverImage";
import ProjectPoster from "@/components/site/ProjectPoster";
import type { ArticleContentsItem } from '@/lib/article-contents';
import ArticleContents from "@/components/site/ArticleContents";
import ContentTitle from "@/components/site/ContentTitle";
import { projectApi } from "@/lib/public-api";
import { Project } from "@/types";
import { contentDate, projectText, isViewCount, summaryText } from "@/lib/content-summary";
import { isProjectFlagEnabled, projectLinks, projectTechnologyNames } from "@/utils/project-state";

interface ProjectDetailClientProps {
  display?: DisplayOptions;
  copy?: PageCopy;
  slug: string;
  showRelated?: boolean;
  initialProject?: Project | null;
  initialContentHtml?: string;
  initialContents?: ArticleContentsItem[];
  hasInitialContent?: boolean;
}

const monthFormat = new Intl.DateTimeFormat('ko-KR', { year: 'numeric', month: 'long', timeZone: 'Asia/Seoul' });
const dayFormat = new Intl.DateTimeFormat('ko-KR', { day: 'numeric', timeZone: 'Asia/Seoul' });

function projectPeriod(project: Project, isOngoing: boolean, copy: PageCopy) {
  const start = contentDate(project.start_date);
  const end = isOngoing ? undefined : contentDate(project.end_date);
  if (!start) return end ? monthFormat.format(new Date(end)) + ' ' + copy.periodEnded : '';
  const firstMonth = monthFormat.format(new Date(start));
  if (!end) return firstMonth + (isOngoing ? ' ~ ' + copy.periodCurrent : '');
  const lastMonth = monthFormat.format(new Date(end));
  if (firstMonth !== lastMonth) return firstMonth + ' ~ ' + lastMonth;
  const firstDay = dayFormat.format(new Date(start));
  const lastDay = dayFormat.format(new Date(end));
  return firstMonth + ' ' + firstDay + (firstDay === lastDay ? '' : '~' + lastDay);
}

/**
 * @component ProjectDetailContent
 * @description 프로젝트 상세 데이터를 로드하고 렌더링하는 클라이언트 컴포넌트.
 * @returns {JSX.Element} 프로젝트 상세 콘텐츠.
 */
function ProjectDetailContent({ slug, display = defaultDisplay, copy = defaultCopy, showRelated = true, initialProject, initialContentHtml, initialContents, hasInitialContent }: ProjectDetailClientProps) {
  const [project, setProject] = useState<Project | null>(initialProject ?? null);
  const [loading, setLoading] = useState(!initialProject);
  const [loadFailed, setLoadFailed] = useState(false);
  const [clientContentHtml, setProjectContentHtml] = useState<string | null>(null);
  const projectContentHtml = initialContentHtml ?? clientContentHtml;
  const storedHtml = project?.content_html;
  const markdown = project?.content;
  const contentRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!slug) {
      setProject(null);
      setLoading(false);
      return;
    }

    let cancelled = false;
    const incrementViewCount = async () => {
      try {
        const response = await projectApi.incrementViewCount(slug);
        const viewCount = response?.data?.view_count;
        if (!cancelled && response?.success && isViewCount(viewCount)) {
          setProject(prev => prev ? { ...prev, view_count: viewCount } : prev);
        }
      } catch {
      }
    };

    if (initialProject) {
      setProject(initialProject);
      setLoading(false);
      incrementViewCount();
      return () => {
        cancelled = true;
      };
    }

    /**
     * @function fetchProject
     * @description 슬러그에 해당하는 프로젝트 상세 정보를 조회하고 뷰 카운트를 갱신한다.
     * @returns {Promise<void>} 프로젝트 로딩 동작.
     */
    const fetchProject = async () => {
      try {
        setLoading(true);
        setLoadFailed(false);
        setProject(null);
        const response = await projectApi.getProject(slug);
        if (!cancelled && response.success && response.data) {
          setProject(response.data);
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
    fetchProject();
    return () => {
      cancelled = true;
    };
  }, [slug, initialProject]);
  useEffect(() => {
    if (initialContentHtml !== undefined) return;
    let cancelled = false;
    if (!storedHtml?.trim() && !markdown?.trim()) {
      setProjectContentHtml('');
      return;
    }
    setProjectContentHtml(null);
    import('@/utils/markdown').then(({ renderRichText }) => {
      if (!cancelled) setProjectContentHtml(renderRichText({ content_html: storedHtml, content: markdown }));
    }).catch(() => {
      if (!cancelled) setProjectContentHtml('');
    });
    return () => {
      cancelled = true;
    };
  }, [initialContentHtml, storedHtml, markdown]);
  if (loading) {
    return <div className="site-container site-section" role="status"><div className="max-w-[720px] space-y-5 motion-safe:animate-pulse"><div className="h-4 w-28 rounded bg-zinc-100 dark:bg-zinc-800" /><div className="h-12 w-3/4 rounded bg-zinc-100 dark:bg-zinc-800" /><div className="h-5 w-full rounded bg-zinc-100 dark:bg-zinc-800" /><p className="muted-text">{copy.projectDetailLoading}</p></div></div>;
  }
  if (!project) {
    return <div className="site-container site-section"><div className="surface-card max-w-[720px] p-8 sm:p-12"><p className="section-label">{copy.projectsTitle}</p><h1 role="alert" className="mt-4 text-3xl font-semibold tracking-tight">{loadFailed ? copy.detailProjectFailure : copy.notFoundProject}</h1><p className="muted-text mt-4">{loadFailed ? copy.detailRetryHint : copy.detailMissingHint}</p><Link href="/projects" prefetch={false} className="action-secondary mt-8">{copy.detailProjectBack}</Link></div></div>;
  }

  const technologies = projectTechnologyNames(project);
  const summary = project.excerpt?.trim() || project.description?.trim() || summaryText(projectText(project), display.projectLength) || project.meta_description;
  const displayDescription = project.description?.trim() && project.description.trim() !== summary?.trim();
  const { projectUrl, githubUrl } = projectLinks(project);
  const isOngoing = project.status !== 'on_hold' && (project.is_ongoing == null
    ? project.status === 'in_progress' : isProjectFlagEnabled(project.is_ongoing));
  const operating = isProjectFlagEnabled(project.is_operating);
  const [status, color] = isOngoing ? [copy.projectOngoing, display.ongoingColor]
    : project.status === 'planning' || project.status === 'planned' ? [copy.projectPlanned, display.plannedColor]
    : project.status === 'on_hold' ? [copy.projectPaused, display.pausedColor]
    : project.status === 'completed' ? [copy.projectCompleted, display.completedColor] : [];
  const period = projectPeriod(project, isOngoing, copy);
  const showDetails = Boolean(status || operating || period || display.showViews && isViewCount(project.view_count));
  const coverImage = project.featured_image?.trim() || project.image_url?.trim();

  return (
    <div className="site-container site-section">
      <nav aria-label={copy.breadcrumbLabel} className="muted-text mb-6 flex min-w-0 items-baseline gap-2 text-sm sm:mb-8"><Link href="/" prefetch={false} className="shrink-0 hover:text-teal-700 dark:hover:text-teal-400">{copy.breadcrumbHome}</Link><span aria-hidden="true">/</span><Link href="/projects" prefetch={false} className="shrink-0 hover:text-teal-700 dark:hover:text-teal-400">{copy.projectsTitle}</Link><span aria-hidden="true">/</span><span aria-current="page" className="min-w-0 truncate">{project.title}</span></nav>
      <header className={`mb-7 grid gap-6 sm:mb-9 ${showDetails ? "lg:grid-cols-[minmax(0,1fr)_260px] lg:gap-14" : ""}`}>
        <div className="min-w-0">
          <h1 className="page-heading"><ContentTitle>{project.title}</ContentTitle></h1>
          {summary && <p className="page-intro mt-4 whitespace-pre-line">{summary}</p>}
          {technologies.length > 0 && (
            <ul className="mt-4 flex flex-wrap gap-2" aria-label={copy.projectTagsLabel}>
              {technologies.map(tech => <li key={tech} className="tag">{tech}</li>)}
            </ul>
          )}
          {(projectUrl || githubUrl) && (
            <div className="mt-6 flex flex-wrap items-center gap-2.5">
              {projectUrl && <a href={projectUrl} target="_blank" rel="noopener noreferrer" className="action-primary">{copy.projectDemo} ↗</a>}
              {githubUrl && <a href={githubUrl} target="_blank" rel="noopener noreferrer" className="action-secondary">{copy.projectRepository} ↗</a>}
            </div>
          )}
        </div>
        {showDetails && <dl className="flex flex-wrap items-center justify-between gap-x-5 gap-y-2 self-start rounded-2xl border border-zinc-200 bg-zinc-50 p-4 text-sm lg:grid lg:gap-y-4 lg:p-5 dark:border-zinc-700 dark:bg-zinc-800/40">
          {status && <div className="flex items-center justify-between gap-3">
            <dt className="muted-text">{copy.projectStatus}</dt>
            <dd className="font-semibold text-teal-700 dark:text-teal-300" style={color ? { color } : undefined}>{status}</dd>
          </div>}
          {operating && <div className="flex items-center justify-between gap-3">
            <dt className="muted-text">{copy.projectOpsStatus}</dt>
            <dd className="font-semibold text-teal-700 dark:text-teal-300" style={display.operatingColor ? { color: display.operatingColor } : undefined}>{copy.projectOperating}</dd>
          </div>}
          {period && <div className="order-last flex w-full flex-wrap items-center gap-3 lg:order-none lg:block">
            <dt className="muted-text lg:mb-1">{project.period_label?.trim() || copy.projectPeriod}</dt>
            <dd className="leading-6">{period}</dd>
          </div>}
          {display.showViews && isViewCount(project.view_count) && <div className="flex items-center justify-between gap-3"><dt className="muted-text">{copy.viewsLabel}</dt><dd>{project.view_count}</dd></div>}
        </dl>}
      </header>
      {coverImage && <ProjectCoverImage transitionKey={project.slug} transitionRole="detail" src={coverImage} fitPortrait
        alt={project.title} priority sizes="(min-width: 1440px) 1232px, (min-width: 1024px) 86vw, 89vw"
        fallback={<ProjectPoster slug={project.slug} />}
        className="mb-8 aspect-[16/9] w-full rounded-[10px] border border-zinc-200 sm:mb-12 dark:border-zinc-800" />}
      <div className="mx-auto min-w-0 max-w-[760px] space-y-8">
        {displayDescription && (
          <section>
            <h2 className="text-2xl font-semibold tracking-tight">{copy.projectIntroTitle}</h2>
            <p className="mt-4 whitespace-pre-line text-base leading-8">{project.description}</p>
          </section>
        )}
        {(hasInitialContent ?? Boolean(project.content_html?.trim() || project.content?.trim())) && (
          <article className="border-t border-zinc-200 pt-7 sm:pt-9 dark:border-zinc-800">
            <h2 className="sr-only">{copy.projectBodyLabel}</h2>
            <ArticleContents copy={copy} display={display} initialItems={initialContents} contentRef={contentRef} contentKey={`${slug}:${projectContentHtml}`} />
            {projectContentHtml?.includes('<noonday-gif') && <GifPlayer />}
            {projectContentHtml === null ? (
              <p className="muted-text" role="status">{copy.projectBodyLoading}</p>
            ) : projectContentHtml.trim() ? (
              <div ref={contentRef} className="prose-content project-block-content" dangerouslySetInnerHTML={{ __html: projectContentHtml }} />
            ) : (
              <p className="muted-text">{copy.bodyFailure}</p>
            )}
          </article>
        )}
        {Boolean(project.images?.length) && (
          <section aria-label={copy.projectGallery} className="space-y-6">
            {project.images?.map((photo, index) => {
              const url = typeof photo === "string" ? photo : photo.image_url;
              const alt = typeof photo === "string" ? "" : photo.alt_text;
              return <ProjectCoverImage key={index} src={url} fitPortrait alt={alt || project.title + " " + (index + 1)}
                sizes="(min-width: 900px) 760px, 89vw" imageClassName="object-contain"
                className="aspect-[16/10] rounded-lg" />;
            })}
          </section>
        )}
      </div>
      <footer className="mt-16 flex flex-wrap items-center justify-between gap-5 border-t border-zinc-200 pt-8 dark:border-zinc-800">{copy.projectBack && <Link href="/projects" prefetch={false} className="action-secondary">{copy.projectBack}</Link>}{showRelated && copy.projectRelated && <Link href="/blog" prefetch={false} className="text-link min-h-11">{copy.projectRelated}</Link>}</footer>
    </div>
  );
}

export default function ProjectDetailClient(props: ProjectDetailClientProps) {
  return <ProjectDetailContent {...props} />;
}
