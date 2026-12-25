const test = require('node:test');
const assert = require('node:assert/strict');
const { spawn, fork } = require('node:child_process');
const { createServer } = require('node:http');
const { once } = require('node:events');
const { setTimeout: delay } = require('node:timers/promises');
const { createClient } = require('@redis/client');

const revision = 'portfolio:v1:cache:revision';
const editing = 'portfolio:v1:cache:editing';

async function fixture(t) {
  const reserve = createServer().listen(0, '127.0.0.1');
  await once(reserve, 'listening');
  const port = reserve.address().port;
  await new Promise(resolve => reserve.close(resolve));
  const db = spawn(process.env.VALKEY_SERVER || 'redis-server', [
    '--bind', '127.0.0.1', '--port', String(port), '--save', '', '--appendonly', 'no',
  ], { stdio: 'ignore' });
  const stop = async () => {
    if (!db.pid || db.exitCode !== null || db.signalCode) return;
    const done = once(db, 'exit');
    db.kill();
    await done;
  };
  t.after(stop);
  await once(db, 'spawn');
  const client = createClient({ socket: { host: '127.0.0.1', port, reconnectStrategy: false } });
  client.on('error', () => {});
  t.after(() => { if (client.isOpen) client.destroy(); });
  for (let i = 0; ; i++) {
    try { await client.connect(); break; }
    catch (error) {
      if (i === 80) throw error;
      await delay(25);
    }
  }

  const state = { title: '첫 공개', status: 200, count: 0, headers: {} };
  const api = createServer(async (req, res) => {
    const item = { title: state.title, is_published: state.published ?? true };
    if (state.slug) item.slug = state.slug;
    const list = /^\/public\/(posts|projects)(\?|$)/.test(req.url);
    const result = { success: state.status === 200, data: list ? [item] : item };
    if (state.maintenance) result.maintenance = true;
    if (state.maintenance && req.url === '/public/settings') {
      delete result.maintenance;
      result.data = { maintenance_mode: true };
    }
    state.count++;
    res.writeHead(state.status, { 'content-type': 'application/json', ...state.headers });
    if (state.onRead) await state.onRead();
    res.end(JSON.stringify(result));
  }).listen(0, '127.0.0.1');
  await once(api, 'listening');
  t.after(() => { api.closeAllConnections(); api.close(); });
  const origin = 'http://127.0.0.1:' + api.address().port;
  const worker = () => {
    const proc = fork('tests/helpers/public-cache-worker.cjs', [], {
      execArgv: ['--require', './tests/helpers/register-typescript.cjs'],
      env: {
        ...process.env, INTERNAL_API_URL: origin, NEXT_PUBLIC_API_URL: origin,
        SERVER_PUBLIC_API_FALLBACK_URL: origin, PORTFOLIO_VALKEY_PORT: String(port),
        PORTFOLIO_WORKERS: '2', NEXT_PUBLIC_ISOLATED_PREVIEW: '', NODE_ENV: 'test',
      },
    });
    t.after(() => { if (proc.connected) proc.kill(); });
    return async (path, options, count) => {
      const response = once(proc, 'message', { signal: AbortSignal.timeout(6000) });
      proc.send({ path, options, count });
      const [message] = await response;
      return message;
    };
  };
  return { state, client, a: worker(), b: worker(), stop };
}

test('공개 응답을 두 프로세스가 공유하고 관리자 저장과 비공개 전환을 즉시 반영한다', async t => {
  const { state, client, a, b } = await fixture(t);
  const path = '/public/posts/hello';
  assert.equal((await a(path)).response.data.title, '첫 공개');
  assert.equal((await b(path)).response.data.title, '첫 공개');
  assert.equal(state.count, 1);
  const keys = await client.keys('portfolio:v1:web:*');
  assert.equal(keys.length, 1);
  assert.ok(await client.ttl(keys[0]) > 0);
  await client.multi().incr(revision).sAdd(editing, 'write-a').exec();
  await b(path);
  state.title = '수정 완료';
  await client.sRem(editing, 'write-a');
  assert.equal((await a(path)).response.data.title, '수정 완료');
  assert.equal((await b(path)).response.data.title, '수정 완료');
  assert.equal(state.count, 3);
  state.status = 404;
  await client.incr(revision);
  assert.equal((await a(path)).status, 404);
  assert.equal((await b(path)).status, 404);
  state.status = 200;
  state.title = '재공개';
  assert.equal((await b(path)).response.data.title, '재공개');
});

test('수정 전에 시작한 느린 조회가 비공개 전환 뒤에 이전 응답을 되살리지 않는다', async t => {
  const { state, client, a, b } = await fixture(t);
  const path = '/public/projects/example';
  const started = Promise.withResolvers();
  const release = Promise.withResolvers();
  state.onRead = () => { started.resolve(); return release.promise; };
  const pending = a(path);
  await Promise.race([started.promise, pending.then(() => assert.fail('느린 요청이 완료됨'))]);
  state.onRead = null;
  state.status = 404;
  await client.incr(revision);
  release.resolve();
  assert.equal((await pending).status, 404);
  assert.equal((await b(path)).status, 404);
});

test('공개 목록의 조건을 구분하고 프로필·설정·기여 등 공개 데이터만 저장한다', async t => {
  const { state, client, a, b } = await fixture(t);
  const pages = [
    ['/public/projects', { searchParams: { page: 1, limit: 50, featured: true, view: 'list', sort: 'created_at', order: 'desc', status: 'published' } }],
    ['/public/projects', { searchParams: { page: 2, limit: 50, featured: true, view: 'list', sort: 'created_at', order: 'desc', status: 'published' } }],
    ['/public/posts', { searchParams: { featured: false, view: 'list', limit: 2 } }],
    ['/public/skills/featured'], ['/public/skills'], ['/public/profile'], ['/public/experiences/timeline'],
    ['/public/settings'], ['/public/contributions'], ['/public/interests'],
    ['/public/tags', { searchParams: { type: 'project', popular: true } }],
  ];
  for (const [path, options] of pages) {
    await a(path, options);
    await b(path, options);
  }
  assert.equal(state.count, pages.length);
  const stored = (await client.keys('portfolio:v1:web:*')).length;
  assert.equal(stored, pages.length);
  state.title = '저장 금지';
  for (const [path, options] of [
    ['/admin/settings'], ['/public/contact'], ['/public/posts/a/comments'], ['/public/posts/a/view'],
    ['/public/profile', { init: { headers: { Authorization: 'Bearer example' } } }],
    ['/public/profile', { init: { headers: { Cookie: 'session=test' } } }],
    ['/public/profile', { init: { method: 'POST' } }], ['/public/profile', { revalidateSeconds: 0 }],
    ['/public/posts', { searchParams: { status: 'draft' } }],
    ['/public/posts', { searchParams: { search: '개인 검색어' } }],
  ]) {
    const before = state.count;
    await a(path, options);
    await b(path, options);
    assert.equal(state.count, before + 2, path);
  }
  state.published = false;
  await a('/public/posts/hidden');
  await b('/public/projects/hidden');
  state.published = true;
  state.headers = { 'set-cookie': 'example=value' };
  await b('/public/posts/cookie');
  state.headers = { 'cache-control': 'private' };
  await a('/public/posts/private');
  state.headers = { vary: 'Origin, Cookie' };
  await b('/public/posts/cookie-dependent');
  state.headers = { vary: 'Authorization' };
  await a('/public/posts/authorized');
  assert.equal((await client.keys('portfolio:v1:web:*')).length, stored);
});

test('Valkey가 종료돼도 API를 직접 읽으며 장애 응답을 저장하지 않는다', async t => {
  const { state, client, a, b, stop } = await fixture(t);
  state.status = 503;
  assert.equal((await a('/public/settings')).status, 503);
  assert.equal((await client.keys('portfolio:v1:web:*')).length, 0);
  state.status = 200;
  await a('/public/settings');
  await stop();
  state.title = '장애 중 최신 값';
  assert.equal((await a('/public/settings')).response.data.title, state.title);
  assert.equal((await b('/public/settings')).response.data.title, state.title);
});

test('연결만 살아 있고 응답이 멎어도 캐시를 기다리지 않고 최신 API 데이터를 반환한다', async t => {
  const { state, client, a } = await fixture(t);
  await a('/public/settings');
  state.title = '조회 지연 중 수정';
  await client.sendCommand(['CLIENT', 'PAUSE', '2000', 'ALL']);
  const before = Date.now();
  const result = await a('/public/settings');
  assert.equal(result.response.data.title, state.title);
  assert.ok(Date.now() - before < 1500);
});

test('커다란 본문과 잘못된 캐시, 점검 응답은 정상 캐시를 가리지 않는다', async t => {
  const { state, client, a } = await fixture(t);
  state.title = 'a'.repeat(300 * 1024);
  await a('/public/posts/big');
  assert.equal((await client.keys('portfolio:v1:web:*')).length, 0);
  state.maintenance = true;
  state.title = '점검 중';
  await a('/public/projects');
  await a('/public/settings');
  assert.equal((await client.keys('portfolio:v1:web:*')).length, 0);
  state.maintenance = false;
  state.title = '변경 전';
  await a('/public/settings');
  const [key] = await client.keys('portfolio:v1:web:*');
  await client.set(key, '{');
  state.title = '변경 후';
  assert.equal((await a('/public/settings')).response.data.title, state.title);
  assert.ok(await client.ttl(key) > 0);
});

test('조회수 변경은 다른 종류의 캐시를 유지하면서 목록과 상세에 즉시 반영된다', async t => {
  const { state, client, a, b } = await fixture(t);
  for (const [resource, group, other] of [['posts', 'blog', 'projects'], ['projects', 'projects', 'posts']]) {
    const list = '/public/' + resource;
    const detail = list + '/item';
    const unrelated = '/public/' + other + '/different';
    const options = { searchParams: { view: 'list', limit: 50 } };
    await a(list, options);
    await a(detail);
    await a(unrelated);
    const before = state.count;
    state.title = '변경 ' + resource;
    await client.incr(revision + ':' + group);
    assert.equal((await b(list, options)).response.data[0].title, state.title);
    assert.equal((await b(detail)).response.data.title, state.title);
    await b(unrelated);
    await a(list, options);
    await a(detail);
    assert.equal(state.count, before + 2);
  }
});

test('조회수 변경 전에 시작한 느린 목록은 이전 값을 다시 저장하지 않는다', async t => {
  const { state, client, a, b } = await fixture(t);
  const started = Promise.withResolvers();
  const release = Promise.withResolvers();
  state.onRead = () => { started.resolve(); return release.promise; };
  const pending = a('/public/projects');
  await Promise.race([started.promise, pending.then(() => assert.fail('느린 요청이 완료됨'))]);
  state.onRead = null;
  state.title = '추가 조회 반영';
  await client.incr(revision + ':projects');
  release.resolve();
  assert.equal((await pending).response.data[0].title, state.title);
  assert.equal((await b('/public/projects')).response.data[0].title, state.title);
});

test('두 워커의 공개 요청 16개는 워커당 한 번만 읽고 비공개 응답과 편집 중 요청은 공유하지 않는다', async t => {
  const { state, client, a, b } = await fixture(t);
  await Promise.all([a('/public/settings'), b('/public/settings')]);
  const before = state.count;
  state.onRead = () => delay(70);
  const path = '/public/posts';
  const opts = { searchParams: { projection: 'cards', view: 'list', limit: 50 } };
  const batches = await Promise.all([a(path, opts, 8), b(path, opts, 8)]);
  assert.equal(state.count - before, 2);
  assert.equal(batches.flatMap(r => r.batch).length, 16);
  state.onRead = () => delay(10);
  for (const headers of [{ 'set-cookie': 'private=1' }, { vary: 'Authorization' }, { 'cache-control': 'private' }]) {
    state.headers = headers;
    const start = state.count;
    await a('/public/profile', undefined, 4);
    assert.equal(state.count - start, 4);
  }
  state.headers = {};
  await client.sAdd(editing, 'draft');
  const start = state.count;
  await a(path, opts, 4);
  assert.equal(state.count - start, 4);
});

test('웹 상세 조회수 갱신은 목록과 해당 주소만 바꾸고 다른 상세는 보존한다', async t => {
  const { state, client, a, b } = await fixture(t);
  const { createHash } = require('node:crypto');
  for (const [resource, group] of [['posts', 'blog'], ['projects', 'projects']]) {
    const root = '/public/' + resource;
    const detail = { searchParams: { projection: 'detail' } };
    const list = { searchParams: { view: 'list', projection: 'home', featured: true, limit: 2 } };
    state.title = '기존 상세';
    await a(root, list);
    await a(root + '/item', detail);
    await a(root + '/other', detail);
    const start = state.count;
    state.title = '새 조회수';
    const key = revision + ':' + group + ':detail:' + createHash('sha256').update('item').digest('hex');
    await client.multi().incr(revision + ':' + group).set(key, 'new', { EX: 120 }).exec();
    assert.equal((await b(root + '/other', detail)).response.data.title, '기존 상세');
    assert.equal((await b(root + '/item', detail)).response.data.title, '새 조회수');
    assert.equal((await b(root, list)).response.data[0].title, '새 조회수');
    assert.equal(state.count - start, 2);
  }
});

test('주소가 다른 별칭과 변경 중 늦게 끝난 상세는 재사용하지 않는다', async t => {
  const { state, client, a, b } = await fixture(t);
  const opts = { searchParams: { projection: 'detail' } };
  state.slug = 'item';
  await a('/public/posts/ITEM', opts);
  state.title = '수정';
  assert.equal((await b('/public/posts/ITEM', opts)).response.data.title, '수정');
  const started = Promise.withResolvers(), release = Promise.withResolvers();
  state.onRead = () => { started.resolve(); return release.promise; };
  const pending = a('/public/posts/item', opts, 6);
  await started.promise;
  state.onRead = null;
  state.title = '저장 완료';
  await client.incr(revision);
  release.resolve();
  const { batch } = await pending;
  assert.ok(batch.every(item => item.data.title === '저장 완료'));
  assert.equal((await b('/public/posts/item', opts)).response.data.title, '저장 완료');
});
