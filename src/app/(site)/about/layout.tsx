import { displayOptions } from '@/lib/display-options';
import { summaryText } from '@/lib/content-summary';
import { pageCopy } from '@/lib/site-content';
import { getPublicSite } from "@/lib/public-site-data";
import type { Metadata } from "next";
import type { ReactNode } from "react";
import { generateMetadata as createMetadata } from "@/lib/seo";

export async function generateMetadata(): Promise<Metadata> {
  const site = await getPublicSite();
  const copy = pageCopy(site.settings);
  return createMetadata({
    title: copy.aboutTitle,
    description: site.profile.bio || (site.profile.about && summaryText(site.profile.about, displayOptions(site.settings.display_options).seoLength)),
    url: '/about',
    type: 'profile',
  }, site);
}

export default function AboutLayout({ children }: { children: ReactNode }) {
  return children;
}
