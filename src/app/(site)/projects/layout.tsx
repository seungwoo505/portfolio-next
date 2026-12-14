import { notFound } from "next/navigation";
import { getPublicSettings, getPublicSite } from "@/lib/public-site-data";
import type { Metadata } from "next";
import type { ReactNode } from "react";
import { generateMetadata as createMetadata } from "@/lib/seo";

export async function generateMetadata(): Promise<Metadata> {
  const site = await getPublicSite();
  return createMetadata({
    title: '프로젝트',
    description: '프로젝트 목록과 상세 기록을 살펴보세요.',
    url: '/projects',
  }, site);
}

export default async function ProjectsLayout({ children }: { children: ReactNode }) {
  const settings = await getPublicSettings().catch(() => null);
  if (settings?.success && settings.data?.enable_projects === false) notFound();
  return children;
}
