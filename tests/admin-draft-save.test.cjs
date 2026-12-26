const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
require('@headlessui/react');
const { createHarness, loadWithMocks, nodes, textContent } = require('./helpers/react-harness.cjs');
const source = file => path.resolve(__dirname, '../src', file);
const toast = Object.assign(() => {}, { success() {}, error() {} });
function setup(t) {
  const harness = createHarness();
  const previous = { window: global.window, document: global.document };
  global.window = { setTimeout: () => 1, clearTimeout() {} };
  global.document = { body: { style: {} }, addEventListener() {}, removeEventListener() {} };
  t.after(() => { harness.cleanup(); Object.assign(global, previous); });
  return { harness, mocks: { react: harness.react, 'next/image': 'img', 'react-hot-toast': toast, '@/contexts/AdminContext': { useAdmin: () => ({ isAuthenticated: true, isLoading: false }) } } };
}
function button(harness, text) { return nodes(harness.tree(), node => node.type === 'button' && textContent(node).trim() === text)[0]; }
function field(harness, placeholder) { return nodes(harness.tree(), node => node.type === 'input' && node.props.placeholder === placeholder)[0]; }

test('새 경험 입력은 자격증을 지원하고 기존 프로젝트만 프로젝트 유형을 유지한다', async t => {
  const { harness, mocks } = setup(t);
  const item = { id: '1', type: 'project', title: '기존 작업' };
  const Page = loadWithMocks(source('app/admin/experiences/page.tsx'), {
    ...mocks, '@/lib/api': { authApi: { get: async () => ({ success: true, data: [item] }) } },
  }).default;
  harness.mount(Page);
  await harness.flush();
  const choices = () => nodes(harness.tree(), node => node.type === 'option').map(n => n.props.value);
  button(harness, '경험 추가').props.onClick();
  await harness.flush();
  assert.deepEqual(choices().sort(), ['certification', 'education', 'volunteer', 'work']);
  button(harness, '취소').props.onClick();
  await harness.flush();
  nodes(harness.tree(), n => n.props?.['aria-label'] === '기존 작업 수정')[0].props.onClick();
  await harness.flush();
  assert.ok(choices().includes('project'));
});

for (const pendingChange of ['same-field', 'other-field', 'none', 'failure']) {
  test(`개인정보 저장은 응답보다 새로운 입력과 변경 상태를 보존한다: ${pendingChange}`, async t => {
    const { harness, mocks } = setup(t);
    let finish;
    let payload;
    const pending = new Promise(resolve => { finish = resolve; });
    const initial = { full_name: '기존 이름', title: '기존 직책' };
    const Page = loadWithMocks(source('app/admin/personal-info/page.tsx'), {
      ...mocks, '@/lib/api': { authApi: { get: async () => ({ success: true, data: initial }), put: async (_url, body) => { payload = body; return pending; } } },
    }).default;
    harness.mount(Page); await harness.flush();
    field(harness, '예: 홍길동').props.onChange({ target: { value: '첫 저장 이름' } }); await harness.flush();
    const save = nodes(harness.tree(), node => node.type === 'form')[0].props.onSubmit({ preventDefault() {} }); await harness.flush();
    assert.equal(payload.full_name, '첫 저장 이름');
    if (pendingChange === 'same-field') field(harness, '예: 홍길동').props.onChange({ target: { value: '새로 입력한 이름' } });
    if (pendingChange === 'other-field') {
      const title = nodes(harness.tree(), node => node.type === 'input' && node.props.value === '기존 직책')[0];
      title.props.onChange({ target: { value: '새로 입력한 직책' } });
    }
    await harness.flush();
    finish(pendingChange === 'failure' ? { success: false, message: '저장 거부' } : { success: true, data: { ...payload, updated_at: '2030-01-01' } });
    await save; await harness.flush();
    assert.equal(field(harness, '예: 홍길동').props.value, pendingChange === 'same-field' ? '새로 입력한 이름' : '첫 저장 이름');
    if (pendingChange === 'other-field') assert.ok(nodes(harness.tree(), node => node.type === 'input' && node.props.value === '새로 입력한 직책').length);
    assert.equal(button(harness, '저장').props.disabled, pendingChange === 'none');
    if (pendingChange === 'none') assert.match(textContent(harness.tree()), /2030/);
  });
}

for (const text of ['', '  \n  ', '남기는 성과\n\n두 번째 성과']) {
  test(`경력 성과는 비어 있어도 명시적인 배열로 저장한다: ${JSON.stringify(text)}`, async t => {
    const { harness, mocks } = setup(t);
    let payload;
    const experience = { id: '1', title: '로컬 경력', company: '로컬 회사', achievements: ['이전 성과'] };
    const Page = loadWithMocks(source('app/admin/experiences/page.tsx'), {
      ...mocks, 'next/navigation': { useRouter: () => ({ push() {} }) },
      '@/lib/api': { authApi: { get: async () => ({ success: true, data: [experience] }), put: async (_url, body) => { payload = JSON.parse(JSON.stringify(body)); return { success: true }; } } },
    }).default;
    harness.mount(Page); await harness.flush();
    nodes(harness.tree(), node => node.props?.['aria-label'] === '로컬 경력 수정')[0].props.onClick(); await harness.flush();
    nodes(harness.tree(), node => node.props?.id === 'exp-achievements')[0].props.onChange({ target: { name: 'achievements', value: text } }); await harness.flush();
    const form = nodes(harness.tree(), node => node.type === 'form')[0];
    form.props.onSubmit({ preventDefault() {} }); await harness.flush();
    assert.deepEqual(payload.achievements, text.trim() ? ['남기는 성과', '두 번째 성과'] : []);
  });
}

test('기존 타임라인의 제목만 수정하면 기관명은 유지하고 성과에는 손대지 않는다', async t => {
  const { harness, mocks } = setup(t);
  const experience = {
    id: 1, type: 'work', title: '로컬 경력', company_or_institution: '기존 기관',
    achievements: ['첫째\n둘째', ' 공백 '],
  };
  let payload;
  const Page = loadWithMocks(source('app/admin/experiences/page.tsx'), {
    ...mocks,
    '@/lib/api': { authApi: {
      get: async () => ({ success: true, data: [experience] }),
      put: async (_url, body) => { payload = body; return { success: true }; },
    } },
  }).default;

  harness.mount(Page);
  await harness.flush();
  assert.match(textContent(harness.tree()), /기존 기관/);
  nodes(harness.tree(), node => node.props?.['aria-label'] === '로컬 경력 수정')[0].props.onClick();
  await harness.flush();
  assert.equal(nodes(harness.tree(), node => node.props?.id === 'exp-company')[0].props.value, '기존 기관');
  nodes(harness.tree(), node => node.props?.id === 'exp-title')[0].props.onChange({ target: { name: 'title', value: '새 제목' } });
  await harness.flush();
  nodes(harness.tree(), node => node.type === 'form')[0].props.onSubmit({ preventDefault() {} });
  await harness.flush();
  assert.equal(payload.title, '새 제목');
  assert.equal(Object.hasOwn(payload, 'company'), false);
  assert.equal(Object.hasOwn(payload, 'achievements'), false);
});

test('개인정보의 변경 취소는 재요청 없이 마지막으로 저장한 입력을 복원한다', async t => {
  const { harness, mocks } = setup(t);
  const initial = { full_name: '수정 전', title: '직무' };
  let loads = 0;
  const Page = loadWithMocks(source('app/admin/personal-info/page.tsx'), {
    ...mocks, '@/lib/api': { authApi: {
      get: async () => { loads++; return { success: true, data: initial }; },
      put: async (_path, body) => ({ success: true, data: body }),
    } },
  }).default;
  harness.mount(Page);
  await harness.flush();
  const change = async name => {
    field(harness, '예: 홍길동').props.onChange({ target: { value: name } });
    await harness.flush();
  };
  await change('수정 중');
  await change('수정 전');
  assert.equal(button(harness, '저장').props.disabled, true);
  await change('저장한 이름');
  nodes(harness.tree(), node => node.type === 'form')[0].props.onSubmit({ preventDefault() {} });
  await harness.flush();
  await change('미저장 이름');
  button(harness, '변경 취소').props.onClick();
  await harness.flush();
  assert.equal(loads, 1);
  assert.equal(field(harness, '예: 홍길동').props.value, '저장한 이름');
  assert.equal(button(harness, '저장').props.disabled, true);
});


test('관리자가 진행 중으로 선택하면 종료일을 함께 저장하지 않고 선택을 풀면 입력했던 날짜가 복구된다', async t => {
  const { harness, mocks } = setup(t);
  const experience = { id: 1, type: 'work', title: '개발', start_date: '2025-05-01', end_date: '2026-06-01', is_current: 0 };
  let payload;
  const Page = loadWithMocks(source('app/admin/experiences/page.tsx'), {
    ...mocks, '@/lib/api': { authApi: {
      get: async () => ({ success: true, data: [experience] }),
      put: async (_url, body) => { payload = body; return { success: true }; },
    } },
  }).default;
  harness.mount(Page);
  await harness.flush();
  nodes(harness.tree(), n => n.props?.['aria-label'] === '개발 수정')[0].props.onClick();
  await harness.flush();
  const props = name => nodes(harness.tree(), n => n.props?.name === name)[0].props;
  const toggle = async checked => {
    props('is_current').onChange({ target: { checked } });
    await harness.flush();
  };
  assert.equal(props('is_current').checked, false);
  await toggle(true);
  assert.equal(props('end_date').disabled, true);
  assert.equal(props('end_date').value, '');
  await toggle(false);
  assert.equal(props('end_date').value, '2026-06-01');
  await toggle(true);
  nodes(harness.tree(), n => n.type === 'form')[0].props.onSubmit({ preventDefault() {} });
  await harness.flush();
  assert.equal(payload.is_current, true);
  assert.equal(payload.end_date, null);
});
