const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { createHarness, loadWithMocks, nodes, textContent } = require('./helpers/react-harness.cjs');

async function mountPage(t, api, role, permissions) {
  const provider = createHarness();
  const harness = createHarness();
  const context = loadWithMocks(path.resolve(__dirname, '../src/contexts/AdminContext.tsx'), {
    react: { ...provider.react, useContext: () => provider.tree().props.value },
    '@/lib/api': { authApi: {
      getToken: () => 'fixture',
      getSessionVersion: () => 1,
      get: async () => ({ success: true, data: { user: { role }, permissions } }),
    } },
  });
  provider.mount(context.AdminProvider);
  await provider.flush();
  const page = loadWithMocks(path.resolve(__dirname, '../src/app/admin/contributions/page.tsx'), {
    react: harness.react,
    '@/contexts/AdminContext': context,
    '@/lib/api': { authApi: api },
    'react-hot-toast': { success() {}, error: assert.fail },
  }).default;
  t.after(() => { harness.cleanup(); provider.cleanup(); });
  harness.mount(page);
  await harness.flush();
  return harness;
}

test('관리자에서 두 번째 기여를 등록하고 상태를 수정한 뒤 확인을 거쳐 삭제한다', async t => {
  const endpoint = '/admin/contributions';
  const first = { id: 1, repository: 'example/core', title: '첫 번째 기여', description: '첫 번째 설명', pr_url: 'https://example.org/pull/1', status: 'open' };
  const second = { repository: 'example/tools', title: '두 번째 기여', description: '두 번째 설명', pr_url: 'https://example.org/pull/2', status: 'open' };
  let rows = [first];
  const api = {
    async get(url) {
      assert.equal(url, endpoint);
      return { success: true, data: [...rows] };
    },
    async post(url, data) {
      assert.equal(url, endpoint);
      assert.deepEqual(data, second);
      rows = [{ ...data, id: 2 }, ...rows];
      return { success: true, data: rows[0] };
    },
    async put(url, data) {
      assert.equal(url, endpoint + '/2');
      assert.deepEqual(data, { ...second, status: 'merged' });
      rows = [{ ...data, id: 2 }, first];
      return { success: true, data: rows[0] };
    },
    async delete(url) {
      assert.equal(url, endpoint + '/2');
      rows = [first];
      return { success: true };
    },
  };
  const nativeFormData = global.FormData;
  global.FormData = class extends nativeFormData {
    constructor(fields) {
      super();
      for (const [name, value] of Object.entries(fields)) this.append(name, value);
    }
  };
  t.after(() => { global.FormData = nativeFormData; });
  const harness = await mountPage(t, api, 'super_admin', []);
  const find = predicate => {
    const matches = nodes(harness.tree(), predicate);
    assert.equal(matches.length, 1);
    return matches[0];
  };
  const click = async predicate => {
    find(predicate).props.onClick();
    await harness.flush();
  };
  const form = () => find(n => n.type === 'form');
  const submit = async values => {
    const fields = nodes(form(), n => n.props?.name);
    const fieldsWithValues = Object.fromEntries(fields.map(n => [
      n.props.name, values[n.props.name] ?? n.props.defaultValue,
    ]));
    await form().props.onSubmit({ preventDefault() {}, currentTarget: fieldsWithValues });
    await harness.flush();
  };

  await click(n => n.props?.onClick && textContent(n) === '기여 추가');
  await submit(second);
  assert.deepEqual(nodes(harness.tree(), n => n.type === 'h2').map(textContent), [second.title, first.title]);

  await click(n => n.props?.['aria-label'] === '두 번째 기여 수정');
  await submit({ status: 'merged' });
  assert.equal(rows[0].status, 'merged');
  await click(n => n.props?.['aria-label'] === '두 번째 기여 삭제');
  const confirmation = find(n => n.props?.isOpen === true && n.props.onConfirm);
  assert.match(confirmation.props.message, /두 번째 기여/);
  assert.equal(rows.length, 2);
  await confirmation.props.onConfirm();
  confirmation.props.onClose();
  await harness.flush();
  assert.deepEqual(nodes(harness.tree(), n => n.type === 'h2').map(textContent), [first.title]);
});

test('설정을 저장하면 상태 배지와 링크를 바꾸고 다시 열 때도 선택 순서를 유지한다', async t => {
  const data = [4, 3, 2, 1].map(id => ({
    id, title: '작업 ' + id, repository: 'example/core', status: 'open', description: '설명',
    pr_url: 'https://github.com/example/core/pull/' + id,
  }));
  const showcase = { featured_ids: [1, 3], project_name: 'Project', pulls_url: 'https://github.com/example/core/pulls?q=is:pr+author:user' };
  const api = { get: async () => ({ success: true, data, showcase }) };
  const harness = await mountPage(t, api, 'super_admin', []);
  const order = () => nodes(harness.tree(), n => n.type === 'li').map(n => textContent(n).match(/홈 (\d)순위/)?.[1] ?? '');
  const open = async () => {
    nodes(harness.tree(), n => n.props?.onClick && textContent(n) === '홈 표시 설정')[0].props.onClick();
    await harness.flush();
    return nodes(harness.tree(), n => n.props?.onSaved)[0];
  };
  assert.deepEqual(order(), ['', '2', '', '1']);
  assert.match(textContent(harness.tree()), /Project 전체 PR 보기/);
  const saved = { featured_ids: [3, 4, 1], pulls_url: '', project_name: '' };
  (await open()).props.onSaved(saved);
  await harness.flush();
  assert.deepEqual(order(), ['2', '1', '', '3']);
  assert.doesNotMatch(textContent(harness.tree()), /전체 PR 보기/);
  assert.deepEqual((await open()).props.showcase, saved);
});

for (const [actions, expected] of [
  [['read'], []],
  [['read', 'create', 'delete'], ['기여 추가', '삭제']],
  [['read', 'update'], ['홈 표시 설정', '수정']],
]) {
  test(`기여 권한 ${actions.join(', ')}을 가진 편집자에게 허용된 작업만 표시한다`, async t => {
    const permissions = actions.map(action => ({ name: `contributions.${action}`, resource: 'contributions', action }));
    const item = { id: 3, repository: 'example/core', title: '조회할 기여', description: '설명', pr_url: 'https://example.org/pull/3', status: 'open' };
    const api = { get: async () => ({ success: true, data: [item] }) };
    const harness = await mountPage(t, api, 'editor', permissions);
    assert.match(textContent(harness.tree()), /조회할 기여/);
    assert.deepEqual(nodes(harness.tree(), n => n.props?.onClick).map(textContent), expected);
  });
}
