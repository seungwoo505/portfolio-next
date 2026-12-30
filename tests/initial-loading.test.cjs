const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const React = require('react');
const { renderToStaticMarkup } = require('react-dom/server');
const { createHarness, loadWithMocks, nodes } = require('./helpers/react-harness.cjs');
const source = name => path.resolve(__dirname, '../src', name);
const nullView = () => null;
function deferred() { let resolve, reject; const promise = new Promise((yes, no) => { resolve = yes; reject = no; }); return { promise, resolve, reject }; }

function home() {
  return loadWithMocks(source('app/components/ClientHome.tsx'), {
    '@/lib/public-api': {}, 'lucide-react': { ArrowUpRight: nullView, GitMerge: nullView, GitPullRequest: nullView, GitPullRequestClosed: nullView }, 'next/link': ({ children, href, className }) => React.createElement('a', { href, className }, children),
    '@/components/ScrollProgress': nullView,
    '@/components/site/Container': { Container: ({ children }) => React.createElement('section', null, children) },
    './home/HomeHeroSection': () => React.createElement('h1', null, '서버에서 준비한 첫 화면'),
    './home/HomeLatestContent': { HomeFeaturedProjects: nullView, HomeLatestArticles: nullView },
    './home/HomeSkillsSection': nullView,
    './home/HomeStateViews': { HomeLoadingState: () => React.createElement('p', { role: 'status' }, '로딩 중'), HomeErrorState: () => React.createElement('p', { role: 'alert' }, '조회 실패') },
  }).default;
}
for (const field of ['blogPosts', 'projects', 'skills']) test(`홈은 서버 ${field} 데이터가 있으면 효과 실행 전 본문을 렌더링한다`, () => {
  const props = { blogPosts: [], projects: [], skills: [], [field]: [{ id: 'local', featured: true }], personalInfo: { full_name: '로컬' } };
  const html = renderToStaticMarkup(React.createElement(home(), props));
  assert.match(html, /<h1>서버에서 준비한 첫 화면<\/h1>/);
  assert.doesNotMatch(html, /role="status"/);
});
test('기여만 등록한 홈도 첫 HTML에 항목과 원문 링크를 표시한다', () => {
  const contribution = {
    id: 1, status: 'closed', title: '문서 수정', repository: 'example/docs',
    description: '설정 예시를 보완했습니다.', pr_url: 'https://example.org/docs/pull/3',
  };
  const html = renderToStaticMarkup(React.createElement(home(), { contributions: [contribution] }));
  assert.match(html, /오픈소스 기여/);
  assert.match(html, /종료됨/);
  assert.ok(html.includes(`href="${contribution.pr_url}"`));
  assert.doesNotMatch(html, /role="status"/);
});
test('홈은 초기 데이터가 없을 때도 서버에서 기본 소개를 먼저 표시한다', () => {
  const html = renderToStaticMarkup(React.createElement(home(), {}));
  assert.match(html, /<h1>서버에서 준비한 첫 화면<\/h1>/);
  assert.match(html, /role="status"/);
  assert.match(renderToStaticMarkup(React.createElement(home(), { error: '실패' })), /role="alert"/);
});

async function blog(t) {
  const harness = createHarness(), posts = deferred(), tags = deferred();
  const Page = loadWithMocks(source('app/(site)/blog/BlogListClient.tsx'), {
    react: harness.react, 'next/link': 'a', 'react-hot-toast': () => {},
    '@/components/ScrollProgress': nullView, '@/components/site/AnimatedList': { AnimatedList: 'div' }, '@/components/Pagination': nullView,
    '@/lib/public-api': { api: { get: async () => ({ success: true, data: {} }) }, blogApi: { getAllPosts: () => posts.promise, getTags: () => tags.promise } },
  }).default;
  harness.mount(Page); await harness.flush(); t.after(() => harness.cleanup());
  return { harness, posts, tags, cards: () => nodes(harness.tree(), node => node.type === 'article'), busy: () => nodes(harness.tree(), node => node.props?.['aria-label'] === '블로그 목록')[0].props['aria-busy'] };
}
const post = { id: 'local', title: '로컬 글', slug: 'local', content: '본문', excerpt: '요약', created_at: '2026-01-01', view_count: 0, tags: ['한글 태그'] };
const tag = { id: 'tag', name: '한글 태그', slug: 'hangul', type: 'blog' };
for (const tagsFirst of [false, true]) test(`블로그는 태그 ${tagsFirst ? '선행' : '후행'} 응답에서도 글을 표시하고 기존 slug 필터를 보존한다`, async t => {
  const env = await blog(t);
  if (tagsFirst) { env.tags.resolve({ success: true, data: [tag] }); await env.harness.flush(); }
  env.posts.resolve({ success: true, data: [post] }); await env.harness.flush();
  assert.equal(env.cards().length, 1); assert.equal(env.busy(), false);
  if (!tagsFirst) { env.tags.resolve({ success: true, data: [tag] }); await env.harness.flush(); }
  const filter = nodes(env.harness.tree(), node => node.type === 'button' && node.props['aria-pressed'] === false && JSON.stringify(node.props.children).includes('한글 태그'))[0];
  assert.ok(filter, '태그 필터가 표시되어야 한다');
  filter.props.onClick(); await env.harness.flush();
  assert.equal(env.cards().length, 1, '문자열 태그를 실제 slug로 매핑해야 한다');
});
test('블로그 태그 실패는 성공한 글과 검색을 숨기지 않는다', async t => {
  const env = await blog(t);
  env.posts.resolve({ success: true, data: [post] }); await env.harness.flush();
  assert.equal(env.cards().length, 1);
  env.tags.reject(new Error('격리 태그 실패')); await env.harness.flush();
  assert.equal(env.cards().length, 1);
  assert.equal(nodes(env.harness.tree(), node => node.props?.role === 'alert').length, 0);
  const input = nodes(env.harness.tree(), node => node.type === 'input' && node.props.type === 'search')[0];
  input.props.onChange({ target: { value: 'ㄹㅋ' } }); await env.harness.flush();
  assert.equal(env.cards().length, 1);
});
test('블로그 글 실패는 태그가 대기 중이어도 즉시 오류를 표시한다', async t => {
  const env = await blog(t); env.posts.reject(new Error('격리 글 실패')); await env.harness.flush();
  assert.equal(env.busy(), false);
  assert.equal(nodes(env.harness.tree(), node => node.props?.role === 'alert').length, 1);
  env.tags.resolve({ success: true, data: [tag] }); await env.harness.flush();
});

test('푸터는 설정과 프로필을 동시에 요청하고 공개 문의 주소가 없으면 이전 이메일을 숨긴다', async () => {
  const settings = deferred(), profile = deferred(), calls = [];
  const data = require('../src/lib/public-site-data.ts');
  const Footer = loadWithMocks(source('components/Footer.tsx'), {
    'next/link': 'a',
    '@/lib/public-site-data': {
      ...data,
      getPublicSettings: () => { calls.push('settings'); return settings.promise; },
      getPublicProfile: () => { calls.push('profile'); return profile.promise; },
    },
  }).default;
  const rendered = Footer();
  assert.deepEqual(calls, ['settings', 'profile']);
  profile.resolve({ success: true, data: { bio: '프로필 소개', email: 'profile@example.invalid', github_url: 'https://example.invalid/profile' } });
  settings.resolve({ success: true, data: { personal_bio: '설정 소개', personal_email: 'settings@example.invalid', personal_github_url: '' } });
  const html = renderToStaticMarkup(await rendered);
  assert.doesNotMatch(html, /mailto:|profile@example\.invalid|settings@example\.invalid/);
  assert.match(html, /설정 소개/);
  assert.match(html, /example\.invalid\/profile/);
});
