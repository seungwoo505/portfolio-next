const assert = require('node:assert/strict');
const test = require('node:test');
const path = require('node:path');
const { JSDOM } = require('jsdom');
const { loadWithMocks } = require('./helpers/react-harness.cjs');

const source = name => path.resolve(__dirname, '../src', name);

for (const route of ['blog', 'projects']) {
  test(route + ' 점검 여부를 확정한 뒤 프로필과 본문을 함께 시작하고 메타데이터와 공유한다', async () => {
    const settings = Promise.withResolvers();
    const profile = Promise.withResolvers();
    const paths = [];
    const detail = '/public/' + (route === 'blog' ? 'posts' : 'projects') + '/sample';
    const serverFetch = async path => {
      paths.push(path);
      if (path === '/public/settings') return settings.promise;
      if (path === '/public/profile') return profile.promise;
      return { success: true, data: { id: 1, slug: 'sample', title: '제목', content: '본문' } };
    };
    // 테스트 한 건을 서버 렌더링 한 요청으로 취급한다.
    const cache = load => {
      const calls = new Map();
      return key => {
        if (!calls.has(key)) calls.set(key, load(key));
        return calls.get(key);
      };
    };
    const mocks = { react: { ...require('react'), cache }, '@/lib/server-fetch': { serverFetch } };
    const page = loadWithMocks(source(`app/(site)/${route}/[slug]/page.tsx`), {
      ...mocks,
      '@/lib/public-site-data': loadWithMocks(source('lib/public-site-data.ts'), mocks),
      [route === 'blog' ? './BlogPostClient' : './ProjectDetailClient']: () => null,
    });
    const input = { params: Promise.resolve({ slug: 'sample' }) };
    const result = Promise.all([page.default(input), page.generateMetadata(input)]);
    await new Promise(resolve => setImmediate(resolve));
    assert.deepEqual(paths, ['/public/settings']);
    settings.resolve({ success: true, data: { maintenance_mode: false } });
    await new Promise(resolve => setImmediate(resolve));
    const started = paths.slice().sort();
    profile.reject(new Error('프로필만 일시 장애'));
    const [body, metadata] = await result;
    assert.deepEqual(started, ['/public/settings', '/public/profile', detail].sort());
    assert.equal(paths.length, 3);
    assert.ok(body);
    assert.match(metadata.title, /제목/);
  });

  test('점검 중에는 ' + route + ' 상세와 메타데이터용 본문을 조회하지 않는다', async () => {
    let requests = 0;
    const page = loadWithMocks(source(`app/(site)/${route}/[slug]/page.tsx`), {
      '@/lib/public-site-data': require('./helpers/public-site.cjs')({ maintenance_mode: true }),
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

test('점검 안내는 설정한 본문을 그대로 사용하고 공개 페이지 내용을 렌더링하지 않는다', async () => {
  const site = require('./helpers/public-site.cjs')({
    maintenance_mode: true,
    page_content: { maintenanceTitle: '잠시 중단', maintenanceDescription: '오후에 다시 엽니다.' },
  });
  const layout = loadWithMocks(source('app/(site)/layout.tsx'), {
    '@/lib/public-site-data': site, '@/components/Header': () => null, '@/components/Footer': () => null,
    '@/components/site/ProjectTransitions': {}, '@/components/site/SiteMotion': {}, '@/components/site/VisitTracker': {},
  }).default;
  const html = require('react-dom/server').renderToStaticMarkup(await layout({ children: '숨김 내용' }));
  assert.match(html, /잠시 중단/);
  assert.match(html, /오후에 다시 엽니다/);
  assert.doesNotMatch(html, /숨김 내용/);
});

test('RSS 전용 제목과 설명을 일반 설정보다 먼저 적용하고 비우면 사이트 정보를 따른다', async () => {
  for (const custom of [true, false]) {
    const xml = await feed({ enable_rss: true, site_title: '사이트', site_description: '사이트 설명', rss_item_limit: 1,
      page_content: custom ? { rssTitle: '새 글 & 기록', rssDescription: 'RSS 전용' } : {} },
      ['one', 'two'].map(slug => ({ title: slug, slug, is_published: true })));
    const doc = new JSDOM(await xml.text(), { contentType: 'application/xml' }).window.document;
    assert.equal(doc.querySelector('channel > title').textContent, custom ? '새 글 & 기록' : '사이트');
    assert.equal(doc.querySelector('channel > description').textContent, custom ? 'RSS 전용' : '사이트 설명');
    assert.equal(doc.querySelectorAll('item').length, 1);
  }
});

test('RSS 자동 요약의 길이와 기호를 지키고 편집자가 직접 쓴 요약을 그대로 쓴다', async () => {
  const raw = '가'.repeat(29) + '🌱' + '나'.repeat(250);
  const xml = await feed({ enable_rss: true, display_options: { rssLength: 30 },
    site_description: '사이트 소개', page_content: { rssDescription: ' ' } }, [
    { slug: 'auto', title: '자동', content_text: raw, is_published: true },
    { slug: 'manual', title: '직접 작성', excerpt: raw, is_published: true },
  ]);
  const doc = new JSDOM(await xml.text(), { contentType: 'application/xml' }).window.document;
  assert.equal(doc.querySelector('channel > description').textContent, '사이트 소개');
  assert.deepEqual([...doc.querySelectorAll('item description')].map(el => el.textContent), ['가'.repeat(29), raw]);
});
