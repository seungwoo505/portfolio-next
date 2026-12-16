const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { createHarness, loadWithMocks, textContent, nodes } = require('./helpers/react-harness.cjs');
const source = file => path.resolve(__dirname, '../src', file);
const blank = () => null;
const SkillModal = () => null;

async function mount(t, file, authApi) {
  const harness = createHarness();
  t.after(() => harness.cleanup());
  const api = loadWithMocks(source('lib/admin-api.ts'), { '@/lib/auth-api-client': { authApi } });
  const page = loadWithMocks(source(file), {
    react: harness.react,
    'next/link': blank,
    'next/navigation': { useRouter: () => ({ push: blank }) },
    'react-hot-toast': { error: blank, success: blank },
    '@/contexts/AdminContext': { useAdmin: () => ({ isAuthenticated: true, isLoading: false }) },
    '@/lib/api': { ...api, authApi, personalApi: { getSkills: async () => { throw new Error('공개 API 점검 중'); } } },
    './components/SkillModal': SkillModal,
    '@/components/ConfirmModal': blank,
    '@headlessui/react': { Dialog: blank, DialogBackdrop: blank, DialogPanel: blank, DialogTitle: blank },
  }).default;
  harness.mount(page);
  await harness.flush();
  return harness;
}

test('대시보드는 활동 24건을 표시하고 읽지 않은 문의가 문자열 0이면 안내를 숨긴다', async t => {
  const dashboard = {
    blog: { total: '1', published: '1', drafts: '0' },
    projects: { total: '1', featured: '0' },
    contacts: { total: '1', unread: '0' },
    activities: { total_activities: '24', today: '2' },
  };
  const h = await mount(t, 'app/admin/page.tsx', {
    get: async () => ({ success: true, data: dashboard }),
  });
  const output = textContent(h.tree());
  assert.match(output, /관리자 활동24/);
  assert.doesNotMatch(output, /읽지 않은 메시지/);
});

test('점검 중에도 관리자 기술과 카테고리를 함께 불러오며 저장 후 새 목록을 표시한다', async t => {
  const skills = [{ id: '1', name: '시작 기술', category_id: '8', category_name: '개발', display_order: 1, is_featured: 0 }];
  const categories = [{ id: '8', name: '개발', display_order: 1 }];
  const h = await mount(t, 'app/admin/skills/page.tsx', {
    async get(url) {
      if (url === '/admin/skills') return { success: true, data: skills.slice() };
      if (url === '/admin/skills/categories') return { success: true, data: categories.slice() };
      throw new Error('알 수 없는 API 요청');
    },
    async post(_path, body) {
      skills.push({ ...body, id: '2' });
      return { success: true, data: skills.at(-1) };
    },
  });
  assert.match(textContent(h.tree()), /시작 기술/);
  const modal = nodes(h.tree(), n => n.type === SkillModal)[0];
  assert.deepEqual(modal.props.categories, categories);
  await modal.props.onSave({ name: '추가한 기술', category_id: '8' });
  await h.flush();
  assert.match(textContent(h.tree()), /추가한 기술/);
});

test('상태 확인은 API의 최상위 status, timestamp, uptime을 반환하고 잘못된 응답을 거절한다', async t => {
  const { generalApi } = require('@/lib/api');
  let body = { status: 'healthy', timestamp: '2026-12-16T01:00:00.000Z', uptime: '123s' };
  t.mock.method(globalThis, 'fetch', async () => Response.json(body));
  assert.deepEqual(await generalApi.healthCheck(), body);
  body = { success: true, data: { status: 'healthy' } };
  await assert.rejects(generalApi.healthCheck(), /상태/);
});
