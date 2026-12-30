import { displayOptions } from '@/lib/display-options';
import { contentText, contentTimestamp, postDate, summaryText } from '@/lib/content-summary';
import { fetchAllPages } from '@/lib/paginated-api';
import { getPublicSettings } from '@/lib/public-site-data';
import { pageCopy, readLimit } from '@/lib/site-content';
import { publicOrigin, publicText, siteLabel } from '@/lib/public-settings';
import { serverFetch } from '@/lib/server-fetch';
import type { BlogPost } from '@/types';

function escapeXml(text: string) {
  return text.replace(/[^\x09\x0a\x0d\x20-\uD7FF\uE000-\uFFFD\u{10000}-\u{10FFFF}]/gu, '')
    .replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
}

function item(post: BlogPost, origin: string, length: number) {
  const url = escapeXml(origin + '/blog/' + encodeURIComponent(post.slug));
  const published = postDate(post);
  const summary = publicText(post.excerpt) || publicText(post.meta_description) || summaryText(contentText(post), length);
  return `<item>
    <title>${escapeXml(post.title)}</title>
    <link>${url}</link>
    <guid isPermaLink="true">${url}</guid>
    <description>${escapeXml(summary)}</description>
    ${published ? '<pubDate>' + new Date(published).toUTCString() + '</pubDate>' : ''}
  </item>`;
}

const unavailable = (status: 404 | 503) => new Response(null, { status, headers: { 'Cache-Control': 'no-store' } });

export async function GET() {
  try {
    const result = await getPublicSettings();
    const settings = result.data;
    if (!result.success || !settings || settings.maintenance_mode) return unavailable(503);
    if (settings.enable_rss !== true || settings.enable_blog === false) return unavailable(404);
    const posts = await fetchAllPages<BlogPost>(({ page, limit }) => serverFetch<BlogPost[]>('/public/posts', {
      searchParams: { page, limit, view: 'list', status: 'published' },
    }), { pageSize: 50 });
    if (!posts.success || !posts.data) return unavailable(503);
    const origin = publicOrigin(settings);
    const copy = pageCopy(settings);
    const limit = readLimit('rss_item_limit', settings.rss_item_limit);
    const { rssLength } = displayOptions(settings.display_options);
    const items = posts.data
      .filter(post => post.slug && (post.is_published === true || String(post.is_published) === '1'))
      .sort((a, b) => contentTimestamp(postDate(b)) - contentTimestamp(postDate(a)) || a.slug.localeCompare(b.slug))
      .slice(0, limit).map(post => item(post, origin, rssLength));
    const body = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom"><channel>
  <title>${escapeXml(copy.rssTitle || siteLabel(settings))}</title>
  <link>${origin}/blog</link>
  <description>${escapeXml(copy.rssDescription || publicText(settings.site_description) || copy.blogMeta || copy.blogTitle)}</description>
  <language>ko-KR</language>
  <atom:link href="${origin}/rss.xml" rel="self" type="application/rss+xml" />
  ${items.join('\n  ')}
</channel></rss>`;
    return new Response(body, { headers: { 'Content-Type': 'application/rss+xml; charset=utf-8', 'Cache-Control': 'no-store' } });
  } catch {
    return unavailable(503);
  }
}
