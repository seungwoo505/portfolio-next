import 'server-only';
import { createHash } from 'node:crypto';
import createDOMPurify from 'dompurify';
import { JSDOM } from 'jsdom';
import { keepHeadingCountsTogether, prepareArticleContents, type ArticleContentsItem, type TocOptions } from '@/lib/article-contents';
import { defaultDisplay } from './display-options';
import { withoutRepeatedTitle } from '@/lib/article-title';
import { prepareBodyGifs } from './media';
import { renderRichText, RICH_TEXT_SANITIZER_OPTIONS } from '@/utils/markdown';

const window = new JSDOM('').window;
const purifier = createDOMPurify(window);
type Content = Parameters<typeof renderRichText>[0] & { is_published?: boolean | number; heading_mode?: 'auto' | 'hide' | 'keep' };
type Rendered = { html: string; items: ArticleContentsItem[] };
const rendered = new Map<string, Rendered>();
const MAX_ENTRIES = 32;
const MAX_BYTES = 128 * 1024;

function render(content: Content, title?: string, toc?: TocOptions): Rendered {
  if (!purifier.isSupported) return { html: '', items: [] };
  const source = JSON.stringify([title, toc?.showToc, toc?.tocMinLength, toc?.tocMinHeadings, content.heading_mode, content.content_html, content.content]);
  // 공개 여부는 요청마다 API에서 확인한다. 프로세스 안에서는 동일 본문의 변환 결과만 재사용한다.
  const key = (content.is_published === true || content.is_published === 1) && source.length <= MAX_BYTES
    ? createHash('sha256').update(source).digest('hex') : undefined;
  const hit = key && rendered.get(key);
  if (hit) {
    rendered.delete(key);
    rendered.set(key, hit);
    return hit;
  }
  const html = prepareBodyGifs(
    renderRichText(content, value => purifier.sanitize(value, RICH_TEXT_SANITIZER_OPTIONS)), window.document
  );
  const result: Rendered = { html: title === undefined ? html : withoutRepeatedTitle(html, title, content.heading_mode), items: [] };
  const prepareToc = toc?.showToc && result.html.length >= toc.tocMinLength && /<h[23]\b/i.test(result.html);
  const joinCounts = title !== undefined && /[한두세네] 번/.test(result.html) && /<h[1-4]\b/i.test(result.html);
  if (prepareToc || joinCounts) {
    const body = window.document.implementation.createHTMLDocument().body;
    body.innerHTML = result.html;
    if (prepareToc) result.items = prepareArticleContents(body, toc).items;
    if (joinCounts) keepHeadingCountsTogether(body);
    if (result.items.length || joinCounts) result.html = body.innerHTML;
  }
  if (key && Buffer.byteLength(JSON.stringify(result)) <= MAX_BYTES) {
    if (rendered.size >= MAX_ENTRIES) rendered.delete(rendered.keys().next().value!);
    rendered.set(key, result);
  }
  return result;
}

export function renderServerRichText(content: Content): string {
  return render(content).html;
}

export function renderServerArticle(post: Content & { title: string }, toc: TocOptions = defaultDisplay): Rendered {
  return render(post, post.title, toc);
}

export function renderProjectArticle(project: Content, toc: TocOptions): Rendered {
  return render(project, undefined, toc);
}
