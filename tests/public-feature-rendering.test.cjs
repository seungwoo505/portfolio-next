const assert = require('node:assert/strict');
const test = require('node:test');
const path = require('node:path');
const { JSDOM } = require('jsdom');
const { loadWithMocks } = require('./helpers/react-harness.cjs');

const source = name => path.resolve(__dirname, '../src', name);

for (const route of ['blog', 'projects']) {
  test('점검 중에는 ' + route + ' 상세와 메타데이터용 본문을 조회하지 않는다', async () => {
    let requests = 0;
    const page = loadWithMocks(source(`app/(site)/${route}/[slug]/page.tsx`), {
      '@/lib/public-site-data': { getPublicSite: async () => ({ profile: {}, settings: { maintenance_mode: true } }) },
      '@/lib/server-fetch': { serverFetch: async () => { requests++; throw new Error('본문 조회'); } },
      [route === 'blog' ? './BlogPostClient' : './ProjectDetailClient']: () => null,
    });
    const input = { params: Promise.resolve({ slug: 'sample' }) };
    assert.equal(await page.default(input), null);
    assert.equal((await page.generateMetadata(input)).title, '사이트 점검');
    assert.equal(requests, 0);
  });
}

function feed(settings, posts) {
  return loadWithMocks(source('app/rss.xml/route.ts'), {
    '@/lib/public-site-data': { getPublicSettings: async () => ({ success: true, data: settings }) },
    '@/lib/server-fetch': { serverFetch: async () => {
      if (!posts) throw new Error('목록 오류');
      return { success: true, data: posts };
    } },
  }).GET();
}

test('RSS는 명시적 활성화와 블로그 공개가 필요하고 점검 또는 장애 시 내용을 주지 않는다', async () => {
  for (const settings of [{}, { enable_rss: false }, { enable_rss: true, enable_blog: false }]) {
    const response = await feed(settings);
    assert.equal(response.status, 404);
    assert.equal(response.headers.get('cache-control'), 'no-store');
  }
  assert.equal((await feed({ enable_rss: true, maintenance_mode: true }, [])).status, 503);
  assert.equal((await feed({ enable_rss: true })).status, 503);
});

test('RSS는 최신 공개 글부터 안전한 XML로 만들고 한국 발행 시각을 그대로 보존한다', async () => {
  const post = { slug: 'old', title: '앞 글', is_published: true, published_at: '2026-12-04 20:00:00' };
  const response = await feed({ enable_rss: true, site_title: '하나 & 둘' }, [
    post, { ...post, is_published: false, title: '숨김 글' },
    { ...post, slug: '새-글', title: '새 <글>', excerpt: '첫 문장 & 다음 문장', published_at: '2026-12-05 02:00:00' },
  ]);
  assert.equal(response.status, 200);
  assert.match(response.headers.get('content-type'), /application\/rss\+xml/);
  const xml = new JSDOM(await response.text(), { contentType: 'application/xml' }).window.document;
  assert.equal(xml.querySelector('channel > title').textContent, '하나 & 둘');
  const items = xml.querySelectorAll('item');
  assert.equal(items.length, 2);
  assert.equal(items[0].querySelector('title').textContent, '새 <글>');
  assert.equal(items[0].querySelector('description').textContent, '첫 문장 & 다음 문장');
  assert.equal(items[0].querySelector('pubDate').textContent, 'Fri, 04 Dec 2026 17:00:00 GMT');
});

test('공개 디자인은 지정된 색상과 글꼴만 사용하고 기본 상태에는 인라인 스타일을 남기지 않는다', () => {
  const { siteStyle } = require('../src/lib/site-style');
  assert.equal(siteStyle({}), undefined);
  assert.equal(siteStyle({ primary_color: 'red', secondary_color: '#xyz', font_family: 'url(x)' }), undefined);
  const result = siteStyle({ primary_color: '#eeff00', secondary_color: '#133371', font_family: 'serif' });
  assert.equal(result['--site-primary'], '#eeff00');
  assert.equal(result['--site-secondary'], '#133371');
  assert.equal(result['--site-on-primary'], '#000');
  assert.match(result.fontFamily, /serif/);
});
