import { getPublicSite } from "@/lib/public-site-data";
import { contactDescription } from "@/lib/public-settings";
import type { Metadata } from "next";
import type { ReactNode } from "react";
import { generateMetadata as createMetadata } from "@/lib/seo";

export async function generateMetadata(): Promise<Metadata> {
  const site = await getPublicSite();
  return createMetadata({
    title: '연락처',
    description: contactDescription(site.settings),
    url: '/contact',
  }, site);
}

export default function ContactLayout({ children }: { children: ReactNode }) {
  return children;
}
