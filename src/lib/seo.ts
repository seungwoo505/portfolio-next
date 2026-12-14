import type { Metadata } from 'next';
import type { PublicSite } from './public-site-data';
import { publicAsset, publicText, settingEnabled, siteLabel } from './public-settings';
import { DEFAULT_OG_IMAGE_URL, SITE_URL } from './site-config';
import { normalizeImageUrl } from '@/utils/image-url';

interface SEOConfig {
  url: string;
  title?: string;
  description?: string;
  keywords?: string;
  image?: string;
  type?: 'website' | 'article' | 'profile';
  publishedTime?: string;
  modifiedTime?: string;
  tags?: string[];
}

export function contentImage(src?: string) {
  const image = normalizeImageUrl(src);
  if (!image) return;
  try {
    const url = new URL(image, SITE_URL);
    if (['https:', 'http:'].includes(url.protocol) && !url.username && !url.password) return url.href;
  } catch {
    return;
  }
}

export function pageAuthor({ settings, profile }: PublicSite) {
  return publicText(settings.meta_author) || profile.full_name || profile.name || undefined;
}

export function pageKeywords(keywords?: string, tags: string[] = []) {
  const words = publicText(keywords).split(',').map(publicText).filter(Boolean);
  return words.length ? words : tags.map(publicText).filter(Boolean);
}

export function generateMetadata(config: SEOConfig, site: PublicSite): Metadata {
  const { settings, profile } = site;
  const read = (key: string) => publicText(settings[key]);
  const home = config.url === '/';
  const brand = siteLabel(settings);
  const title = home ? read('seo_title') || brand : [publicText(config.title), brand].filter(Boolean).join(' | ');
  const description = home
    ? read('seo_description') || read('site_description') || profile.bio || undefined
    : publicText(config.description) || undefined;
  const canonical = home ? publicAsset(settings.canonical_url) || SITE_URL : new URL(config.url, SITE_URL).href;
  const author = pageAuthor(site);
  const keywords = pageKeywords(config.keywords, config.tags);
  if (!keywords.length) keywords.push(...pageKeywords(read('meta_keywords')));
  const image = config.image || publicAsset(settings.og_image) || DEFAULT_OG_IMAGE_URL;
  const favicon = publicAsset(settings.favicon);
  const index = settingEnabled(settings.robots_index);
  const follow = settingEnabled(settings.robots_follow);
  const twitter = read('twitter_username');
  const verification = read('google_verification');
  return {
    metadataBase: new URL(SITE_URL),
    title, description, applicationName: brand,
    ...(keywords.length && { keywords }),
    ...(author && { authors: [{ name: author }], creator: author }),
    ...(read('site_title') && { publisher: brand }),
    ...(favicon && { icons: { icon: favicon, shortcut: favicon, apple: favicon } }),
    openGraph: {
      type: config.type || 'website', locale: 'ko_KR', url: canonical, siteName: brand,
      title: (home && read('og_title')) || title,
      description: (home && read('og_description')) || description,
      images: [{
        url: image, alt: config.image ? title : read('og_alt') || brand,
        ...(image === DEFAULT_OG_IMAGE_URL && { width: 1200, height: 630 }),
      }],
      ...(config.type === 'article' && {
        publishedTime: config.publishedTime, modifiedTime: config.modifiedTime,
        ...(author && { authors: [author] }),
        ...(config.tags?.length && { tags: config.tags }),
      }),
    },
    twitter: {
      card: 'summary_large_image',
      ...(twitter && { creator: twitter }),
      title: (home && read('twitter_title')) || title,
      description: (home && read('twitter_description')) || description,
      images: [image],
    },
    robots: {
      index, follow,
      googleBot: { index, follow, 'max-video-preview': -1, 'max-image-preview': 'large', 'max-snippet': -1 },
    },
    alternates: { canonical },
    ...(verification && { verification: { google: verification } }),
  };
}

export function generateSitemapData(): Array<{
  url: string;
  lastModified: string;
  changeFrequency: 'weekly' | 'monthly' | 'daily' | 'always' | 'hourly' | 'yearly' | 'never';
  priority: number;
}> {
  const baseUrl = SITE_URL;
  const currentDate = new Date().toISOString();
  return [
    {
      url: baseUrl,
      lastModified: currentDate,
      changeFrequency: 'weekly',
      priority: 1,
    },
    {
      url: `${baseUrl}/about`,
      lastModified: currentDate,
      changeFrequency: 'monthly',
      priority: 0.8,
    },
    {
      url: `${baseUrl}/projects`,
      lastModified: currentDate,
      changeFrequency: 'weekly',
      priority: 0.9,
    },
    {
      url: `${baseUrl}/blog`,
      lastModified: currentDate,
      changeFrequency: 'daily',
      priority: 0.9,
    },
    {
      url: `${baseUrl}/contact`,
      lastModified: currentDate,
      changeFrequency: 'monthly',
      priority: 0.7,
    },
  ];
}
