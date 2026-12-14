import { notFound } from "next/navigation";
import { getPublicSettings, getPublicSite } from "@/lib/public-site-data";
import type { Metadata } from "next";
import type { ReactNode } from "react";
import { generateMetadata as createMetadata } from "@/lib/seo";

export async function generateMetadata(): Promise<Metadata> {
  const site = await getPublicSite();
  return createMetadata({
    title: '블로그',
    description: '블로그에 공개한 글을 살펴보세요.',
    url: '/blog',
  }, site);
}

export default async function BlogLayout({ children }: { children: ReactNode }) {
  const settings = await getPublicSettings().catch(() => null);
  if (settings?.success && settings.data?.enable_blog === false) notFound();
  return children;
}
