import Link from "next/link";
import Image from '@/components/SiteImage';
import { shouldBypassImageOptimization } from '@/lib/image-policy';
import { isProficiency } from '@/lib/content-summary';
import { publicAsset, publicLink, publicText } from '@/lib/public-settings';
import { getPublicData, getPublicProfile, getPublicSettings, mergePublicProfile } from '@/lib/public-site-data';
import { serverFetch } from '@/lib/server-fetch';
import { experienceLabel, experiencePeriod } from '@/lib/experience';
import ScrollProgress from '@/components/ScrollProgress';
import type { AboutSkill, AboutExperience, AboutInterest, AboutCategory } from '@/types';

export default async function AboutPage() {
  const response = await getPublicSettings().catch(() => null);
  const settings = response?.success ? response.data : undefined;
  if (settings?.maintenance_mode) return null;
  const [profileResponse, skillsResponse, experiencesResponse, interestsResponse] = await Promise.allSettled([
    getPublicProfile(),
    serverFetch<{ skills?: AboutSkill[]; categories?: AboutCategory[] }>('/public/skills'),
    serverFetch<AboutExperience[]>('/public/experiences/timeline'),
    serverFetch<AboutInterest[]>('/public/interests'),
  ]);
  const profile = getPublicData(profileResponse);
  const skillData = getPublicData(skillsResponse);
  const experienceData = getPublicData(experiencesResponse);
  const interestData = getPublicData(interestsResponse);
  const personalInfo = mergePublicProfile(profile, settings);
  const displayName = personalInfo.full_name || personalInfo.name;
  const initial = displayName?.match(/[\p{L}\p{N}]/u)?.[0];
  const avatar = publicAsset(personalInfo.avatar_url);
  const story = personalInfo.about !== personalInfo.bio ? personalInfo.about : undefined;
  const skills = (skillData?.skills ?? []).filter(skill => publicText(skill?.name));
  const experiences = (experienceData ?? []).map(experience => ({
    ...experience,
    company: experience.company_or_institution || experience.company,
    period: experiencePeriod(experience),
  }));
  const interests = (interestData ?? []).filter(interest => publicText(interest?.title));
  const showExperience = experiences.length > 0 || !experienceData;
  const showSkills = skills.length > 0 || !skillData;
  const showInterests = interests.length > 0 || !interestData;
  const showMain = Boolean(story || showExperience);
  const showAside = showSkills || showInterests;
  const hasApiError = [settings, profile, skillData, experienceData, interestData].some(data => data === undefined);
  const skillsByCategory = skills.reduce<Record<string, AboutSkill[]>>((groups, skill) => {
    const category = publicText(skill.category_name) || '기타';
    (groups[category] ||= []).push(skill);
    return groups;
  }, Object.create(null));
  const orderedCategories = [...(skillData?.categories ?? [])]
    .sort((a, b) => (a.display_order ?? 0) - (b.display_order ?? 0))
    .map(category => publicText(category.name));
  const finalCategoryOrder = [...new Set([...orderedCategories, ...Object.keys(skillsByCategory)])]
    .filter(category => skillsByCategory[category]);
  const socialLinks = [
    { label: '이력서 보기', href: personalInfo.resume_url },
    { label: 'GitHub', href: personalInfo.github_url },
    { label: 'LinkedIn', href: personalInfo.linkedin_url },
    { label: 'Twitter', href: personalInfo.twitter_url },
    { label: 'Instagram', href: personalInfo.instagram_url },
  ].map(link => ({ ...link, href: publicLink(link.href) || publicAsset(link.href) })).filter(link => link.href);
  return (
    <>
      <ScrollProgress />
      <div className="site-container site-section">
        <header className="max-w-3xl [overflow-wrap:anywhere]">
          {displayName && <p className="section-label mb-5">소개</p>}
          <div className="flex flex-wrap items-center gap-6">
            {(avatar || initial) && (
              <div className="flex size-20 shrink-0 items-center justify-center overflow-hidden rounded-2xl border border-zinc-200 bg-zinc-100 text-3xl font-semibold text-teal-700 dark:border-zinc-700 dark:bg-zinc-800 dark:text-teal-400">
                {avatar ? <Image src={avatar} unoptimized={shouldBypassImageOptimization(avatar)} alt={displayName || '프로필'} width={80} height={80} className="h-full w-full object-cover" /> : <span aria-hidden="true">{initial}</span>}
              </div>
            )}
            <div className="min-w-0">
              {personalInfo.title && <p className="mb-2 text-sm font-medium text-teal-700 dark:text-teal-400">{personalInfo.title}</p>}
              <h1 className="page-heading break-words">{displayName || '소개'}</h1>
            </div>
          </div>
          {personalInfo.bio && <p className="page-intro mt-7 whitespace-pre-wrap">{personalInfo.bio}</p>}
          {(personalInfo.location || personalInfo.email || personalInfo.phone) && (
            <div className="mt-6 flex flex-wrap gap-x-6 gap-y-2 text-sm muted-text">
              {personalInfo.location && <span>{personalInfo.location}</span>}
              {personalInfo.email && <a className="min-w-0 break-all hover:text-teal-600 dark:hover:text-teal-400" href={`mailto:${personalInfo.email}`}>{personalInfo.email}</a>}
              {personalInfo.phone && <span>{personalInfo.phone}</span>}
            </div>
          )}
          {socialLinks.length > 0 && <div className="mt-6 flex flex-wrap gap-3">
            {socialLinks.map(link => <a key={link.label} href={link.href} target="_blank" rel="noopener noreferrer" className="action-secondary">{link.label}<span aria-hidden="true"> ↗</span></a>)}
          </div>}
        </header>
        {hasApiError && <div role="status" className="mt-8 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900 dark:border-amber-900 dark:bg-amber-950/30 dark:text-amber-200">
          일부 정보를 불러오지 못했습니다.
          <a href="/about" className="action-secondary">다시 시도</a>
        </div>}
        {(showMain || showAside) && <div className={`mt-16 grid gap-14 [overflow-wrap:anywhere] ${showMain && showAside ? 'lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)] lg:gap-16' : 'max-w-3xl'}`}>
          {showMain && <div className="min-w-0 space-y-14">
            {story && <section aria-labelledby="about-story">
              <h2 id="about-story" className="text-xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-100">일하는 방식</h2>
              <p className="mt-5 whitespace-pre-wrap text-base leading-8 text-zinc-600 dark:text-zinc-400">{story}</p>
            </section>}
            {showExperience && <section aria-labelledby="about-experience">
              <h2 id="about-experience" className="text-xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-100">경력과 경험</h2>
              {experiences.length ? <ol className="mt-7 space-y-9 border-l border-zinc-200 pl-6 dark:border-zinc-800">
                {experiences.map(experience => <li key={experience.id} className="relative">
                  <span className="absolute -left-[29px] top-2 h-2.5 w-2.5 rounded-full border-2 border-white bg-teal-600 dark:border-zinc-950 dark:bg-teal-400" aria-hidden="true" />
                  {experience.period && <p className="text-xs font-medium tabular-nums muted-text">{experience.period}</p>}
                  <h3 className="mt-2 text-lg font-semibold text-zinc-900 dark:text-zinc-100">{experience.title}</h3>
                  <p className="mt-2 flex flex-wrap items-center gap-3 text-sm muted-text">
                    {experience.company}<span className="tag">{experienceLabel(experience.type)}</span>
                  </p>
                  {experience.description && <p className="mt-4 whitespace-pre-wrap text-sm leading-7 text-zinc-600 dark:text-zinc-400">{experience.description}</p>}
                </li>)}
              </ol> : <p className="mt-5 muted-text">경력을 불러오지 못했습니다.</p>}
            </section>}
          </div>}
          {showAside && <aside className="min-w-0 space-y-8">
            {showSkills && <section className="surface-card p-6" aria-labelledby="about-skills">
              <h2 id="about-skills" className="text-base font-semibold text-zinc-900 dark:text-zinc-100">기술 스택</h2>
              {skills.length ? <div className="mt-6 space-y-6">{finalCategoryOrder.map(category => <div key={category}>
                <h3 className="text-xs font-medium muted-text">{category}</h3>
                <ul className="mt-3 space-y-3">{(skillsByCategory[category] || []).map(skill => <li key={skill.id} className="flex items-baseline justify-between gap-3 text-sm"><span className="min-w-0 font-medium text-zinc-700 [overflow-wrap:anywhere] dark:text-zinc-300">{skill.name}</span>{isProficiency(skill.proficiency_level) && <span className="text-xs tabular-nums muted-text" title="등록된 숙련도">{skill.proficiency_level}%</span>}</li>)}</ul>
              </div>)}</div> : <p className="mt-4 text-sm muted-text">기술 정보를 불러오지 못했습니다.</p>}
            </section>}
            {showInterests && <section className="surface-card p-6" aria-labelledby="about-interests">
              <h2 id="about-interests" className="text-base font-semibold text-zinc-900 dark:text-zinc-100">관심사</h2>
              {!interestData && <p className="mt-3 text-sm muted-text">관심사를 불러오지 못했습니다.</p>}
              {(['technical', 'personal', 'other'] as const).map(category => {
                const items = interests.filter(interest => category === 'other'
                  ? !['technical', 'personal'].includes(interest.category ?? '')
                  : interest.category === category);
                if (!items.length) return null;
                return <div key={category} className="mt-6">
                  {category !== 'other' && <h3 className="text-xs font-medium muted-text">{category === 'technical' ? '기술적 관심사' : '개인적 관심사'}</h3>}
                  <ul className="mt-3 space-y-4">{items.map(interest => <li key={interest.id}><p className="text-sm font-medium text-zinc-700 dark:text-zinc-300">{interest.title}</p>{interest.description && <p className="mt-1 text-sm leading-6 muted-text">{interest.description}</p>}</li>)}</ul>
                </div>;
              })}
            </section>}
          </aside>}
        </div>}
        <section id="noonday" tabIndex={-1} aria-labelledby="noonday-heading" className="noon-story section-anchor">
          <span className="noon-mark" aria-hidden="true" />
          <div>
            <h2 id="noonday-heading">왜 Noonday인가요?</h2>
            <p>그림자가 짧아지고 사물의 윤곽이 또렷해지는 정오처럼, 제가 무엇을 만들었고 왜 그렇게 만들었는지 선명하게 보여주고 싶었습니다.</p>
          </div>
        </section>
        <section className="mt-16 border-t border-zinc-200 pt-10 dark:border-zinc-800"><h2 className="text-xl font-semibold text-zinc-900 dark:text-zinc-100">함께 이야기해요.</h2><p className="mt-3 muted-text">프로젝트와 협업에 관한 이야기를 기다립니다.</p><div className="mt-6 flex flex-wrap gap-3"><Link href="/contact" prefetch={false} className="action-primary">연락하기</Link>{settings?.enable_projects !== false && <Link href="/projects" prefetch={false} className="action-secondary">프로젝트 보기</Link>}</div></section>
      </div>
    </>
  );
}
