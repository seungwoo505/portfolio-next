const test = require('node:test');
const assert = require('node:assert/strict');
const { createElement } = require('react');
const { renderToStaticMarkup } = require('react-dom/server');
const { JSDOM } = require('jsdom');
const { loadWithMocks, nodes } = require('./helpers/react-harness.cjs');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');

const fakePersonalData = /승우|seungwoo|프론트엔드 개발자|Next\.js|TypeScript|Freelancer|React,|Google Search Console|Vl181oV3jRY|검증 데이터|example\/project|fixture-/i;
const success = data => ({ success: true, data });
const offline = async () => { throw new Error('예시 요청 실패'); };
const documentOf = element => new JSDOM(renderToStaticMarkup(element)).window.document;
const urlOf = file => require.resolve('@/app/' + file);
function sources({ profile = null, settings = {}, failure = false, detail, skills = [], experiences = [], interests = [] } = {}) {
  const responses = {
    '/public/settings': settings,
    '/public/profile': profile,
    '/public/skills': { skills },
    '/public/experiences/timeline': experiences,
    '/public/interests': interests,
  };
  const serverFetch = async url => {
    if (failure && url === '/public/profile') return offline();
    if (detail && url.endsWith('/sample')) return success(detail);
    return success(Object.hasOwn(responses, url) ? responses[url] : []);
  };
  return {
    '@/lib/server-fetch': { serverFetch },
    '@/lib/public-site-data': loadWithMocks(require.resolve('@/lib/public-site-data'), {
      '@/lib/server-fetch': { serverFetch },
    }),
    'next/navigation': { usePathname: () => '/' },
  };
}

async function pages(options) {
  const mocks = sources(options);
  const About = loadWithMocks(urlOf('(site)/about/page'), mocks).default;
  const Home = loadWithMocks(urlOf('(site)/page'), mocks).default;
  const Footer = loadWithMocks(require.resolve('@/components/Footer'), mocks).default;
  const Header = loadWithMocks(require.resolve('@/components/Header'), mocks).default;
  return {
    home: documentOf(await Home()),
    about: documentOf(await About()),
    footer: documentOf(await Footer()),
    header: documentOf(createElement(Header, { settings: options.settings || {} })),
  };
}

for (const profile of [null, {}, { full_name: '   ', title: '', bio: '  ', email: '   ', github_url: ' ' }]) {
  test('프로필 미등록 시 실명, 직무, 실적과 가짜 링크를 표시하지 않는다 ' + JSON.stringify(profile), async () => {
    const views = await pages({ profile });
    for (const [name, doc] of Object.entries(views)) {
      assert.doesNotMatch(doc.body.innerHTML, fakePersonalData, name);
      assert.equal(doc.querySelector('a[href^="mailto:"], a[target="_blank"]'), null, name);
      assert.equal(doc.querySelector('[role="alert"]'), null, name);
    }
    assert.equal(views.home.querySelector('h1').textContent.trim(), '포트폴리오');
    assert.doesNotMatch(views.home.body.textContent, /준비하고 있습니다|입니다\.|사용 기술/);
    assert.equal(views.about.querySelector('#about-story, #about-experience, #about-skills, #about-interests'), null);
    assert.equal(views.about.querySelector('header [aria-hidden=true]'), null);
    assert.doesNotMatch(views.about.body.textContent, /등록된|불러오지 못/);
  });
}

test('프로필 API가 실패하면 대체 인물을 만들지 않고 다시 시도할 수 있다', async () => {
  const { home, about, footer } = await pages({ failure: true, experiences: [{ id: 1, title: '공개된 경험', type: 'education' }] });
  for (const view of [home, about, footer]) assert.doesNotMatch(view.body.innerHTML, fakePersonalData);
  for (const view of [home, about]) {
    assert.match(view.body.textContent, /불러오지 못/);
    assert.match(view.body.textContent, /다시 시도/);
  }
  assert.match(about.body.textContent, /공개된 경험/);
});

test('일부 정보만 있으면 해당 값만 표시하고 숙련도 0과 미등록 모두 기술 이름만 보여 준다', async () => {
  const { home, about, footer } = await pages({
    settings: { site_title: '나의 기록' },
    profile: { title: '클라이언트 엔지니어', bio: '입력한 설명', github_url: 'https://github.com/sample-user' },
    skills: [{ id: 1, name: 'Rust', proficiency_level: null }, { id: 2, name: 'Go', proficiency_level: 0 }],
  });
  for (const view of [home, about, footer]) {
    assert.doesNotMatch(view.body.innerHTML, fakePersonalData);
    assert.match(view.body.textContent, /입력한 설명/);
  }
  assert.equal(home.querySelector('h1').textContent.trim(), '나의 기록');
  assert.equal(about.querySelector('#about-story'), null);
  const tags = about.querySelectorAll('[aria-labelledby="about-skills"] li');
  assert.equal(tags[0].textContent, 'Rust');
  assert.equal(tags[1].textContent, 'Go');
  assert.equal(about.querySelector('a[target="_blank"]').getAttribute('href'), 'https://github.com/sample-user');
});

test('홈과 소개는 저장한 프로필을 표시하고 푸터 문구와 공개 문의 주소는 따로 적용한다', async () => {
  const options = {
    settings: {
      site_title: '바람의 노트', personal_bio: '푸터 전용 소개', personal_title: '이전 직무', intro_title: '예전 직무',
      contact_email: 'contact@example.invalid', personal_email: 'old@example.invalid', social_github: 'https://github.com/real-sample',
    },
    profile: { full_name: '송하늘', title: '풀스택 개발자', bio: '저장한 소개', email: 'personal@example.invalid', social_links: [{ id: 1, platform: 'GitHub', url: 'https://github.com/real-sample' }] },
  };
  const { home, about, footer, header } = await pages(options);
  for (const view of [home, about]) {
    assert.match(view.querySelector('h1').textContent, /송하늘/);
    assert.match(view.body.textContent, /풀스택 개발자/);
    assert.match(view.body.textContent, /저장한 소개/);
    assert.doesNotMatch(view.body.textContent, /푸터 전용 소개|이전 직무|예전 직무/);
  }
  assert.match(footer.body.textContent, /푸터 전용 소개/);
  for (const view of [about, footer]) assert.equal(view.querySelector('a[href^="mailto:"]').href, 'mailto:contact@example.invalid');
  for (const view of [header, footer]) assert.match(view.body.textContent, /바람의 노트/);
  for (const view of [about, footer]) assert.ok(view.querySelector('a[href="https://github.com/real-sample"]'));
});


async function metadataOf(file, mocks, params) {
  const route = loadWithMocks(urlOf(file), mocks);
  return route.generateMetadata ? route.generateMetadata(params) : route.metadata;
}

test('기본 문서, 관리자와 공유용 기본 이미지에는 특정 인물이나 기술이 없다', async () => {
  const mocks = sources();
  for (const file of ['layout', 'admin/layout', 'admin-login/layout']) {
    const meta = await metadataOf(file, mocks);
    assert.doesNotMatch(JSON.stringify(meta), fakePersonalData, file);
    assert.equal(meta.verification, undefined);
  }
  const svg = await (await loadWithMocks(urlOf('og-image.svg/route'), mocks).GET()).text();
  assert.doesNotMatch(svg, fakePersonalData);
});

for (const file of ['page', 'about/layout', 'blog/layout', 'projects/layout', 'contact/layout', 'settings/page']) {
  test(file + ' 검색과 공유 정보에 등록된 사이트, 작성자, 색인 설정만 사용한다', async () => {
    const route = '(site)/' + file;
    const empty = await metadataOf(route, sources({ failure: true }));
    assert.doesNotMatch(JSON.stringify(empty), fakePersonalData);
    for (const key of ['keywords', 'authors', 'creator', 'verification']) assert.equal(empty[key], undefined, key);
    assert.equal(empty.twitter.creator, undefined);
    assert.equal(empty.openGraph.siteName, '포트폴리오');

    const settings = {
      site_title: ' 모음집 ', personal_name: '서현', meta_author: ' ', twitter_username: ' @archive ',
      google_verification: 'site-check', robots_index: false, robots_follow: false,
      og_image: '/내그림.png', meta_keywords: '꽃, , 나무 ', favicon: '/내아이콘.svg'
    };
    const current = await metadataOf(route, sources({ settings, profile: { full_name: '원본' } }));
    assert.match(current.title, /모음집/);
    assert.equal(current.openGraph.siteName, '모음집');
    assert.equal(current.authors[0].name, '원본');
    assert.equal(current.creator, '원본');
    assert.equal(current.verification.google, 'site-check');
    assert.equal(current.twitter.creator, '@archive');
    assert.equal(current.icons.icon, '/내아이콘.svg');
    assert.deepEqual(current.keywords, ['꽃', '나무']);
    assert.equal(current.robots.googleBot.index, false);
    assert.equal(current.robots.follow, false);
    assert.doesNotMatch(JSON.stringify(current), fakePersonalData);
  });
}

test('공유 시각과 검색용 구조화 데이터도 화면과 같은 발행·수정 시각을 명시한다', async () => {
  const detail = { slug: 'sample', title: '발행 기록', published_at: '2026-11-14 15:50:16', updated_at: '2026-11-15 00:00:00' };
  const route = loadWithMocks(urlOf('(site)/blog/[slug]/page'), {
    ...sources({ detail }), './BlogPostClient': () => null,
  });
  const params = { params: Promise.resolve({ slug: detail.slug }) };
  const meta = await route.generateMetadata(params);
  const tree = await route.default(params);
  const json = JSON.parse(nodes(tree, n => n.type === 'script')[0].props.dangerouslySetInnerHTML.__html);
  assert.equal(json.datePublished, '2026-11-14T15:50:16+09:00');
  assert.equal(json.dateModified, '2026-11-15T00:00:00Z');
  assert.equal(meta.openGraph.publishedTime, json.datePublished);
  assert.equal(meta.openGraph.modifiedTime, json.dateModified);
});

test('문의 화면의 기본 안내도 검색 설명에 포함하고 공개 설정은 검색에서 제외한다', async () => {
  const contact = await metadataOf('(site)/contact/layout', sources({ settings: { contact_description: '  ' } }));
  assert.equal(contact.description, '궁금한 점이나 협업하고 싶은 일이 있다면 메시지를 남겨주세요.');
  const settings = await metadataOf('(site)/settings/page', sources({ settings: { robots_index: true } }));
  assert.equal(settings.robots.index, false);
  assert.equal(settings.robots.googleBot.index, false);
  assert.equal(contact.robots.index, true);
});

for (const section of ['blog', 'projects']) {
  test(section + ' 상세 검색 정보에 근거 없는 직업, 무료 가격, 운영체제나 저자 정보를 만들지 않는다', async () => {
    const detail = { id: 'a', slug: 'sample', title: '개인 기록', content: '', tags: [], created_at: '2026-06-01' };
    for (const options of [{}, { settings: { site_title: '나의 책', meta_author: '이작가' }, profile: { full_name: '김작가' } }]) {
      const route = loadWithMocks(urlOf('(site)/' + section + '/[slug]/page'), {
        ...sources({ ...options, detail }),
        './BlogPostClient': () => null, './ProjectDetailClient': () => null,
      });
      const params = { params: Promise.resolve({ slug: detail.slug }) };
      const meta = await route.generateMetadata(params);
      const tree = await route.default(params);
      const json = JSON.parse(nodes(tree, n => n.type === 'script')[0].props.dangerouslySetInnerHTML.__html);
      const all = JSON.stringify([meta, json]);
      assert.doesNotMatch(all, fakePersonalData);
      assert.doesNotMatch(all, /SoftwareApplication|WebApplication|Web Browser|Technology|priceCurrency|downloadUrl|images\/logo\.svg/);
      assert.equal(meta.authors?.[0]?.name, options.settings?.meta_author);
      assert.equal(json.author?.name, options.settings?.meta_author);
      assert.equal(json.mainEntity?.offers, undefined);
      assert.equal(meta.description, detail.title);
      if (options.settings) assert.match(json.isPartOf.name, /나의 책/);
      else assert.equal(json.publisher, undefined);
    }
  });
}


for (const section of ['blog', 'projects']) {
  test(section + ' 목록과 홈에서 누락된 날짜와 조회수를 1970년 또는 0으로 대체하지 않는다', () => {
    const blog = section === 'blog';
    const List = require('@/app/(site)/' + section + '/' + (blog ? 'BlogListClient' : 'ProjectsListClient')).default;
    const { HomeLatestArticles, HomeFeaturedProjects } = require('@/app/components/home/HomeLatestContent');
    const items = [null, 0, -1].map((count, index) => ({
      id: String(index), slug: 'test-' + index, title: '표본 ' + index, tags: [], skills: [],
      created_at: index ? '2025-04-09' : null, view_count: count, reading_time: 3,
    }));
    const list = documentOf(createElement(List, {
      initialList: { items, remaining: [], total: items.length }, initialTags: [], initialTechs: [], initialSettings: {},
    }));
    const home = documentOf(createElement(blog ? HomeLatestArticles : HomeFeaturedProjects, {
      posts: items, projects: items, loading: false,
    }));
    for (const doc of [list, home]) {
      const text = [...doc.querySelectorAll('article')].map(article => article.textContent).join('\n');
      assert.doesNotMatch(text, /1970|Invalid Date|조회 -1|읽기 · \n/);
      assert.equal(text.match(/조회 \d+/g)?.length, 1);
      assert.match(text, /조회 0/);
    }
  });
}

test('홈은 대표 지정이 해제된 프로젝트를 대표로 바꾸지 않는다', () => {
  const { toHomeProject } = require('@/lib/home-payload');
  for (const value of ['0', 'false', 0, false]) assert.equal(toHomeProject({ is_featured: value }).featured, false);
  for (const value of ['1', 'true', 1, true]) assert.equal(toHomeProject({ is_featured: value }).featured, true);
  assert.equal(toHomeProject({ featured: true, is_featured: '0' }).featured, false);
  assert.equal(toHomeProject({ featured: false, is_featured: 1 }).featured, true);
});


test('프로젝트 상세는 이름과 설명을 한 제목 안에서 나누고 이름에 든 가운뎃점은 보존한다', async () => {
  const title = '앱·웹(U:Mate) · 요금제를 상담하고 비교하는 서비스';
  const detail = { id: 'a', slug: 'sample', title, created_at: '2026-06-01', tags: [], skills: [] };
  const route = loadWithMocks(urlOf('(site)/projects/[slug]/page'), sources({ detail }));
  const view = documentOf(await route.default({ params: Promise.resolve({ slug: 'sample' }) }));
  const heading = view.querySelector('h1');
  assert.equal(heading.textContent, title);
  assert.equal(heading.firstElementChild?.textContent, '앱·웹(U:Mate)');
  assert.equal(heading.lastElementChild?.textContent, '요금제를 상담하고 비교하는 서비스');
});

test('공개 프로젝트의 실제 링크와 기술명만 홈, 목록, 상세와 검색에 제공한다', async () => {
  const detail = {
    id: 'a', slug: 'sample', title: '부분 입력', created_at: '2026-06-01',
    project_url: 'https://example.invalid/work', demo_url: ' ', github_url: '   ',
    tags: ['A', ' ', ' A '], skills: ['  ', { name: ' Go ' }, {}], is_featured: true
  };
  const { toHomeProject } = require('@/lib/home-payload');
  const project = toHomeProject(detail);
  assert.deepEqual(project.skills, ['Go']);
  assert.deepEqual(project.tags, ['A']);
  const { default: List } = require('@/app/(site)/projects/ProjectsListClient');
  const list = documentOf(createElement(List, { initialList: { items: [detail], total: 1, remaining: [] }, initialTechs: [], initialSettings: {} }));
  const route = loadWithMocks(urlOf('(site)/projects/[slug]/page'), sources({ detail }));
  const view = documentOf(await route.default({ params: Promise.resolve({ slug: 'sample' }) }));
  for (const doc of [list, view]) {
    assert.deepEqual([...doc.querySelectorAll('a[target="_blank"]')].map(el => el.getAttribute('href')), [detail.project_url]);
    assert.doesNotMatch(doc.body.textContent, /\[object Object\]/);
  }
  const json = JSON.parse(view.querySelector('script').textContent);
  assert.equal(json.mainEntity.url, detail.project_url);
  assert.deepEqual(json.about, ['A']);
});

test('공백인 기술명이나 관심사만 있으면 영역을 노출하지 않는다', async () => {
  const { about } = await pages({ skills: [{ id: 1, name: ' ' }], interests: [{ id: 5, title: '   ', category: 'technical' }] });
  assert.equal(about.querySelector('#about-skills, #about-interests'), null);
});

test('공개 렌더링 코드와 정적 자산에서 격리 검증용 자료를 참조하지 않는다', () => {
  const { readdirSync } = require('node:fs');
  for (const root of ['src', 'public']) {
    const dir = join(__dirname, '..', root);
    for (const entry of readdirSync(dir, { recursive: true, withFileTypes: true })) {
      if (!entry.isFile() || !/\.(?:[jt]sx?|json|svg|html)$/.test(entry.name)) continue;
      const path = join(entry.parentPath, entry.name);
      assert.doesNotMatch(readFileSync(path, 'utf8'), /createFixtureRouter|scripts\/isolated-api|\[검증 데이터\]|fixture@example\.invalid|fixture-(?:project|post)-1\b/, path);
    }
  }
});

test('소셜 링크는 관리 순서와 새 플랫폼을 반영하고 비공개·삭제한 프로필은 표시하지 않는다', async () => {
  const profile = { github_url: 'https://github.com/retired', social_links: [
    { id: 3, platform: '개인 블로그', url: 'https://example.org/notes' },
    { id: 2, platform: '비공개', url: 'https://example.org/inactive', is_active: 0 },
    { id: 4, platform: '문서', url: 'https://example.org/docs' },
    { id: 5, platform: '잘못된 주소', url: 'javascript:bad' },
  ] };
  const { about, footer, home } = await pages({ profile });
  for (const view of [about, footer]) {
    assert.deepEqual([...view.querySelectorAll('a[target=_blank]')].map(n => n.href), ['https://example.org/notes', 'https://example.org/docs']);
  }
  assert.doesNotMatch(home.body.innerHTML, /github.com\/retired/);
  const removed = await pages({ profile: { ...profile, social_links: [] } });
  assert.doesNotMatch(removed.footer.body.innerHTML, /github.com\/retired/);
});
