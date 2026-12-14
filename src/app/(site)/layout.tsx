import { Suspense, type ReactNode } from "react";
import { getPublicSettings } from '@/lib/public-site-data';
import Header from "@/components/Header";
import Footer, { SiteFooter } from "@/components/Footer";
import { ProjectTransitions } from '@/components/site/ProjectTransitions';
import { SiteMotion } from "@/components/site/SiteMotion";

interface SiteLayoutProps {
  children: ReactNode;
}

export default async function SiteLayout({ children }: SiteLayoutProps) {
  const result = await getPublicSettings().catch(() => null);
  const settings = result?.success ? result.data : undefined;
  return (
    <div className={settings?.show_animations === false ? 'site-shell reduced-motion' : 'site-shell'}>
      <a href="#main-content" className="skip-link">본문으로 바로가기</a>
      <Header settings={{
        site_title: settings?.site_title,
        site_logo: settings?.site_logo,
        show_animations: settings?.show_animations,
        enable_blog: settings?.enable_blog,
        enable_projects: settings?.enable_projects,
      }} />
      <main id="main-content" tabIndex={-1}><SiteMotion><ProjectTransitions>{children}</ProjectTransitions></SiteMotion></main>
      <Suspense fallback={<SiteFooter settings={settings} />}><Footer /></Suspense>
    </div>
  );
}
