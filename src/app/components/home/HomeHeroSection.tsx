"use client";

import { useEffect, useRef } from "react";
import Image from "next/image";
import Link from "next/link";
import { ArrowDown, ArrowUpRight } from "lucide-react";
import { startGlassMotion } from "./glass-motion";

const glassImages = [
  { theme: 'light', src: '/images/noonday-glass-light.webp' },
  { theme: 'dark', src: '/images/noonday-glass.webp' },
];

interface HomeHeroSectionProps {
  siteTitle?: string;
  displayName: string;
  displayDescription: string;
  titleWords: string[];
  githubUrl?: string;
  hasContributions?: boolean;
  hasFeaturedProjects?: boolean;
  showProjects?: boolean;
}

function Statement({ text }: { text: string }) {
  const punctuation = /[.!?。]$/.test(text);
  return (
    <p className={text.length > 30 ? 'noon-statement noon-statement-long' : 'noon-statement'}>
      {punctuation ? <>{text.slice(0, -1)}<span>{text.slice(-1)}</span></> : text}
    </p>
  );
}

export default function HomeHeroSection({
  siteTitle, displayName, displayDescription, titleWords, githubUrl,
  hasContributions, hasFeaturedProjects, showProjects = true,
}: HomeHeroSectionProps) {
  const heading = displayName || siteTitle || '포트폴리오';
  const useStatement = Boolean(displayName && displayDescription && displayDescription.length <= 72);
  const connection = useRef<SVGPathElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const hero = stage.current;
    const line = connection.current;
    const preference = window.matchMedia('(prefers-reduced-motion: reduce)');
    const reduce = () => preference.matches || document.documentElement.classList.contains('reduced-motion') || Boolean(hero?.closest('.reduced-motion'));
    const glass = hero && startGlassMotion(hero, reduce);
    const animation = line?.animate && !reduce() && !document.hidden && window.matchMedia('(min-width: 1024px)').matches
      ? line.animate([{ strokeDashoffset: 1 }, { strokeDashoffset: 0 }], { duration: 650, easing: 'ease-out', iterations: 1 })
      : null;
    const sync = () => {
      if (reduce() || document.hidden) animation?.cancel();
      glass?.sync();
    };
    preference.addEventListener('change', sync);
    document.addEventListener('visibilitychange', sync);
    const classes = typeof MutationObserver !== 'undefined' ? new MutationObserver(sync) : null;
    classes?.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });
    return () => {
      glass?.dispose();
      animation?.cancel();
      preference.removeEventListener('change', sync);
      document.removeEventListener('visibilitychange', sync);
      classes?.disconnect();
    };
  }, []);

  return (
    <section className="site-container noon-hero" aria-labelledby="noon-heading">
      <div ref={stage} className="noon-stage">
        <div className="noon-intro">
          <div className={useStatement ? 'noon-byline' : 'noon-profile'}>
            <h1 id="noon-heading">{heading}</h1>
            {titleWords.length > 0 && <>
              <svg viewBox="0 0 32 2" width="32" height="2" aria-hidden="true" focusable="false">
                <path ref={connection} data-hero-line d="M0 1H32" pathLength="1" strokeDasharray="1" stroke="currentColor" />
              </svg>
              <span className="noon-role">{titleWords.join(' · ')}</span>
            </>}
          </div>
          {useStatement ? <Statement text={displayDescription} />
            : displayDescription && <p className="noon-bio">{displayDescription}</p>}
          <div className="noon-actions">
            {showProjects && hasFeaturedProjects ? (
              <a href="#selected-work" className="action-primary">프로젝트 보기<ArrowDown size={17} aria-hidden="true" /></a>
            ) : (
              <Link href={showProjects ? '/projects' : '/about'} prefetch={false} className="action-primary">
                {showProjects ? '프로젝트 보기' : '소개 보기'}<ArrowUpRight size={17} aria-hidden="true" />
              </Link>
            )}
            {githubUrl ? (
              <a href={githubUrl} target="_blank" rel="noopener noreferrer" className="noon-link">
                GitHub<ArrowUpRight size={17} aria-hidden="true" /><span className="sr-only">새 탭에서 열기</span>
              </a>
            ) : hasContributions ? (
              <a href="#open-source" className="noon-link">오픈소스 기여<ArrowDown size={17} aria-hidden="true" /></a>
            ) : (
              <Link href={showProjects ? '/about' : '/contact'} prefetch={false} className="noon-link">
                {showProjects ? '소개 보기' : '연락하기'}<ArrowUpRight size={17} aria-hidden="true" />
              </Link>
            )}
          </div>
        </div>
        <div className="noon-art">
          {glassImages.map(({ theme, src }) => (
            <Image key={theme} data-glass={theme} src={src} alt="" width={2180} height={1635}
              sizes="(max-width: 767px) 100vw, (min-width: 1440px) 958px, (min-width: 1024px) 67vw, 70vw"
              loading="lazy" fetchPriority="high" />
          ))}
          <canvas aria-hidden="true" width={0} height={0} />
          <Link href="/about#noonday" prefetch={false} className="noon-meaning" title="왜 Noonday인가요?">
            <span className="sr-only">Noonday 이름에 담긴 뜻</span>
          </Link>
        </div>
      </div>
    </section>
  );
}
