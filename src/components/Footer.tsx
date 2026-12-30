import Link from "next/link";
import { Github, Instagram, Linkedin, Twitter } from "@/components/icons/BrandIcons";
import { getPublicData, getPublicProfile, getPublicSettings, mergePublicProfile } from '@/lib/public-site-data';
import { hasBrandStory, menuItems, pageCopy } from '@/lib/site-content';
import { publicLink, publicText, siteLabel } from '@/lib/public-settings';
import type { AboutPersonalInfo, SiteSettings } from '@/types';

export default async function Footer() {
  const [settings, profile] = await Promise.allSettled([getPublicSettings(), getPublicProfile()]);
  return <SiteFooter settings={getPublicData(settings)} personalInfo={mergePublicProfile(getPublicData(profile), getPublicData(settings))} />;
}

export function SiteFooter({ personalInfo = {}, settings = {} }: { personalInfo?: AboutPersonalInfo; settings?: SiteSettings }) {
  const currentYear = new Date().getFullYear();
  const copy = pageCopy(settings);
  const brand = copy.footerName || siteLabel(settings);
  const links = menuItems(settings, 'footer');
  const description = copy.footerDescription || publicText(settings.personal_bio) || personalInfo.bio || personalInfo.about;
  const icons = new Map([['github', Github], ['instagram', Instagram], ['linkedin', Linkedin], ['twitter', Twitter]]);
  const socialLinks = (personalInfo.social_links?.map(link => ({
    url: link.url, label: link.platform, Icon: icons.get(link.platform.trim().toLowerCase()),
  })) ?? [
    { url: personalInfo.github_url, label: "GitHub 프로필", Icon: Github },
    { url: personalInfo.linkedin_url, label: "LinkedIn 프로필", Icon: Linkedin },
    { url: personalInfo.twitter_url, label: "Twitter 프로필", Icon: Twitter },
    { url: personalInfo.instagram_url, label: "Instagram 프로필", Icon: Instagram },
  ]).map(link => ({ ...link, url: publicLink(link.url) }));

  return (
    <footer className="site-footer">
      <div className="site-container py-12 sm:py-16">
        <div className="flex flex-col justify-between gap-10 sm:flex-row sm:gap-16">
          <div className="min-w-0 max-w-sm [overflow-wrap:anywhere]">
            <Link href="/" prefetch={false} className="text-lg font-semibold tracking-tight">{brand}</Link>
            {description && <p className="muted-text mt-4 text-sm leading-7">{description}</p>}
            {personalInfo.email && <a href={`mailto:${personalInfo.email}`} className="text-link mt-5 break-all">{personalInfo.email}</a>}
          </div>
          <div className="flex min-w-0 flex-wrap gap-12 sm:gap-16">
            {links.length > 0 && <nav aria-label={copy.navFooter} className="grid min-w-0 content-start gap-3 text-sm text-zinc-600 [overflow-wrap:anywhere] dark:text-zinc-400">
              {links.map(({ href, label }) => href === '/rss.xml'
                ? <a key={href} href={href} type="application/rss+xml" className="hover:text-teal-700 dark:hover:text-teal-300">{label}</a>
                : <Link key={href} href={href} prefetch={false} className="hover:text-teal-700 dark:hover:text-teal-300">{label}</Link>)}
            </nav>}
            {socialLinks.some(link => link.url) && <div>
              <p className="mb-4 text-xs font-medium muted-text">{copy.footerSocial}</p>
              <div className="flex flex-wrap gap-2">{socialLinks.map(({ url, label, Icon }, index) => url &&
                <a key={index} href={url} target="_blank" rel="noopener noreferrer" title={label}
                  className={Icon ? 'icon-button' : 'action-secondary max-w-full break-all'} aria-label={label}>
                  {Icon ? <Icon size={16} aria-hidden="true" /> : label}
                </a>)}</div>
            </div>}
          </div>
        </div>
        <div className="muted-text mt-12 flex flex-wrap items-center justify-between gap-4 [overflow-wrap:anywhere] border-t border-zinc-200 pt-6 text-xs dark:border-zinc-800">
          <p className="max-sm:basis-full">© {currentYear} {copy.footerCopyright || brand}</p>
          {hasBrandStory(copy) && copy.brandLink && <Link href="/about#noonday" prefetch={false} className="noon-signature">
            <span className="noon-mark" aria-hidden="true" />{copy.brandName}<span>{copy.brandLink}</span>
          </Link>}
          {copy.footerAdmin && <Link href="/admin" prefetch={false} className="min-h-10 content-center hover:text-teal-700 dark:hover:text-teal-300">{copy.footerAdmin}</Link>}
        </div>
      </div>
    </footer>
  );
}
