function normalizedTitle(value: string) {
  return value.trim().replace(/\s+/g, ' ');
}

// 정화된 HTML의 첫 제목만 비교한다. 앵커나 링크가 있는 제목은 그대로 둔다.
export function withoutRepeatedTitle(html: string, title: string, mode: 'auto' | 'hide' | 'keep' = 'auto') {
  const heading = /^\s*<h1(?: data-level="1")?>([^<]+)<\/h1>\s*/i.exec(html);
  if (!heading || !title.trim() || mode === 'keep') return html;
  if (mode === 'hide') return html.slice(heading[0].length);
  const text = heading[1].replace(/&nbsp;/g, ' ').replace(/&lt;/g, '<').replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&');
  return normalizedTitle(text) === normalizedTitle(title) ? html.slice(heading[0].length) : html;
}
