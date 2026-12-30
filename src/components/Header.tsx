"use client";
import Image from "@/components/SiteImage";
import { menuItems, pageCopy } from "@/lib/site-content";
import { publicAsset, publicText } from "@/lib/public-settings";
import Link from "next/link";
import { useLayoutEffect, useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { ArrowUpRight, Menu, X } from "lucide-react";
import { ThemeToggleContent, toggleTheme } from "./SiteTheme";
import "./site/brand-motion.css";

import type { SiteSettings } from "@/types";

export default function Header({ settings = {} }: { settings?: SiteSettings } = {}) {
  const [failedLogo, setFailedLogo] = useState<string>();
  const logo = publicAsset(settings.site_logo);
  const copy = pageCopy(settings);
  const brand = publicText(settings.site_title) || copy.headerName;
  const items = menuItems(settings, 'header');
  const desktopItems = items.filter(item => item.href !== '/');
  const mobileMenu = useRef<HTMLDetailsElement>(null);
  const menuToggle = useRef<HTMLElement>(null);
  const desktopNavigation = useRef<HTMLElement>(null);
  const activeIndicator = useRef<HTMLSpanElement>(null);
  const lastIndicator = useRef<{ transform: string; width: string } | null>(null);
  const pathname = usePathname() ?? '';
  useLayoutEffect(() => {
    const root = document.documentElement;
    if (settings.show_animations !== false || root.classList.contains('reduced-motion')) return;
    root.classList.add('reduced-motion');
    return () => root.classList.remove('reduced-motion');
  }, [settings.show_animations]);
  useLayoutEffect(() => {
    mobileMenu.current?.removeAttribute('open');
  }, [pathname]);

  useLayoutEffect(() => {
    const navigation = desktopNavigation.current;
    const indicator = activeIndicator.current;
    if (!navigation || !indicator) return;
    const preference = window.matchMedia('(prefers-reduced-motion: reduce)');
    let animation: Animation | undefined;
    let disposed = false;
    const measure = (animate = false) => {
      if (disposed) return;
      const active = navigation.querySelector<HTMLElement>('[aria-current]');
      const bounds = navigation.getBoundingClientRect();
      if (!active || !bounds.width) {
        animation?.cancel();
        indicator.style.visibility = 'hidden';
        lastIndicator.current = null;
        return;
      }
      const target = active.getBoundingClientRect();
      const next = { transform: `translateX(${target.left - bounds.left + navigation.scrollLeft}px)`, width: `${target.width}px` };
      const previous = lastIndicator.current;
      const reduced = preference.matches || document.documentElement.classList.contains('reduced-motion');
      if (!animate && animation && previous?.transform === next.transform && previous.width === next.width && !document.hidden && !reduced) return;
      const from = previous ?? next;
      animation?.cancel();
      Object.assign(indicator.style, next, { visibility: 'visible' });
      lastIndicator.current = next;
      if (animate && previous && !document.hidden && !reduced && indicator.animate && (previous.transform !== next.transform || previous.width !== next.width)) {
        animation = indicator.animate([from, next], { duration: 180, easing: 'cubic-bezier(0.2, 0.7, 0.2, 1)' });
      }
    };
    measure(true);
    const refresh = () => measure();
    const resize = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(refresh) : null;
    resize?.observe(navigation);
    const rootClasses = typeof MutationObserver !== 'undefined' ? new MutationObserver(refresh) : null;
    rootClasses?.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });
    window.addEventListener('resize', refresh);
    window.addEventListener('pageshow', refresh);
    document.addEventListener('visibilitychange', refresh);
    preference.addEventListener('change', refresh);
    document.fonts?.addEventListener('loadingdone', refresh);
    if (document.fonts?.status === 'loading') void document.fonts.ready.then(refresh);
    return () => {
      disposed = true;
      if (animation && lastIndicator.current) {
        const rendered = getComputedStyle(indicator);
        lastIndicator.current = { transform: rendered.transform, width: rendered.width };
      }
      animation?.cancel();
      resize?.disconnect();
      rootClasses?.disconnect();
      window.removeEventListener('resize', refresh);
      window.removeEventListener('pageshow', refresh);
      document.removeEventListener('visibilitychange', refresh);
      preference.removeEventListener('change', refresh);
      document.fonts?.removeEventListener('loadingdone', refresh);
    };
  }, [pathname, settings.enable_blog, settings.enable_projects, settings.header_links, settings.enable_rss]);

  useEffect(() => {
    const desktop = window.matchMedia('(min-width: 48rem)');
    const onDesktop = () => { if (desktop.matches) mobileMenu.current?.removeAttribute('open'); };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || !mobileMenu.current?.open) return;
      event.preventDefault();
      mobileMenu.current.removeAttribute('open');
      menuToggle.current?.focus();
    };
    document.addEventListener('keydown', onKeyDown);
    desktop.addEventListener('change', onDesktop);
    return () => { document.removeEventListener('keydown', onKeyDown); desktop.removeEventListener('change', onDesktop); };
  }, []);

  const pending = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const cancel = () => clearTimeout(pending.current);
  const prepare = (href: string) => {
    cancel();
    const network = (navigator as Navigator & { connection?: { saveData?: boolean; effectiveType?: string } }).connection;
    if (href === pathname || network?.saveData || ['2g', 'slow-2g', '3g'].includes(network?.effectiveType ?? '')) return;
    pending.current = setTimeout(() => {
      if (href === '/projects') void import('@/app/(site)/projects/ProjectsListClient').catch(() => {});
      if (href === '/blog') void import('@/app/(site)/blog/BlogListClient').catch(() => {});
    }, 120);
  };
  useEffect(() => cancel, [pathname]);
  const currentLocation = (href: string) => pathname === href ? 'page' : href !== '/' && pathname.startsWith(`${href}/`) ? 'location' : undefined;

  return (
    <header className="site-masthead sticky top-0 z-50">
      <div className="site-container relative">
        <div className="noon-bar">
          <Link href="/" prefetch={false} aria-current={currentLocation('/')} aria-label={`${brand} ${copy.navHome}`} className="noon-brand">
            {logo && failedLogo !== logo ? (
              <Image src={logo} alt="" width={32} height={32} unoptimized onError={() => setFailedLogo(logo)} className="size-8 shrink-0 rounded-lg object-contain" />
            ) : <span className="noon-mark" aria-hidden="true" />}
            <span className="min-w-0 line-clamp-2 break-keep [overflow-wrap:anywhere] md:truncate md:block" title={brand}>{brand}</span>
          </Link>
          {desktopItems.length > 0 && <nav ref={desktopNavigation} aria-label={copy.navDesktop} className="brand-navigation hidden min-w-0 max-w-[60vw] items-center overflow-x-auto whitespace-nowrap md:flex">
            <span ref={activeIndicator} data-nav-indicator aria-hidden="true" className="brand-navigation-indicator" />
            {desktopItems.map(item => (
              <Link key={item.href} href={item.href} prefetch={false} aria-current={currentLocation(item.href)}
                onMouseEnter={() => prepare(item.href)} onMouseLeave={cancel} onFocus={() => prepare(item.href)} onBlur={cancel} onClick={cancel}>
                {item.label}{item.href === '/contact' && <ArrowUpRight size={16} aria-hidden="true" />}
              </Link>
            ))}
          </nav>}
          <div className="site-header-actions flex shrink-0 items-center gap-2">
            <button type="button" onClick={toggleTheme} className="icon-button" title={copy.navTheme}>
              <ThemeToggleContent size={21} copy={copy} />
            </button>
          </div>
        </div>
        {items.length > 0 && <details ref={mobileMenu} className="mobile-menu md:hidden">
          <summary ref={menuToggle} className="icon-button mobile-menu-toggle" aria-controls="mobile-navigation">
            <span className="mobile-menu-closed"><Menu size={22} aria-hidden="true" /><span className="sr-only">{copy.navOpen}</span></span>
            <span className="mobile-menu-open"><X size={22} aria-hidden="true" /><span className="sr-only">{copy.navClose}</span></span>
          </summary>
          <nav id="mobile-navigation" aria-label={copy.navMobile} className="mobile-menu-content grid grid-cols-1 gap-1 [overflow-wrap:anywhere] border-t border-zinc-200 py-4 dark:border-zinc-800">
            {items.map(item => <Link key={item.href} href={item.href} prefetch={false} onClick={event => {
              if (!event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey) mobileMenu.current?.removeAttribute('open');
            }} aria-current={currentLocation(item.href)} className={`rounded-xl px-4 py-3 text-sm ${currentLocation(item.href) ? 'bg-teal-50 font-semibold text-teal-800 dark:bg-teal-950 dark:text-teal-200' : 'font-medium text-zinc-600 hover:bg-zinc-50 dark:text-zinc-300 dark:hover:bg-zinc-800'}`}>{item.label}</Link>)}
          </nav>
        </details>}
      </div>
    </header>
  );
}
