import { defaultCopy, type PageCopy } from '@/lib/site-content';
import Link from "next/link";
import type { Dispatch, SetStateAction } from "react";
import { ArrowUpRight } from "lucide-react";
import { Container } from "@/components/site/Container";
import { SkeletonSkill } from "./HomeStateViews";
import type { HomeSkill } from "./homeTypes";

interface HomeSkillsSectionProps {
  copy?: PageCopy;
  loading: boolean;
  activeSkillTab: string;
  setActiveSkillTab: Dispatch<SetStateAction<string>>;
  categorizedSkills: Record<string, HomeSkill[]>;
  currentSkills: HomeSkill[];
}

export default function HomeSkillsSection({ copy = defaultCopy, loading, activeSkillTab, setActiveSkillTab, categorizedSkills, currentSkills }: HomeSkillsSectionProps) {
  if (!loading && Object.keys(categorizedSkills).length === 0) return null;
  return <Container className="border-t border-zinc-200 py-10 sm:py-14 max-lg:pt-7 dark:border-zinc-800">
    <div className="grid gap-6 lg:grid-cols-[0.8fr_1.4fr] lg:gap-16">
      <div data-reveal className="home-section-intro">
        <h2 className="text-2xl font-bold leading-snug tracking-tight sm:text-3xl">{copy.homeSkillsTitle}</h2>
        {copy.homeSkillsDescription && <p className="muted-text mt-3 max-w-sm whitespace-pre-line text-sm leading-6">{copy.homeSkillsDescription}</p>}
        {copy.homeSkillsLink && <Link href="/about#about-skills" prefetch={false} className="text-link mt-2 min-h-11">{copy.homeSkillsLink}<ArrowUpRight size={15} aria-hidden="true" /></Link>}
      </div>
      <div className="min-w-0">
        <div className="mb-6 flex flex-wrap gap-2" role="group" aria-label={copy.homeSkillsCategory}>
          {['all', ...Object.keys(categorizedSkills)].map(category => <button key={category} type="button" className="filter-chip" aria-pressed={activeSkillTab === category} onClick={() => setActiveSkillTab(category)}>{category === 'all' ? copy.homeSkillsAll : category}</button>)}
        </div>
        {loading ? <div className="grid grid-cols-2 gap-3"><SkeletonSkill /><SkeletonSkill /></div> : <ul className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,9rem),1fr))] gap-3">{currentSkills.map(skill => <li key={skill.id} className="flex min-h-14 min-w-0 items-center gap-2.5 rounded-xl border border-zinc-200 px-3 py-3 dark:border-zinc-800"><span className="size-1.5 shrink-0 rounded-full bg-teal-600 dark:bg-teal-400" aria-hidden="true" /><span className="min-w-0 text-sm font-medium [overflow-wrap:anywhere]">{skill.name}</span></li>)}</ul>}
      </div>
    </div>
  </Container>;
}
