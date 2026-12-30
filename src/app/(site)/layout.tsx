import { Suspense, type ReactNode } from "react";
import { pageCopy } from '@/lib/site-content';
import { getPublicSettings } from '@/lib/public-site-data';
import { SiteThemeDefault } from '@/components/SiteTheme';
import { siteStyle } from '@/lib/site-style';
import Header from "@/components/Header";
import Footer, { SiteFooter } from "@/components/Footer";
import { ProjectTransitions } from '@/components/site/ProjectTransitions';
import { SiteMotion } from "@/components/site/SiteMotion";
import { SiteMessages } from '@/components/site/SiteMessages';
import { VisitTracker } from '@/components/site/VisitTracker';

interface SiteLayoutProps {
  children: ReactNode;
}

export default async function SiteLayout({ children }: SiteLayoutProps) {
  const result = await getPublicSettings().catch(() => null);
  const settings = result?.success ? result.data : undefined;
  const copy = pageCopy(settings);
  if (settings?.maintenance_mode === true) return (
    <main className="site-shell grid min-h-screen place-items-center px-6" id="main-content">
      <section className="max-w-lg py-24">
        {copy.maintenanceLabel && <p className="section-label">{copy.maintenanceLabel}</p>}
        <h1 className="page-heading mt-5">{copy.maintenanceTitle}</h1>
        {copy.maintenanceDescription && <p className="page-intro whitespace-pre-line">{copy.maintenanceDescription}</p>}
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
        <link rel="alternate" type="application/rss+xml" href="/rss.xml" title={copy.rssTitle || copy.blogMetaTitle + " RSS"} />}
      <a href="#main-content" className="skip-link">{copy.navSkip}</a>
      <Suspense fallback={null}><VisitTracker /></Suspense>
      <Header settings={{
        site_title: settings?.site_title,
        header_links: settings?.header_links,
        page_content: settings?.page_content,
        enable_rss: settings?.enable_rss,
        canonical_scope: settings?.canonical_scope, canonical_url: settings?.canonical_url,
        site_logo: settings?.site_logo,
        show_animations: settings?.show_animations,
        enable_blog: settings?.enable_blog,
        enable_projects: settings?.enable_projects,
      }} />
      <main id="main-content" tabIndex={-1}>
        <SiteMessages value={settings?.page_content}>
          <SiteMotion><ProjectTransitions>{children}</ProjectTransitions></SiteMotion>
        </SiteMessages>
      </main>
      <Suspense fallback={<SiteFooter settings={settings} />}><Footer /></Suspense>
    </div>
  );
}
