const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { JSDOM } = require('jsdom');
const { createHarness, loadWithMocks } = require('./helpers/react-harness.cjs');

function setup(t) {
  const dom = new JSDOM('', { url: 'https://noonday.test/', referrer: 'https://www.google.com/search?q=secret' });
  const { window } = dom;
  const requests = [];
  const previous = { window: global.window, document: global.document, fetch: global.fetch };
  Object.assign(global, {
    window, document: window.document,
    fetch: async (url, init) => {
      requests.push({ url, ...init, data: JSON.parse(init.body) });
      throw new Error('수집 서버 연결 실패');
    },
  });
  const harness = createHarness();
  let pathname = '/';
  const Tracker = loadWithMocks(path.resolve(__dirname, '../src/components/site/VisitTracker.tsx'), {
    react: harness.react,
    'next/navigation': { usePathname: () => pathname },
    '@/lib/api-config': { getClientApiBaseUrl: () => 'https://api.noonday.test' },
  }).VisitTracker;
  t.after(() => { harness.cleanup(); window.close(); Object.assign(global, previous); });
  return {
    window, requests,
    async visit(url) {
      window.history.pushState({}, '', url);
      pathname = window.location.pathname;
      harness.mount(Tracker);
      await harness.flush();
    },
  };
}

test('홈 → 프로젝트 → 블로그 → 홈은 한 방문자와 서로 다른 네 조회로 남고 검색·해시 변경은 제외된다', async t => {
  const { visit, requests } = setup(t);
  for (const url of ['/', '/projects', '/projects?q=private', '/blog', '/blog#results', '/']) await visit(url);
  assert.deepEqual(requests.map(r => r.data.path), ['/', '/projects', '/blog', '/']);
  assert.equal(new Set(requests.map(r => r.data.visitorId)).size, 1);
  assert.match(requests[0].data.visitorId, /^[\da-f-]{36}$/);
  assert.equal(new Set(requests.map(r => r.data.eventId)).size, 4);
  assert.equal(requests[0].data.referrer, 'www.google.com');
  assert.equal(requests[1].data.referrer, 'noonday.test');
  for (const request of requests) {
    assert.equal(request.url, 'https://api.noonday.test/public/visits');
    assert.equal(request.method, 'POST');
    assert.equal(request.referrerPolicy, 'no-referrer');
    assert.doesNotMatch(request.body, /secret|private|#results/);
  }
});

test('로그인한 관리자와 관리자 경로는 기록하지 않고, 복원된 공개 페이지를 한 번만 기록한다', async t => {
  const { visit, requests, window } = setup(t);
  window.localStorage.setItem('admin_token', 'test-admin');
  await visit('/');
  window.localStorage.clear();
  await visit('/admin');
  await visit('/admin-login');
  assert.equal(requests.length, 0);
  await visit('/contact');
  window.dispatchEvent(new window.PageTransitionEvent('pageshow', { persisted: false }));
  window.dispatchEvent(new window.PageTransitionEvent('pageshow', { persisted: true }));
  assert.equal(requests.length, 2);
  assert.equal(requests[0].data.visitorId, requests[1].data.visitorId);
});

test('숨은 사전 렌더링은 활성화 시에만 집계하고 저장소가 차단돼도 페이지 이용을 막지 않는다', async t => {
  const { window, visit, requests } = setup(t);
  window.document.prerendering = true;
  await visit('/blog');
  assert.equal(requests.length, 0);
  window.document.prerendering = false;
  window.document.dispatchEvent(new window.Event('prerenderingchange'));
  assert.equal(requests.length, 1);
  Object.defineProperty(window, 'localStorage', { get() { throw new Error('차단'); } });
  await visit('/projects');
  assert.equal(requests.length, 1);
});
