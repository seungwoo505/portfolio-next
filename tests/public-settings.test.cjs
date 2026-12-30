const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const React = require('react');
const { renderToStaticMarkup } = require('react-dom/server');
const { JSDOM } = require('jsdom');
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

test('공개 프로필은 관리자가 지운 연락처와 소셜 링크를 과거 설정에서 복원하지 않는다', () => {
  const old = { personal_email: 'old@example.invalid', intro_about: '이전 소개', personal_title: '이전 직책',
    social_github: 'https://github.com/old', github_url: 'https://github.com/hide', personal_bio: '푸터' };
  const cleared = data.mergePublicProfile({ name: '새 이름', github_url: '', email: null }, old);
  assert.ok(!cleared.email && !cleared.github_url && !cleared.about && !cleared.bio);
  assert.equal(cleared.name, '새 이름');
  const missing = data.mergePublicProfile(null, old);
  assert.ok(!missing.title && !missing.email && !missing.github_url);
  assert.equal(data.mergePublicProfile({}, { contact_email: 'current@example.invalid' }).email, 'current@example.invalid');
});

test('공개 설정과 연락처 응답에 기존 개인정보가 섞여도 링크나 클라이언트 데이터로 내보내지 않는다', async () => {
  const settings = { personal_email: 'old@example.invalid', hidden_field: '등록되지 않음', contact_email: 'new@example.invalid',
    contact_form_email_placeholder: 'hello@example.invalid', page_content: { contactName: '성함', blogTitle: '글 목록' } };
  const mocks = { '@/lib/public-site-data': { getPublicSettings: async () => ({ success: true, data: settings }) },
    '@/lib/server-fetch': { serverFetch: async () => ({ success: false }) } };
  const Page = loadWithMocks(source('app/(site)/settings/page.tsx'), mocks).default;
  const html = renderToStaticMarkup(await Page());
  assert.doesNotMatch(html, /old@example|등록되지 않음|mailto:hello/);
  assert.match(html, /mailto:new@example/);
  const Contact = loadWithMocks(source('app/(site)/contact/page.tsx'), mocks).default;
  const props = (await Contact()).props.initialSettings;
  assert.deepEqual(props, { contact_email: 'new@example.invalid', contact_form_email_placeholder: 'hello@example.invalid', page_content: { contactName: '성함' } });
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

test('헤더는 데스크톱과 모바일에서 소개, 프로젝트, 블로그, 연락하기 순으로 연결한다', () => {
  const Header = loadWithMocks(source('components/Header.tsx'), { 'next/navigation': { usePathname: () => '/' } }).default;
  const header = JSDOM.fragment(renderToStaticMarkup(React.createElement(Header)));
  const links = label => Array.from(header.querySelectorAll(`nav[aria-label="${label}"] a`),
    link => [link.textContent.trim(), link.getAttribute('href')]);
  const sections = [['소개', '/about'], ['프로젝트', '/projects'], ['블로그', '/blog'], ['연락하기', '/contact']];
  assert.deepEqual(links('주요 메뉴'), sections);
  assert.deepEqual(links('모바일 메뉴'), [['홈', '/'], ...sections]);
});

test('메뉴와 테마 동작 이름을 공개 설정에서 읽고 공백 입력은 기본값으로 대체한다', () => {
  const Header = loadWithMocks(source('components/Header.tsx'), { 'next/navigation': { usePathname: () => '/' } }).default;
  const { SiteFooter } = require('@/components/Footer');
  const page_content = {
    navHome: '첫 화면', navDesktop: '윗 메뉴', navMobile: '작은 화면 메뉴', navOpen: '펼치기', navClose: '접기',
    navTheme: '색상 바꾸기', navDark: '어둡게', navLight: '밝게', navFooter: '하단 탐색',
  };
  const props = { settings: { ...settings, page_content } };
  const header = JSDOM.fragment(renderToStaticMarkup(React.createElement(Header, props)));
  assert.equal(header.querySelector('.noon-brand').getAttribute('aria-label'), '개발자 노트 첫 화면');
  assert.deepEqual([...header.querySelectorAll('nav')].map(el => el.getAttribute('aria-label')), ['윗 메뉴', '작은 화면 메뉴']);
  assert.equal(header.querySelector('summary').textContent, '펼치기접기');
  assert.equal(header.querySelector('button[title="색상 바꾸기"]').textContent, '어둡게밝게');
  const footer = JSDOM.fragment(renderToStaticMarkup(React.createElement(SiteFooter, props)));
  assert.equal(footer.querySelector('nav').getAttribute('aria-label'), '하단 탐색');
  assert.equal(require('@/lib/site-content').pageCopy({ page_content: { navSkip: '  ' } }).navSkip, '본문으로 바로가기');
});

test('표시할 메뉴가 없을 때 빈 내비게이션과 모바일 열기 버튼을 숨긴다', () => {
  const Header = loadWithMocks(source('components/Header.tsx'), { 'next/navigation': { usePathname: () => '/' } }).default;
  for (const header_links of [[], [{ label: '숨긴 블로그', href: '/blog' }]]) {
    const header = JSDOM.fragment(renderToStaticMarkup(React.createElement(Header, { settings: { ...settings, header_links } })));
    assert.equal(header.querySelector('nav, .mobile-menu-toggle'), null);
    assert.ok(header.querySelector('a[href="/"]'));
  }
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

test('사이트맵은 공개 설정과 임의의 갱신 시각을 제외하고 실제 수정 시각만 기재한다', async () => {
  const sitemap = loadWithMocks(source('app/sitemap.ts'), {
    '@/lib/public-site-data': { getPublicSettings: async () => ({ success: true, data: {} }) },
    '@/lib/server-fetch': { serverFetch: async url => ({ success: true, data: url === '/public/posts'
      ? [{ slug: 'new', updated_at: '2026-11-14 15:50:16' }, { slug: 'undated' }]
      : [{ slug: 'old', updated_at: 'invalid' }] }) },
  }).default;
  const entries = new Map((await sitemap()).map(item => [new URL(item.url).pathname, item]));
  assert.ok(!entries.has('/settings'));
  for (const path of ['/', '/about', '/blog', '/contact', '/projects', '/blog/undated', '/projects/old']) {
    assert.equal(entries.get(path).lastModified, undefined, path);
  }
  assert.equal(entries.get('/blog/new').lastModified.toISOString(), '2026-11-14T15:50:16.000Z');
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

test('공개 설정에서 문의 결과 안내만 줄바꿈을 유지하며 일반 텍스트로 표시한다', async () => {
  const settings = {
    contact_form_success_message: '접수 완료\\n감사합니다.',
    contact_form_error_message: '오류\n<확인>',
    contact_form_submit_text: '원문\\n유지',
  };
  const Page = loadWithMocks(source('app/(site)/settings/page.tsx'), {
    '@/lib/public-site-data': { getPublicSettings: async () => ({ success: true, data: settings }) },
  }).default;
  const { document } = new JSDOM(renderToStaticMarkup(await Page())).window;
  const values = [...document.querySelectorAll('dd span')];
  for (const message of ['접수 완료\n감사합니다.', '오류\n<확인>']) {
    const element = values.find(span => span.textContent === message);
    assert.ok(element);
    assert.match(element.className, /whitespace-pre-(line|wrap)/);
    assert.equal(element.childElementCount, 0);
  }
  assert.ok(values.some(span => span.textContent === '원문\\n유지'));
});

test('공개 설정에서 RSS와 기본 화면 모드를 표시하고 내부 보안 값은 제외한다', async () => {
  const Page = loadWithMocks(source('app/(site)/settings/page.tsx'), {
    '@/lib/public-site-data': { getPublicSettings: async () => ({ success: true, data: { enable_rss: true, dark_mode: 'dark', session_timeout: 720 } }) },
  }).default;
  const html = renderToStaticMarkup(await Page());
  assert.match(html, />활성화</);
  assert.match(html, /다크/);
  assert.doesNotMatch(html, /미지원|session_timeout|720/);
});

test('공개 설정 조회에 실패하면 사이트 레이아웃에서 이미 불러온 안내를 쓰고 최초 실패에서는 기본값을 쓴다', async () => {
  const { SiteMessages } = require('@/components/site/SiteMessages');
  const page = loadWithMocks(source('app/(site)/settings/page.tsx'), {
    '@/lib/public-site-data': { getPublicSettings: async () => { throw new Error('오프라인'); } },
  });
  const content = await page.default();
  const value = { settingsLoadFailure: '기록을 불러오지 못했어요.', settingsReload: '다시 요청하기' };
  const saved = renderToStaticMarkup(React.createElement(SiteMessages, { value }, content));
  assert.ok(saved.includes(value.settingsLoadFailure) && saved.includes(value.settingsReload));
  assert.match(renderToStaticMarkup(content), /공개 설정을 불러오지 못했습니다/);
});

test('공개 설정 화면은 편집한 제목·상태·설명을 사용하되 같은 제목을 구분하고 비공개 필드는 표시하지 않는다', async () => {
  const current = { site_title: '기록', enable_blog: true, ai_settings: { summaryPrompt: '기밀지침' }, page_content: {
    settingsTitle: '지금 적용된 설정', settingsInfo: '동일 제목', settingsFeatures: '동일 제목',
    setting_enable_blog: '글 영역', setting_site_title: '공개 이름', settingsOn: '사용 중',
  } };
  const page = loadWithMocks(source('app/(site)/settings/page.tsx'), {
    '@/lib/public-site-data': require('./helpers/public-site.cjs')(current),
  });
  const html = renderToStaticMarkup(await page.default());
  assert.equal((html.match(/동일 제목/g) || []).length, 2);
  for (const phrase of ['공개 이름', '글 영역', '사용 중', '지금 적용된 설정']) assert.ok(html.includes(phrase));
  assert.doesNotMatch(html, /기밀지침|ai_settings/);
  assert.match((await page.generateMetadata()).title, /지금 적용된 설정/);
});
