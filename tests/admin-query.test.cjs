const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { createHarness, loadWithMocks, nodes, textContent } = require('./helpers/react-harness.cjs');

async function mount(t, name, authApi) {
  const harness = createHarness();
  t.after(harness.cleanup);
  delete require.cache[require.resolve('../src/app/admin/components/useAdminPage.ts')];
  const Page = loadWithMocks(path.resolve(__dirname, '../src/app/admin/' + name + '/page.tsx'), {
    react: harness.react,
    'next/navigation': { useRouter: () => ({ push() {} }) },
    '@/contexts/AdminContext': { useAdmin: () => ({ isAuthenticated: true, isLoading: false }) },
    '@/lib/api': { authApi },
    'react-hot-toast': { success() {}, error() {} },
  }).default;
  harness.mount(Page);
  await harness.flush();
  return harness;
}

test('숫자 is_read로 문의를 구분하고 미확인 항목만 한 번 읽음 처리한다', async t => {
  const items = [0, 1].map(is_read => ({ id: is_read + 1, is_read, name: '문의자', email: 'a@example.invalid',
    subject: '제목' + is_read, message: '본문', created_at: '2026-12-23 15:05:00' }));
  const requests = [];
  const harness = await mount(t, 'contacts', {
    get: async (_, params) => {
      requests.push(params);
      const data = items.filter(row => params.status === 'all' || (params.status === 'read') === !!row.is_read);
      return { success: true, data, pagination: { total: data.length, totalPages: 1 } };
    },
    put: async endpoint => {
      requests.push(endpoint);
      items[0] = { ...items[0], is_read: 1 };
      return { success: true, data: items[0] };
    },
  });
  const row = i => nodes(harness.tree(), n => n.type === 'button' && textContent(n).includes('제목' + i))[0];
  assert.equal(row(0).props['aria-describedby'], 'contact-unread-filter');
  assert.equal(row(1).props['aria-describedby'], 'contact-read-filter');
  await row(0).props.onClick({ currentTarget: {} });
  await harness.flush();
  assert.equal(row(0).props['aria-describedby'], 'contact-read-filter');
  assert.match(textContent(harness.tree()), /2026\. 12\. 24\. 오전 12:05:00/);
  await row(0).props.onClick({ currentTarget: {} });
  nodes(harness.tree(), n => n.props.id === 'contact-unread-filter')[0].props.onClick();
  await harness.flush();
  assert.equal(row(0), undefined);
  assert.deepEqual(requests.filter(r => typeof r === 'string'), ['/admin/contacts/1/read']);
  assert.equal(requests.at(-1).status, 'unread');
  assert.ok(requests[0].limit < 1000);
});

test('로그의 실제 액션, 한국 시각, Edge를 표시하고 이전 필터의 늦은 응답을 무시한다', async t => {
  const late = Promise.withResolvers();
  const requests = [];
  const row = { id: 5, username: '사용자1', action: 'admin_login', resource_type: 'auth', details: '정상로그',
    created_at: '2026-12-23 15:05:00', user_agent: 'Windows NT 10.0 Chrome/151 Safari/537.36 Edg/151.0' };
  const harness = await mount(t, 'logs', {
    get: async (endpoint, params) => {
      if (endpoint === '/admin/logs/stats') return { success: true, data: {
        total: 1234, today: 2, uniqueUsers: 1, uniqueResources: 1, users: ['사용자1'], resources: ['auth'], actions: ['admin_login']
      } };
      requests.push(params);
      if (params.date_filter === 'yesterday') return late.promise;
      return { success: true, data: [row], pagination: { total: 1, totalPages: 1 } };
    },
  });
  assert.match(textContent(harness.tree()), /Edge 151/);
  assert.match(textContent(harness.tree()), /로그인/);
  assert.match(textContent(harness.tree()), /2026\. 12\. 24\. 오전 12:05:00/);
  assert.match(textContent(harness.tree()), /1234/);
  for (const value of ['yesterday', 'today']) {
    nodes(harness.tree(), n => n.props['aria-label'] === '기간')[0].props.onChange({ target: { value } });
    await harness.flush();
  }
  late.resolve({ success: true, data: [] });
  await harness.flush();
  assert.equal(requests.at(-1).date_filter, 'today');
  assert.match(textContent(harness.tree()), /정상로그/);
  assert.ok(requests[0].limit < 1000);
});

test('로그 2쪽에서 검색한 뒤 지우면 1쪽부터 다시 표시한다', async t => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const requests = [];
  const harness = await mount(t, 'logs', {
    get: async (endpoint, params) => {
      if (endpoint.endsWith('/stats')) return { success: true, data: {
        total: 220, today: 0, uniqueUsers: 0, uniqueResources: 0, users: [], actions: [], resources: [],
      } };
      requests.push(params);
      return { success: true, data: [{ id: 1, action: 'login' }], pagination: { total: 220 } };
    },
  });
  nodes(harness.tree(), n => typeof n.props.setPage === 'function')[0].props.setPage(2);
  await harness.flush();
  for (const value of ['로그', '']) {
    nodes(harness.tree(), n => n.props['aria-label'] === '활동 로그 검색')[0].props.onChange({ target: { value } });
    await harness.flush();
    t.mock.timers.tick(250);
    await harness.flush();
  }
  assert.deepEqual(requests.map(r => [r.search, r.page]), [['', 1], ['', 2], ['로그', 1], ['', 1]]);
});

test('미확인 문의를 빠르게 다시 열어도 처리 중인 읽음 요청을 중복 전송하지 않는다', async t => {
  const pending = Promise.withResolvers();
  let writes = 0;
  const harness = await mount(t, 'contacts', {
    get: async () => ({ success: true, data: [{ id: 7, is_read: 0, name: '익명', subject: '문의 제목' }] }),
    put: () => { writes++; return pending.promise; },
  });
  const button = nodes(harness.tree(), n => n.props['aria-controls'] === 'contact-message-detail')[0];
  const click = () => button.props.onClick({ currentTarget: {} });
  const first = click();
  const second = click();
  pending.resolve({ success: true });
  await Promise.all([first, second]);
  await harness.flush();
  assert.equal(writes, 1);
});
