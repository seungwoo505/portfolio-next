import Link from "next/link";
import { ArrowRight, ArrowUpRight } from "lucide-react";
import ProjectCoverImage from "@/components/ProjectCoverImage";
import ProjectPoster from "@/components/site/ProjectPoster";
import { technologyNames } from "@/utils/project-state";
import { postDate, isViewCount } from "@/lib/content-summary";
import { Container } from "@/components/site/Container";
import type { HomePost, HomeProject } from "./homeTypes";
import { SkeletonCard } from "./HomeStateViews";

export function HomeFeaturedProjects({ loading, projects }: { loading: boolean; projects: HomeProject[] }) {
  if (!loading && !projects.length) return null;
  return <Container id="selected-work" tabIndex={-1} role="region" aria-labelledby="selected-work-heading" className="noon-work section-anchor">
    <div className="work-heading">
      <h2 id="selected-work-heading">대표 프로젝트</h2>
      <Link href="/projects" prefetch={false} className="text-link">전체 보기<ArrowRight size={16} aria-hidden="true" /></Link>
    </div>
    {loading ? <SkeletonCard /> : <div className="work-list">
      {projects.map((project, index) => {
        const technologies = technologyNames(project.skills?.length ? project.skills : project.tags).slice(0, 4);
        const summary = project.excerpt?.trim() || project.description?.trim();
        return <article key={project.id} className="project-card" data-project-card={project.slug} data-reveal>
          <Link data-project-link={project.slug} href={`/projects/${encodeURIComponent(project.slug)}`}
            prefetch={false} className="work-link">
            <span className="work-index" aria-hidden="true">{String(index + 1).padStart(2, '0')}</span>
            <div className="work-name">
              {project.image_url && <ProjectCoverImage fitPortrait transitionKey={project.slug} src={project.image_url} alt=""
                className="project-cover work-thumbnail" sizes="64px" fallback={<ProjectPoster slug={project.slug} />} />}
              <div className="work-copy">
                <h3>{project.title}</h3>
                {summary && <p className="work-summary">{summary}</p>}
              </div>
            </div>
            {(technologies.length > 0 || isViewCount(project.view_count)) && <div className="work-tech">
              {technologies.map(tech => <span key={tech}>{tech}</span>)}
              {isViewCount(project.view_count) && <span className="whitespace-nowrap">조회 {project.view_count}</span>}
            </div>}
            <ArrowUpRight className="project-arrow" size={23} strokeWidth={1.5} aria-hidden="true" />
          </Link>
        </article>;
      })}
    </div>}
  </Container>;
}

export function HomeLatestArticles({ loading, posts }: { loading: boolean; posts: HomePost[] }) {
  if (!loading && !posts.length) return null;
  return <Container className="border-t border-zinc-200 py-10 sm:py-14 max-lg:pt-7 dark:border-zinc-800">
    <div className="grid gap-6 lg:grid-cols-[0.8fr_1.4fr] lg:gap-16">
      <div data-reveal className="home-section-intro">
        <h2 className="text-2xl font-bold leading-snug tracking-tight sm:text-3xl">개발 기록</h2>
        <p className="muted-text mt-3 max-w-sm text-sm leading-6">화면이 늦게 뜨거나 조회 응답이 오지 않을 때 어디부터 살펴봤는지 적었습니다.</p>
        <Link href="/blog" prefetch={false} className="text-link mt-2 min-h-11">모든 글 보기<ArrowRight size={15} aria-hidden="true" /></Link>
      </div>
      <div>{loading ? <SkeletonCard /> : posts.map(post => {
        const date = postDate(post);
        return <article data-reveal key={post.id} className="border-b border-zinc-200 py-7 first:pt-0 last:border-0 dark:border-zinc-800">
          {(date || isViewCount(post.view_count)) && <div className="flex flex-wrap items-center justify-between gap-3">
            {date && <time className="font-mono text-xs muted-text" dateTime={date}>{new Date(date).toLocaleDateString('ko-KR', { timeZone: 'Asia/Seoul' })}</time>}
            {isViewCount(post.view_count) && <span className="muted-text text-xs">조회 {post.view_count}</span>}
          </div>}
          <h3 className="mt-3 text-lg font-semibold leading-relaxed tracking-tight max-lg:text-balance">
            <Link href={`/blog/${encodeURIComponent(post.slug)}`} prefetch={false} className="hover:text-teal-700 dark:hover:text-teal-300">{post.title}</Link>
          </h3>
          {post.excerpt && <p className="muted-text mt-3 line-clamp-2 text-sm leading-7">{post.excerpt}</p>}
          <Link href={`/blog/${encodeURIComponent(post.slug)}`} prefetch={false} className="text-link mt-1 min-h-11" aria-label={`글 읽기 · ${post.title}`}>글 읽기<ArrowUpRight size={14} aria-hidden="true" /></Link>
        </article>;
      })}</div>
    </div>
  </Container>;
}
