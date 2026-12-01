const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { renderToStaticMarkup } = require('react-dom/server');
const { createHarness, loadWithMocks, nodes } = require('./helpers/react-harness.cjs');
const { startPublicList, completePublicList } = require('@/lib/public-content-list');

test('featured and standard counts from a legacy API produce an exact total and fetch the last batch', async () => {
  const featured = Array.from({ length: 2 }, (_, index) => ({ id: `featured-${index + 1}` }));
  const standard = Array.from({ length: 51 }, (_, index) => ({ id: `standard-${index + 1}` }));
  const requests = [];
  const fetchBatch = async ({ featured: isFeatured, page, limit }) => {
    requests.push({ featured: isFeatured, page, limit });
    const items = isFeatured ? featured : standard;
    return {
      success: true,
      data: items.slice((page - 1) * limit, page * limit),
      pagination: { page, limit, total: isFeatured ? 2 : '51' },
    };
  };

  const seed = await startPublicList(fetchBatch);
  assert.equal(seed.total, 53);
  assert.equal(seed.items.length, 52);
  assert.deepEqual(seed.remaining, [{ featured: false, page: 2, limit: 50 }]);

  const complete = await completePublicList(seed, fetchBatch);
  assert.deepEqual(complete.items, [...featured, ...standard]);
  assert.equal(complete.total, 53);
  assert.deepEqual(requests, [
    { featured: true, page: 1, limit: 50 },
    { featured: false, page: 1, limit: 50 },
    { featured: false, page: 2, limit: 50 },
  ]);
});

for (const [section, endpoint] of [['blog', '/public/posts'], ['projects', '/public/projects']]) {
  const standard = Array.from({ length: 7 }, (_, index) => ({
    id: String(index), slug: `local-${index}`, title: `화면 ${index + 1}`, content: '본문', excerpt: '요약',
    created_at: `2026-01-0${7 - index}T00:00:00Z`, tags: [], skills: [],
  }));
  const featured = [{ ...standard[0], id: 'featured', slug: 'featured', title: '과거 대표 항목', created_at: '2025-01-01T00:00:00Z' }];

  test(`${section} first HTML shows the latest entries and native pagination before fetching later batches`, async () => {
    const requests = [];
    const html = await renderList(section, {}, async (url, { searchParams, revalidateSeconds } = {}) => {
      if (url !== endpoint) return { success: true, data: [] };
      requests.push(searchParams);
      assert.equal(searchParams.page, 1);
      assert.equal(revalidateSeconds, 0);
      const data = searchParams.featured ? featured : standard.slice(0, 6);
      return { success: true, data, pagination: { total: searchParams.featured ? 1 : 7, totalPages: searchParams.featured ? 1 : 2 } };
    });
    assert.equal(requests.length, 2);
    assert.equal((html.match(/<article /g) || []).length, 6);
    assert.match(html, new RegExp(`href="/${section}/local-0"`));
    assert.doesNotMatch(html, /과거 대표 항목/);
    assert.match(html, new RegExp(`href="/${section}\\?page=2#`));
  });

  test(`${section} native search applies Korean initial consonants across later batches`, async () => {
    const html = await renderList(section, { q: 'ㅎㅁ 7' }, async (url, { searchParams } = {}) => {
      if (url !== endpoint) return { success: true, data: [] };
      const data = searchParams.featured ? featured : searchParams.page === 1 ? standard.slice(0, 6) : standard.slice(6);
      return { success: true, data, pagination: { total: searchParams.featured ? 1 : 7, totalPages: searchParams.featured ? 1 : 2 } };
    });
    assert.equal((html.match(/<article /g) || []).length, 1);
    assert.match(html, new RegExp(`href="/${section}/local-6"`));
  });

  test(`${section} keeps first results visible while background batches load`, async t => {
    const harness = createHarness();
    const later = Promise.withResolvers();
    const client = section === 'blog' ? 'BlogListClient' : 'ProjectsListClient';
    const fetchMethod = section === 'blog' ? 'getPosts' : 'getProjects';
    const fetches = [];
    const listApi = { [fetchMethod]: params => { fetches.push(params); return later.promise; } };
    const List = loadWithMocks(path.resolve(__dirname, `../src/app/(site)/${section}/${client}.tsx`), {
      react: harness.react, 'next/link': 'a', '@/components/ProjectCoverImage': () => null,
      '@/lib/api': { blogApi: listApi, projectApi: listApi },
    }).default;
    t.after(() => harness.cleanup());
    harness.mount(List, {
      initialList: { items: standard.slice(0, 6), total: 7, featuredCount: 0, remaining: [{ featured: false, page: 2, limit: 6 }] },
      initialTags: [], initialSettings: {}, initialTechs: [], initialGithubUrl: 'https://example.invalid/',
    });
    const cards = () => nodes(harness.tree(), node => node.type === 'article');
    const busy = () => nodes(harness.tree(), node => node.props['aria-busy'] !== undefined)[0].props['aria-busy'];
    await harness.flush();
    assert.equal(fetches.length, 1);
    assert.equal(fetches[0].page, 2);
    assert.equal(cards().length, 6);
    assert.equal(busy(), false);
    nodes(harness.tree(), node => node.type === 'input' && node.props.type === 'search')[0].props.onChange({ target: { value: 'ㅎㅁ 7' } });
    await harness.flush();
    assert.equal(busy(), true);
    later.resolve({ success: true, data: standard.slice(6) });
    await harness.flush();
    assert.equal(busy(), false);
    assert.deepEqual(cards().map(card => card.props['data-layout-id']), ['6']);
  });

  test(`${section} first HTML exposes a native retry after a failed list request`, async () => {
    const html = await renderList(section, {}, async url => {
      if (url === endpoint) throw new Error('로컬 목록 실패');
      return { success: true, data: [] };
    });
    assert.match(html, /role="alert"/);
    assert.match(html, new RegExp(`<a href="/${section}"[^>]*>다시 시도</a>`));
  });
}

async function renderList(section, searchParams, serverFetch) {
  const route = loadWithMocks(path.resolve(__dirname, `../src/app/(site)/${section}/page.tsx`), {
    '@/lib/server-fetch': { serverFetch },
    '@/lib/public-site-data': { getPublicSettings: () => serverFetch('/public/settings') },
  });
  return renderToStaticMarkup(await route.default({ searchParams: Promise.resolve(searchParams) }));
}
