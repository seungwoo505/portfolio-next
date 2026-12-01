const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { renderToStaticMarkup } = require('react-dom/server');
const { loadWithMocks } = require('./helpers/react-harness.cjs');

for (const section of ['blog', 'projects']) {
  test(`${section} first HTML renders stored rich text and removes unsafe elements and attributes`, async () => {
    const html = await renderDetail(section, {
      content_html: '<h2>기존 본문</h2><div data-block-type="paragraph"><strong>강조</strong></div><img alt="예시" src="/example.png" onerror="UNSAFE_EVENT"><script>UNSAFE_SCRIPT</script>',
      content: 'Markdown 후순위',
    });
    assert.match(html, /<h2>기존 본문<\/h2>/);
    assert.match(html, /<div data-block-type="paragraph"><strong>강조<\/strong><\/div>/);
    assert.match(html, /<img alt="예시" src="\/example.png">/);
    assert.doesNotMatch(html, /UNSAFE_EVENT|UNSAFE_SCRIPT|Markdown 후순위|렌더링하는 중/);
  });

  test(`${section} first HTML falls back to Markdown when sanitizing removes the stored HTML`, async () => {
    const html = await renderDetail(section, {
      content_html: '<!-- 빈 HTML -->',
      content: '## 대체 본문\n\n```html\n<div>예시</div>\n```',
    });
    assert.match(html, /<h2>대체 본문<\/h2>/);
    assert.match(html, /<code class="language-html">&lt;div&gt;예시&lt;\/div&gt;<\/code>/);
    assert.doesNotMatch(html, /렌더링하는 중/);
  });

  test(`${section} serves the reserved slug canonically and preserves the legacy query redirect`, async () => {
    const slug = section === 'blog' ? 'post' : 'detail';
    const detail = { id: '1', slug, title: '기존 상세', tags: [], skills: [], content: '기존 본문', created_at: '2026-01-01T00:00:00Z' };
    const canonicalFile = path.resolve(__dirname, `../src/app/(site)/${section}/[slug]/page.tsx`);
    const canonical = loadWithMocks(canonicalFile, {
      '@/lib/server-fetch': { serverFetch: async () => ({ success: true, data: detail }) },
    });
    const legacy = loadWithMocks(path.resolve(__dirname, `../src/app/(site)/${section}/${slug}/page.tsx`), {
      '../[slug]/page': canonical,
      'next/navigation': { permanentRedirect: href => { throw new Error(href); } },
    });

    const pathParams = { searchParams: Promise.resolve({}) };
    assert.match(renderToStaticMarkup(await legacy.default(pathParams)), /기존 본문/);
    const metadata = await legacy.generateMetadata(pathParams);
    assert.match(metadata.title, /기존 상세/);
    assert.equal(new URL(metadata.alternates.canonical).pathname, `/${section}/${slug}`);
    await assert.rejects(legacy.default({ searchParams: Promise.resolve({ slug: ['한글', 'other'] }) }),
      { message: `/${section}/${encodeURIComponent('한글')}` });
    await assert.rejects(legacy.default({ searchParams: Promise.resolve({ slug }) }),
      { message: `/${section}/${slug}` });
  });
}

test('home and blog detail display a Seoul date regardless of the renderer time zone', async () => {
  const timestamp = '2026-10-27T00:00:00Z';
  const previous = process.env.TZ;
  const HomeLatestArticles = require('@/app/components/home/HomeLatestContent').HomeLatestArticles;
  const pickDate = html => html.match(/<time[^>]*>([^<]*)<\/time>/)[1];

  try {
    const rendered = [];
    for (const timezone of ['Asia/Seoul', 'Pacific/Honolulu']) {
      process.env.TZ = timezone;
      const home = renderToStaticMarkup(HomeLatestArticles({ loading: false, posts: [{ id: 'local', slug: 'local', title: '로컬 상세', created_at: timestamp }] }));
      const detail = await renderDetail('blog', { created_at: timestamp, content: '본문' });
      rendered.push([pickDate(home), pickDate(detail)]);
    }
    assert.deepEqual(rendered[0], ['2026. 10. 27.', '2026년 10월 27일']);
    assert.deepEqual(rendered[1], rendered[0]);
  } finally {
    if (previous === undefined) delete process.env.TZ;
    else process.env.TZ = previous;
  }
});

async function renderDetail(section, content) {
  const detail = {
    id: '1', slug: 'local', title: '로컬 상세', tags: [], skills: [],
    created_at: '2026-01-01T00:00:00Z', excerpt: '상세 요약', ...content,
  };
  const route = loadWithMocks(path.resolve(__dirname, `../src/app/(site)/${section}/[slug]/page.tsx`), {
    '@/lib/server-fetch': { serverFetch: async () => ({ success: true, data: detail }) },
  });
  return renderToStaticMarkup(await route.default({ params: Promise.resolve({ slug: detail.slug }) }));
}
