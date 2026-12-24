const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const React = require('react');
const { act } = React;
const { JSDOM } = require('jsdom');
const { loadWithMocks } = require('./helpers/react-harness.cjs');

const stats = {
  today: '2026-12-23', from: '2026-12-17', to: '2026-12-23', country: '',
  todayStats: { visitors: 1, views: 1 }, total: { visitors: 5, views: 10 },
  selected: { visitors: 2, views: 4 },
  daily: [{ key: '2026-12-17', visitors: 2, views: 3 }, { key: '2026-12-23', visitors: 1, views: 1 }],
  countries: [{ key: 'KR', visitors: 2, views: 4 }],
  pages: [{ key: '/projects/sample', visitors: 2, views: 4 }], devices: [], sources: [],
};

async function render(t, { role = 'editor', allowed = true, get } = {}) {
  const previous = { window: global.window, document: global.document, IS_REACT_ACT_ENVIRONMENT: global.IS_REACT_ACT_ENVIRONMENT };
  const dom = new JSDOM('<div id="root"></div>', { url: 'https://noonday.test/admin/analytics' });
  Object.assign(global, { window: dom.window, document: dom.window.document, IS_REACT_ACT_ENVIRONMENT: true });
  const calls = [];
  const { createRoot } = require('react-dom/client');
  const root = createRoot(document.querySelector('#root'));
  t.after(async () => {
    await act(async () => root.unmount());
    dom.window.close();
    Object.assign(global, previous);
  });
  const Page = loadWithMocks(path.resolve(__dirname, '../src/app/admin/analytics/page.tsx'), {
    '@/contexts/AdminContext': { usePermission: p => allowed && p === 'dashboard.read', useRole: r => r === role },
    '@/lib/api': { authApi: { get: async (url, params) => {
      calls.push({ url, params });
      if (get) return get(url, params);
      return { success: true, data: url.endsWith('/ips')
        ? { page: 1, hasNext: false, rows: [{ ip: '203.0.113.9', country: 'KR', views: 3, visitors: 1, lastSeen: '2026-12-23T00:00:00Z' }] }
        : stats };
    } } },
  }).default;
  await act(async () => root.render(React.createElement(Page)));
  return {
    calls,
    async click(text) {
      const button = [...document.querySelectorAll('button')].find(el => el.textContent.trim() === text);
      assert.ok(button, '버튼을 찾을 수 없습니다 ' + text);
      await act(async () => button.click());
    },
  };
}

test('공백 날짜는 0으로 표시하고 일별 순방문자의 합을 기간 순방문자로 사용하지 않는다', () => {
  const { dailySeries } = require('../src/app/admin/analytics/report');
  const days = dailySeries(stats);
  assert.equal(days.length, 7);
  assert.deepEqual(days[1], { key: '2026-12-18', visitors: 0, views: 0 });
  assert.deepEqual(dailySeries({ ...stats, from: null, daily: [] }), []);
  assert.equal(dailySeries({ ...stats, from: null })[0].key, '2026-12-17');
});

test('권한이 없으면 방문 통계를 요청하지 않는다', async t => {
  const { calls } = await render(t, { allowed: false });
  assert.match(document.body.textContent, /권한/);
  assert.equal(calls.length, 0);
});

test('날짜별 표에서 일자를 고르면 해당 날짜 필터를 적용하고 보고서 처음으로 돌아간다', async t => {
  const { click, calls } = await render(t);
  let top;
  window.scrollTo = options => { top = options.top; };
  await click('2026.12.23');
  assert.deepEqual(calls.at(-1).params, { period: 'custom', from: stats.today, to: stats.today });
  assert.equal(top, 0);
  assert.equal(document.activeElement, document.querySelector('h1'));
});

test('큰 조회수의 축 눈금은 만 단위로 줄여도 표에는 정확한 수를 표시한다', async t => {
  const data = { ...stats, daily: [{ key: stats.today, visitors: 121, views: 19999 }], selected: { visitors: 121, views: 19999 } };
  await render(t, { get: async () => ({ success: true, data }) });
  assert.match(document.body.textContent, /2만/);
  assert.match(document.querySelector('table').textContent, /19,999/);
});

test('일반 관리자는 기간·국가별 지표를 보지만 IP 원문과 요청 버튼을 받지 않는다', async t => {
  const { click, calls } = await render(t);
  assert.match(document.body.textContent, /대한민국/);
  assert.match(document.body.textContent, /\/projects\/sample/);
  assert.ok(![...document.querySelectorAll('button')].some(button => button.textContent.includes('접속 IP')));
  await click('30일');
  assert.deepEqual(calls.at(-1).params, { period: '30d' });
  const country = document.querySelector('select[aria-label="국가 선택"]');
  await act(async () => {
    country.value = 'KR';
    country.dispatchEvent(new window.Event('change', { bubbles: true }));
  });
  assert.equal(calls.at(-1).params.period, '30d');
  assert.equal(calls.at(-1).params.country, 'KR');
  assert.ok(calls.every(call => call.url === '/admin/analytics'));
});

test('최고 관리자가 명시적으로 열어야 IP를 조회하고 닫으면 원문을 화면에서 지운다', async t => {
  const { calls, click } = await render(t, { role: 'super_admin' });
  assert.equal(calls.length, 1);
  await click('접속 IP');
  assert.equal(calls.at(-1).url, '/admin/analytics/ips');
  assert.match(document.body.textContent, /203\.0\.113\.9/);
  await click('통계 요약');
  assert.doesNotMatch(document.body.textContent, /203\.0\.113\.9/);
});

test('이전에 요청한 기간의 응답이 늦게 도착해도 최근 결과가 유지된다', async t => {
  let finish;
  const { click } = await render(t, { get: async (_, params) => {
    if (params.period === '30d') return new Promise(resolve => { finish = resolve; });
    return { success: true, data: stats };
  } });
  await click('30일');
  await click('오늘');
  await act(async () => finish({ success: true, data: { ...stats, pages: [] } }));
  assert.match(document.body.textContent, /\/projects\/sample/);
});

const history = {
  dataset: 'legacy', from: '2026-12-15', to: '2026-12-23', country: '',
  window: { start: '2026-12-15T09:59:26+09:00', end: '2026-12-23T18:40:21+09:00' },
  selected: { uniqueIps: 2, requests: 4 },
  daily: [{ key: '2026-12-23', uniqueIps: 2, requests: 4 }],
  countries: [{ key: 'KR', uniqueIps: 2, requests: 4 }],
  pages: [{ key: '/blog/post', uniqueIps: 1, requests: 3 }, { key: '/projects/app', uniqueIps: 1, requests: 1 }],
};

test('이전 로그에서 조회 요청·고유 IP만 표시하고 날짜와 국가 선택을 별도로 보낸다', async t => {
  const { click, calls } = await render(t, { get: async (_, params) => ({
    success: true, data: params.dataset === 'legacy' ? history : stats,
  }) });
  window.scrollTo = () => {};
  await click('이전 로그');
  assert.deepEqual(calls.at(-1).params, { dataset: 'legacy', period: 'all' });
  const text = document.body.textContent;
  assert.match(text, /18:40:21/);
  assert.match(text, /조회 요청4건/);
  assert.match(text, /고유 IP2개/);
  assert.match(text, /블로그3건/);
  assert.match(text, /프로젝트1건/);
  assert.doesNotMatch(text, /오늘 방문자|누적|순방문자|유입 경로|기기별|접속 IP$/);
  assert.equal(document.querySelector('input[type="range"]').getAttribute('aria-valuetext'), '2026-12-23 고유 IP 2개 조회 요청 4건');
  await click('2026.12.23');
  assert.equal(document.querySelector('input[type="date"]').min, '2026-12-15');
  await click('KR대한민국');
  assert.deepEqual(calls.at(-1).params, { dataset: 'legacy', period: 'custom', country: 'KR', from: stats.today, to: stats.today });
  assert.ok(calls.every(call => call.url === '/admin/analytics'));
  await click('배포 이후');
  assert.deepEqual(calls.at(-1).params, { period: '7d' });
  assert.match(document.body.textContent, /순방문자/);
});

test('이전 로그의 원문 IP는 최고 관리자가 직접 열고 통계를 바꾸면 즉시 닫힌다', async t => {
  const { click, calls } = await render(t, { role: 'super_admin', get: async (url, params) => ({
    success: true, data: url.endsWith('/ips')
      ? { dataset: 'legacy', page: 1, hasNext: false, rows: [{ ip: '192.0.2.5', country: 'KR', requests: 3, lastSeen: '2026-12-23T07:00:00Z' }] }
      : params.dataset === 'legacy' ? history : stats,
  }) });
  await click('이전 로그');
  assert.ok(!calls.some(call => call.url.endsWith('/ips')));
  await click('접속 IP');
  assert.deepEqual(calls.at(-1).params, { dataset: 'legacy', period: 'all', page: 1 });
  assert.match(document.body.textContent, /192\.0\.2\.5/);
  assert.match(document.body.textContent, /3건/);
  assert.doesNotMatch(document.body.textContent, /NaN|방문자/);
  await click('배포 이후');
  assert.doesNotMatch(document.body.textContent, /192\.0\.2\.5/);
  assert.equal(calls.filter(call => call.url.endsWith('/ips')).length, 1);
});

test('이전 로그 요청에 배포 이후 응답이 오면 잘못된 수치를 표시하지 않는다', async t => {
  const { click } = await render(t);
  await click('이전 로그');
  assert.match(document.body.textContent, /불러오지 못했습니다/);
  assert.doesNotMatch(document.body.textContent, /누적 방문자|\/projects\/sample/);
});
