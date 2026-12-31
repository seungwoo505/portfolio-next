const assert = require('node:assert/strict');
const { test } = require('node:test');
const { createHarness, loadWithMocks, nodes, textContent } = require('./helpers/react-harness.cjs');
const { AuthenticatedApiClient } = require('../src/lib/auth-api-client.ts');

const reply = (status, data, headers) => Response.json(data ?? { success: status === 200 }, { status, headers });
const profile = () => reply(200, { success: true, data: { user: { username: 'tester' }, permissions: ['contacts.read'] } });

async function setup(t, respond = profile) {
  const provider = createHarness();
  const guard = createHarness();
  const redirects = [];
  const values = new Map();
  const initial = ['window', 'localStorage', 'fetch'].map(key => [key, Object.getOwnPropertyDescriptor(global, key)]);
  global.window = Object.assign(new EventTarget(), { location: { pathname: '/admin/contacts', href: '/admin/contacts' } });
  Object.defineProperty(global, 'localStorage', { configurable: true, value: {
    getItem: key => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, value),
    removeItem: key => values.delete(key),
  } });
  global.fetch = respond;
  const client = new AuthenticatedApiClient('http://127.0.0.1:4319');
  client.setToken('access-A');
  client.setRefreshToken('refresh-A');
  const { AdminProvider } = loadWithMocks(require.resolve('../src/contexts/AdminContext.tsx'), {
    react: provider.react, '@/lib/api': { authApi: client, adminApi: {} },
  });
  const current = () => provider.tree().props.value;
  const router = { replace: href => redirects.push(href) };
  const Guard = loadWithMocks(require.resolve('../src/components/AuthGuard.tsx'), {
    react: guard.react, 'next/link': 'a', 'next/navigation': { useRouter: () => router },
    '@/contexts/AdminContext': { useAdmin: current },
  }).default;
  t.after(() => {
    provider.cleanup();
    guard.cleanup();
    for (const [key, descriptor] of initial) {
      if (descriptor) Object.defineProperty(global, key, descriptor);
      else delete global[key];
    }
  });
  const render = async () => {
    await provider.flush();
    guard.mount(Guard, { children: '비공개 문의 내용' });
    return guard.flush();
  };
  provider.mount(AdminProvider);
  await render();
  return { current, render, redirects, client };
}

function notifyTokenChange() {
  window.dispatchEvent(Object.assign(new Event('storage'), {
    key: 'admin_token', oldValue: 'access-A', newValue: localStorage.getItem('admin_token'), storageArea: localStorage,
  }));
}

for (const event of ['storage', 'pageshow', 'focus']) {
  test('다른 탭의 로그아웃을 확인하면 열려 있던 문의를 닫는다 - ' + event, async t => {
    const { current, render, client, redirects } = await setup(t);
    assert.match(textContent(await render()), /비공개 문의/);
    new AuthenticatedApiClient().clearToken();
    if (event === 'storage') notifyTokenChange();
    else window.dispatchEvent(new Event(event));
    assert.doesNotMatch(textContent(await render()), /비공개 문의/);
    assert.equal(client.getToken(), null);
    assert.deepEqual(current().permissions, []);
    assert.deepEqual(redirects, ['/admin-login']);
  });
}

test('토큰 갱신에는 화면을 유지하고, 다른 탭에서 새로 로그인하면 이전 화면만 닫는다', async t => {
  const { current, render, redirects } = await setup(t);
  localStorage.setItem('admin_token', 'rotated-A');
  notifyTokenChange();
  assert.match(textContent(await render()), /비공개 문의/);
  assert.deepEqual(redirects, []);

  const other = new AuthenticatedApiClient();
  other.clearToken();
  other.setToken('access-B');
  other.setRefreshToken('refresh-B');
  notifyTokenChange();
  assert.doesNotMatch(textContent(await render()), /비공개 문의/);
  assert.equal(current().isAuthenticated, false);
  assert.deepEqual(redirects, ['/admin-login']);
  assert.equal(other.getToken(), 'access-B');
  assert.equal(other.getRefreshToken(), 'refresh-B');
});

test('로그아웃 전에 시작한 인증 응답이 늦게 와도 개인정보와 토큰을 복원하지 않는다', async t => {
  const lookup = Promise.withResolvers();
  const { current, render, client } = await setup(t, () => lookup.promise);
  new AuthenticatedApiClient().clearToken();
  notifyTokenChange();
  lookup.resolve(reply(200, { success: true, data: { user: { username: 'tester' }, permissions: [] } },
    { 'X-New-Token': 'late', 'X-New-Refresh-Token': 'late-refresh' }));
  assert.doesNotMatch(textContent(await render()), /비공개 문의/);
  assert.equal(current().isAuthenticated, false);
  assert.equal(client.getToken(), null);
  assert.equal(client.getRefreshToken(), null);
});

test('로그아웃 응답을 기다리는 중에도 화면과 저장소를 비우고 중복 요청을 막는다', async t => {
  const pending = Promise.withResolvers();
  let requests = 0;
  const { current, render, redirects } = await setup(t, url => {
    if (!url.endsWith('/admin/logout')) return profile();
    requests++;
    return pending.promise;
  });
  const logout = current().logout();
  const duplicate = current().logout();
  assert.doesNotMatch(textContent(await render()), /비공개 문의/);
  assert.equal(localStorage.getItem('admin_token'), null);
  assert.equal(localStorage.getItem('admin_refresh_token'), null);
  assert.equal(localStorage.getItem('admin_login_id'), null);
  assert.deepEqual(redirects, []);
  pending.resolve(reply(200));
  await Promise.all([logout, duplicate]);
  assert.equal(requests, 1);
  await render();
  assert.deepEqual(redirects, ['/admin-login']);
});

for (const failure of [500, 408, 429, 'network', 'rejected', 'html']) {
  test('세션 종료 실패를 알리고 이전 세션만 다시 종료한다 - ' + failure, async t => {
    const sent = [];
    const { current, render, redirects, client } = await setup(t, (url, options) => {
      if (!url.endsWith('/admin/logout')) return profile();
      const headers = new Headers(options.headers);
      sent.push([options.method, headers.get('authorization'), headers.get('x-refresh-token')]);
      if (sent.length > 1) return reply(200);
      if (failure === 'network') throw new TypeError('fetch failed');
      if (failure === 'html') return new Response('<html></html>');
      return failure === 'rejected' ? reply(200, { success: false }) : reply(failure);
    });
    await current().logout();
    const screen = await render();
    assert.equal(current().isAuthenticated, false);
    assert.equal(client.getToken(), null);
    assert.equal(client.getRefreshToken(), null);
    assert.deepEqual(redirects, []);
    assert.doesNotMatch(textContent(screen), /비공개 문의/);
    const retry = nodes(screen, node => typeof node.props?.onRetry === 'function')[0];
    assert.match(retry?.props.title ?? '', /로그아웃/);
    const other = new AuthenticatedApiClient();
    other.setToken('access-B');
    other.setRefreshToken('refresh-B');
    await retry.props.onRetry();
    await render();
    assert.deepEqual(sent, [
      ['POST', 'Bearer access-A', 'refresh-A'],
      ['POST', 'Bearer access-A', 'refresh-A'],
    ]);
    assert.equal(other.getToken(), 'access-B');
    assert.equal(other.getRefreshToken(), 'refresh-B');
    assert.deepEqual(redirects, ['/admin-login']);
  });
}

test('세션 폐기 직전에 갱신된 토큰은 로그아웃 재시도에만 쓴다', async t => {
  const sent = [];
  const { current, render, redirects, client } = await setup(t, (url, options) => {
    if (!url.endsWith('/admin/logout')) return profile();
    const headers = new Headers(options.headers);
    sent.push([headers.get('authorization'), headers.get('x-refresh-token')]);
    return sent.length > 1 ? reply(200) : reply(500, null, {
      'X-New-Token': 'rotated', 'X-New-Refresh-Token': 'rotated-refresh',
    });
  });
  await current().logout();
  await render();
  assert.equal(current().logoutStatus, 'failed');
  assert.equal(client.getToken(), null);
  assert.equal(client.getRefreshToken(), null);
  await current().logout();
  await render();
  assert.deepEqual(sent, [['Bearer access-A', 'refresh-A'], ['Bearer rotated', 'rotated-refresh']]);
  assert.deepEqual(redirects, ['/admin-login']);
});

test('서버가 이미 만료된 세션을 거절하면 로그아웃 재시도를 요구하지 않는다', async t => {
  const { current, render, redirects } = await setup(t, url => url.endsWith('/admin/logout') ? reply(401) : profile());
  await current().logout();
  assert.doesNotMatch(textContent(await render()), /비공개 문의/);
  assert.deepEqual(redirects, ['/admin-login']);
  assert.equal(window.location.href, '/admin/contacts', '로그인 이동은 화면 가드에서 한 번만 처리한다');
});
