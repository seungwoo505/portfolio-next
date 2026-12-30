"use client";
import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { Fragment, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { displayOptions } from '@/lib/display-options';
import ScrollProgress from "@/components/ScrollProgress";
import { Container } from "@/components/site/Container";
import { blogApi, personalApi, projectApi } from "@/lib/public-api";
import { toHomePersonalInfo, toHomePost, toHomeProject, toHomeSkill } from "@/lib/home-payload";
import HomeHeroSection from "./home/HomeHeroSection";
import HomeContributionsSection from "./home/HomeContributionsSection";
import { HomeFeaturedProjects, HomeLatestArticles } from "./home/HomeLatestContent";
import HomeSkillsSection from "./home/HomeSkillsSection";
import { HomeErrorState, HomeLoadingState } from "./home/HomeStateViews";
import { visibleCopy, readLayout, readLimit, type SectionId } from '@/lib/site-content';
import { publicText } from "@/lib/public-settings";
import type { Contribution } from '@/types';
import type { ClientHomeProps, HomePost, HomeProject, HomeSection, HomeSkill } from "./home/homeTypes";

const VIEW_COUNT_REFRESH_INTERVAL_MS = 60_000;
const featuredQuery = (limit: number) => ({ limit, featured: true, view: 'list', projection: 'home' } as const);
const failureKeys = { profile: 'homeProfileFailure', blog: 'homeBlogFailure', projects: 'homeProjectsFailure', skills: 'homeSkillsFailure' } as const;

export default function ClientHome({
  blogPosts: initialBlogPosts, projects: initialProjects, skills: initialSkills,
  contributions, allPullRequests, personalInfo: initialPersonalInfo, loading = false, error,
  siteTitle, homeSettings, settingsUnavailable, failedSections, showBlog: blogEnabled = true, showProjects: projectsEnabled = true,
}: ClientHomeProps) {
  const copy = visibleCopy({ ...homeSettings, enable_blog: blogEnabled, enable_projects: projectsEnabled });
  const display = displayOptions(homeSettings?.display_options);
  const sections = readLayout(homeSettings?.home_layout);
  const visible = (id: SectionId) => sections.some(section => section.visible && section.id === id);
  const showBlog = blogEnabled && visible('blog');
  const showProjects = projectsEnabled && visible('projects');
  const showSkills = visible('skills');
  const showProfile = visible('hero');
  const postsLimit = readLimit('home_post_limit', homeSettings?.home_post_limit);
  const projectsLimit = readLimit('home_project_limit', homeSettings?.home_project_limit);
  const [activeSkillTab, setActiveSkillTab] = useState('all');
  const [personalInfo, setPersonalInfo] = useState(() => toHomePersonalInfo(initialPersonalInfo));
  const [blogPosts, setBlogPosts] = useState<HomePost[]>(() => initialBlogPosts?.map(post => toHomePost(post, display.homeLength)) ?? []);
  const [projects, setProjects] = useState<HomeProject[]>(() => initialProjects?.map(toHomeProject) ?? []);
  const [skills, setSkills] = useState<HomeSkill[]>(() => initialSkills?.map(toHomeSkill).filter(skill => skill.name) ?? []);
  const [recovered, setRecovered] = useState<Contribution[]>();
  const [failed, setFailed] = useState<HomeSection[]>(failedSections ?? []);
  const [pending, setPending] = useState<HomeSection[]>([]);
  const [isDataLoading, setIsDataLoading] = useState(!initialBlogPosts && !initialProjects && !initialSkills);
  const lastRefreshAt = useRef(0);
  const refreshing = useRef(false);

  const retry = useCallback(async (section: HomeSection, active: () => boolean = () => true) => {
    setPending(previous => previous.includes(section) ? previous : [...previous, section]);
    try {
      if (section === 'profile') {
        const response = await personalApi.getPersonalInfo();
        if (!response.success) throw new Error();
        if (active()) setPersonalInfo(toHomePersonalInfo({ ...initialPersonalInfo, ...response.data }));
      } else if (section === 'projects') {
        const response = await projectApi.getProjects(featuredQuery(projectsLimit));
        if (!response.success || !Array.isArray(response.data)) throw new Error();
        if (active()) setProjects(response.data.map(toHomeProject));
      } else if (section === 'blog') {
        const response = await blogApi.getPosts(featuredQuery(postsLimit));
        if (!response.success || !Array.isArray(response.data)) throw new Error();
        if (active()) setBlogPosts(response.data.map(post => toHomePost(post, display.homeLength)));
      } else {
        const response = await personalApi.getFeaturedSkills();
        if (!response.success || !Array.isArray(response.data)) throw new Error();
        if (active()) setSkills(response.data.map(toHomeSkill).filter(skill => skill.name));
      }
      if (active()) setFailed(previous => previous.filter(item => item !== section));
    } catch {
      if (active()) setFailed(previous => previous.includes(section) ? previous : [...previous, section]);
    } finally {
      if (active()) setPending(previous => previous.filter(item => item !== section));
    }
  }, [initialPersonalInfo, postsLimit, projectsLimit, display.homeLength]);

  useEffect(() => {
    let active = true;
    const sections: HomeSection[] = failedSections ?? [];
    const missing: HomeSection[] = [];
    if (!initialBlogPosts && showBlog) missing.push('blog');
    if (!initialProjects && showProjects) missing.push('projects');
    if (showSkills && !initialSkills) missing.push('skills');
    if (showProfile && !failedSections && !Object.values(initialPersonalInfo ?? {}).some(Boolean)) missing.push('profile');
    const requests = [...new Set([...sections, ...missing])].map(section => retry(section, () => active));
    Promise.all(requests).then(() => { if (active) setIsDataLoading(false); });
    return () => { active = false; };
  }, [failedSections, initialBlogPosts, initialProjects, initialSkills, initialPersonalInfo, retry, showBlog, showProjects, showSkills, showProfile]);

  useEffect(() => {
    let active = true;
    if (!display.showViews) return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    async function updateViewCounts() {
      if (refreshing.current || Date.now() - lastRefreshAt.current < VIEW_COUNT_REFRESH_INTERVAL_MS) return;
      refreshing.current = true;
      lastRefreshAt.current = Date.now();
      try {
        const [blogs, work] = await Promise.all([
          showBlog ? blogApi.getPosts(featuredQuery(postsLimit)).catch(() => null) : null,
          showProjects ? projectApi.getProjects(featuredQuery(projectsLimit)).catch(() => null) : null,
        ]);
        if (!active) return;
        if (blogs?.success && Array.isArray(blogs.data)) {
          const counts = new Map(blogs.data.map(post => [post.id, post.view_count]));
          setBlogPosts(previous => previous.map(post => ({ ...post, view_count: counts.get(post.id) ?? post.view_count })));
        }
        if (work?.success && Array.isArray(work.data)) {
          const counts = new Map(work.data.map(project => [String(project.id), project.view_count]));
          setProjects(previous => previous.map(project => ({ ...project, view_count: counts.get(project.id) ?? project.view_count })));
        }
      } finally {
        refreshing.current = false;
      }
    }
    function scheduleRefresh() {
      if (document.hidden) return;
      clearTimeout(timer);
      timer = setTimeout(updateViewCounts, 500);
    }
    document.addEventListener('visibilitychange', scheduleRefresh);
    window.addEventListener('focus', scheduleRefresh);
    return () => {
      active = false;
      clearTimeout(timer);
      document.removeEventListener('visibilitychange', scheduleRefresh);
      window.removeEventListener('focus', scheduleRefresh);
    };
  }, [showBlog, showProjects, postsLimit, projectsLimit, display.showViews]);

  const categorizedSkills = useMemo(() => skills.reduce<Record<string, HomeSkill[]>>((groups, skill) => {
    const category = skill.category_name || copy.skillOther;
    (groups[category] ||= []).push(skill);
    return groups;
  }, Object.create(null)), [skills, copy.skillOther]);
  const currentSkills = activeSkillTab === 'all' ? skills : categorizedSkills[activeSkillTab] || [];
  const featuredProjects = projects.filter(project => project.featured);

  function notice(section: HomeSection) {
    const retrying = pending.includes(section);
    return <Container className="py-6">
      <div role={retrying ? 'status' : 'alert'} aria-label={retrying ? copy.homeLoading : copy.homeFailure}
        className="surface-card flex flex-wrap items-center justify-between gap-3 p-5 text-sm">
        {copy[failureKeys[section]]}
        <button type="button" className="action-secondary" disabled={retrying} onClick={() => retry(section)}>
          {retrying ? copy.listLoading : copy.retryAction}
        </button>
      </div>
    </Container>;
  }

  if (error) return <HomeErrorState copy={copy} />;
  const waiting = isDataLoading && !contributions?.length && !allPullRequests;
  const empty = !waiting && !showProfile && !visible('contact') &&
    !(showBlog && (blogPosts.length || failed.includes('blog'))) &&
    !(showProjects && (featuredProjects.length || failed.includes('projects'))) &&
    !(showSkills && (skills.length || failed.includes('skills'))) &&
    !(visible('contributions') && ((contributions ?? recovered)?.length || allPullRequests));
  const content = {
    hero: <>
      <HomeHeroSection
        copy={copy}
        lightImage={homeSettings?.hero_image_light}
        darkImage={homeSettings?.hero_image_dark}
        siteTitle={siteTitle}
        displayName={copy.heroName || publicText(personalInfo?.full_name) || publicText(personalInfo?.name)}
        displayDescription={copy.heroDescription || publicText(personalInfo?.bio) || publicText(personalInfo?.about)}
        titleWords={[copy.heroRole || publicText(personalInfo?.title)].filter(Boolean)}
        githubUrl={personalInfo?.github_url}
        showProjects={projectsEnabled}
        hasFeaturedProjects={showProjects && !isDataLoading && !failed.includes('projects') && featuredProjects.length > 0}
        hasContributions={visible('contributions') && Boolean((contributions ?? recovered)?.length)}
      />
      {failed.includes('profile') && notice('profile')}
    </>,
    projects: showProjects && (failed.includes('projects') ? notice('projects') :
      <HomeFeaturedProjects display={display} copy={copy} technologyLimit={readLimit('home_technology_limit', homeSettings?.home_technology_limit)}
        loading={loading} projects={featuredProjects.slice(0, projectsLimit)} />),
    contributions: <HomeContributionsSection copy={copy} contributions={contributions} allPullRequests={allPullRequests} onRecovered={setRecovered} />,
    skills: failed.includes('skills') ? notice('skills') : <HomeSkillsSection
      copy={copy} loading={loading} activeSkillTab={activeSkillTab} setActiveSkillTab={setActiveSkillTab}
      categorizedSkills={categorizedSkills} currentSkills={currentSkills}
    />,
    blog: showBlog && (failed.includes('blog') ? notice('blog') :
      <HomeLatestArticles display={display} copy={copy} loading={loading} posts={blogPosts.slice(0, postsLimit)} />),
    contact: <Container className="pb-12 sm:pb-16">
      <div className="noon-contact flex flex-col items-start justify-between gap-6 p-6 sm:flex-row sm:items-center sm:p-9">
        <div>
          <h2 className="text-2xl font-semibold tracking-tight">{copy.homeContactTitle}</h2>
          {copy.homeContactDescription && <p className="muted-text mt-2 whitespace-pre-line text-sm leading-7">{copy.homeContactDescription}</p>}
        </div>
        {copy.homeContactLink && copy.homeContactUrl && <Link href={copy.homeContactUrl} prefetch={false} className="action-primary shrink-0">
          {copy.homeContactLink}<ArrowUpRight size={16} aria-hidden="true" />
        </Link>}
      </div>
    </Container>,
  };
  return <>
    <ScrollProgress />
    {empty ? <Container className="site-section">
      <h1 className="page-heading">{siteTitle || copy.siteName}</h1>
      <Link className="action-primary mt-6" href="/about">{copy.heroAbout}</Link>
    </Container> : !showProfile && <h1 className="sr-only">{siteTitle || copy.siteName}</h1>}
    {settingsUnavailable && <Container className="py-6">
      <div role="alert" className="surface-card flex flex-wrap items-center justify-between gap-3 p-5 text-sm">
        {copy.homeSettingsFailure}
        <button type="button" className="action-secondary" onClick={() => window.location.reload()}>{copy.retryAction}</button>
      </div>
    </Container>}
    {waiting && <HomeLoadingState copy={copy} />}
    {sections.map(({ id, visible }) => visible && (!waiting || id === 'hero' || id === 'contact') &&
      <Fragment key={id}>{content[id]}</Fragment>)}
  </>;
}
