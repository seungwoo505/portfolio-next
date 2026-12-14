"use client";
import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import ScrollProgress from "@/components/ScrollProgress";
import { Container } from "@/components/site/Container";
import { blogApi, personalApi, projectApi } from "@/lib/api";
import { toHomePersonalInfo, toHomePost, toHomeProject, toHomeSkill } from "@/lib/home-payload";
import HomeHeroSection from "./home/HomeHeroSection";
import HomeContributionsSection from "./home/HomeContributionsSection";
import { HomeFeaturedProjects, HomeLatestArticles } from "./home/HomeLatestContent";
import HomeSkillsSection from "./home/HomeSkillsSection";
import { HomeErrorState, HomeLoadingState } from "./home/HomeStateViews";
import { publicText } from "@/lib/public-settings";
import type { Contribution } from '@/types';
import type { ClientHomeProps, HomePost, HomeProject, HomeSection, HomeSkill } from "./home/homeTypes";

const VIEW_COUNT_REFRESH_INTERVAL_MS = 60_000;
const FEATURED = { limit: 2, featured: true, view: 'list' } as const;
const SECTION_LABELS = { profile: '프로필을', blog: '개발 기록을', projects: '프로젝트를', skills: '기술 정보를' };

export default function ClientHome({
  blogPosts: initialBlogPosts, projects: initialProjects, skills: initialSkills,
  contributions, allPullRequests, personalInfo: initialPersonalInfo, loading = false, error,
  siteTitle, settingsUnavailable, failedSections, showBlog = true, showProjects = true,
}: ClientHomeProps) {
  const [activeSkillTab, setActiveSkillTab] = useState('all');
  const [personalInfo, setPersonalInfo] = useState(() => toHomePersonalInfo(initialPersonalInfo));
  const [blogPosts, setBlogPosts] = useState<HomePost[]>(() => initialBlogPosts?.map(toHomePost) ?? []);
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
        const overrides = Object.fromEntries(Object.entries(initialPersonalInfo ?? {}).filter(([, value]) => publicText(value)));
        if (active()) setPersonalInfo(toHomePersonalInfo({ ...response.data, ...overrides }));
      } else if (section === 'projects') {
        const response = await projectApi.getProjects(FEATURED);
        if (!response.success || !Array.isArray(response.data)) throw new Error();
        if (active()) setProjects(response.data.map(toHomeProject));
      } else if (section === 'blog') {
        const response = await blogApi.getPosts(FEATURED);
        if (!response.success || !Array.isArray(response.data)) throw new Error();
        if (active()) setBlogPosts(response.data.map(toHomePost));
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
  }, [initialPersonalInfo]);

  useEffect(() => {
    let active = true;
    const sections: HomeSection[] = failedSections ?? [];
    const missing: HomeSection[] = [];
    if (!initialBlogPosts && showBlog) missing.push('blog');
    if (!initialProjects && showProjects) missing.push('projects');
    if (!initialSkills) missing.push('skills');
    if (!failedSections && !Object.values(initialPersonalInfo ?? {}).some(Boolean)) missing.push('profile');
    const requests = [...new Set([...sections, ...missing])].map(section => retry(section, () => active));
    Promise.all(requests).then(() => { if (active) setIsDataLoading(false); });
    return () => { active = false; };
  }, [failedSections, initialBlogPosts, initialProjects, initialSkills, initialPersonalInfo, retry, showBlog, showProjects]);

  useEffect(() => {
    let active = true;
    let timer: ReturnType<typeof setTimeout> | undefined;
    async function updateViewCounts() {
      if (refreshing.current || Date.now() - lastRefreshAt.current < VIEW_COUNT_REFRESH_INTERVAL_MS) return;
      refreshing.current = true;
      lastRefreshAt.current = Date.now();
      try {
        const [blogs, work] = await Promise.all([
          showBlog ? blogApi.getPosts(FEATURED).catch(() => null) : null,
          showProjects ? projectApi.getProjects(FEATURED).catch(() => null) : null,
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
  }, [showBlog, showProjects]);

  const categorizedSkills = useMemo(() => skills.reduce<Record<string, HomeSkill[]>>((groups, skill) => {
    const category = skill.category_name || '기타';
    (groups[category] ||= []).push(skill);
    return groups;
  }, Object.create(null)), [skills]);
  const currentSkills = activeSkillTab === 'all' ? skills : categorizedSkills[activeSkillTab] || [];
  const featuredProjects = projects.filter(project => project.featured);

  function notice(section: HomeSection) {
    return <Container className="py-6">
      <div role="alert" className="surface-card flex flex-wrap items-center justify-between gap-3 p-5 text-sm">
        {SECTION_LABELS[section]} 불러오지 못했습니다.
        <button type="button" className="action-secondary" disabled={pending.includes(section)} onClick={() => retry(section)}>
          {pending.includes(section) ? '불러오는 중' : '다시 시도'}
        </button>
      </div>
    </Container>;
  }

  if (error) return <HomeErrorState />;
  return <>
    <ScrollProgress />
    <HomeHeroSection
      siteTitle={siteTitle}
      displayName={publicText(personalInfo?.full_name) || publicText(personalInfo?.name)}
      displayDescription={publicText(personalInfo?.bio) || publicText(personalInfo?.about)}
      titleWords={[publicText(personalInfo?.title)].filter(Boolean)}
      githubUrl={personalInfo?.github_url}
      showProjects={showProjects}
      hasFeaturedProjects={!isDataLoading && !failed.includes('projects') && featuredProjects.length > 0}
      hasContributions={Boolean((contributions ?? recovered)?.length)}
    />
    {settingsUnavailable && <Container className="py-6">
      <div role="alert" className="surface-card flex flex-wrap items-center justify-between gap-3 p-5 text-sm">
        사이트 설정을 불러오지 못했습니다.
        <button type="button" className="action-secondary" onClick={() => window.location.reload()}>다시 시도</button>
      </div>
    </Container>}
    {failed.includes('profile') && notice('profile')}
    {isDataLoading && !contributions?.length && !allPullRequests ? <HomeLoadingState /> : <>
      {showProjects && (failed.includes('projects') ? notice('projects') : <HomeFeaturedProjects loading={loading} projects={featuredProjects} />)}
      <HomeContributionsSection contributions={contributions} allPullRequests={allPullRequests} onRecovered={setRecovered} />
      {failed.includes('skills') ? notice('skills') : <HomeSkillsSection
        loading={loading} activeSkillTab={activeSkillTab} setActiveSkillTab={setActiveSkillTab}
        categorizedSkills={categorizedSkills} currentSkills={currentSkills}
      />}
      {showBlog && (failed.includes('blog') ? notice('blog') : <HomeLatestArticles loading={loading} posts={blogPosts} />)}
    </>}
    <Container className="pb-12 sm:pb-16">
      <div className="noon-contact flex flex-col items-start justify-between gap-6 p-6 sm:flex-row sm:items-center sm:p-9">
        <div>
          <h2 className="text-2xl font-semibold tracking-tight">함께 이야기 나눠요.</h2>
          <p className="muted-text mt-2 text-sm leading-7">프로젝트에 대한 질문이나 협업 이야기를 기다립니다.</p>
        </div>
        <Link href="/contact" prefetch={false} className="action-primary shrink-0">연락처 보기<ArrowUpRight size={16} aria-hidden="true" /></Link>
      </div>
    </Container>
  </>;
}
