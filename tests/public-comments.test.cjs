const assert = require('node:assert/strict');
const test = require('node:test');
const { Suspense } = require('react');
const { createHarness, loadWithMocks, nodes, textContent } = require('./helpers/react-harness.cjs');

const post = { id: 1, slug: '테스트', title: '제목', content: '본문' };
const first = { id: 2, author: '작성자', body: '최근 댓글', created_at: '2026-12-26T01:00:00Z' };
const detail = '../src/app/(site)/blog/[slug]/';
const params = Promise.resolve({ slug: encodeURIComponent(post.slug) });
const endpoint = '/public/posts/' + encodeURIComponent(post.slug) + '/comments';

async function comments(settings, serverFetch) {
  const client = () => null;
  const page = loadWithMocks(require.resolve(detail + 'page.tsx'), {
    './BlogPostClient': client,
    '@/lib/public-site-data': { getPublicPage: async () => ({ site: { settings, profile: {} }, content: post }) },
    '@/lib/server-fetch': { serverFetch },
  });
  const tree = await page.default({ params });
  return nodes(tree, n => n.type === client)[0]?.props.comments;
}

test('댓글이 꺼져 있거나 점검 중이면 댓글 조회를 시작하지 않는다', async () => {
  const calls = [];
  for (const settings of [{}, { enable_comments: false }, { enable_comments: true, enable_blog: false },
    { enable_comments: true, maintenance_mode: true }]) {
    assert.ok(!await comments(settings, url => calls.push(url)));
  }
  assert.deepEqual(calls, []);
});

test('첫 댓글 목록은 본문과 분리해 공개 API에서 매번 읽고, 브라우저는 다음 페이지부터 요청한다', async () => {
  const calls = [];
  const slot = await comments({ enable_comments: true }, async (url, options) => {
    calls.push([url, options.revalidateSeconds]);
    return { success: true, data: [first], next: 2 };
  });
  assert.equal(slot.type, Suspense);
  const section = slot.props.children;
  const tree = await section.type(section.props);
  assert.deepEqual(calls, [[endpoint, 0]]);
  const requests = [];
  const ui = mount(tree.props, async (url, params) => {
    requests.push([url, params]);
    return { success: true, data: [{ ...first, id: 1, body: '과거 댓글' }], next: null };
  });
  assert.match(textContent(await ui.flush()), /최근 댓글/);
  assert.deepEqual(requests, []);
  await nodes(ui.tree(), n => n.type === 'button' && textContent(n).includes('더 보기'))[0].props.onClick();
  assert.match(textContent(await ui.flush()), /최근 댓글.*과거 댓글/);
  assert.deepEqual(requests, [[endpoint, { before: 2 }]]);
  ui.cleanup();
});

test('서버에서 정상 조회한 빈 목록은 재요청하지 않고, 실패하면 브라우저에서 복구한다', async () => {
  for (const ok of [true, false]) {
    const slot = await comments({ enable_comments: true }, async () => {
      if (!ok) throw new Error('일시적인 지연');
      return { success: true, data: [], next: null };
    });
    const section = slot.props.children;
    const tree = await section.type(section.props);
    const requests = [];
    const ui = mount(tree.props, async url => {
      requests.push(url);
      return { success: true, data: [first], next: null };
    });
    assert.match(textContent(await ui.flush()), ok ? /아직 공개된 댓글이 없습니다/ : /최근 댓글/);
    assert.deepEqual(requests, ok ? [] : [endpoint]);
    ui.cleanup();
  }
});

function mount(props, get) {
  const ui = createHarness();
  const hooks = loadWithMocks(require.resolve('../src/hooks/useCommentList.ts'), { react: ui.react });
  const component = loadWithMocks(require.resolve(detail + 'BlogComments.tsx'), {
    react: ui.react, '@/lib/public-api': { api: { get } }, '@/hooks/useCommentList': hooks,
  }).default;
  ui.mount(component, props);
  return ui;
}
