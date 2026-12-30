const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { Dialog, DialogTitle } = require('@headlessui/react');
const { createHarness, loadWithMocks, nodes, textContent } = require('./helpers/react-harness.cjs');

const source = file => path.resolve(__dirname, '../src/app', file);
const button = (tree, label) => nodes(tree, node => node.type === 'button' && textContent(node) === label)[0];
const skillApiFor = (items) => ({
  getSkills: async () => ({ success: true, data: items }),
  getCategories: async () => ({ success: true, data: [] }),
});

function setup(t, api) {
  const harness = createHarness();
  const previous = { document: global.document, window: global.window };
  global.document = { body: { style: {} }, addEventListener() {}, removeEventListener() {} };
  global.window = { location: { hash: '' }, addEventListener() {}, removeEventListener() {}, setTimeout: () => 1, clearTimeout() {} };
  t.after(() => { harness.cleanup(); Object.assign(global, previous); });
  return {
    harness,
    mocks: {
      react: harness.react,
      'next/image': 'img',
      'react-hot-toast': { success() {}, error() {} },
      '@/lib/api': api,
      '@/contexts/AdminContext': { useAdmin: () => ({ isAuthenticated: true }) },
    },
  };
}

for (const [page, label] of [['experiences', '경험 추가'], ['interests', '관심사 추가']]) {
  test(`${label} 모달은 저장과 목록 새로고침 동안 닫기와 중복 저장을 막는다`, async t => {
    let requests = 0;
    let finishSave, finishRefresh;
    const saving = new Promise(resolve => { finishSave = resolve; });
    const refreshing = new Promise(resolve => { finishRefresh = resolve; });
    const { harness, mocks } = setup(t, { authApi: {
      get: async () => requests ? refreshing : { success: true, data: [] },
      post: async () => { requests++; return saving; },
    } });
    harness.mount(loadWithMocks(source(`admin/${page}/page.tsx`), mocks).default);
    await harness.flush();
    button(harness.tree(), label).props.onClick();
    await harness.flush();

    const dialog = () => nodes(harness.tree(), node => node.type === Dialog && node.props.open)[0];
    assert.ok(dialog(), '추가 폼은 열린 Dialog 안에 있어야 한다');
    assert.equal(textContent(nodes(dialog(), node => node.type === DialogTitle)[0]), label);
    const input = nodes(dialog(), node => node.type === 'input' && node.props.name === 'title')[0];
    assert.equal(dialog().props.initialFocus, input.props.ref);
    input.props.onChange({ target: { name: 'title', value: '테스트 항목' } });
    await harness.flush();
    const form = nodes(dialog(), node => node.type === 'form')[0];
    const submit = () => form.props.onSubmit({ preventDefault() {} });
    submit();
    submit();
    await harness.flush();
    let escapePrevented = false;
    dialog().props.onKeyDown({ key: 'Escape', preventDefault() { escapePrevented = true; } });
    assert.ok(escapePrevented, '저장 중 Escape가 모달 안의 포커스를 해제하지 않아야 한다');
    dialog().props.onClose(false);
    assert.equal(button(dialog(), '취소').props.disabled, true);
    await harness.flush();
    assert.equal(requests, 1);
    finishSave({ success: true });
    await harness.flush();
    assert.ok(dialog());
    assert.ok(button(harness.tree(), label), '목록을 새로고침하는 동안 모달을 연 버튼을 유지해야 한다');
    dialog().props.onClose(false);
    await harness.flush();
    assert.ok(dialog());
    finishRefresh({ success: true, data: [] });
    await harness.flush();
    assert.equal(dialog(), undefined);
  });
}

test('카테고리명 입력은 IME 조합 확정 Enter를 저장 요청으로 처리하지 않는다', async t => {
  const requests = [];
  let finish;
  const saving = new Promise(resolve => { finish = resolve; });
  const { harness, mocks } = setup(t, {
    skillApi: skillApiFor([]),
    authApi: { createCategory: name => { requests.push(name); return saving; } },
  });
  harness.mount(loadWithMocks(source('admin/skills/page.tsx'), mocks).default);
  await harness.flush();
  button(harness.tree(), '카테고리 관리').props.onClick();
  await harness.flush();
  const input = nodes(harness.tree(), node => node.props?.placeholder === '새 카테고리명')[0];
  const target = { value: '카테고리' };
  const key = nativeEvent => input.props.onKeyDown({ key: 'Enter', nativeEvent, currentTarget: target, preventDefault() {} });
  key({ isComposing: true });
  key({ isComposing: false, keyCode: 229 });
  assert.deepEqual(requests, []);
  key({ isComposing: false });
  key({ isComposing: false });
  await harness.flush();
  assert.deepEqual(requests, ['카테고리']);
  const dialog = () => nodes(harness.tree(), node => node.type === Dialog && node.props.open)[0];
  assert.equal(dialog().props.initialFocus, input.props.ref);
  let escapePrevented = false;
  dialog().props.onKeyDown({ key: 'Escape', preventDefault() { escapePrevented = true; } });
  assert.ok(escapePrevented);
  dialog().props.onClose(false);
  await harness.flush();
  assert.ok(dialog());
  finish({ success: true });
  await harness.flush();
  dialog().props.onClose(false);
  await harness.flush();
  assert.equal(dialog(), undefined);
});

test('설정 탭은 방향키와 Home, End로 선택하고 연결된 패널을 표시한다', async t => {
  const { harness, mocks } = setup(t, { authApi: { get: async () => ({ success: true, data: {} }) } });
  harness.mount(loadWithMocks(source('admin/settings/page.tsx'), mocks).default);
  await harness.flush();
  const list = () => nodes(harness.tree(), node => node.props?.role === 'tablist')[0];
  const tabs = () => nodes(list(), node => node.props?.role === 'tab');
  const selected = () => tabs().find(tab => tab.props['aria-selected']);
  const visible = () => nodes(harness.tree(), node => node.props?.role === 'tabpanel' && !node.props.hidden);
  const focused = [];
  assert.equal(tabs().length, 8);
  tabs().forEach(tab => tab.props.ref({ focus: () => focused.push(tab.props.id) }));
  const check = name => {
    const active = selected();
    assert.equal(textContent(active), name);
    assert.deepEqual(tabs().filter(tab => tab.props.tabIndex === 0), [active]);
    assert.deepEqual(visible().map(panel => panel.props.id), [active.props['aria-controls']]);
    assert.equal(visible()[0].props['aria-labelledby'], active.props.id);
  };
  check('사이트 기본');
  for (const [key, expected] of [['ArrowRight', 'SEO 및 메타'], ['End', '기타'], ['ArrowRight', '사이트 기본'], ['ArrowLeft', '기타'], ['Home', '사이트 기본']]) {
    let prevented = false;
    selected().props.onKeyDown({ key, preventDefault() { prevented = true; } });
    await harness.flush();
    assert.ok(prevented);
    check(expected);
    assert.equal(focused.at(-1), selected().props.id);
  }
});

for (const [section, title] of [['blog', '블로그 포스트 수정'], ['projects', '프로젝트 수정'], ['users', '사용자 편집']]) {
  test(`관리자 ${section} 수정 경로의 헤더가 정확한 제목과 상위 목록으로 돌아가는 링크를 표시한다`, async t => {
    const { harness, mocks } = setup(t);
    const Link = () => null;
    const { default: Header } = loadWithMocks(source('admin/components/AdminHeader.tsx'), {
      ...mocks,
      'next/link': Link,
      'next/navigation': { useRouter: () => ({ push() {} }), usePathname: () => `/admin/${section}/edit` },
    });
    harness.mount(Header);
    await harness.flush();
    assert.ok(nodes(harness.tree(), node => node.props?.href === `/admin/${section}`).length);
    assert.match(textContent(harness.tree()), new RegExp(title));
    assert.equal(nodes(harness.tree(), node => node.type === 'h1').length, 0, '편집 폼이 h1을 제공한다');
  });
}

test('관리자 건너뛰기 링크는 헤더 앞에 있고 키보드 포커스가 가능한 main을 가리킨다', async t => {
  const { harness, mocks } = setup(t);
  const Header = () => null;
  const { default: Shell } = loadWithMocks(source('admin/components/AdminShell.tsx'), {
    ...mocks,
    './AdminHeader': Header,
    './AdminSidebar': () => null,
    '@/components/AuthGuard': () => null,
    '@/contexts/AdminContext': { AdminProvider: () => null },
  });
  harness.mount(Shell);
  await harness.flush();
  const landmarks = nodes(harness.tree(), node => ['a', Header, 'main'].includes(node.type));
  const [skip, header, main] = landmarks;
  assert.equal(skip.type, 'a');
  assert.equal(header.type, Header);
  assert.equal(main.type, 'main');
  assert.equal(skip.props.href, `#${main.props.id}`);
  assert.equal(main.props.tabIndex, -1);
});


for (const kind of ['blog', 'projects', 'skills']) {
  for (const count of [undefined, 0]) test(kind + ' 관리자 화면의 수치를 구별한다 ' + (count ?? '미등록'), async t => {
    const item = { view_count: count, proficiency_level: count, id: '1', title: '제목', name: '기술', description: '', slug: 'local', content: '', tags: [], created_at: '2026-01-01', updated_at: '2026-01-02' };
    const { harness, mocks } = setup(t, {
      skillApi: skillApiFor([item]),
      authApi: { get: async () => ({ success: true, data: [item] }) },
    });
    Object.assign(global.window, { addEventListener() {}, removeEventListener() {} });
    const page = loadWithMocks(source('admin/' + kind + '/page.tsx'), {
      ...mocks, 'next/navigation': { useRouter: () => ({}) }, 'next/link': 'a', 'next/image': 'img',
      '@/components/ProjectCoverImage': () => null,
    }).default;
    harness.mount(page);
    await harness.flush();
    const text = textContent(harness.tree());
    assert.match(text, /제목|기술/);
    const missing = kind === 'skills' ? /미등록/ : /미확인/;
    const zero = kind === 'skills' ? /숙련도0%/ : /조회(?:수:)? 0/;
    assert.match(text, count === 0 ? zero : missing);
    assert.doesNotMatch(text, count === 0 ? missing : zero);
  });
}
