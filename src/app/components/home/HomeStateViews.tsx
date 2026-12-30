"use client";
import { defaultCopy, type PageCopy } from '@/lib/site-content';
import { Container } from "@/components/site/Container";

export function CardSkeletonContent() {
  return <div className="space-y-4 p-6" aria-hidden="true"><div className="skeleton h-4 w-24" /><div className="skeleton h-6 w-3/4" /><div className="skeleton h-4 w-full" /><div className="skeleton h-4 w-5/6" /></div>;
}
export function SkeletonCard() { return <div className="surface-card overflow-hidden"><div className="skeleton aspect-[16/7] rounded-none" /><CardSkeletonContent /></div>; }
export function SkillSkeletonContent() { return <div className="skeleton h-4 w-20" aria-hidden="true" />; }
export function SkeletonSkill() { return <div className="surface-card p-5"><SkillSkeletonContent /></div>; }
export function HomeErrorState({ copy = defaultCopy }: { copy?: PageCopy }) {
  return <Container className="py-24 sm:py-32"><p className="section-label">{copy.detailWait}</p><h1 className="page-heading mt-6">{copy.homeFailure}</h1><p className="page-intro">{copy.detailHint}</p><button type="button" onClick={() => window.location.reload()} className="action-primary mt-8">{copy.retryAction}</button></Container>;
}
export function HomeLoadingState({ copy = defaultCopy }: { copy?: PageCopy }) {
  return <Container className="py-20" role="status" aria-busy="true" aria-label={copy.homeLoading}><span className="sr-only">{copy.homeLoading}</span><div className="max-w-2xl space-y-6"><div className="skeleton h-4 w-28" /><div className="skeleton h-14 w-full" /><div className="skeleton h-14 w-2/3" /><div className="skeleton h-5 w-5/6" /><div className="skeleton h-5 w-3/4" /></div><div className="mt-20 grid gap-8 md:grid-cols-2"><SkeletonCard /><SkeletonCard /></div></Container>;
}
