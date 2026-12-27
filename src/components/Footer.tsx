import Link from "next/link";
import { Github, Instagram, Linkedin, Twitter } from "@/components/icons/BrandIcons";
import { getPublicData, getPublicProfile, getPublicSettings, mergePublicProfile } from '@/lib/public-site-data';
import { publicLink, publicText, siteLabel } from '@/lib/public-settings';
import type { AboutPersonalInfo, SiteSettings } from '@/types';

export default async function Footer() {
  const [settings, profile] = await Promise.allSettled([getPublicSettings(), getPublicProfile()]);
  return <SiteFooter settings={getPublicData(settings)} personalInfo={mergePublicProfile(getPublicData(profile), getPublicData(settings))} />;
}

export function SiteFooter({ personalInfo = {}, settings = {} }: { personalInfo?: AboutPersonalInfo; settings?: SiteSettings }) {
  const currentYear = new Date().getFullYear();
  const brand = siteLabel(settings);
  const description = publicText(settings.personal_bio) || personalInfo.bio || personalInfo.about;
  const socialLinks = [
    { url: personalInfo.github_url, label: "GitHub 프로필", Icon: Github },
    { url: personalInfo.linkedin_url, label: "LinkedIn 프로필", Icon: Linkedin },
    { url: personalInfo.twitter_url, label: "Twitter 프로필", Icon: Twitter },
    { url: personalInfo.instagram_url, label: "Instagram 프로필", Icon: Instagram },
  ].map(link => ({ ...link, url: publicLink(link.url) }));

  return (
    <footer className="site-footer">
      <div className="site-container py-12 sm:py-16">
        <div className="flex flex-col justify-between gap-10 sm:flex-row sm:gap-16">
          <div className="min-w-0 max-w-sm [overflow-wrap:anywhere]">
            <Link href="/" prefetch={false} className="text-lg font-semibold tracking-tight">{brand}</Link>
            {description && <p className="muted-text mt-4 text-sm leading-7">{description}</p>}
            {personalInfo.email && <a href={`mailto:${personalInfo.email}`} className="text-link mt-5 break-all">{personalInfo.email}</a>}
          </div>
          <div className="flex gap-12 sm:gap-16">
            <nav aria-label="푸터 메뉴" className="grid content-start gap-3 text-sm text-zinc-600 dark:text-zinc-400">
              {settings.enable_projects !== false && <Link href="/projects" prefetch={false} className="hover:text-teal-700 dark:hover:text-teal-300">프로젝트</Link>}
              <Link href="/about" prefetch={false} className="hover:text-teal-700 dark:hover:text-teal-300">소개</Link>
              {settings.enable_blog !== false && <Link href="/blog" prefetch={false} className="hover:text-teal-700 dark:hover:text-teal-300">블로그</Link>}
              {settings.enable_rss === true && settings.enable_blog !== false && <a href="/rss.xml" type="application/rss+xml" className="hover:text-teal-700 dark:hover:text-teal-300">RSS 구독</a>}
              <Link href="/contact" prefetch={false} className="hover:text-teal-700 dark:hover:text-teal-300">연락하기</Link>
            </nav>
            {socialLinks.some(link => link.url) && <div>
              <p className="mb-4 text-xs font-medium muted-text">다른 곳에서도 만나요</p>
              <div className="flex flex-wrap gap-2">{socialLinks.map(({ url, label, Icon }) => url && <a key={label} href={url} target="_blank" rel="noopener noreferrer" className="icon-button" aria-label={label}><Icon size={16} aria-hidden="true" /></a>)}</div>
            </div>}
          </div>
        </div>
        <div className="muted-text mt-12 flex flex-wrap items-center justify-between gap-4 [overflow-wrap:anywhere] border-t border-zinc-200 pt-6 text-xs dark:border-zinc-800">
          <p>© {currentYear} {brand}</p>
          <Link href="/about#noonday" prefetch={false} className="noon-signature">
            <span className="noon-mark" aria-hidden="true" />Noonday<span>이름에 담긴 뜻 ↗</span>
          </Link>
          <Link href="/admin" prefetch={false} className="min-h-10 content-center hover:text-teal-700 dark:hover:text-teal-300">관리자</Link>
        </div>
      </div>
    </footer>
  );
}
