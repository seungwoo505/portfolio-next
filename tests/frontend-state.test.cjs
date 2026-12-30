const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
require('@headlessui/react');
const { createHarness, loadWithMocks, nodes, textContent } = require('./helpers/react-harness.cjs');

const source = name => path.resolve(__dirname, '../src', name);
const toast = Object.assign(() => {}, { success() {}, error() {} });
const passthrough = () => null;
function setup(t, extra = {}) {
  const harness = createHarness();
  const previous = { document: global.document, window: global.window, MutationObserver: global.MutationObserver };
  const intervals = [];
  global.document = { documentElement: { classList: { contains: () => false } }, body: { style: {} }, addEventListener() {}, removeEventListener() {} };
  global.MutationObserver = class { observe() {} disconnect() {} };
  global.window = { location: { hash: '' }, addEventListener() {}, removeEventListener() {}, setTimeout: () => 1, clearTimeout() {}, setInterval: fn => { intervals.push(fn); return intervals.length; }, clearInterval() {} };
  t.after(() => { harness.cleanup(); Object.assign(global, previous); });
  const mocks = {
    react: harness.react,
    'next/image': 'img',
    'react-hot-toast': toast,
    'next/link': passthrough,
    'next/navigation': { useRouter: () => ({ push() {} }), useSearchParams: () => ({ get: () => 'fixture' }) },
    'lucide-react': { ArrowLeft: passthrough },
    '@/components/ScrollProgress': passthrough,
    '@/components/ProjectCoverImage': passthrough,
    '@/components/Pagination': passthrough,
    '@/contexts/AdminContext': { useAdmin: () => ({ isAuthenticated: true }) },
    ...extra,
  };
  return { harness, mocks, intervals };
}

const project = overrides => ({
  id: 'project-1', title: '프로젝트', slug: 'fixture', description: '소개',
  status: 'completed', featured: false, is_published: false, is_ongoing: true,
  start_date: '2026-01-01', end_date: '2026-09-01', tags: [],
  created_at: '2026-01-01', updated_at: '2026-01-01', view_count: 0, display_order: 0,
  ...overrides,
});

for (const flags of [
  { is_published: false, is_ongoing: true, expected: [false, true] },
  { is_published: true, is_ongoing: false, expected: [true, false] },
  { is_published: 0, is_ongoing: 1, expected: [false, true] },
  { is_published: '1', is_ongoing: 'true', expected: [true, true] },
  { is_published: 'false', is_ongoing: '0', expected: [false, false] },
]) test(`프로젝트 편집 저장은 status와 독립적인 ${JSON.stringify(flags)} 값을 보존한다`, async t => {
  let saved;
  const { harness, mocks } = setup(t, {
    '@/lib/api': { authApi: { get: async () => ({ success: true, data: project(flags) }), put: async (_url, data) => { saved = data; return { success: true }; } } },
    '../components/ProjectAdminForm': passthrough,
    '../components/projectFormUtils': { fetchProjectTagOptions: async () => [] },
  });
  const page = loadWithMocks(source('app/admin/projects/edit/page.tsx'), mocks).default;
  const inner = nodes(page(), node => node.type?.name === 'EditProjectContent')[0];
  harness.mount(inner.type);
  await harness.flush();
  const form = harness.tree();
  await form.props.onSubmit();
  assert.deepEqual([saved.is_published, saved.is_ongoing], flags.expected);
});

test('검색 설명만 남은 프로젝트를 소개에 덮어쓰지 않고 재저장할 수 있다', () => {
  const { initialFormData, projectFormError, projectPayload } = require('@/app/admin/projects/components/project-form');
  const data = { ...initialFormData, title: '이전 프로젝트', status: 'planned', meta_description: '검색용 설명' };
  assert.equal(projectFormError(data), undefined);
  assert.ok(projectFormError({ ...data, meta_description: '   ' }));
  const payload = projectPayload(data, []);
  assert.equal(payload.description, null);
  assert.equal(payload.meta_description, '검색용 설명');
});

for (const mode of ['new', 'edit']) test('프로젝트 ' + mode + '에서 보류 상태와 비워 둔 소개·요약을 저장한다', async t => {
  const record = project({ status: 'on_hold', description: '', excerpt: '', content_text: '가'.repeat(600), start_date: '', end_date: '' });
  let saved;
  const save = async (_url, payload) => { saved = payload; return { success: true }; };
  const { harness, mocks } = setup(t, {
    '@/lib/api': { authApi: { get: async () => ({ success: true, data: record }), post: save, put: save } },
    '../components/ProjectAdminForm': passthrough,
    '../components/projectFormUtils': { fetchProjectTagOptions: async () => [] },
  });
  const Page = loadWithMocks(source('app/admin/projects/' + mode + '/page.tsx'), mocks).default;
  harness.mount(mode === 'edit' ? nodes(Page(), node => node.type?.name === 'EditProjectContent')[0].type : Page);
  await harness.flush();
  if (mode === 'new') {
    harness.tree().props.setFormData(prev => ({ ...prev, ...record }));
    await harness.flush();
  }
  await harness.tree().props.onSubmit();
  assert.equal(saved.status, 'on_hold');
  assert.equal(saved.is_ongoing, false);
  assert.equal(saved.description, null);
  assert.equal(saved.excerpt, null);
  assert.equal(saved.content_text.length, 600);
  harness.tree().props.setFormData(prev => ({ ...prev, description: '직접 작성', excerpt: '수동 요약' }));
  await harness.flush();
  await harness.tree().props.onSubmit();
  assert.equal(saved.description, '직접 작성');
  assert.equal(saved.excerpt, '수동 요약');
});

test('진행중이 아닌 상세는 과거 in_progress status의 진행중 배지를 표시하지 않는다', async t => {
  const { harness, mocks } = setup(t, { '@/lib/public-api': { projectApi: { incrementViewCount: async () => {} } } });
  const page = loadWithMocks(source('app/(site)/projects/[slug]/ProjectDetailClient.tsx'), mocks).default;
  const inner = page({ slug: 'fixture', initialProject: project({ status: 'in_progress', is_ongoing: false }) });
  harness.mount(inner.type, inner.props);
  await harness.flush();
  assert.doesNotMatch(textContent(harness.tree()), /진행 중/);
  assert.match(textContent(harness.tree()), /2026년 9월/);
});

test('프로젝트 상세는 completed 기본 status보다 진행중 boolean을 우선 표시한다', async t => {
  const { harness, mocks } = setup(t, { '@/lib/public-api': { projectApi: { incrementViewCount: async () => {} } } });
  const page = loadWithMocks(source('app/(site)/projects/[slug]/ProjectDetailClient.tsx'), mocks).default;
  const inner = page({ slug: 'fixture', initialProject: project({}) });
  harness.mount(inner.type, inner.props);
  await harness.flush();
  const displayed = textContent(harness.tree());
  assert.match(displayed, /진행 중/);
  assert.doesNotMatch(displayed, /개발 완료|2026년 9월/);
});

for (const skills of [['React'], [{ id: 'react', name: 'React' }]]) {
  test(`프로젝트 카드는 ${typeof skills[0]} 기술 목록의 이름을 표시한다`, async t => {
    const { harness, mocks } = setup(t, { '@/lib/public-api': {
      projectApi: { getAllProjects: async () => ({ success: true, data: [project({ skills })] }) },
      api: { get: async () => ({ success: true, data: [] }) },
    } });
    harness.mount(loadWithMocks(source('app/(site)/projects/ProjectsListClient.tsx'), mocks).default);
    await harness.flush();
    const card = nodes(harness.tree(), node => node.type === 'article')[0];
    assert.match(textContent(card), /React/);
  });
}

function deferred() {
  let resolve;
  let reject;
  const promise = new Promise((res, rej) => { resolve = res; reject = rej; });
  return { promise, resolve, reject };
}

for (const succeeds of [true, false]) {
  test(`설정 저장 ${succeeds ? '성공' : '실패'} 중 새 입력과 변경 표시는 다음 저장까지 유지된다`, async t => {
    const pending = deferred();
    const requests = [];
    const { harness, mocks } = setup(t, { '@/lib/api': { authApi: {
      get: async () => ({ success: true, data: {} }),
      put: async (_url, body) => { requests.push(body); return requests.length === 1 ? pending.promise : { success: true }; },
    } } });
    harness.mount(loadWithMocks(source('app/admin/settings/page.tsx'), mocks).default);
    await harness.flush();
    const input = index => nodes(harness.tree(), node => node.type === 'input' && node.props.type === 'text')[index];
    input(0).props.onChange({ target: { value: '저장할 제목' } });
    nodes(harness.tree(), node => node.props.id === 'setting-site_logo')[0].props.onChange('/images/logo.png');
    await harness.flush();
    nodes(harness.tree(), node => node.type === 'form')[0].props.onSubmit({ preventDefault() {} });
    await harness.flush();
    assert.equal(requests[0].settings.site_title.value, '저장할 제목');
    input(0).props.onChange({ target: { value: '새 제목' } });
    input(1).props.onChange({ target: { value: '새 설명' } });
    await harness.flush();
    if (succeeds) pending.resolve({ success: true }); else pending.reject(new Error('저장 실패'));
    await harness.flush();
    assert.equal(input(0).props.value, '새 제목');
    assert.equal(nodes(harness.tree(), node => node.type === 'button' && node.props.type === 'submit')[0].props.disabled, false);
    nodes(harness.tree(), node => node.type === 'form')[0].props.onSubmit({ preventDefault() {} });
    await harness.flush();
    assert.equal(requests[1].settings.site_title.value, '새 제목');
    assert.equal(requests[1].settings.site_description.value, '새 설명');
    assert.equal(Object.hasOwn(requests[1].settings, 'site_logo'), !succeeds);
  });
}

test('서로 다른 설정을 번갈아 저장해도 키별 마지막 저장 버전을 유지한다', async t => {
  const requests = [];
  const { harness, mocks } = setup(t, { '@/lib/api': { authApi: {
    get: async () => ({ success: true, data: {} }),
    put: async (_url, { settings }) => {
      requests.push(settings);
      return { success: true, data: { revisions: { [Object.keys(settings)[0]]: 'r' + requests.length } } };
    },
  } } });
  harness.mount(loadWithMocks(source('app/admin/settings/page.tsx'), mocks).default);
  await harness.flush();
  for (const [key, value, revision] of [
    ['site_title', '제목 1', null], ['site_description', '설명 1', null],
    ['site_title', '제목 2', 'r1'], ['site_description', '설명 2', 'r2'],
  ]) {
    nodes(harness.tree(), node => node.props.id === 'setting-' + key)[0].props.onChange({ target: { value } });
    await harness.flush();
    nodes(harness.tree(), node => node.type === 'form')[0].props.onSubmit({ preventDefault() {} });
    await harness.flush();
    assert.deepEqual(Object.keys(requests.at(-1)), [key]);
    assert.equal(requests.at(-1)[key].revision, revision);
  }
});

for (const [scenario, existingValue, isPublic] of [
  ['새 푸터 소개를 등록한다', undefined, true],
  ['기존 푸터 소개를 수정한다', '기존 푸터 소개', true],
  ['값과 공개 상태가 없는 푸터 소개를 수정한다', null, null],
]) {
  test(`사이트 기본 설정에서 ${scenario}`, async t => {
    const entry = { type: 'string', is_public: isPublic, description: '사이트 소개 짧은 소개' };
    const requests = [];
    const { harness, mocks } = setup(t, { '@/lib/api': { authApi: {
      get: async () => ({ success: true, data: existingValue === undefined ? {} : {
        personal_bio: { ...entry, value: existingValue, updated_at: '2026-12-01T00:00:00Z' },
      } }),
      put: async (url, body) => { requests.push({ url, body }); return { success: true }; },
    } } });
    harness.mount(loadWithMocks(source('app/admin/settings/page.tsx'), mocks).default);
    await harness.flush();

    const panel = nodes(harness.tree(), node => node.props.id === 'settings-panel-general')[0];
    const label = nodes(panel, node => node.type === 'label' && textContent(node) === '푸터 소개 문구')[0];
    assert.ok(label, '사이트 기본 탭에 푸터 소개 문구가 있어야 한다.');
    const input = nodes(panel, node => node.type === 'input' && node.props.id === label.props.htmlFor)[0];
    assert.equal(input.props.value, existingValue ?? '');
    input.props.onChange({ target: { value: '새로운 푸터 소개' } });
    await harness.flush();
    nodes(harness.tree(), node => node.type === 'form')[0].props.onSubmit({ preventDefault() {} });
    await harness.flush();

    assert.equal(requests[0].url, '/admin/settings');
    assert.deepEqual(Object.keys(requests[0].body.settings), ['personal_bio']);
    assert.equal(requests[0].body.settings.personal_bio.value, '새로운 푸터 소개');
    assert.equal(requests[0].body.settings.personal_bio.is_public, isPublic ?? undefined);
  });
}

test('숙련도 0은 슬라이더와 저장 payload에서 0으로 유지된다', async t => {
  let saved;
  const { harness, mocks } = setup(t);
  harness.mount(loadWithMocks(source('app/admin/skills/components/SkillModal.tsx'), mocks).default, {
    isOpen: true, onClose() {}, categories: [{ id: 'frontend', name: '프론트엔드' }],
    skill: { id: 'skill', name: 'React', category_id: 'frontend', proficiency_level: 0, display_order: 0, is_featured: false },
    onSave: async data => { saved = data; return { success: true }; },
  });
  await harness.flush();
  const slider = nodes(harness.tree(), node => node.props?.id === 'skill-proficiency')[0];
  assert.deepEqual([Number(slider.props.min), slider.props.value], [0, 0]);
  assert.match(slider.props.style.background, /#3B82F6 0%/);
  await nodes(harness.tree(), node => node.type === 'form')[0].props.onSubmit({ preventDefault() {} });
  assert.equal(saved.proficiency_level, 0);
});

test('숙련도 0의 제출 payload는 기본값 50으로 대체되지 않는다', async t => {
  let saved;
  const { harness, mocks } = setup(t);
  harness.mount(loadWithMocks(source('app/admin/skills/components/SkillModal.tsx'), mocks).default, {
    isOpen: true, onClose() {}, categories: [{ id: 'frontend', name: '프론트엔드' }],
    onSave: async data => { saved = data; return { success: true }; },
  });
  await harness.flush();
  for (const [id, value] of [['skill-name', 'React'], ['skill-category', 'frontend'], ['skill-proficiency', '0']]) {
    nodes(harness.tree(), node => node.props?.id === id)[0].props.onChange({ target: { value } });
  }
  await harness.flush();
  await nodes(harness.tree(), node => node.type === 'form')[0].props.onSubmit({ preventDefault() {} });
  assert.equal(saved.proficiency_level, 0);
});

async function settingsEditor(t, initial = {}) {
  const requests = [];
  const { harness, mocks } = setup(t, { '@/lib/api': { authApi: {
    get: async () => ({ success: true, data: { site_title: { type: 'string', value: '사이트 이름', is_public: true }, ...initial } }),
    put: async (_url, body) => { requests.push(body); return { success: true }; },
  } } });
  harness.mount(loadWithMocks(source('app/admin/settings/page.tsx'), mocks).default);
  await harness.flush();
  const find = id => nodes(harness.tree(), node => node.props.id === id)[0];
  return {
    requests, tree: harness.tree,
    field: key => find('setting-' + key).props,
    tab: async name => { find('settings-tab-' + name).props.onClick(); await harness.flush(); },
    change: async (key, value) => {
      const field = find('setting-' + key);
      field.props.onChange(typeof field.type === 'function' ? value : { target: { value } });
      await harness.flush();
    },
    save: async () => { nodes(harness.tree(), n => n.type === 'form')[0].props.onSubmit({ preventDefault() {} }); await harness.flush(); },
    flush: harness.flush,
  };
}

test('연락처 설정의 성공·실패 안내를 여러 줄로 편집하고 각 공개 상태를 유지한다', async t => {
  const editor = await settingsEditor(t, {
    contact_form_success_message: { type: 'string', value: '접수 완료\\n감사합니다.', is_public: true },
    contact_form_error_message: { type: 'string', value: '오류\n다시 시도해 주세요.', is_public: false },
  });
  await editor.tab('contact');
  const fields = nodes(editor.tree(), node => node.type === 'textarea');
  assert.deepEqual(fields.map(node => node.props.id), ['setting-contact_form_success_message', 'setting-contact_form_error_message']);
  assert.equal(editor.field('contact_form_success_message').value, '접수 완료\n감사합니다.');
  assert.equal(editor.field('contact_form_error_message').value, '오류\n다시 시도해 주세요.');
  assert.equal(editor.field('contact_form_submit_text').type, 'text');
  assert.equal(editor.requests.length, 0);
  await editor.change('contact_form_success_message', '문의가 접수됐습니다.\n\n곧 연락드리겠습니다.');
  await editor.change('contact_form_error_message', '오류입니다.\\r\\n다시 시도해 주세요.');
  await editor.save();
  const saved = editor.requests[0].settings;
  assert.deepEqual(Object.keys(saved).sort(), ['contact_form_error_message', 'contact_form_success_message']);
  assert.equal(saved.contact_form_success_message.value, '문의가 접수됐습니다.\n\n곧 연락드리겠습니다.');
  assert.equal(saved.contact_form_success_message.is_public, true);
  assert.equal(saved.contact_form_error_message.value, '오류입니다.\n다시 시도해 주세요.');
  assert.equal(saved.contact_form_error_message.is_public, false);
});

test('관리자 설정의 페이지당 개수는 기본 6개이며 다른 탭에서 저장해도 범위를 검증한다', async t => {
  const editor = await settingsEditor(t);
  await editor.tab('other');
  for (const key of ['posts_per_page', 'projects_per_page']) {
    const field = editor.field(key);
    assert.equal(field.value, 6);
    assert.deepEqual([field.min, field.max, field.step], [1, 50, 1]);
  }
  for (const bad of ['', '0', '1.5', '51']) {
    await editor.change('posts_per_page', bad);
    await editor.tab('general');
    await editor.save();
    assert.equal(editor.requests.length, 0);
    assert.ok(editor.field('posts_per_page')['aria-invalid']);
    assert.match(textContent(editor.tree()), /1.*50/);
  }
  await editor.change('posts_per_page', '4');
  await editor.save();
  assert.equal(editor.requests[0].settings.posts_per_page.value, 4);
});

test('설정을 원래 값으로 되돌리거나 취소하면 변경 표시가 사라지고 마지막 저장값을 복구한다', async t => {
  const editor = await settingsEditor(t);
  const save = () => nodes(editor.tree(), node => node.props.type === 'submit')[0];
  await editor.change('site_title', '수정 중');
  await editor.change('site_title', '사이트 이름');
  assert.equal(save().props.disabled, true);
  await editor.change('site_title', '첫 저장');
  await editor.save();
  await editor.change('site_title', '두 번째 수정');
  nodes(editor.tree(), node => node.type === 'button' && textContent(node) === '변경 취소')[0].props.onClick();
  await editor.flush();
  assert.equal(save().props.disabled, true);
  assert.equal(editor.field('site_title').value, '첫 저장');
  assert.equal(editor.requests.length, 1);
});

test('관리자가 새 기능을 설정하고 민감한 설정은 공개로 바꿀 수 없다', async t => {
  const editor = await settingsEditor(t);
  for (const [tab, keys] of Object.entries({
    features: ['enable_comments', 'maintenance_mode'],
    other: ['enable_rss'],
    design: ['primary_color', 'secondary_color', 'font_family', 'dark_mode'],
    contact: ['contact_phone', 'contact_address'],
    security: ['max_login_attempts', 'session_timeout'],
  })) {
    await editor.tab(tab);
    for (const key of keys) assert.ok(!editor.field(key).disabled, key);
    assert.doesNotMatch(textContent(editor.tree()), /미지원/);
  }
  assert.equal(nodes(editor.tree(), n => n.props?.id === 'visibility-session_timeout').length, 0);
  assert.equal(nodes(editor.tree(), n => n.props?.id === 'visibility-max_login_attempts').length, 0);
  await editor.change('session_timeout', '30');
  await editor.save();
  assert.equal(editor.requests[0].settings.session_timeout.is_public, false);
});

test('기존 기능 값은 관리자 참고용으로만 보이고 새로 입력한 값만 저장된다', async t => {
  const editor = await settingsEditor(t, {
    contact_phone: { type: 'string', value: '02-123-4567', is_public: 1, inactive: true },
    enable_comments: { type: 'boolean', value: true, is_public: 0, inactive: true },
    maintenance_mode: { type: 'boolean', value: true, is_public: 0, inactive: true },
    enable_2fa: { type: 'boolean', value: true, is_public: 0, inactive: true },
  });
  await editor.tab('features');
  assert.equal(editor.field('enable_comments').checked, false);
  assert.equal(editor.field('maintenance_mode').checked, false);
  assert.equal(nodes(editor.tree(), n => n.props?.id === 'visibility-enable_comments')[0].props.checked, false);
  await editor.tab('security');
  assert.match(textContent(editor.tree()), /이전 전역 설정/);
  await editor.tab('contact');
  assert.equal(editor.field('contact_phone').value, '');
  assert.match(textContent(editor.tree()), /02-123-4567/);
  await editor.save();
  assert.equal(editor.requests.length, 0);
  await editor.change('contact_phone', '02-222-2222');
  await editor.save();
  assert.deepEqual(Object.keys(editor.requests[0].settings), ['contact_phone']);
  assert.equal(editor.requests[0].settings.contact_phone.is_public, false);
  assert.doesNotMatch(textContent(editor.tree()), /02-123-4567/);
});

test('값이 같아도 공개 변경을 저장하고 취소하거나 원래대로 돌릴 수 있다', async t => {
  const editor = await settingsEditor(t, { contact_phone: { type: 'string', value: '02-123-4567', is_public: 0 } });
  await editor.tab('contact');
  const visibility = () => nodes(editor.tree(), n => n.props?.id === 'visibility-contact_phone')[0].props;
  assert.equal(visibility().checked, false);
  visibility().onChange({ target: { checked: true } });
  await editor.flush();
  nodes(editor.tree(), n => n.type === 'button' && textContent(n) === '변경 취소')[0].props.onClick();
  await editor.flush();
  assert.equal(visibility().checked, false);
  visibility().onChange({ target: { checked: true } });
  await editor.flush();
  await editor.save();
  assert.equal(editor.requests[0].settings.contact_phone.is_public, true);
  await editor.save();
  assert.equal(editor.requests.length, 1);
});


test('로고 주소에 오류가 있을 때 다른 탭에서 저장해도 입력 위치로 돌아온다', async t => {
  const editor = await settingsEditor(t);
  await editor.change('site_logo', '예전 로고');
  await editor.tab('seo');
  await editor.save();
  assert.equal(editor.requests.length, 0);
  assert.equal(editor.field('site_logo')['aria-invalid'], true);
  assert.match(textContent(editor.tree()), /HTTPS/);
  await editor.change('site_logo', '/images/brand.svg');
  await editor.save();
  assert.equal(editor.requests[0].settings.site_logo.value, '/images/brand.svg');
});

test('문자열로 저장한 스위치도 체크박스로 편집하며 저장 형식은 유지한다', async t => {
  const editor = await settingsEditor(t, { enable_blog: { type: 'string', value: 'false', is_public: true } });
  await editor.tab('features');
  const field = editor.field('enable_blog');
  assert.equal(field.type, 'checkbox');
  assert.equal(field.checked, false);
  field.onChange({ target: { checked: true } });
  await editor.flush();
  await editor.save();
  assert.equal(editor.requests[0].settings.enable_blog.value, 'true');
});


test('저장된 내용이 없으면 예시 연락처나 홈 제목을 입력값으로 만들지 않는다', async t => {
  const editor = await settingsEditor(t);
  assert.equal(editor.field('site_description').value, '');
  await editor.tab('contact');
  assert.equal(editor.field('contact_email').value, '');
  assert.equal(editor.field('business_hours').value, '');
  assert.equal(editor.field('contact_description').value, '');
  await editor.tab('seo');
  for (const key of ['seo_title', 'seo_description', 'og_title', 'twitter_title', 'canonical_url', 'og_image']) {
    assert.equal(editor.field(key).value, '');
  }
  assert.ok(editor.field('og_image').placeholder);
  await editor.save();
  assert.deepEqual(editor.requests, []);
});

test('저장된 문의 안내와 업무 시간을 유지하며 수정한 연락처만 검증하고 보낸다', async t => {
  const field = value => ({ type: 'string', is_public: true, value });
  const editor = await settingsEditor(t, {
    contact_email: field('hello@example.test'), business_hours: field('오후'), contact_description: field('프로젝트 문의'),
  });
  await editor.tab('contact');
  assert.equal(editor.field('contact_description').value, '프로젝트 문의');
  assert.equal(editor.field('business_hours').value, '오후');
  await editor.change('contact_email', '없는 이메일');
  await editor.save();
  assert.equal(editor.requests.length, 0);
  assert.ok(editor.field('contact_email')['aria-invalid']);
  await editor.change('contact_email', 'new@example.test');
  await editor.save();
  assert.deepEqual(Object.keys(editor.requests[0].settings), ['contact_email']);
});


for (const [before, input, expected] of [[null, null, undefined], [undefined, null, undefined], [null, '0', 0], [null, '87', 87], [null, '50.5', 'error']]) {
  test('숙련도가 비어 있는 기술 수정 시 기존값 ' + before + ', 입력 ' + (input ?? '생략') + '을 구별한다', async t => {
    const { harness, mocks } = setup(t);
    let saved;
    harness.mount(loadWithMocks(source('app/admin/skills/components/SkillModal.tsx'), mocks).default, {
      isOpen: true, onClose() {}, categories: [{ id: 'dev', name: '개발' }],
      skill: { id: 'one', name: '기술', category_id: 'dev', proficiency_level: before, display_order: 0, is_featured: false },
      onSave: async data => { saved = data; return { success: true }; },
    });
    await harness.flush();
    const field = id => nodes(harness.tree(), n => n.props?.id === id)[0].props;
    assert.equal(field('skill-proficiency').value, '');
    assert.doesNotMatch(textContent(harness.tree()), /50%/);
    field('skill-name').onChange({ target: { value: '기술명 수정' } });
    if (input !== null) field('skill-proficiency').onChange({ target: { value: input } });
    await harness.flush();
    await nodes(harness.tree(), n => n.type === 'form')[0].props.onSubmit({ preventDefault() {} });
    await harness.flush();
    if (expected === 'error') {
      assert.equal(saved, undefined);
      assert.equal(field('skill-proficiency')['aria-invalid'], true);
    } else {
      assert.equal(saved.name, '기술명 수정');
      assert.equal(Object.hasOwn(saved, 'proficiency_level'), expected !== undefined);
      assert.equal(saved.proficiency_level, expected);
    }
  });
}
