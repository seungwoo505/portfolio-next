const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { createHarness, loadWithMocks, nodes, textContent } = require('./helpers/react-harness.cjs');
const source = name => path.resolve(__dirname, '../src', name);

for (const [name, prefix, method] of [
  ['getPostBySlug', '/public/posts/', 'blogApi'],
  ['incrementViewCount', '/public/posts/', 'blogApi'],
  ['getProject', '/public/projects/', 'projectApi'],
  ['incrementViewCount', '/public/projects/', 'projectApi'],
  ['getPostsByTag', '/public/posts/tag/', 'blogApi'],
]) test(`${method}.${name}은 slug를 하나의 URL 경로 세그먼트로 전송한다`, () => {
  const requests = [];
  const api = { get: endpoint => requests.push(endpoint), post: endpoint => requests.push(endpoint) };
  const exported = loadWithMocks(source('lib/public-api.ts'), { '@/lib/api-client': { api } });
  for (const slug of ['normal', '한글 주소', '100%완료', 'hash#slug', 'query?key=value', 'literal%20space']) {
    exported[method][name](slug);
    const url = new URL(requests.at(-1), 'http://127.0.0.1');
    const suffix = name === 'incrementViewCount' ? '/view' : '';
    assert.equal(url.pathname, `${prefix}${encodeURIComponent(slug)}${suffix}`);
    assert.equal(url.hash, '');
  }
});

async function detail(t, kind, overrides = {}, viewResponse = { success: true }) {
  const harness = createHarness();
  const markdownPath = source('utils/markdown.ts');
  const previous = require.cache[markdownPath];
  loadWithMocks(markdownPath, { dompurify: { sanitize: html => html } });
  const slugs = [];
  const api = { incrementViewCount: async slug => { slugs.push(slug); if (viewResponse instanceof Error) throw viewResponse; return viewResponse; } };
  const client = loadWithMocks(source(`app/(site)/${kind}/[slug]/${kind === 'blog' ? 'BlogPostClient' : 'ProjectDetailClient'}.tsx`), {
    react: harness.react, 'next/link': 'a', 'next/image': 'img',
    '@/components/ProjectCoverImage': () => null, 'react-hot-toast': { error() {} },
    '@/lib/public-api': kind === 'blog' ? { blogApi: api } : { projectApi: api },
  }).default;
  t.after(() => { harness.cleanup(); if (previous) require.cache[markdownPath] = previous; else delete require.cache[markdownPath]; });
  const item = { id: '1', slug: 'local', title: '로컬 상세', content: '', content_html: '', created_at: '2026-01-01', tags: [], skills: [], view_count: 30, ...overrides };
  const inner = client(kind === 'blog' ? { slug: item.slug, initialPost: item } : { slug: item.slug, initialProject: item });
  harness.mount(inner.type, inner.props);
  await harness.flush();
  return { tree: harness.tree(), slugs };
}
function viewCount(kind, tree) {
  if (kind === 'blog') {
    const label = nodes(tree, node => node.type === 'span' && /^조회 \d+$/.test(textContent(node)))[0];
    assert.ok(label);
    return Number(textContent(label).replace('조회 ', ''));
  }
  const row = nodes(tree, node => node.type === 'div' && Array.isArray(node.props.children) && node.props.children.some(child => child?.type === 'dt' && textContent(child) === '조회'))[0];
  const label = nodes(row, node => node.type === 'dd')[0];
  assert.ok(label);
  return Number(textContent(label));
}
for (const slug of ['audit-100%-done', 'literal%20space']) test(`프로젝트 상세는 전달받은 slug를 다시 디코딩하지 않는다: ${slug}`, async t => {
  let rendered;
  await assert.doesNotReject(async () => { rendered = await detail(t, 'projects', { slug }); });
  assert.deepEqual(rendered.slugs, [slug]);
});

for (const kind of ['blog', 'projects']) {
  for (const [label, response, expected] of [
    ['집계 성공', { success: true, data: { counted: true, view_count: 35 } }, 35],
    ['중복 요청', { success: true, data: { counted: false, view_count: 34 } }, 34],
    ['0 조회수', { success: true, data: { counted: false, view_count: 0 } }, 0],
    ['집계됐으나 값 없음', { success: true, data: { counted: true, view_count: null } }, 30],
    ['유효하지 않은 조회수', { success: true, data: { counted: true, view_count: -1 } }, 30],
    ['이전 집계 응답 형식', { success: true, data: { counted: true } }, 30],
    ['이전 응답 형식', { success: true }, 30],
    ['업무 실패', { success: false, data: { view_count: 35 } }, 30],
    ['중첩 업무 실패', { success: true, data: { success: false } }, 30],
    ['네트워크 실패', new TypeError('fetch failed'), 30],
  ]) test(`${kind} 조회수 ${label} 응답은 표시 값을 올바르게 유지한다`, async t => {
    const rendered = await detail(t, kind, {}, response);
    assert.equal(viewCount(kind, rendered.tree), expected);
  });
}

for (const [fields, minutes] of [
  [{ reading_time: 7, read_time_minutes: 3 }, 7],
  [{ read_time_minutes: 3 }, 3],
  [{ reading_time: null, read_time_minutes: 3 }, undefined],
  [{ reading_time: 0 }, undefined],
]) test(`블로그 본문과 구조화 데이터에 같은 읽기 시간을 사용한다: ${JSON.stringify(fields)}`, async t => {
  const { tree } = await detail(t, 'blog', fields);
  const labels = nodes(tree, node => node.type === 'span' && textContent(node).endsWith('분 읽기'));
  assert.deepEqual(labels.map(textContent), minutes ? [`${minutes}분 읽기`] : []);

  const post = { id: '1', slug: 'local', title: '로컬 상세', content: '', created_at: '2026-01-01', ...fields };
  const serverPage = loadWithMocks(source('app/(site)/blog/[slug]/page.tsx'), {
    react: { cache: callback => callback },
    'next/navigation': { notFound() { throw new Error('unexpected missing post'); } },
    './BlogPostClient': () => null,
    '@/lib/public-site-data': require('./helpers/public-site.cjs')(),
    '@/lib/server-fetch': { serverFetch: async () => ({ success: true, data: post }) },
  }).default;
  const html = await serverPage({ params: Promise.resolve({ slug: post.slug }) });
  const script = nodes(html, node => node.type === 'script')[0];
  assert.equal(JSON.parse(script.props.dangerouslySetInnerHTML.__html).timeRequired, minutes ? `PT${minutes}M` : undefined);
});

test('프로젝트 HTML이 공백이면 실제 Markdown 변환으로 본문을 표시한다', async t => {
  const rendered = await detail(t, 'projects', { content_html: ' \n\t ', content: '## 기존 본문\n\n**강조**' });
  const html = nodes(rendered.tree, node => node.props?.dangerouslySetInnerHTML).map(node => node.props.dangerouslySetInnerHTML.__html).join('');
  assert.equal(html, '<h2>기존 본문</h2>\n<p><strong>강조</strong></p>\n');
});
test('프로젝트 본문이 모두 공백이면 영구 렌더링 상태를 표시하지 않는다', async t => {
  const rendered = await detail(t, 'projects', { content_html: ' \n ', content: ' \t ' });
  assert.doesNotMatch(textContent(rendered.tree), /렌더링하는 중/);
});


for (const kind of ['projects', 'blog']) {
  test(kind + ' 조회수를 확인할 수 없는 경우 집계 응답에도 값이 없으면 조회 항목을 숨긴다', async t => {
    const { tree } = await detail(t, kind, { view_count: null }, { success: true, data: { view_count: null } });
    assert.doesNotMatch(textContent(tree), /조회/);
  });
}

test('프로젝트 주소와 무관하게 개발 상태, 운영 여부와 기간명을 각각 표시한다', async t => {
  const { tree } = await detail(t, 'projects', {
    demo_url: 'https://other.example/', status: 'completed', is_ongoing: false,
    is_operating: 1, period_label: '첫 버전 제작 기간',
    start_date: '2025-08-13', end_date: '2025-09-12',
  });
  const text = textContent(tree);
  assert.match(text, /첫 버전 제작 기간/);
  assert.match(text, /2025년 8월 ~ 2025년 9월/);
  assert.match(text, /운영 중/);
  assert.match(text, /개발 완료/);
});

for (const [start_date, end_date, is_ongoing, expected] of [
  ['2025-06-09', '2025-06-27', false, '2025년 6월 9일~27일'],
  ['2025-05-31T15:00:00Z', '2025-06-01', false, '2025년 6월 1일'],
  ['2025-06-09', '2025-06-27', true, '2025년 6월 ~ 현재'],
]) test('한국 시간 기준 프로젝트 기간을 중복 없이 표시한다 ' + expected, async t => {
  const { tree } = await detail(t, 'projects', { start_date, end_date, is_ongoing });
  const fields = nodes(tree, node => node.type === 'dd').map(textContent);
  assert.ok(fields.includes(expected), fields.join(' / '));
});

test('완료된 프로젝트의 개발 기간과 상태를 구분해 표시한다', async t => {
  const { tree } = await detail(t, 'projects', { status: 'completed', is_ongoing: false, start_date: '2026-01-01' });
  assert.match(textContent(tree), /개발 완료/);
  assert.match(textContent(tree), /개발 기간/);
});

test('과거 진행 상태와 관리자 설정이 충돌하면 완료로 추정하지 않는다', async t => {
  const { tree } = await detail(t, 'projects', { status: 'in_progress', is_ongoing: false });
  assert.doesNotMatch(textContent(tree), /개발 완료|진행 중|상태/);
});

test('진행 여부 필드가 없는 이전 프로젝트의 명시적 상태는 보존한다', async t => {
  const { tree } = await detail(t, 'projects', { status: 'in_progress' });
  assert.match(textContent(tree), /진행 중/);
});

test('보류 상태는 이전 진행 여부 표시가 남아 있어도 보존한다', async t => {
  const { tree } = await detail(t, 'projects', { status: 'on_hold', is_ongoing: 1 });
  assert.match(textContent(tree), /진행 보류/);
  assert.doesNotMatch(textContent(tree), /진행 중/);
});
