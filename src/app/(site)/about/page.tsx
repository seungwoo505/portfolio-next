import Link from "next/link";
import Image from '@/components/SiteImage';
import { shouldBypassImageOptimization } from '@/lib/image-policy';
import { hasBrandStory, visibleCopy } from '@/lib/site-content';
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
  const copy = visibleCopy(settings);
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
    period: experiencePeriod(experience, copy),
  }));
  const interests = (interestData ?? []).filter(interest => publicText(interest?.title));
  const showExperience = experiences.length > 0 || !experienceData;
  const showSkills = skills.length > 0 || !skillData;
  const showInterests = interests.length > 0 || !interestData;
  const showMain = Boolean(story || showExperience);
  const showAside = showSkills || showInterests;
  const hasApiError = [settings, profile, skillData, experienceData, interestData].some(data => data === undefined);
  const skillsByCategory = skills.reduce<Record<string, AboutSkill[]>>((groups, skill) => {
    const category = publicText(skill.category_name) || copy.skillOther;
    (groups[category] ||= []).push(skill);
    return groups;
  }, Object.create(null));
  const orderedCategories = [...(skillData?.categories ?? [])]
    .sort((a, b) => (a.display_order ?? 0) - (b.display_order ?? 0))
    .map(category => publicText(category.name));
  const finalCategoryOrder = [...new Set([...orderedCategories, ...Object.keys(skillsByCategory)])]
    .filter(category => skillsByCategory[category]);
  const socialLinks = [
    { label: copy.aboutResume, href: personalInfo.resume_url },
    ...(personalInfo.social_links?.map(link => ({ label: link.platform, href: link.url })) ?? [
      { label: 'GitHub', href: personalInfo.github_url },
      { label: 'LinkedIn', href: personalInfo.linkedin_url },
      { label: 'Twitter', href: personalInfo.twitter_url },
      { label: 'Instagram', href: personalInfo.instagram_url },
    ]),
  ].map(link => ({ ...link, href: publicLink(link.href) || publicAsset(link.href) })).filter(link => link.href && link.label);
  return (
    <>
      <ScrollProgress />
      <div className="site-container site-section">
        <header className="max-w-3xl [overflow-wrap:anywhere]">
          {displayName && <p className="section-label mb-5">{copy.aboutTitle}</p>}
          <div className="flex flex-wrap items-center gap-6">
            {(avatar || initial) && (
              <div className="flex size-20 shrink-0 items-center justify-center overflow-hidden rounded-2xl border border-zinc-200 bg-zinc-100 text-3xl font-semibold text-teal-700 dark:border-zinc-700 dark:bg-zinc-800 dark:text-teal-400">
                {avatar ? <Image src={avatar} unoptimized={shouldBypassImageOptimization(avatar)} alt={displayName || copy.profileAlt} width={80} height={80} className="h-full w-full object-cover" /> : <span aria-hidden="true">{initial}</span>}
              </div>
            )}
            <div className="min-w-0">
              {personalInfo.title && <p className="mb-2 text-sm font-medium text-teal-700 dark:text-teal-400">{personalInfo.title}</p>}
              <h1 className="page-heading break-words">{displayName || copy.aboutTitle}</h1>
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
            {socialLinks.map((link, index) => <a key={index} href={link.href} target="_blank" rel="noopener noreferrer" className="action-secondary">{link.label}<span aria-hidden="true"> ↗</span></a>)}
          </div>}
        </header>
        {hasApiError && <div role="status" className="mt-8 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900 dark:border-amber-900 dark:bg-amber-950/30 dark:text-amber-200">
          {copy.aboutFailure}
          <a href="/about" className="action-secondary">{copy.retryAction}</a>
        </div>}
        {(showMain || showAside) && <div className={`mt-16 grid gap-14 [overflow-wrap:anywhere] ${showMain && showAside ? 'lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)] lg:gap-16' : 'max-w-3xl'}`}>
          {showMain && <div className="min-w-0 space-y-14">
            {story && <section aria-labelledby="about-story">
              <h2 id="about-story" className="text-xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-100">{copy.aboutStory}</h2>
              <p className="mt-5 whitespace-pre-wrap text-base leading-8 text-zinc-600 dark:text-zinc-400">{story}</p>
            </section>}
            {showExperience && <section aria-labelledby="about-experience">
              <h2 id="about-experience" className="text-xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-100">{copy.aboutExperience}</h2>
              {experiences.length ? <ol className="mt-7 space-y-9 border-l border-zinc-200 pl-6 dark:border-zinc-800">
                {experiences.map(experience => <li key={experience.id} className="relative">
                  <span className="absolute -left-[29px] top-2 h-2.5 w-2.5 rounded-full border-2 border-white bg-teal-600 dark:border-zinc-950 dark:bg-teal-400" aria-hidden="true" />
                  {experience.period && <p className="text-xs font-medium tabular-nums muted-text">{experience.period}</p>}
                  <h3 className="mt-2 text-lg font-semibold text-zinc-900 dark:text-zinc-100">{experience.title}</h3>
                  <p className="mt-2 flex flex-wrap items-center gap-3 text-sm muted-text">
                    {experience.company}<span className="tag">{experienceLabel(experience.type, copy)}</span>
                  </p>
                  {experience.description && <p className="mt-4 whitespace-pre-wrap text-sm leading-7 text-zinc-600 dark:text-zinc-400">{experience.description}</p>}
                </li>)}
              </ol> : <p className="mt-5 muted-text">{copy.aboutExperienceFailure}</p>}
            </section>}
          </div>}
          {showAside && <aside className="min-w-0 space-y-8">
            {showSkills && <section className="surface-card p-6" aria-labelledby="about-skills">
              <h2 id="about-skills" className="text-base font-semibold text-zinc-900 dark:text-zinc-100">{copy.aboutSkills}</h2>
              {skills.length ? <div className="mt-6 space-y-6">{finalCategoryOrder.map(category => <div key={category}>
                <h3 className="text-xs font-medium muted-text">{category}</h3>
                <ul className="mt-3 flex flex-wrap gap-x-4 gap-y-2 text-sm">
                  {skillsByCategory[category].map(skill => {
                    const example = publicText(skill.usage_example);
                    return <li key={skill.id} className={example ? 'w-full' : undefined}>
                      <span className="font-medium text-zinc-700 dark:text-zinc-300">{skill.name}</span>
                      {example && <p className="mt-1 leading-6 muted-text">{example}</p>}
                    </li>;
                  })}
                </ul>
              </div>)}</div> : <p className="mt-4 text-sm muted-text">{copy.aboutSkillsFailure}</p>}
            </section>}
            {showInterests && <section className="surface-card p-6" aria-labelledby="about-interests">
              <h2 id="about-interests" className="text-base font-semibold text-zinc-900 dark:text-zinc-100">{copy.aboutInterests}</h2>
              {!interestData && <p className="mt-3 text-sm muted-text">{copy.aboutInterestsFailure}</p>}
              {(['technical', 'personal', 'other'] as const).map(category => {
                const items = interests.filter(interest => category === 'other'
                  ? !['technical', 'personal'].includes(interest.category ?? '')
                  : interest.category === category);
                if (!items.length) return null;
                return <div key={category} className="mt-6">
                  {category !== 'other' && <h3 className="text-xs font-medium muted-text">{category === 'technical' ? copy.aboutTechnical : copy.aboutPersonal}</h3>}
                  <ul className="mt-3 space-y-4">{items.map(interest => <li key={interest.id}><p className="text-sm font-medium text-zinc-700 dark:text-zinc-300">{interest.title}</p>{interest.description && <p className="mt-1 text-sm leading-6 muted-text">{interest.description}</p>}</li>)}</ul>
                </div>;
              })}
            </section>}
          </aside>}
        </div>}
        {hasBrandStory(copy) && <section id="noonday" tabIndex={-1} aria-labelledby="noonday-heading" className="noon-story section-anchor">
          <span className="noon-mark" aria-hidden="true" />
          <div>
            <h2 id="noonday-heading">{copy.brandHeading}</h2>
            <p className="whitespace-pre-line">{copy.brandStory}</p>
          </div>
        </section>}
        {copy.aboutContactTitle && <section className="mt-16 border-t border-zinc-200 pt-10 dark:border-zinc-800">
          <h2 className="text-xl font-semibold text-zinc-900 dark:text-zinc-100">{copy.aboutContactTitle}</h2>
          {copy.aboutContactDescription && <p className="mt-3 whitespace-pre-line muted-text">{copy.aboutContactDescription}</p>}
          <div className="mt-6 flex flex-wrap gap-3">
            {copy.aboutContactLink && copy.aboutContactUrl && <Link href={copy.aboutContactUrl} prefetch={false} className="action-primary">{copy.aboutContactLink}</Link>}
            {settings?.enable_projects !== false && copy.aboutProjectsLink && <Link href="/projects" prefetch={false} className="action-secondary">{copy.aboutProjectsLink}</Link>}
          </div>
        </section>}
      </div>
    </>
  );
}
