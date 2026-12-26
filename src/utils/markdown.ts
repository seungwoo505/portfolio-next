import { marked } from 'marked';
import DOMPurify, { type Config } from 'dompurify';
import { prepareBodyGifs } from '@/lib/media';
import { SITE_URL } from '@/lib/site-config';
import { normalizeImageUrl } from './image-url';

export const RICH_TEXT_SANITIZER_OPTIONS: Config = {
  USE_PROFILES: { html: true },
  ADD_ATTR: ['target'],
};

export const sanitizeHtml = (html: string): string => DOMPurify.sanitize(html, RICH_TEXT_SANITIZER_OPTIONS);

export function convertGitHubImageUrls(text: string): string {
  return text.replace(
    /https:\/\/github\.com\/([^\/]+)\/([^\/]+)\/blob\/([^\/]+)\/([^"'\s)]+)/g,
    (url) => normalizeImageUrl(url)
  );
}
export function convertGitHubImageUrlsInHtml(html: string): string {
  return html.replace(
    /<img([^>]*?)src="(https:\/\/github\.com\/[^"]*?\/blob\/[^"]*?)"([^>]*?)>/g,
    (match, before, src, after) => {
      const convertedSrc = convertGitHubImageUrls(src);
      return `<img${before}src="${convertedSrc}"${after}>`;
    }
  );
}

function isExternalWebLink(href: string): boolean {
  try {
    const url = new URL(href, SITE_URL);
    return (url.protocol === 'https:' || url.protocol === 'http:') && url.origin !== SITE_URL;
  } catch {
    return false;
  }
}

function renderInlineCode({ text }: { text: string }): string {
  const escapedText = text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  return `<code class="markdown-inline-code">${escapedText}</code>`;
}

export function markdownToHtml(text: string, sanitize = sanitizeHtml): string {
  if (!text) return '';
  const convertedText = convertGitHubImageUrls(text);
  const renderer = new marked.Renderer();
  renderer.link = function(link: { href: string; title?: string | null; tokens: Array<{ raw?: string; text?: string }> }): string {
    const { href, title, tokens } = link;
    const text = tokens.map((token) => token.raw || token.text || '').join('');
    const isExternal = isExternalWebLink(href);
    const titleAttr = title ? ` title="${title}"` : '';
    const targetAttr = isExternal ? ' target="_blank" rel="noopener noreferrer"' : '';
    const iconClass = isExternal ? ' external-link' : '';
    return `<a href="${href}" class="markdown-link${iconClass}"${titleAttr}${targetAttr}>${text}</a>`;
  };
  renderer.code = function({ text, lang }: { text: string; lang?: string }): string {
    const languageClass = lang ? `language-${lang}` : '';
    const escapedText = text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    return `<pre class="markdown-code-block"><code class="${languageClass}">${escapedText}</code></pre>`;
  };
  renderer.codespan = renderInlineCode;
  return sanitize(marked.parse(convertedText, {
    async: false,
    breaks: true,
    gfm: true,
    renderer,
  }));
}
export function markdownToHtmlInline(text: string): string {
  if (!text) return '';
  const convertedText = convertGitHubImageUrls(text);
  const renderer = new marked.Renderer();
  renderer.codespan = renderInlineCode;
  return sanitizeHtml(marked.parseInline(convertedText, { async: false, breaks: true, gfm: true, renderer }));
}

export function renderRichText(content: { content_html?: string | null; content?: string | null }, sanitize = sanitizeHtml): string {
  const html = content.content_html?.trim() ? sanitize(content.content_html) : '';
  const rendered = html.trim() ? html : markdownToHtml(content.content || '', sanitize);
  return sanitize === sanitizeHtml && typeof document !== 'undefined' ? prepareBodyGifs(rendered, document) : rendered;
}
