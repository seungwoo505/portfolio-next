const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { createHarness, loadWithMocks, nodes, textContent } = require('./helpers/react-harness.cjs');

const items = [4, 3, 2, 1].map(id => ({
  id, title: '작업 ' + id, repository: 'example/core', description: '수정 내용',
  status: 'open', pr_url: 'https://github.com/example/core/pull/' + id,
}));
const url = 'https://github.com/example/core/pulls?q=is%3Apr+author%3Atester';

async function mount(t, showcase = null, save = async data => ({ success: true, data })) {
  const harness = createHarness();
  const calls = [], saved = [];
  const Dialog = loadWithMocks(path.resolve(__dirname, '../src/app/admin/contributions/ShowcaseDialog.tsx'), {
    react: harness.react,
    '@/lib/api': { authApi: { put: (endpoint, data) => {
      assert.equal(endpoint, '/admin/contributions/showcase');
      calls.push(data);
      return save(data);
    } } },
  }).default;
  harness.mount(Dialog, { items, showcase, onClose() {}, onSaved: data => saved.push(data) });
  await harness.flush();
  t.after(() => harness.cleanup());
  const inputs = () => nodes(harness.tree(), node => node.type === 'select' || node.type === 'input');
  return {
    calls, saved, tree: harness.tree, flush: harness.flush,
    selections: () => inputs().filter(n => n.type === 'select' && n.props.name !== 'limit').map(n => Number(n.props.value)),
    async change(name, value) {
      const input = inputs().find(node => node.props.name === name);
      assert.ok(input, name);
      input.props.onChange({ target: { value }, currentTarget: { value } });
      await harness.flush();
    },
    submit: () => nodes(harness.tree(), n => n.type === 'form')[0].props.onSubmit({ preventDefault() {} }),
  };
}

test('처음에는 최근 세 건을 선택하고 순서를 바꾸거나 다른 PR로 교체한 다음 링크와 함께 저장한다', async t => {
  const dialog = await mount(t);
  assert.deepEqual(dialog.selections(), [4, 3, 2]);
  const first = nodes(dialog.tree(), n => n.props?.name === 'featured_1')[0];
  assert.deepEqual(nodes(first, n => n.type === 'option' && n.props.value).map(textContent),
    items.map(item => `#${item.id} · ${item.title} · ${item.repository}`));
  await dialog.change('featured_1', '2');
  assert.deepEqual(dialog.selections(), [2, 3, 4]);
  await dialog.change('featured_2', '1');
  await dialog.change('featured_3', '');
  await dialog.change('pulls_url', ' ' + url + ' ');
  await dialog.change('project_name', ' Project ');
  assert.match(textContent(dialog.tree()), /Project 전체 PR 보기/);
  assert.match(textContent(dialog.tree()), /example\/core · @tester/);
  await dialog.submit();
  await dialog.flush();
  assert.deepEqual(dialog.calls, [{ limit: 3, featured_ids: [2, 1], project_name: 'Project', pulls_url: url }]);
  assert.deepEqual(dialog.saved, dialog.calls);
});

test('작성자와 저장소는 주소에서 읽고, 표시명만으로 링크를 만들지 않는다', () => {
  const { pullRequestTarget, pullRequestLink } = require('@/lib/contribution-showcase');
  assert.deepEqual(pullRequestTarget('https://github.com/team/another-repo/pulls?q=author:another-user%20is:pr'), {
    repository: 'team/another-repo', author: 'another-user',
  });
  assert.equal(pullRequestLink({ pulls_url: '', project_name: 'Project' }), undefined);
  assert.equal(pullRequestTarget(url + '+is%3Aopen'), undefined);
  assert.equal(pullRequestTarget(url + '&q=is%3Apr'), undefined);
});

test('링크만 남긴 설정을 유지하고 잘못된 주소나 저장 실패 시 선택과 입력을 보존한다', async t => {
  const original = { featured_ids: [], project_name: '', pulls_url: url };
  const dialog = await mount(t, original, async () => ({ success: false, message: '기여를 다시 선택해 주세요.' }));
  assert.deepEqual(dialog.selections(), [0, 0, 0]);
  await dialog.change('pulls_url', 'https://github.com/example/core/commits?author=tester');
  await dialog.submit();
  await dialog.flush();
  assert.equal(dialog.calls.length, 0);
  assert.ok(nodes(dialog.tree(), n => n.props?.role === 'alert').length);
  await dialog.change('pulls_url', url);
  await dialog.change('featured_1', '1');
  await dialog.submit();
  await dialog.flush();
  assert.deepEqual(dialog.calls, [{ ...original, limit: 3, featured_ids: [1] }]);
  assert.deepEqual(dialog.saved, []);
  assert.deepEqual(dialog.selections(), [1, 0, 0]);
  assert.match(textContent(dialog.tree()), /기여를 다시 선택/);
});

test('전체 링크와 대표 목록을 비울 수 있고 연속 저장은 한 번만 요청한다', async t => {
  let release;
  const pending = new Promise(resolve => { release = resolve; });
  const dialog = await mount(t, { featured_ids: [3], project_name: 'Core', pulls_url: url }, async data => {
    await pending;
    return { success: true, data };
  });
  await dialog.change('featured_1', '');
  await dialog.change('pulls_url', '');
  const saving = [dialog.submit(), dialog.submit()];
  await dialog.flush();
  assert.deepEqual(dialog.calls, [{ limit: 3, featured_ids: [], project_name: '', pulls_url: '' }]);
  release();
  await Promise.all(saving);
  await dialog.flush();
  assert.deepEqual(dialog.saved, dialog.calls);
});
