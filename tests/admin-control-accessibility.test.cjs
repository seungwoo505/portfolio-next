const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { createHarness, loadWithMocks, nodes, textContent } = require('./helpers/react-harness.cjs');

const source = name => path.resolve(__dirname, '../src/app/admin', name);
const ignore = () => {};

test('공통 편집 도구는 제목과 공개 범위를 표시하고 저장 중에는 중복 제출과 취소를 막는다', () => {
  const Toolbar = loadWithMocks(source('components/EditorToolbar.tsx'), { 'next/link': 'a' }).default;
  for (const pending of [false, true]) {
    for (const published of [false, true]) {
      const tree = Toolbar({ title: '검증 문서', listHref: '/admin/blog', published, pending });
      const save = nodes(tree, node => node.type === 'button' && node.props.type === 'submit')[0];
      const cancel = nodes(tree, node => node.type === 'a')[0];
      assert.equal(textContent(nodes(tree, node => node.type === 'h1')[0]), '검증 문서');
      assert.equal(textContent(save), pending ? '저장 중...' : published ? '공개로 저장' : '비공개로 저장');
      assert.equal(save.props.disabled, pending);
      assert.equal(save.props['aria-keyshortcuts'], 'Meta+Enter Control+Enter');
      assert.equal(cancel.props.href, '/admin/blog');
      assert.equal(cancel.props['aria-disabled'], pending);
      let prevented = false;
      cancel.props.onClick({ preventDefault: () => { prevented = true; } });
      assert.equal(prevented, pending);
    }
  }
});

for (const [kind, file] of [
  ['blog', 'blog/components/BlogPostForm.tsx'],
  ['project', 'projects/components/ProjectAdminForm.tsx'],
]) {
  test(`${kind} editor preserves native Enter activation and validates shortcut submissions`, async t => {
    const OriginalInput = global.HTMLInputElement;
    const OriginalButton = global.HTMLButtonElement;
    const OriginalSelect = global.HTMLSelectElement;
    global.HTMLInputElement = class {};
    global.HTMLButtonElement = class {};
    global.HTMLSelectElement = class {};
    t.after(() => Object.assign(global, {
      HTMLInputElement: OriginalInput,
      HTMLButtonElement: OriginalButton,
      HTMLSelectElement: OriginalSelect,
    }));

    const harness = createHarness();
    t.after(harness.cleanup);
    const Form = loadWithMocks(source(file), { react: harness.react, 'next/dynamic': () => 'block-editor' }).default;
    const saves = [];
    harness.mount(Form, {
      formData: { title: '', content: 'Fixture body', excerpt: '', is_published: false, status: 'in_progress' },
      availableTags: [], selectedTags: [], tagSearchQuery: '',
      onSubmit: (...args) => saves.push(args),
    });
    const tree = await harness.flush();
    let requests = 0;
    const form = { requestSubmit: () => requests++, contains: () => true };
    const send = (target, options = {}, handleAtTarget = ignore) => {
      let propagationStopped = false;
      const event = {
        key: 'Enter', target, currentTarget: form,
        nativeEvent: {}, defaultPrevented: false,
        preventDefault() { this.defaultPrevented = true; },
        stopPropagation() { propagationStopped = true; },
        ...options,
      };
      tree.props.onKeyDownCapture?.(event);
      if (!propagationStopped) {
        handleAtTarget(event);
        tree.props.onKeyDown?.(event);
      }
      return event.defaultPrevented;
    };
    const input = type => Object.assign(new HTMLInputElement(), { type, form });

    assert.equal(send(new HTMLButtonElement()), false, 'native buttons can activate');
    assert.equal(send(new HTMLSelectElement()), false, 'native selects keep Enter behavior');
    assert.equal(send(input('file')), false, 'file chooser can open');
    assert.equal(send(input('date')), false, 'date controls keep Enter behavior');
    assert.equal(send(input('text')), true, 'plain text Enter does not implicitly save');
    assert.equal(send(input('text'), { ctrlKey: true, nativeEvent: { isComposing: true } }), false);
    assert.equal(send(input('text'), { metaKey: true, nativeEvent: { keyCode: 229 } }), false);
    assert.equal(send(input('text'), { ctrlKey: true }), true);
    assert.equal(send({}, { ctrlKey: true }, event => event.preventDefault()), true);
    assert.equal(requests, 2, 'embedded editor shortcuts are captured and use native form submission');
    assert.equal(saves.length, 0, 'shortcut does not bypass the browser submit event');
    tree.props.onSubmit({ preventDefault: ignore });
    assert.deepEqual(saves, [kind === 'blog' ? [false] : []]);

    const title = nodes(tree, node => node.type === 'input' && node.props.value === '')[0];
    assert.equal(title.props.required, true);
    assert.ok(nodes(tree, node => node.type === 'label' && node.props.htmlFor === title.props.id && title.props.id).length);
    if (kind === 'project') {
      const dates = nodes(tree, node => node.type === 'input' && node.props.type === 'date');
      assert.deepEqual(dates.map(date => date.props.required), [true, false]);
    }
  });
}

test('an admin message is a native button that reflects the selected message', async t => {
  const harness = createHarness();
  t.after(harness.cleanup);
  const message = {
    id: 'contact-fixture', name: 'Fixture sender', email: 'contact@example.invalid',
    subject: 'Fixture subject', message: 'Fixture body', status: 'read',
    created_at: '2026-08-01T00:00:00Z',
  };
  const Page = loadWithMocks(source('contacts/page.tsx'), {
    react: harness.react,
    'next/navigation': { useRouter: () => ({ push: ignore }) },
    '@/contexts/AdminContext': { useAdmin: () => ({ isAuthenticated: true, isLoading: false }) },
    '@/lib/api': { authApi: { get: async () => ({ success: true, data: [message] }) } },
  }).default;
  harness.mount(Page);
  await harness.flush();

  const row = () => nodes(harness.tree(), node => node.type === 'button' && textContent(node).includes('Fixture subject'))[0];
  assert.ok(row());
  assert.equal(row().props['aria-pressed'], false);
  await row().props.onClick({ currentTarget: {} });
  await harness.flush();
  assert.equal(row().props['aria-pressed'], true);
  const detail = nodes(harness.tree(), node => node.props.id === row().props['aria-controls'])[0];
  assert.match(textContent(detail), /Fixture body/);
});

test('blog submission sends the empty body error to the rich text editor', async t => {
  const harness = createHarness();
  t.after(harness.cleanup);
  const Form = loadWithMocks(source('blog/components/BlogPostForm.tsx'), {
    react: harness.react, 'next/dynamic': () => 'block-editor',
  }).default;
  let submissions = 0;
  harness.mount(Form, {
    formData: { title: 'Fixture title', content: '', excerpt: '' },
    availableTags: [], selectedTags: [], tagSearchQuery: '',
    onSubmit: () => submissions++,
  });
  await harness.flush();
  harness.tree().props.onSubmit({ preventDefault: ignore });
  await harness.flush();
  const editor = nodes(harness.tree(), node => node.type === 'block-editor')[0];
  assert.match(editor.props.validationError?.message ?? '', /내용/);
  assert.equal(submissions, 0);
});

for (const [route, labels] of [
  ['blog', ['상태']],
  ['projects', ['상태', '대표 프로젝트']],
  ['logs', ['사용자', '액션', '리소스', '기간']],
]) {
  test(`admin ${route} filters have distinct field names`, async t => {
    const harness = createHarness();
    const previousWindow = global.window;
    global.window = { addEventListener: ignore, removeEventListener: ignore };
    t.after(() => { harness.cleanup(); global.window = previousWindow; });
    if (route === 'logs') delete require.cache[require.resolve(source('components/useAdminPage.ts'))];
    const Page = loadWithMocks(source(route + '/page.tsx'), {
      react: harness.react,
      'next/image': 'img',
      'next/link': 'a',
      '@/components/ProjectCoverImage': 'img',
      '@/components/ConfirmModal': 'confirm-modal',
      'react-hot-toast': { success: ignore, error: ignore },
      'next/navigation': { useRouter: () => ({ push: ignore }) },
      '@/contexts/AdminContext': { useAdmin: () => ({ isAuthenticated: true, isLoading: false }) },
      '@/lib/api': { authApi: { get: async () => ({ success: true, data: [] }) } },
    }).default;
    harness.mount(Page);
    await harness.flush();
    const tree = harness.tree();
    const names = nodes(tree, node => node.type === 'select').map(control => {
      const label = nodes(tree, node => node.type === 'label' && control.props.id && node.props.htmlFor === control.props.id)[0];
      return label ? textContent(label).trim() : control.props['aria-label'];
    });
    assert.deepEqual(names, labels);
  });
}

for (const [file, fieldId, props] of [
  ['users/components/NewUserModal.tsx', 'user-username', { onUserCreated: ignore }],
  ['tags/components/TagModal.tsx', 'tag-name', { onTagSaved: ignore }],
  ['skills/components/SkillModal.tsx', 'skill-name', { categories: [{ id: 'frontend', name: '프론트엔드' }] }],
]) {
  test(`${fieldId} links a custom validation error and receives focus`, async t => {
    require('@headlessui/react');
    const harness = createHarness();
    t.after(harness.cleanup);
    const Modal = loadWithMocks(source(file), {
      react: harness.react,
      'react-hot-toast': { success: ignore, error: ignore },
      '@/lib/api': { authApi: {} },
    }).default;
    harness.mount(Modal, { isOpen: true, onClose: ignore, ...props });
    await harness.flush();
    const firstInvalid = { focusCalls: 0, focus() { this.focusCalls++; } };
    const form = nodes(harness.tree(), node => node.type === 'form')[0];
    if (form.props.ref) {
      form.props.ref.current = { querySelector: () => firstInvalid };
    }
    await form.props.onSubmit({ preventDefault: ignore });
    await harness.flush();
    const field = nodes(harness.tree(), node => node.props.id === fieldId)[0];
    assert.equal(field.props['aria-invalid'], true);
    assert.ok(field.props['aria-describedby']);
    const descriptions = field.props['aria-describedby'].split(' ');
    assert.ok(descriptions.every(id => nodes(harness.tree(), node => node.props.id === id).length));
    assert.equal(firstInvalid.focusCalls, 1);
    field.props.onChange({ target: { value: 'React fixture' } });
    await harness.flush();
    const edited = nodes(harness.tree(), node => node.props.id === fieldId)[0];
    assert.equal(edited.props['aria-invalid'], false);
    assert.equal(firstInvalid.focusCalls, 1, 'corrections do not move focus');
  });
}
