const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const React = require('react');
const { renderToStaticMarkup } = require('react-dom/server');
const { loadWithMocks } = require('./helpers/react-harness.cjs');
const data = require('@/lib/public-site-data');
const source = name => path.resolve(__dirname, '../src', name);
const settings = { enable_blog: false, enable_projects: false, site_title: '개발자 노트', site_description: '작업과 기록', meta_keywords: '웹, 서버', meta_author: '개발자' };
const mocked = {
  ...data,
  getPublicSite: async () => ({ settings, profile: {} }),
  getPublicSettings: async () => ({ success: true, data: settings }),
  getPublicProfile: async () => ({ success: true, data: {} }),
};

test('프로필의 소셜 정보가 비어 있을 때만 사이트 소셜 설정을 사용한다', () => {
  const github = 'https://github.com/sample';
  const profile = data.mergePublicProfile({ twitter_url: '프로필' }, {
    social_github: github, social_twitter: '설정', social_linkedin: 'https://example.invalid/in',
  });
  assert.equal(profile.github_url, github);
  assert.equal(profile.twitter_url, '프로필');
  assert.equal(profile.linkedin_url, 'https://example.invalid/in');
});

test('홈의 검색 결과와 공유 정보에 공개한 제목, 설명과 작성자를 반영한다', async () => {
  const page = loadWithMocks(source('app/(site)/page.tsx'), { '@/lib/public-site-data': mocked });
  const meta = await page.generateMetadata();
  assert.equal(meta.title, settings.site_title);
  assert.equal(meta.openGraph.title, settings.site_title);
  assert.equal(meta.twitter.description, settings.site_description);
  assert.equal(meta.authors[0].name, settings.meta_author);
  assert.deepEqual(meta.keywords, ['웹', '서버']);
});

test('사이트 메뉴, 푸터와 사이트맵은 숨긴 섹션을 제외하고 브랜드명을 반영한다', async () => {
  const Header = loadWithMocks(source('components/Header.tsx'), { 'next/navigation': { usePathname: () => '/' } }).default;
  const Footer = loadWithMocks(source('components/Footer.tsx'), { '@/lib/public-site-data': mocked }).default;
  for (const node of [React.createElement(Header, { settings }), await Footer()]) {
    const html = renderToStaticMarkup(node);
    assert.doesNotMatch(html, /href="\/(blog|projects)"/);
    assert.match(html, /개발자 노트/);
    assert.match(html, /href="\/about"/);
  }
  const requests = [];
  const sitemap = loadWithMocks(source('app/sitemap.ts'), {
    '@/lib/public-site-data': mocked,
    '@/lib/server-fetch': { serverFetch: async url => { requests.push(url); return { success: true, data: [] }; } },
  }).default;
  const urls = (await sitemap()).map(item => new URL(item.url).pathname);
  assert.ok(!urls.includes('/blog') && !urls.includes('/projects') && urls.includes('/about'));
  assert.deepEqual(requests, []);
});

for (const section of ['blog', 'projects']) test(section + ' 공개를 끄면 목록과 상세에 공통인 레이아웃이 비공개 경로를 표시한다', async () => {
  const layout = loadWithMocks(source('app/(site)/' + section + '/layout.tsx'), {
    '@/lib/public-site-data': mocked,
    'next/navigation': { notFound: () => { throw new Error('404'); } },
  }).default;
  await assert.rejects(async () => layout({ children: '본문' }), /404/);
});

test('개별 검색 및 공유 설정을 사이트 기본값보다 우선하고 검색 로봇 설정을 일치시킨다', async () => {
  const page = loadWithMocks(source('app/(site)/page.tsx'), { '@/lib/public-site-data': {
    ...mocked, getPublicSite: async () => ({ profile: {}, settings: {
      ...settings, seo_title: '검색 제목', og_title: '공유 제목', twitter_description: '카드 설명', robots_index: 'false',
      robots_follow: false, favicon: '/images/icon.png', og_image: '/images/cover.png', og_alt: '대표 표지',
    } }),
  } });
  const meta = await page.generateMetadata();
  assert.equal(meta.title, '검색 제목');
  assert.equal(meta.openGraph.title, '공유 제목');
  assert.equal(meta.openGraph.images[0].alt, '대표 표지');
  assert.equal(meta.twitter.description, '카드 설명');
  assert.equal(meta.icons.icon, '/images/icon.png');
  for (const robot of [meta.robots, meta.robots.googleBot]) {
    assert.equal(robot.index, false);
    assert.equal(robot.follow, false);
  }
});


test('예전 공개 설정의 문자열 스위치와 개수를 한 번만 정리하고 비어 있는 문의 설정을 보존한다', async () => {
  const original = {
    enable_blog: 'false', enable_projects: '0', show_animations: 0, enable_search: 'true',
    enable_contact_form: null, contact_enabled: 'false', posts_per_page: '7', site_title: 56,
  };
  const { getPublicSettings } = loadWithMocks(source('lib/public-site-data.ts'), {
    '@/lib/server-fetch': { serverFetch: async () => ({ success: true, data: original }) },
  });
  const { data } = await getPublicSettings();
  assert.equal(data.enable_blog, false);
  assert.equal(data.enable_projects, false);
  assert.equal(data.show_animations, false);
  assert.equal(data.enable_search, true);
  assert.equal(data.enable_contact_form, null);
  assert.equal(data.contact_enabled, false);
  assert.equal(data.posts_per_page, 7);
  assert.equal(data.site_title, undefined);
  assert.equal(original.enable_blog, 'false');
});

test('지원하지 않는 공개 설정은 활성화된 기능으로 안내하지 않는다', async () => {
  const Page = loadWithMocks(source('app/(site)/settings/page.tsx'), {
    '@/lib/public-site-data': { getPublicSettings: async () => ({ success: true, data: { enable_rss: true, dark_mode: true } }) },
  }).default;
  const html = renderToStaticMarkup(await Page());
  assert.match(html, /미지원/);
  assert.doesNotMatch(html, />활성화</);
});
