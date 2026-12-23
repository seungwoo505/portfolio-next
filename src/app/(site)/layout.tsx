import { Suspense, type ReactNode } from "react";
import { getPublicSettings } from '@/lib/public-site-data';
import { SiteThemeDefault } from '@/components/SiteTheme';
import { siteStyle } from '@/lib/site-style';
import Header from "@/components/Header";
import Footer, { SiteFooter } from "@/components/Footer";
import { ProjectTransitions } from '@/components/site/ProjectTransitions';
import { SiteMotion } from "@/components/site/SiteMotion";
import { VisitTracker } from '@/components/site/VisitTracker';

interface SiteLayoutProps {
  children: ReactNode;
}

export default async function SiteLayout({ children }: SiteLayoutProps) {
  const result = await getPublicSettings().catch(() => null);
  const settings = result?.success ? result.data : undefined;
  if (settings?.maintenance_mode === true) return (
    <main className="site-shell grid min-h-screen place-items-center px-6" id="main-content">
      <section className="max-w-lg py-24">
        <p className="section-label">사이트 점검</p>
        <h1 className="page-heading mt-5">잠시 쉬어 갑니다.</h1>
        <p className="page-intro">사이트를 점검하고 있습니다. 잠시 후 다시 방문해 주세요.</p>
      </section>
    </main>
  );
  const theme = settings?.dark_mode === 'light' || settings?.dark_mode === 'dark' ? settings.dark_mode : undefined;
  const style = siteStyle(settings);
  return (
    <div className={settings?.show_animations === false ? 'site-shell reduced-motion' : 'site-shell'}
      style={style} data-primary={style?.['--site-primary']} data-secondary={style?.['--site-secondary']}>
      {theme && <>
        <script dangerouslySetInnerHTML={{ __html: `(function(r,t){r.setAttribute('data-site-theme',t);if(!r.hasAttribute('data-theme-preference')){r.classList.toggle('dark',t==='dark');r.setAttribute('data-theme',t);}})(document.documentElement,'${theme}');` }} />
        <SiteThemeDefault theme={theme} />
      </>}
      {settings?.enable_rss === true && settings.enable_blog !== false &&
        <link rel="alternate" type="application/rss+xml" href="/rss.xml" title="블로그 RSS" />}
      <a href="#main-content" className="skip-link">본문으로 바로가기</a>
      <Suspense fallback={null}><VisitTracker /></Suspense>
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
