const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { createHarness, loadWithMocks, nodes, textContent } = require('./helpers/react-harness.cjs');

for (const [file, content] of [
  ['blog/components/BlogPostForm.tsx', 'projectName 프로젝트 본문'],
  ['projects/components/ProjectAdminForm.tsx', 'Fixture title 본문'],
]) {
  test(`${file}: combined AI generation makes one request and retains manual fields on failure`, async t => {
    const harness = createHarness();
    t.after(harness.cleanup);
    const requests = [];
    const separateRequests = [];
    const errors = [];
    let response = { success: true, data: { summary: 'Local fallback summary', keywordsString: 'one, two' } };
    const toast = { error: error => errors.push(error) };
    const authApi = { generateSummary: async (...args) => { requests.push(args); return response; } };
    const Form = loadWithMocks(path.resolve(__dirname, '../src/app/admin', file), {
      react: harness.react, 'next/dynamic': () => 'block-editor', 'react-hot-toast': toast,
      '@/components/ProjectCoverImage': 'cover-image', '@/lib/api': { authApi },
    }).default;
    let formData = {
      title: 'Fixture title', content: 'legacy body', content_text: '__projectName__ 본문',
      excerpt: 'Manual excerpt', meta_description: 'Manual description', meta_keywords: 'Manual keywords',
    };
    harness.mount(Form, {
      formData, setFormData: update => { formData = update(formData); },
      availableTags: [], selectedTags: [{ id: '1', name: 'Selected.lib' }], tagSearchQuery: '',
      onGenerateSummary: async (value, tags) => { separateRequests.push(['summary', value, tags]); return 'Separate summary'; },
      onGenerateKeywords: async (value, tags) => { separateRequests.push(['keywords', value, tags]); return 'Separate keywords'; },
    });
    const tree = await harness.flush();
    const button = label => nodes(tree, node => node.type === 'button' && textContent(node).includes(label))[0];
    const combined = button('AI 요약 & 키워드 생성');
    assert.ok(combined);

    await combined.props.onClick();
    assert.deepEqual(requests, [[content, true, ['Selected.lib']]]);
    assert.deepEqual(separateRequests, []);
    assert.deepEqual([formData.excerpt, formData.meta_description, formData.meta_keywords],
      ['Local fallback summary', 'Manual description', 'one, two']);

    response = { success: true, data: { summary: 'Summary only', keywordsString: '' } };
    await combined.props.onClick();
    assert.equal(formData.excerpt, 'Summary only');
    assert.equal(formData.meta_description, 'Manual description');
    assert.equal(formData.meta_keywords, 'one, two');
    const beforeError = formData;
    response = { success: false, message: 'Provider unavailable' };
    await combined.props.onClick();
    assert.equal(formData, beforeError);
    assert.deepEqual(errors, ['Provider unavailable']);
    assert.deepEqual(requests, Array(3).fill([content, true, ['Selected.lib']]));

    const separate = nodes(tree, node => node.type === 'button' && !textContent(node).includes('&'));
    await separate.find(node => textContent(node).includes('AI 요약')).props.onClick();
    await separate.find(node => textContent(node).includes('AI 키워드')).props.onClick();
    assert.equal(formData.meta_description, 'Manual description');
    nodes(tree, node => node.type === 'textarea' && node.props.id?.endsWith('-summary'))[0].props.onChange({ target: { value: '새 요약' } });
    assert.equal(formData.meta_description, 'Manual description');
    assert.deepEqual(separateRequests, [['summary', '__projectName__ 본문', ['Selected.lib']], ['keywords', '__projectName__ 본문', ['Selected.lib']]]);
  });
}

for (const [file, method, args, content] of [
  ['blog/components/blogPostFormUtils.ts', 'generateBlogAIKeywords', ['__projectName__ 본문'], 'projectName 프로젝트 본문'],
  ['projects/components/projectFormUtils.ts', 'generateProjectAIKeywords', ['Fixture title', '__projectName__ 본문'], 'Fixture title 본문'],
]) {
  test(`${method} uses the keyword-only API and keeps the backend's default keyword limit`, async () => {
    const calls = [];
    const errors = [];
    let response = { success: true, data: { keywordsString: 'one, two' } };
    const authApi = {
      generateSummary: async (...values) => { calls.push(['summary', ...values]); return response; },
      generateKeywords: async (...values) => { calls.push(['keywords', ...values]); return response; },
    };
    const utilities = loadWithMocks(path.resolve(__dirname, '../src/app/admin', file), {
      'react-hot-toast': { error: message => errors.push(message) }, '@/lib/api': { authApi },
    });

    assert.equal(await utilities[method](...args, ['Selected.lib']), 'one, two');
    assert.deepEqual(calls, [['keywords', content, undefined, ['Selected.lib']]]);
    response = { success: true, data: { keywordsString: '' } };
    assert.equal(await utilities[method](...args, ['Selected.lib']), '');
    response = { success: false, message: 'Provider unavailable' };
    assert.equal(await utilities[method](...args, ['Selected.lib']), '');
    assert.deepEqual(errors, ['Provider unavailable']);
    assert.deepEqual(calls, Array(3).fill(['keywords', content, undefined, ['Selected.lib']]));
    assert.equal(await utilities[method](...args.slice(0, -1), '   '), '');
    assert.equal(calls.length, 3, 'blank content does not trigger a request');
  });
}

test('관리자 작성 도구는 실제 설정을 표시하고 수동 요약은 자동 생성 길이를 넘어도 경고하지 않는다', async t => {
  const harness = createHarness();
  t.after(harness.cleanup);
  const routes = [];
  const Hint = loadWithMocks(path.resolve(__dirname, '../src/app/admin/components/SummaryLengthHint.tsx'), {
    react: harness.react, '@/lib/api': { authApi: { get: async route => {
      routes.push(route);
      return { success: true, data: { summaryLength: 211, providerConfigured: false } };
    } } },
  }).default;
  harness.mount(Hint, { length: 320 });
  const tree = await harness.flush();
  assert.deepEqual(routes, ['/admin/ai/options']);
  assert.match(textContent(tree), /320자/);
  assert.match(textContent(tree), /로컬.*211자/);
  assert.doesNotMatch(textContent(tree), /160|초과/);
});

test('인증 API가 선택한 태그를 단일 요약과 키워드 엔드포인트에 전달한다', async t => {
  const { authApi } = require('../src/lib/auth-api-client');
  const calls = [];
  t.mock.method(authApi, 'post', async (url, body) => { calls.push([url, body]); return { success: true }; });
  await authApi.generateSummary('테스트', false, ['Selected.lib']);
  await authApi.generateKeywords('테스트', undefined, ['Selected.lib']);
  assert.deepEqual(calls, [
    ['/admin/ai/summarize', { content: '테스트', includeKeywords: false, techTags: ['Selected.lib'] }],
    ['/admin/ai/keywords', { content: '테스트', maxKeywords: undefined, techTags: ['Selected.lib'] }],
  ]);
});
