import { pageCopy } from '@/lib/site-content';
import { notFound } from "next/navigation";
import { getPublicSettings, getPublicSite } from "@/lib/public-site-data";
import type { Metadata } from "next";
import type { ReactNode } from "react";
import { generateMetadata as createMetadata } from "@/lib/seo";

export async function generateMetadata(): Promise<Metadata> {
  const site = await getPublicSite();
  const copy = pageCopy(site.settings);
  return createMetadata({
    title: copy.projectsTitle,
    description: copy.projectsMeta,
    url: '/projects',
  }, site);
}

export default async function ProjectsLayout({ children }: { children: ReactNode }) {
  const settings = await getPublicSettings().catch(() => null);
  if (settings?.success && settings.data?.enable_projects === false) notFound();
  return children;
}
