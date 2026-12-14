import { getPublicSite } from "@/lib/public-site-data";
import type { Metadata } from "next";
import type { ReactNode } from "react";
import { generateMetadata as createMetadata } from "@/lib/seo";

export async function generateMetadata(): Promise<Metadata> {
  const site = await getPublicSite();
  return createMetadata({
    title: '소개',
    description: site.profile.bio || site.profile.about?.slice(0, 160),
    url: '/about',
    type: 'profile',
  }, site);
}

export default function AboutLayout({ children }: { children: ReactNode }) {
  return children;
}
