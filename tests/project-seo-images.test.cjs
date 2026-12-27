const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { runInNewContext } = require('node:vm');
const { JSDOM } = require('jsdom');
const { loadWithMocks, nodes } = require('./helpers/react-harness.cjs');

function routeFor(images) {
  return loadWithMocks(path.resolve(__dirname, '../src/app/(site)/projects/[slug]/page.tsx'), {
    '@/lib/public-site-data': require('./helpers/public-site.cjs')(),
    '@/lib/server-fetch': { serverFetch: async () => ({ success: true, data: {
      id: 'local', slug: 'local', title: '로컬 프로젝트', description: '로컬 소개', tags: [],
      created_at: '2026-01-01', updated_at: '2026-01-01', start_date: '2026-01-01', ...images,
    } }) },
    './ProjectDetailClient': () => null,
  });
}

test('GIF 상세는 공유 주소를 보존하고 실제 대표 이미지의 경로와 크기만 재생기에 알린다', async () => {
  const path = '/api/media/' + 'b'.repeat(64) + '-p.gif';
  const featured_image = 'https://noonday.io' + path;
  const route = routeFor({ featured_image, featured_image_bytes: 1241234 });
  const params = { params: Promise.resolve({ slug: 'local' }) };
  const tree = await route.default(params);
  const hints = nodes(tree, node => node.type === 'meta' && node.props.name === 'noonday-cover');
  assert.equal(hints.length, 1);
  assert.equal(hints[0].props.content, path);
  assert.equal(hints[0].props['data-bytes'], 1241234);
  const metadata = await route.generateMetadata(params);
  assert.equal(metadata.openGraph.images[0].url, featured_image);
});

test('작은 GIF의 재방문은 현재 문서가 빠르고 기본 CSS를 다시 받지 않았을 때만 먼저 요청한다', async () => {
  const src = '/api/media/' + 'a'.repeat(64) + '.gif';
  async function initial(bytes, image = src) {
    const route = routeFor({ featured_image: image, featured_image_bytes: bytes });
    const tree = await route.default({ params: Promise.resolve({ slug: 'local' }) });
    return nodes(tree, n => n.type === 'script' && !n.props.type && n.props.dangerouslySetInnerHTML)
      .map(n => n.props.dangerouslySetInnerHTML.__html);
  }
  for (const bytes of [undefined, null, 0, -1, 2097153, 7642260]) assert.deepEqual(await initial(bytes), []);
  assert.deepEqual(await initial(9000, src.replace('.gif', '.png')), []);
  const scripts = await initial(2097152);
  assert.equal(scripts.length, 1);
  assert(!scripts[0].includes(src));
  for (const options of [
    { preload: true }, { delayed: true, preload: true }, { delayed: true, readyLater: true },
    { ready: true }, { saveData: true }, { effectiveType: '3g' },
    { downlink: 1 }, { body: 33 }, { body: 0 }, { cachedPage: true }, { freshCss: true },
    { missingCss: true }, { noTiming: true }, { source: 'https://other.example' + src },
  ]) {
    const dom = new JSDOM('<meta name="noonday-cover">', { url: 'https://noonday.io/projects/local' });
    try {
      const { document, location } = dom.window;
      document.querySelector('meta').content = options.source ?? src;
      const nav = { name: location.href, encodedBodySize: 19000, transferSize: options.cachedPage ? 300 : 19300,
        responseStart: 55, responseEnd: 55 + (options.body ?? 5) };
      const style = { name: location.origin + '/_next/static/chunks/base.css', encodedBodySize: 22891,
        transferSize: options.freshCss ? 23191 : 0 };
      if (options.noTiming) delete nav.encodedBodySize;
      if (options.delayed) {
        nav.responseEnd = 0;
        Object.defineProperty(document, 'readyState', { configurable: true, value: 'loading' });
      }
      runInNewContext(scripts[0], {
        document, location, customElements: { get: () => options.ready }, navigator: { connection: options },
        performance: { getEntriesByType: type => type === 'navigation' ? [nav] : options.missingCss ? [] : [style] },
      });
      if (options.delayed) {
        assert.equal(document.querySelector('link'), null);
        nav.responseEnd = 60;
        Object.defineProperty(document, 'readyState', { value: 'interactive' });
        options.ready = options.readyLater;
        document.dispatchEvent(new dom.window.Event('readystatechange'));
        document.dispatchEvent(new dom.window.Event('readystatechange'));
      }
      const links = document.querySelectorAll('link[rel="preload"]');
      assert.equal(links.length, options.preload ? 1 : 0, JSON.stringify(options));
      if (options.preload) assert.equal(links[0].href, location.origin + src);
    } finally { dom.window.close(); }
  }
});

for (const { name, images, expected, structured = expected } of [
  {
    name: 'GitHub blob', images: { featured_image: ' https://github.com/owner/repo/blob/main/images/cover.png?raw=true#preview ' },
    expected: 'https://raw.githubusercontent.com/owner/repo/main/images/cover.png',
  },
  {
    name: 'raw query 제거', images: { image_url: 'https://raw.githubusercontent.com/owner/repo/main/cover.png?token=old#preview' },
    expected: 'https://raw.githubusercontent.com/owner/repo/main/cover.png',
  },
  {
    name: '이전 사이트 절대경로', images: { featured_image: 'https://seungwoo.i234.me/images/cover.png' },
    expected: 'https://seungwoo.i234.me/images/cover.png',
  },
  { name: '루트 상대경로', images: { featured_image: '/images/cover.png' }, expected: 'https://noonday.io/images/cover.png' },
  { name: '일반 상대경로', images: { featured_image: 'images/cover.png' }, expected: 'https://noonday.io/images/cover.png' },
  { name: 'data URL', images: { featured_image: 'data:image/png;base64,AAAA' }, expected: 'https://noonday.io/og-image.svg', structured: null },
  { name: '이미지 부재', images: {}, expected: 'https://noonday.io/og-image.svg', structured: null },
]) {
  test(`프로젝트 ${name} 이미지를 OpenGraph/twitter/JSON-LD/screenshot에 일관되게 사용한다`, async () => {
    const route = routeFor(images);
    const params = { params: Promise.resolve({ slug: 'local' }) };
    const metadata = await route.generateMetadata(params);
    assert.equal(metadata.openGraph.images[0].url, expected);
    assert.equal(metadata.twitter.images[0], expected);
    const tree = await route.default(params);
    const script = nodes(tree, node => node.type === 'script')[0];
    const jsonLd = JSON.parse(script.props.dangerouslySetInnerHTML.__html);
    assert.equal(jsonLd.image?.url, structured === null ? undefined : structured);
    assert.equal(jsonLd.mainEntity.screenshot, structured === null ? undefined : structured);
  });
}

test('프로젝트 상세의 canonical, Open Graph와 JSON-LD는 새 사이트 주소를 사용한다', async () => {
  const route = routeFor({});
  const params = { params: Promise.resolve({ slug: 'local' }) };
  const metadata = await route.generateMetadata(params);
  assert.equal(metadata.alternates.canonical, 'https://noonday.io/projects/local');
  assert.equal(metadata.openGraph.url, 'https://noonday.io/projects/local');
  const tree = await route.default(params);
  const script = nodes(tree, node => node.type === 'script')[0];
  const jsonLd = JSON.parse(script.props.dangerouslySetInnerHTML.__html);
  assert.equal(jsonLd.url, 'https://noonday.io/projects/local');
  assert.equal(jsonLd.isPartOf.url, 'https://noonday.io');
});
