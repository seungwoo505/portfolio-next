import Link from "next/link";
import { Github, Instagram, Linkedin, Twitter } from "@/components/icons/BrandIcons";
import { getPublicData, getPublicProfile, getPublicSettings, mergePublicProfile } from '@/lib/public-site-data';
import type { AboutPersonalInfo } from '@/types';

const FOOTER_FALLBACK_DESCRIPTION =
  'Next.js와 TypeScript로 빠르고 안정적인 웹 경험을 설계합니다.';

export default async function Footer() {
  const [settings, profile] = await Promise.allSettled([getPublicSettings(), getPublicProfile()]);
  return <SiteFooter personalInfo={mergePublicProfile(getPublicData(profile), getPublicData(settings))} />;
}

export function SiteFooter({ personalInfo = {} }: { personalInfo?: AboutPersonalInfo }) {
  const currentYear = new Date().getFullYear();
  const socialLinks = [
    { url: personalInfo.github_url, label: "GitHub 프로필", Icon: Github },
    { url: personalInfo.linkedin_url, label: "LinkedIn 프로필", Icon: Linkedin },
    { url: personalInfo.twitter_url, label: "Twitter 프로필", Icon: Twitter },
    { url: personalInfo.instagram_url, label: "Instagram 프로필", Icon: Instagram },
  ];

  return (
    <footer className="border-t border-zinc-200 dark:border-zinc-800">
      <div className="site-container py-12 sm:py-16">
        <div className="flex flex-col justify-between gap-10 sm:flex-row sm:gap-16">
          <div className="max-w-sm">
            <Link href="/" prefetch={false} className="text-lg font-semibold tracking-tight">승우<span className="muted-text font-normal">.dev</span></Link>
            <p className="muted-text mt-4 text-sm leading-7">{personalInfo.bio || personalInfo.about || FOOTER_FALLBACK_DESCRIPTION}</p>
            {personalInfo.email && <a href={`mailto:${personalInfo.email}`} className="text-link mt-5 break-all">{personalInfo.email}</a>}
          </div>
          <div className="flex gap-12 sm:gap-16">
            <nav aria-label="푸터 메뉴" className="grid content-start gap-3 text-sm text-zinc-600 dark:text-zinc-400">
              <Link href="/projects" prefetch={false} className="hover:text-teal-700 dark:hover:text-teal-300">프로젝트</Link>
              <Link href="/about" prefetch={false} className="hover:text-teal-700 dark:hover:text-teal-300">소개</Link>
              <Link href="/blog" prefetch={false} className="hover:text-teal-700 dark:hover:text-teal-300">블로그</Link>
              <Link href="/contact" prefetch={false} className="hover:text-teal-700 dark:hover:text-teal-300">연락처</Link>
            </nav>
            {socialLinks.some(link => link.url) && <div>
              <p className="mb-4 text-xs font-medium muted-text">다른 곳에서도 만나요</p>
              <div className="flex flex-wrap gap-2">{socialLinks.map(({ url, label, Icon }) => url && <a key={label} href={url} target="_blank" rel="noopener noreferrer" className="icon-button" aria-label={label}><Icon size={16} aria-hidden="true" /></a>)}</div>
            </div>}
          </div>
        </div>
        <div className="muted-text mt-12 flex flex-wrap items-center justify-between gap-4 border-t border-zinc-200 pt-6 text-xs dark:border-zinc-800">
          <p>© {currentYear} 승우.dev</p><Link href="/admin" prefetch={false} className="min-h-10 content-center hover:text-teal-700 dark:hover:text-teal-300">관리자</Link>
        </div>
      </div>
    </footer>
  );
}
