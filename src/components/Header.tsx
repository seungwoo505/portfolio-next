"use client";
import Link from "next/link";
import { useLayoutEffect, useEffect, useRef } from "react";
import { usePathname } from "next/navigation";
import { ArrowUpRight, Menu, X } from "lucide-react";
import { ThemeToggleContent, toggleTheme } from "./SiteTheme";
import "./site/brand-motion.css";

const NAV_ITEMS = [
  { href: "/", label: "홈" },
  { href: "/projects", label: "프로젝트" },
  { href: "/about", label: "소개" },
  { href: "/blog", label: "블로그" },
  { href: "/contact", label: "연락처" },
];

export default function Header() {
  const mobileMenu = useRef<HTMLDetailsElement>(null);
  const menuToggle = useRef<HTMLElement>(null);
  const desktopNavigation = useRef<HTMLElement>(null);
  const activeIndicator = useRef<HTMLSpanElement>(null);
  const lastIndicator = useRef<{ transform: string; width: string } | null>(null);
  const pathname = usePathname();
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
      const next = { transform: `translateX(${target.left - bounds.left}px)`, width: `${target.width}px` };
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
  }, [pathname]);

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

  const currentLocation = (href: string) => pathname === href ? 'page' : href !== '/' && pathname.startsWith(`${href}/`) ? 'location' : undefined;

  return (
    <header className="sticky top-0 z-50 border-b border-zinc-200/70 bg-white/90 backdrop-blur-xl dark:border-zinc-800 dark:bg-zinc-900/90">
      <div className="site-container relative">
        <div className="flex min-h-20 flex-wrap items-center justify-between gap-x-4 gap-y-2 py-3">
          <Link href="/" prefetch={false} className="inline-flex min-h-11 min-w-0 max-w-full items-center gap-2.5 font-semibold tracking-tight">
            <span aria-hidden="true" className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-zinc-900 font-mono text-sm text-white dark:bg-zinc-100 dark:text-zinc-900">s<span className="text-teal-400 dark:text-teal-600">.</span></span>
            <span className="truncate">승우<span className="muted-text font-normal">.dev</span><span className="sr-only"> 홈</span></span>
          </Link>
          <nav ref={desktopNavigation} aria-label="주요 메뉴" className="brand-navigation hidden items-center gap-1 rounded-full bg-zinc-50 px-2 py-1 ring-1 ring-zinc-900/5 md:flex dark:bg-zinc-800/70 dark:ring-white/10">
            <span ref={activeIndicator} data-nav-indicator aria-hidden="true" className="brand-navigation-indicator" />
            {NAV_ITEMS.map(item => <Link key={item.href} href={item.href} prefetch={false} aria-current={currentLocation(item.href)} className={`inline-flex min-h-10 items-center rounded-full px-4 text-sm ${currentLocation(item.href) ? 'font-semibold text-teal-700 dark:text-teal-300' : 'font-medium text-zinc-600 hover:text-zinc-950 dark:text-zinc-400 dark:hover:text-zinc-100'}`}>{item.label}</Link>)}
          </nav>
          <div className="site-header-actions flex shrink-0 items-center gap-2">
            <Link href="/contact" prefetch={false} className="hidden min-h-11 items-center gap-1.5 pr-3 text-xs font-medium text-zinc-600 xl:inline-flex dark:text-zinc-400">연락하기<ArrowUpRight size={14} aria-hidden="true" /></Link>
            <button type="button" onClick={toggleTheme} className="icon-button" title="테마 전환">
              <ThemeToggleContent size={17} />
            </button>
          </div>
        </div>
        <details ref={mobileMenu} className="mobile-menu md:hidden">
          <summary ref={menuToggle} className="icon-button mobile-menu-toggle" aria-controls="mobile-navigation">
            <span className="mobile-menu-closed"><Menu size={18} aria-hidden="true" /><span className="sr-only">메뉴 열기</span></span>
            <span className="mobile-menu-open"><X size={18} aria-hidden="true" /><span className="sr-only">메뉴 닫기</span></span>
          </summary>
          <nav id="mobile-navigation" aria-label="모바일 메뉴" className="mobile-menu-content grid gap-1 border-t border-zinc-200 py-4 dark:border-zinc-800">
            {NAV_ITEMS.map(item => <Link key={item.href} href={item.href} prefetch={false} onClick={event => {
              if (!event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey) mobileMenu.current?.removeAttribute('open');
            }} aria-current={currentLocation(item.href)} className={`rounded-xl px-4 py-3 text-sm ${currentLocation(item.href) ? 'bg-teal-50 font-semibold text-teal-800 dark:bg-teal-950 dark:text-teal-200' : 'font-medium text-zinc-600 hover:bg-zinc-50 dark:text-zinc-300 dark:hover:bg-zinc-800'}`}>{item.label}</Link>)}
          </nav>
        </details>
      </div>
    </header>
  );
}
