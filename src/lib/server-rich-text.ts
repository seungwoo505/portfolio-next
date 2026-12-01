import createDOMPurify from 'dompurify';
import { JSDOM } from 'jsdom';
import { renderRichText, RICH_TEXT_SANITIZER_OPTIONS } from '@/utils/markdown';

// jsdom's default configuration disables scripts and resource loading.
const purifier = createDOMPurify(new JSDOM('').window);

export function renderServerRichText(content: Parameters<typeof renderRichText>[0]): string {
  if (!purifier.isSupported) return '';
  return renderRichText(content, html => purifier.sanitize(html, RICH_TEXT_SANITIZER_OPTIONS));
}
