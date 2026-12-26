const { test } = require('node:test');
const assert = require('node:assert/strict');
const { createHarness, loadWithMocks } = require('./helpers/react-harness.cjs');
const { cardParams } = require('@/lib/public-content-list');

test('화면 조회는 필터의 쉼표와 검색 특수문자를 분리하고 정렬 방향을 유지한다', () => {
  const query = { page: 3, sort: 'title', filters: ['Node.js, TS', 'C++'], search: ' 100%_ ' };
  assert.deepEqual(cardParams(query, 6), {
    view: 'list', projection: 'cards', page: 3, limit: 6, sort: 'title', order: 'asc',
    search: '100%_', filter: '["Node.js, TS","C++"]',
  });
});

test('대규모 목록은 요청한 페이지와 가장 최근 검색만 반영하고 이전 응답을 무시한다', async t => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const harness = createHarness();
  const requests = [];
  const { useCardPage } = loadWithMocks(require.resolve('@/lib/use-card-page'), {
    react: harness.react,
    '@/lib/public-api': { api: { get(endpoint, params) {
      const pending = Promise.withResolvers();
      requests.push({ endpoint, params, ...pending });
      return pending.promise;
    } } },
  });
  t.after(() => harness.cleanup());
  const original = { page: 1, search: '', filters: [], sort: 'created_at' };
  const seed = { items: [{ id: 1 }], total: 25001, facets: { technologies: ['SQL'] } };
  const render = async query => {
    harness.mount(() => useCardPage('/public/projects', seed, original, { ...original, ...query }, 6));
    await harness.flush();
  };
  await render({});
  assert.equal(harness.tree().items[0].id, 1);
  assert.equal(requests.length, 0);
  await render({ page: 2 });
  t.mock.timers.tick(0);
  assert.equal(requests[0].params.page, 2);
  assert.equal(requests[0].params.limit, 6);
  await render({ search: 'ㄱ' });
  await render({ search: 'ㄱㅂ' });
  t.mock.timers.tick(200);
  assert.equal(requests.length, 2);
  assert.equal(requests[1].params.search, 'ㄱㅂ');
  requests[1].resolve({ success: true, data: [{ id: 21 }], pagination: { total: 1 }, facets: seed.facets });
  await harness.flush();
  requests[0].resolve({ success: true, data: [{ id: 17 }], pagination: { total: 25001 }, facets: seed.facets });
  await harness.flush();
  assert.equal(harness.tree().items[0].id, 21);
  assert.equal(harness.tree().total, 1);
  assert.equal(harness.tree().loading, false);
  await render({ search: '오류' });
  t.mock.timers.tick(200);
  requests.at(-1).reject(new Error('실패'));
  await harness.flush();
  assert.ok(harness.tree().error);
  await render({});
  assert.equal(harness.tree().items[0].id, 1);
  assert.equal(harness.tree().error, undefined);
});

test('작은 목록의 동점 순서가 URL로 다시 연 API 페이지와 같다', () => {
  const { compareCards } = require('@/lib/content-summary');
  const rows = [
    { id: 1, title: '글', is_featured: null, created_at: '2026-12-21T00:00:00Z', view_count: 3 },
    { id: 2, title: '글', is_featured: 1, created_at: '2026-12-19T00:00:00Z', view_count: 3 },
    { id: 3, title: '글', is_featured: 0, created_at: '2026-12-21T00:00:00Z', view_count: 3 },
    { id: 4, title: '글', is_featured: 0, created_at: '2026-12-21T00:00:00Z', view_count: 3 },
    { id: 5, title: '글', is_featured: 0, created_at: '2026-12-22T00:00:00Z', view_count: 3 },
  ];
  for (const sort of ['title', 'display_order', 'view_count']) {
    assert.deepEqual(rows.toSorted(compareCards(sort)).map(row => row.id), [2, 5, 4, 3, 1]);
  }
  const posts = rows.map(row => row.id === 2 ? { ...row, published_at: '2026-12-22 09:00:00' } : row);
  assert.deepEqual(posts.toSorted(compareCards('published_at')).map(row => row.id), [2, 5, 4, 3, 1]);
  assert.deepEqual(posts.toSorted(compareCards('created_at')).map(row => row.id), [5, 4, 3, 1, 2]);
});
