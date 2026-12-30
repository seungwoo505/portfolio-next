const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const React = require('react');
const { renderToStaticMarkup } = require('react-dom/server');
const { createHarness, loadWithMocks, nodes } = require('./helpers/react-harness.cjs');

const source = name => path.resolve(__dirname, '../src', name);
const RenderHome = require('@/app/components/ClientHome').default;
const empty = () => null;
const large = '홈에서 전달하면 안 되는 상세 본문 '.repeat(8_000);
const expectedExcerpt = '  앞 &amp; 뒤' + '가'.repeat(129);
const serialized = value => JSON.parse(JSON.stringify(value));
const bytes = value => Buffer.byteLength(JSON.stringify(value), 'utf8');

function fixture() {
  return {
    blogPosts: [
      { id: 'post-excerpt', title: '기존 요약 우선', slug: '기존 요약/글', created_at: '2026-01-02T12:30:00Z',
        excerpt: '기존 <b>요약</b>', view_count: 0, content: large, content_json: { blocks: [{ text: large }] },
        content_html: large, content_text: large, tags: [{ name: '미표시 태그', description: large }],
        meta_description: large, updated_at: '2026-11-01', is_published: true, featured: true },
      { id: 'post-content', title: '본문으로 요약', slug: 'body-fallback', created_at: '2026-02-03T00:00:00Z',
        excerpt: '', view_count: 18, content: `<p>  앞 &amp; 뒤<b>${'가'.repeat(200)}</b></p>${large}`,
        content_json: { blocks: [{ text: large }] }, content_html: large, content_text: large,
        updated_at: '2026-11-01', is_published: true },
    ],
    projects: [
      { id: 27, title: '대표 작업', slug: '한글 작업/상세', description: '설명 유지', excerpt: '요약 유지',
        detailed_description: large, long_description: large, meta_description: large, content: large,
        content_json: { blocks: [{ text: large }] }, content_html: large, content_text: large,
        featured: false, is_featured: 1, featured_image: '/fixture/featured.svg', image_url: '',
        created_at: '2026-01-01', view_count: 0,
        tags: ['태그 문자열', { name: '태그 객체', description: large }],
        skills: [{ name: 'React', description: large }, 'TypeScript'] },
      { id: 'hidden', title: '미대표 작업', slug: 'hidden', description: '필터 유지', featured: false,
        image_url: '/fixture/primary.svg', featured_image: '/fixture/secondary.svg', created_at: '2026-01-01',
        view_count: 7, tags: [{ name: '태그 대체', description: large }], skills: [] },
    ],
    skills: [{ id: 'react', name: 'React', category_name: '프론트엔드', proficiency_level: 90,
      years_of_experience: 5, icon: large, color: '#fff', extra: { content: large } }],
    contributions: [
      { id: 2, repository: 'example/library', title: '문서 보완', description: '사용 예제를 추가했습니다.', pr_url: 'https://example.org/library/pull/2', status: 'open' },
      { id: 1, repository: 'example/core', title: '파일 처리 수정', description: '실패 경로를 수정했습니다.', pr_url: 'https://example.org/core/pull/1', status: 'merged' },
    ],
    personalInfo: { full_name: '', name: '표시 이름', bio: '', about: '표시 소개', email: 'local@example.invalid',
      phone: '미표시', avatar_url: large, extra: { content: large } },
  };
}

async function serverProps(data, overrides = {}) {
  const responses = {
    '/public/posts': data.blogPosts, '/public/projects': data.projects,
    '/public/skills/featured': data.skills, '/public/profile': data.personalInfo,
    '/public/contributions': data.contributions,
  };
  const requests = [];
  const ClientHome = () => null;
  const Home = loadWithMocks(source('app/(site)/page.tsx'), {
    '../components/ClientHome': ClientHome,
    '@/lib/public-site-data': {
      ...require('@/lib/public-site-data'),
      getPublicSettings: async () => overrides['/public/settings'] || { success: true, data: {} },
      getPublicProfile: async () => {
        requests.push({ url: '/public/profile', options: undefined });
        return overrides['/public/profile'] || { success: true, data: data.personalInfo };
      },
    },
    '@/lib/server-fetch': { serverFetch: async (url, options) => {
      requests.push({ url, options });
      if (overrides[url] instanceof Error) throw overrides[url];
      return Object.hasOwn(overrides, url) ? overrides[url] : { success: true, data: responses[url] };
    } },
  }).default;
  const tree = await Home();
  return { props: nodes(tree, node => node.type === ClientHome)[0].props, requests };
}

const expectedPosts = [
  { id: 'post-excerpt', title: '기존 요약 우선', slug: '기존 요약/글', created_at: '2026-01-02T12:30:00Z', excerpt: '기존 <b>요약</b>', view_count: 0 },
  { id: 'post-content', title: '본문으로 요약', slug: 'body-fallback', created_at: '2026-02-03T00:00:00Z', excerpt: expectedExcerpt, view_count: 18 },
];
const expectedProjects = [
  { id: '27', title: '대표 작업', slug: '한글 작업/상세', description: '설명 유지', excerpt: '요약 유지',
    featured: true, image_url: '/fixture/featured.svg', view_count: 0,
    tags: ['태그 문자열', '태그 객체'], skills: ['React', 'TypeScript'] },
  { id: 'hidden', title: '미대표 작업', slug: 'hidden', description: '필터 유지', featured: false,
    image_url: '/fixture/primary.svg', view_count: 7, tags: ['태그 대체'], skills: [] },
];

function assertLeanPayload(payload) {
  const forbidden = new Set(['content', 'content_json', 'content_html', 'content_text', 'detailed_description',
    'long_description', 'meta_description', 'meta_keywords', 'proficiency_level', 'email', 'phone', 'extra']);
  const visit = value => {
    if (!value || typeof value !== 'object') return;
    for (const [key, child] of Object.entries(value)) {
      assert.equal(forbidden.has(key), false, `홈 전달 데이터에 ${key}가 포함되면 안 됩니다`);
      visit(child);
    }
  };
  visit(payload);
}

test('실제 홈 서버 props는 표시용 필드만 전달하고 상세 본문과 중첩 메타데이터를 제외한다', async t => {
  const input = fixture();
  const { props, requests } = await serverProps(input);
  const inputBytes = bytes(input), propsBytes = bytes(props);
  t.diagnostic(`격리 fixture JSON: 원본 ${inputBytes} bytes → 홈 props ${propsBytes} bytes`);
  assertLeanPayload(props);
  assert.deepEqual(serialized(props.blogPosts), expectedPosts);
  assert.deepEqual(serialized(props.projects), expectedProjects);
  assert.deepEqual(serialized(props.skills), [{ id: 'react', name: 'React', category_name: '프론트엔드' }]);
  assert.deepEqual(serialized(props.personalInfo), { full_name: '', name: '표시 이름', bio: '', about: '표시 소개' });
  assert.equal(props.loading, false);
  assert.deepEqual(requests, [
    { url: '/public/posts', options: { searchParams: { limit: 2, featured: true, view: 'list', projection: 'home' } } },
    { url: '/public/projects', options: { searchParams: { limit: 2, featured: true, view: 'list', projection: 'home' } } },
    { url: '/public/skills/featured', options: undefined }, { url: '/public/profile', options: undefined },
    { url: '/public/contributions', options: undefined },
  ]);
  assert.ok(propsBytes < inputBytes / 20, '상세 본문이 큰 응답의 홈 전달 바이트가 95% 이상 줄어야 합니다');
});

const ContributionsSection = require(source('app/components/home/HomeContributionsSection.tsx')).default;

test('홈은 등록된 기여의 저장소, 설명, PR 상태와 링크를 API 순서대로 표시한다', async () => {
  const input = fixture();
  for (const count of [0, 1, 2]) {
    const contributions = input.contributions.slice(0, count);
    const { props } = await serverProps({ ...input, contributions });
    const html = renderToStaticMarkup(React.createElement(ContributionsSection, { contributions: props.contributions }));
    if (!count) assert.equal(html, '');
    for (const item of contributions) {
      assert.ok(html.includes(item.repository));
      assert.ok(html.includes(item.description));
      assert.ok(html.includes(`href="${item.pr_url}"`));
      assert.ok(html.includes(item.status === 'merged' ? '병합됨' : '진행 중'));
    }
    if (count === 2) assert.ok(html.indexOf(contributions[0].title) < html.indexOf(contributions[1].title));
  }
});

const prList = 'https://github.com/example/core/pulls?q=is%3Apr+author%3Adev-one';
const showcase = { pulls_url: prList, project_name: 'Example Core' };

test('오픈소스 기여 제목 옆에 전체 PR 주소를 한 번만 표시하고 대표 PR은 최대 3개까지 제공한다', async () => {
  const input = fixture();
  const data = Array.from({ length: 100 }, (_, i) => ({
    ...input.contributions[0], id: i + 1, title: '항목-' + (i + 1),
    pr_url: 'https://github.com/example/core/pull/' + (i + 1),
  }));
  const { props } = await serverProps(input, { '/public/contributions': { success: true, data, showcase } });
  assert.deepEqual(props.contributions.map(item => item.id), [1, 2, 3]);
  const html = renderToStaticMarkup(React.createElement(RenderHome, props));
  assert.ok(!html.includes('항목-4'));
  assert.equal(html.split(prList).length, 2);
  assert.ok(html.includes('Example Core 전체 PR 보기'));
  assert.doesNotMatch(html, /(?:전체|병합|기여|풀 리퀘스트) \d+건/);
  assert.ok(html.indexOf(prList) > html.indexOf('id="open-source-heading"'));
  assert.ok(html.indexOf(prList) < html.indexOf('항목-1'));
  assert.match(html, /target="_blank" rel="noopener noreferrer"/);
});

test('대표 기여가 없어도 전체 링크를 표시하고, 주소가 없거나 유효하지 않으면 빈 섹션을 숨긴다', async () => {
  async function render(link) {
    const { props } = await serverProps(fixture(), {
      '/public/contributions': { success: true, data: [], showcase: link },
    });
    return renderToStaticMarkup(React.createElement(RenderHome, props));
  }
  const html = await render({ pulls_url: prList, project_name: '' });
  assert.ok(html.includes(prList));
  assert.match(html, /GitHub에서 전체 PR 보기/);
  assert.doesNotMatch(html, /href="#open-source"/);
  for (const pulls_url of ['', null, 'https://github.com/example/core/commits?author=dev-one',
    prList.replace('github.com', 'github.com.example.org'), prList.replace('github.com', 'user@github.com'),
    prList.replace('https:', 'http:'), prList + '+is%3Aclosed', prList + '&q=other']) {
    assert.doesNotMatch(await render({ pulls_url }), /id="open-source"|전체 PR 보기/);
  }
});

test('기여만 서버 조회에 실패하면 다른 홈 정보를 보존하고 브라우저에서 기여 목록을 복구한다', async t => {
  const data = fixture();
  const { props } = await serverProps(data, { '/public/contributions': new Error('기여 조회 실패') });
  assert.equal(props.contributions, undefined);
  assert.deepEqual(serialized(props.projects), expectedProjects);
  const harness = createHarness();
  const getContributions = t.mock.fn(async () => ({ success: true, data: data.contributions, showcase }));
  const Section = loadWithMocks(source('app/components/home/HomeContributionsSection.tsx'), {
    react: harness.react,
    '@/lib/public-api': { personalApi: { getContributions } },
  }).default;
  t.after(() => harness.cleanup());
  harness.mount(Section, { contributions: props.contributions });
  await harness.flush();
  assert.equal(getContributions.mock.callCount(), 1);
  assert.deepEqual(nodes(harness.tree(), n => n.type === 'a').map(n => n.props.href), [prList, ...data.contributions.map(item => item.pr_url)]);
  harness.mount(Section, { contributions: [] });
  await harness.flush();
  assert.equal(harness.tree(), null);
  assert.equal(getContributions.mock.callCount(), 1);
});

const { HomeFeaturedProjects, HomeLatestArticles } = loadWithMocks(source('app/components/home/HomeLatestContent.tsx'), {
  'next/link': ({ children, href }) => React.createElement('a', { href }, children),
  'lucide-react': { ArrowRight: empty, ArrowUpRight: empty },
  '@/components/ProjectCoverImage': ({ src, alt }) => React.createElement('img', { src, alt }),
  '@/components/site/Container': { Container: ({ children }) => React.createElement('section', null, children) },
});

test('경량 홈 글은 기존 요약 우선순위와 HTML 제거 140자, 날짜, 인코딩된 링크, 조회수 0을 유지한다', async () => {
  const { props } = await serverProps(fixture());
  const html = renderToStaticMarkup(React.createElement(HomeLatestArticles, { loading: false, posts: props.blogPosts }));
  assert.match(html, /기존 &lt;b&gt;요약&lt;\/b&gt;/);
  assert.ok(html.includes(expectedExcerpt.replaceAll('&', '&amp;')), '본문 요약의 공백과 엔티티를 보존해야 합니다');
  assert.equal(expectedExcerpt.length, 140);
  assert.match(html, /dateTime="2026-01-02T12:30:00Z"/i);
  assert.match(html, /2026\. 1\. 2\./);
  assert.ok(html.includes(`/blog/${encodeURIComponent('기존 요약/글')}`));
  assert.match(html, /조회 0</);
  assert.match(html, /조회 18</);
});

test('조회 실패를 기록하고 정상적으로 비어 있는 홈 섹션을 숨긴다', async () => {
  const { props } = await serverProps(fixture(), {
    '/public/posts': new Error('격리 실패'), '/public/projects': { success: true, data: [] },
    '/public/profile': { success: false },
  });
  assert.deepEqual(props.blogPosts, []);
  assert.deepEqual(props.projects, []);
  assert.equal(props.skills[0].name, 'React');
  assert.equal(props.personalInfo, undefined);
  assert.deepEqual([...props.failedSections].sort(), ['blog', 'profile']);
  assert.equal(renderToStaticMarkup(React.createElement(HomeLatestArticles, { loading: false, posts: props.blogPosts })), '');
  assert.equal(renderToStaticMarkup(React.createElement(HomeFeaturedProjects, { loading: false, projects: props.projects })), '');
});

async function client(t, data, refreshData, initialProps) {
  const harness = createHarness();
  const listeners = {};
  let refresh;
  const previousDocument = Object.getOwnPropertyDescriptor(global, 'document');
  const previousWindow = Object.getOwnPropertyDescriptor(global, 'window');
  const events = { addEventListener: (name, callback) => { listeners[name] = callback; }, removeEventListener: name => { delete listeners[name]; } };
  Object.defineProperty(global, 'document', { configurable: true, value: { ...events, hidden: false } });
  Object.defineProperty(global, 'window', { configurable: true, value: events });
  t.mock.method(global, 'setTimeout', callback => { refresh = callback; return 1; });
  t.mock.method(global, 'clearTimeout', () => {});
  const calls = { posts: [], projects: [] };
  const Articles = () => null, Projects = () => null, Skills = () => null, Hero = () => null;
  const ClientHome = loadWithMocks(source('app/components/ClientHome.tsx'), {
    react: harness.react, 'next/link': 'a', 'lucide-react': { ArrowUpRight: empty },
    '@/components/ScrollProgress': empty,
    '@/components/site/Container': { Container: 'section' },
    './home/HomeHeroSection': Hero,
    './home/HomeLatestContent': { HomeFeaturedProjects: Projects, HomeLatestArticles: Articles },
    './home/HomeSkillsSection': Skills,
    '@/lib/public-api': {
      blogApi: { getPosts: async params => { calls.posts.push(params); return { success: true, data: calls.posts.length > 1 && refreshData ? refreshData.blogPosts : data.blogPosts }; } },
      projectApi: { getProjects: async params => { calls.projects.push(params); return { success: true, data: calls.projects.length > 1 && refreshData ? refreshData.projects : data.projects }; } },
      personalApi: { getFeaturedSkills: async () => ({ success: true, data: data.skills }), getPersonalInfo: async () => ({ success: true, data: data.personalInfo }) },
    },
  }).default;
  t.after(() => {
    harness.cleanup();
    if (previousDocument) Object.defineProperty(global, 'document', previousDocument); else delete global.document;
    if (previousWindow) Object.defineProperty(global, 'window', previousWindow); else delete global.window;
  });
  harness.mount(ClientHome, initialProps);
  await harness.flush();
  const propsOf = view => nodes(harness.tree(), node => node.type === view)[0].props;
  return {
    harness, calls,
    output: () => ({ blogPosts: propsOf(Articles).posts, projects: propsOf(Projects).projects, skills: propsOf(Skills).currentSkills, hero: propsOf(Hero) }),
    focus: async () => { listeners.focus(); await refresh(); await harness.flush(); },
  };
}

test('빈 서버 데이터의 대체 API 응답도 홈 DTO로 투영하고 이미지, 기술 태그, 대표 필터, 프로필 fallback을 유지한다', async t => {
  const env = await client(t, fixture());
  const output = env.output();
  assertLeanPayload(output);
  assert.deepEqual(serialized(output.blogPosts), expectedPosts);
  assert.deepEqual(serialized(output.projects), expectedProjects.slice(0, 1));
  assert.deepEqual(serialized(output.skills), [{ id: 'react', name: 'React', category_name: '프론트엔드' }]);
  assert.equal(output.hero.displayName, '표시 이름');
  assert.equal(output.hero.displayDescription, '표시 소개');
  assert.deepEqual(env.calls.posts, [{ limit: 2, featured: true, view: 'list', projection: 'home' }]);
  assert.deepEqual(env.calls.projects, [{ limit: 2, featured: true, view: 'list', projection: 'home' }]);
  const html = renderToStaticMarkup(React.createElement(HomeFeaturedProjects, { loading: false, projects: output.projects }));
  assert.match(html, /src="\/fixture\/featured.svg"/);
  assert.match(html, /<p[^>]*>요약 유지<\/p>/);
  assert.doesNotMatch(html, /sr-only[^>]*>요약 유지/);
  assert.match(html, />React</);
  assert.match(html, />TypeScript</);
  assert.match(html, /조회 0</);
  assert.ok(html.includes(`/projects/${encodeURIComponent('한글 작업/상세')}`));
  assert.doesNotMatch(html, /미대표 작업/);
});

for (const [label, id] of [['숫자', 27], ['문자열', '27']]) {
  for (const viewCount of [42, 0]) {
    test(`${label} 프로젝트 ID의 조회수 ${viewCount} 갱신 시 기존 경량 본문과 카드를 보존한다`, async t => {
      const initial = fixture();
      initial.projects[0].view_count = 17;
      const refreshed = fixture();
      refreshed.blogPosts[1] = { ...refreshed.blogPosts[1], title: '갱신 제목 미반영', content: '갱신 본문 미반영', view_count: 0 };
      refreshed.projects[0] = { ...refreshed.projects[0], id, title: '갱신 프로젝트 미반영', view_count: viewCount };
      const env = await client(t, initial, refreshed);
      await env.focus();
      const output = env.output();
      assertLeanPayload(output);
      assert.deepEqual(serialized(output.blogPosts), [expectedPosts[0], { ...expectedPosts[1], view_count: 0 }]);
      assert.deepEqual(serialized(output.projects), [{ ...expectedProjects[0], view_count: viewCount }]);
      assert.equal(env.calls.posts.length, 2);
      assert.equal(env.calls.projects.length, 2);
    });
  }
}

test('빈 서버 프로필은 기존 대체조회를 유지하고 표시 이름과 소개를 복구한다', async t => {
  const env = await client(t, fixture(), undefined, {
    blogPosts: expectedPosts, projects: expectedProjects, skills: [{ id: 'react', name: 'React' }], personalInfo: {},
  });
  const output = env.output();
  assert.equal(output.hero.displayName, '표시 이름');
  assert.equal(output.hero.displayDescription, '표시 소개');
  assert.equal(env.calls.posts.length, 0);
  assert.equal(env.calls.projects.length, 0);
});

test('프로젝트 조회만 실패한 홈은 원인을 표시하고 프로젝트만 다시 조회한다', async t => {
  const data = fixture();
  const { props } = await serverProps(data, { '/public/projects': new Error('조회 실패') });
  const html = renderToStaticMarkup(React.createElement(RenderHome, {
    ...props, homeSettings: { ...props.homeSettings, page_content: { homeFailure: '홈을 불러오는 중 오류가 났습니다.' } },
  }));
  const alert = require('jsdom').JSDOM.fragment(html).querySelector('[role="alert"]');
  assert.equal(alert.getAttribute('aria-label'), '홈을 불러오는 중 오류가 났습니다.');
  assert.match(html, /프로젝트를 불러오지 못했습니다/);
  assert.doesNotMatch(html, /프로젝트를 준비하고 있습니다/);
  assert.match(html, /기존 요약 우선/);
  const env = await client(t, data, undefined, props);
  assert.equal(env.calls.posts.length, 0);
  assert.equal(env.calls.projects.length, 1);
  assert.equal(env.output().projects[0].title, '대표 작업');
});

test('정상적으로 빈 목록은 조회 오류와 구분하며 대체 요청을 보내지 않는다', async t => {
  const empty = { ...fixture(), blogPosts: [], projects: [], skills: [] };
  const { props } = await serverProps(empty);
  const env = await client(t, fixture(), undefined, props);
  assert.deepEqual(env.calls, { posts: [], projects: [] });
  assert.deepEqual(env.output().skills, []);
});

test('첫 화면은 직무, 기술, 대표 작업과 실제 기여를 순서대로 표시하고 기여 내용을 중복하지 않는다', async () => {
  const data = fixture();
  data.personalInfo.title = '서버 엔지니어';
  data.blogPosts[0].published_at = '2026-09-01T21:00:00Z';
  const { props } = await serverProps(data);
  const html = renderToStaticMarkup(React.createElement(RenderHome, props));
  const intro = html.split('id="selected-work"')[0];
  for (const word of ['서버 엔지니어', 'href="#open-source"', 'href="#selected-work"']) assert.ok(intro.includes(word), word);
  assert.doesNotMatch(intro, /example\/library|병합됨/);
  const work = html.indexOf('id="selected-work"');
  const contributions = html.indexOf('id="open-source"');
  assert.ok(work > 0 && contributions > work);
  assert.match(html.slice(work, contributions), /React/);
  for (const word of ['example/library', '#2', '병합됨']) assert.ok(html.slice(contributions).includes(word), word);
  assert.equal(html.split(data.contributions[0].pr_url).length, 2);
  assert.doesNotMatch(intro, /병합 \d+건/);
  assert.match(html, /dateTime="2026-09-01T21:00:00Z"/i);
  assert.doesNotMatch(html, /IDEA → EXPERIENCE/);
});

test('홈의 GitHub 링크는 프로필을 우선하며 삭제한 주소나 잘못된 링크를 표시하지 않는다', async () => {
  for (const [profile, setting, expected] of [
    ['https://github.com/profile', 'https://github.com/old', 'https://github.com/profile'],
    ['', 'https://github.com/old', undefined],
    [undefined, 'https://github.com/old', undefined],
    ['https://github.com/profile', '', 'https://github.com/profile'],
    ['https://github.com/', '', undefined],
    ['javascript:bad', '', undefined],
  ]) {
    const input = fixture();
    input.personalInfo.github_url = profile;
    const { props } = await serverProps(input, { '/public/settings': { success: true, data: { personal_github_url: setting } } });
    assert.equal(props.personalInfo.github_url, expected);
    const html = renderToStaticMarkup(React.createElement(RenderHome, props)).split('id="selected-work"')[0];
    if (expected) assert.ok(html.includes('href="' + expected + '"'));
    else assert.doesNotMatch(html, /github\.com|javascript:bad/);
  }
});

test('비활성화한 프로젝트와 블로그는 홈에서 요청하거나 노출하지 않는다', async () => {
  const { props, requests } = await serverProps(fixture(), {
    '/public/settings': { success: true, data: { enable_blog: false, enable_projects: false } },
  });
  const html = renderToStaticMarkup(React.createElement(RenderHome, props));
  assert.doesNotMatch(html, /href="\/(projects|blog)|대표 작업|기존 요약 우선/);
  assert.ok(requests.every(r => !['/public/posts', '/public/projects'].includes(r.url)));
  assert.match(html, /오픈소스 기여/);
});


test('프로필이 미등록일 때는 다시 요청하지 않는다', async t => {
  const data = fixture();
  const { props: empty } = await serverProps(data, { '/public/profile': { success: true, data: null } });
  const blank = await client(t, data, undefined, empty);
  assert.equal(blank.output().hero.displayName, '');
  assert.equal(blank.output().hero.displayDescription, '');
  assert.deepEqual(blank.output().hero.titleWords, []);
});

test('프로필 오류를 복구하면 임시 직책과 소개를 실제 프로필로 교체한다', async t => {
  const data = fixture();
  data.personalInfo.title = '풀스택 개발자';
  data.personalInfo.bio = '복구된 소개';
  const status = { success: true, data: { personal_title: '기존 직책', intro_bio: '임시 소개', personal_bio: '푸터 소개' } };
  const { props: missing } = await serverProps(data, { '/public/profile': { success: false }, '/public/settings': status });
  const recovered = await client(t, data, undefined, missing);
  assert.equal(recovered.output().hero.displayName, '표시 이름');
  assert.equal(recovered.output().hero.displayDescription, '복구된 소개');
  assert.deepEqual(recovered.output().hero.titleWords, ['풀스택 개발자']);
  assert.equal(nodes(recovered.harness.tree(), n => n.props?.role === 'alert').length, 0);
});

test('관리자가 바꾼 순서와 제목·노출 수로 렌더링하고 숨긴 영역의 API는 요청하지 않는다', async () => {
  const { defaultLayout } = require('@/lib/site-content');
  const home_layout = [...defaultLayout].reverse().map(s => ({ ...s, visible: ['blog', 'projects', 'contact'].includes(s.id) }));
  const { props, requests } = await serverProps(fixture(), {
    '/public/settings': { success: true, data: {
      home_layout, home_post_limit: 1, home_project_limit: 4,
      page_content: { homeBlogTitle: '기술 노트', homeProjectsTitle: '작업물', homeContactUrl: '' },
    } },
  });
  assert.deepEqual(requests.map(r => r.url).sort(), ['/public/posts', '/public/projects']);
  const limits = Object.fromEntries(requests.map(r => [r.url, r.options.searchParams.limit]));
  assert.deepEqual(limits, { '/public/posts': 1, '/public/projects': 4 });
  const html = renderToStaticMarkup(React.createElement(RenderHome, props));
  assert.ok(html.includes('기술 노트') && html.includes('작업물') && html.indexOf('기술 노트') < html.indexOf('작업물'));
  assert.doesNotMatch(html, /href="\/contact"|href=""|본문으로 요약|오픈소스 기여/);
});

test('선택한 홈 영역이 비었거나 꺼져 있으면 사이트 소개를 표시하고 비활성 버튼을 대체한다', async () => {
  const { defaultLayout } = require('@/lib/site-content');
  for (const id of ['hero','blog','projects','skills','contributions']) {
    const home_layout = defaultLayout.map(s => ({ ...s, visible: s.id === id }));
    const html = renderToStaticMarkup(React.createElement(RenderHome, {
      homeSettings: { home_layout, page_content: { heroPrimaryUrl: '/projects', heroPrimaryLabel: '숨김1',
        heroSecondaryUrl: '/blog', heroSecondaryLabel: '숨김2' } },
      showBlog: false, showProjects: false, siteTitle: '우리 사이트', blogPosts: [], projects: [], skills: [], contributions: [],
    }));
    assert.doesNotMatch(html, /숨김[12]|href="\/(projects|blog)/);
    assert.match(html, /href="\/about"/);
    assert.match(html, /우리 사이트/);
  }
});
