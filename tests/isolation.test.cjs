const assert = require('node:assert/strict');
const test = require('node:test');
const config = require('../src/lib/api-config.ts');

test('격리 미리보기에서 방문 기록은 로컬로 끝나고 관리자 통계는 인증된 요청에만 응답한다', async () => {
  const route = require('../scripts/isolated-api.js').createFixtureRouter();
  assert.equal((await route({ method: 'POST', path: '/public/visits' })).status, 204);
  for (const path of ['/admin/analytics', '/admin/analytics/ips']) {
    assert.equal((await route({ path })).status, 401);
    const { body } = await route({ path, authorization: 'Bearer isolated-fixture-token' });
    assert.equal(body.success, true);
    assert.equal(body.data.dataset, 'live');
    const old = await route({ path: path + '?dataset=legacy&period=all', authorization: 'Bearer isolated-fixture-token' });
    assert.equal(old.body.data.dataset, 'legacy');
    if (path.endsWith('/ips')) assert.equal(old.body.data.rows[0].recordId, 17);
    else assert.deepEqual(old.body.data.selected, { requests: 2, uniqueIps: 1 });
  }
  const path = '/admin/analytics/ips/pages?dataset=legacy&recordId=17&order=timeline';
  assert.equal((await route({ path })).status, 401);
  const detail = await route({ path, authorization: 'Bearer isolated-fixture-token' });
  assert.equal(detail.body.data.rows.length, 2);
  assert.equal(detail.body.data.rows[0].position, 1);
  assert.ok(!JSON.stringify(detail.body.data).includes('192.0.2.'));
});

const keys = ['NODE_ENV', 'NEXT_PUBLIC_ISOLATED_PREVIEW', 'NEXT_PUBLIC_API_URL', 'INTERNAL_API_URL', 'SERVER_PUBLIC_API_FALLBACK_URL'];
function environment(values, run) {
  const previous = Object.fromEntries(keys.map((key) => [key, process.env[key]]));
  try {
    keys.forEach((key) => { delete process.env[key]; });
    Object.assign(process.env, values);
    return run();
  } finally {
    keys.forEach((key) => {
      if (previous[key] === undefined) delete process.env[key];
      else process.env[key] = previous[key];
    });
  }
}

test('isolated preview refuses external, relative, credentialed and missing API destinations', () => {
  const getters = [config.getClientApiBaseUrl, config.getServerApiBaseUrl, config.getServerPublicApiFallbackBaseUrl];
  const destinations = ['https://example.com', '/api', '//example.com', 'http://localhost.example.com', 'http://127.0.0.1@external.invalid', 'http://user:pass@127.0.0.1', 'ftp://127.0.0.1', ''];
  for (const getter of getters) {
    for (const destination of destinations) {
      environment({ NEXT_PUBLIC_ISOLATED_PREVIEW: '1', NEXT_PUBLIC_API_URL: destination, INTERNAL_API_URL: destination, SERVER_PUBLIC_API_FALLBACK_URL: destination }, () => {
        assert.throws(() => getter(), /isolated preview/i, `${getter.name}: ${destination}`);
      });
    }
  }
});

test('isolated preview accepts only explicit loopback URLs for each destination', () => {
  environment({ NEXT_PUBLIC_ISOLATED_PREVIEW: '1', NEXT_PUBLIC_API_URL: 'http://127.0.0.1:4319/', INTERNAL_API_URL: 'http://localhost:4319', SERVER_PUBLIC_API_FALLBACK_URL: 'http://[::1]:4319' }, () => {
    assert.equal(config.getClientApiBaseUrl(), 'http://127.0.0.1:4319');
    assert.equal(config.getServerApiBaseUrl(), 'http://localhost:4319');
    assert.equal(config.getServerPublicApiFallbackBaseUrl(), 'http://[::1]:4319');
  });
});

test('normal deployment retains public defaults and relative client URL behavior', () => {
  environment({}, () => assert.equal(config.getClientApiBaseUrl(), 'https://api.noonday.io'));
  environment({ NEXT_PUBLIC_API_URL: '/api' }, () => {
    assert.equal(config.getClientApiBaseUrl(), '/api');
    assert.equal(config.getServerApiBaseUrl(), 'http://127.0.0.1:3333');
    assert.equal(config.getServerPublicApiFallbackBaseUrl(), 'https://api.noonday.io');
  });
  environment({
    NODE_ENV: 'production',
    NEXT_PUBLIC_API_URL: 'https://api.example.com',
    INTERNAL_API_URL: 'http://127.0.0.1:3333',
    SERVER_PUBLIC_API_FALLBACK_URL: 'https://fallback.example.com',
  }, () => {
    assert.equal(config.getServerApiBaseUrl(), 'http://127.0.0.1:3333');
    assert.equal(config.getServerPublicApiFallbackBaseUrl(), 'https://fallback.example.com');
  });
});

test('개발 기본 주소는 브라우저와 Next 서버가 같은 로컬 API를 사용한다', () => {
  environment({ NODE_ENV: 'development' }, () => {
    const localApi = 'http://127.0.0.1:3333';
    assert.equal(config.getClientApiBaseUrl(), localApi);
    assert.equal(config.getServerApiBaseUrl(), localApi);
  });
});

test('개발 서버와 로컬 빌드는 API 실패 시 외부 API를 호출하지 않는다', async t => {
  const localApi = 'http://127.0.0.1:3333';
  const send = t.mock.method(global, 'fetch', async () => new Response('{"success":false}', {
    status: 404,
    headers: { 'Content-Type': 'application/json' },
  }));
  t.mock.method(console, 'warn', () => {});
  const { serverFetch } = require('../src/lib/server-fetch.ts');

  for (const env of [
    { NODE_ENV: 'development', INTERNAL_API_URL: localApi },
    { NODE_ENV: 'production', NEXT_PUBLIC_API_URL: localApi, INTERNAL_API_URL: localApi, SERVER_PUBLIC_API_FALLBACK_URL: 'https://example.com' },
  ]) {
    await assert.rejects(environment(env, () => serverFetch('/public/posts/missing')), { status: 404 });
  }
  assert.deepEqual(send.mock.calls.map(call => call.arguments[0]), Array(2).fill(`${localApi}/public/posts/missing`));
});

test('outbound guard rejects public IPs, DNS names and redirect targets before transport', async () => {
  const { assertLocalDestination } = require('../scripts/isolated-network.js');
  for (const value of ['https://example.com', 'http://10.0.0.1', 'http://127.0.0.1.example.com', 'file:///tmp/file']) {
    assert.throws(() => assertLocalDestination(value), /blocked/i);
  }
  assert.doesNotThrow(() => assertLocalDestination('http://127.0.0.1:4319/public/profile'));
});

test('installed outbound guard blocks actual fetch, TCP and DNS entry points before transport', () => {
  const { spawnSync } = require('node:child_process');
  const path = require('node:path');
  const result = spawnSync(process.execPath, ['--require', path.resolve(__dirname, '../scripts/isolated-network.js'), '-e', `
    const assert = require('node:assert/strict');
    assert.throws(() => fetch('https://external.invalid'), /blocked/);
    assert.throws(() => require('node:net').connect({ host: '203.0.113.1', port: 443 }), /blocked/);
    assert.throws(() => require('node:dns').lookup('external.invalid', () => {}), /blocked/);
  `], { env: { ...process.env, NEXT_PUBLIC_ISOLATED_PREVIEW: '1' }, encoding: 'utf8', windowsHide: true });
  assert.equal(result.status, 0, result.stderr);
});

test('Windows NODE_OPTIONS preload survives Node option parsing in a child process', () => {
  const { spawnSync } = require('node:child_process');
  const path = require('node:path');
  const { getGuardNodeOptions } = require('../scripts/isolated-network.js');
  const result = spawnSync(process.execPath, ['-e', 'if (!globalThis.__isolatedNetworkGuard) process.exit(2)'], {
    env: { ...process.env, NEXT_PUBLIC_ISOLATED_PREVIEW: '1', NODE_OPTIONS: getGuardNodeOptions(path.resolve(__dirname, '../scripts/isolated-network.js')) },
    encoding: 'utf8', windowsHide: true,
  });
  assert.equal(result.status, 0, result.stderr);
});

test('fixture authentication, CRUD, contact and views use in-memory explicit test data', async () => {
  const { createFixtureRouter } = require('../scripts/isolated-api.js');
  const route = createFixtureRouter();
  const request = (method, path, body, token) => route({ method, path, body, authorization: token && `Bearer ${token}` });
  assert.equal((await request('GET', '/admin/tags')).status, 401);
  assert.equal((await request('POST', '/admin/login', { username: 'fixture-admin', password: 'wrong' })).status, 401);
  const login = await request('POST', '/admin/login', { username: 'fixture-admin', password: 'fixture-only-password' });
  const token = login.body.data.token;
  assert.ok(token);
  assert.ok(login.body.data.refreshToken);
  assert.equal((await request('GET', '/admin/me', null, token)).body.data.user.username, 'fixture-admin');
  const created = await request('POST', '/admin/tags', { name: '[검증] 생성', slug: 'test-created', type: 'general' }, token);
  const id = created.body.data.id;
  await request('PUT', `/admin/tags/${id}`, { name: '[검증] 수정' }, token);
  assert.ok((await request('GET', '/admin/tags', null, token)).body.data.some((tag) => tag.name === '[검증] 수정'));
  await request('DELETE', `/admin/tags/${id}`, null, token);
  assert.ok(!(await request('GET', '/admin/tags', null, token)).body.data.some((tag) => tag.id === id));
  const contact = await request('POST', '/public/contact', { name: '[검증] 방문자', email: 'fixture@example.invalid', message: '로컬 검증 문의' });
  assert.equal(contact.body.success, true);
  assert.ok((await request('GET', '/admin/contacts', null, token)).body.data.some((item) => item.id === contact.body.data.id));
  const before = (await request('GET', '/public/projects/fixture-project-1')).body.data.view_count;
  assert.deepEqual((await request('POST', '/public/projects/fixture-project-1/view')).body.data, { counted: true, view_count: before + 1 });
  assert.deepEqual((await request('POST', '/public/projects/fixture-project-1/view')).body.data, { counted: false, view_count: before + 1 });
  assert.equal((await request('GET', '/public/projects/fixture-project-1')).body.data.view_count, before + 1);
  const post = (await request('GET', '/public/posts/fixture-post-1')).body.data;
  assert.equal(post.reading_time, 3);
  assert.deepEqual((await request('POST', '/public/posts/fixture-post-1/view')).body.data, { counted: true, view_count: post.view_count + 1 });
  assert.deepEqual((await request('POST', '/public/posts/fixture-post-1/view')).body.data, { counted: false, view_count: post.view_count + 1 });
  assert.equal((await request('GET', '/public/projects?search=does-not-exist')).body.data.length, 0);
  assert.equal((await request('GET', '/public/projects?limit=2&page=2')).body.data.length, 2);
  assert.equal((await request('GET', '/undefined-fixture')).status, 404);
});

test('격리 미리보기에서 대표 PR과 링크를 저장하면 공개 목록만 선택 순서대로 바뀐다', async () => {
  const route = require('../scripts/isolated-api.js').createFixtureRouter();
  const admin = (path = '', method = 'GET', body) => route({
    method, path: '/admin/contributions' + path, authorization: 'Bearer isolated-fixture-token', body,
  });
  const home = async () => (await route({ path: '/public/contributions' })).body;
  const first = (await admin()).body.data[0];
  for (let number = 2; number <= 5; number++) {
    await admin('', 'POST', { ...first, title: '기여 ' + number, pr_url: 'https://example.invalid/pull/' + number });
  }
  const { data, showcase } = (await admin()).body;
  assert.equal(showcase, null);
  assert.equal(data.length, 5);
  assert.equal((await home()).data.length, 3);
  const link = { project_name: 'Example', pulls_url: 'https://github.com/example/project/pulls?q=is%3Apr+author%3Adev' };
  const chosen = [data[4].id, data[1].id];
  const save = featured_ids => admin('/showcase', 'PUT', { featured_ids, ...link });
  assert.equal((await save(chosen)).status, 200);
  assert.deepEqual((await admin()).body.showcase.featured_ids, chosen);
  assert.deepEqual((await home()).data.map(item => item.id), chosen);
  assert.deepEqual((await home()).showcase, link);
  await admin('/' + chosen[1], 'DELETE');
  assert.deepEqual((await admin()).body.showcase.featured_ids, [first.id]);
  assert.deepEqual((await home()).data, [first]);
  assert.equal((await save([])).status, 200);
  assert.deepEqual((await home()).data, []);
  assert.deepEqual((await home()).showcase, link);
  assert.equal((await admin()).body.data.length, 4);
});

test('fixture tags honor type filters and retain distinct project/general options', async () => {
  const { createFixtureRouter } = require('../scripts/isolated-api.js');
  const route = createFixtureRouter();
  const groups = [];
  for (const type of ['project', 'general', 'blog']) {
    const response = await route({ method: 'GET', path: `/public/tags?type=${type}&popular=true` });
    assert.equal(response.status, 200);
    assert.ok(response.body.data.length >= 2, `${type} needs two selectable tags`);
    assert.ok(response.body.data.every((tag) => tag.type === type), `${type} returned a tag of another type`);
    groups.push(response.body.data);
  }
  const options = groups.slice(0, 2).flat().map((tag) => tag.name);
  assert.equal(new Set(options).size, options.length, 'project and general filters must not duplicate names');
});

test('fixture 편집 저장은 태그 이름을 기존 메타데이터로 복원해 반복 편집을 지원한다', async () => {
  const route = require('../scripts/isolated-api.js').createFixtureRouter();
  const authorization = 'Bearer isolated-fixture-token';
  for (const endpoint of ['/admin/blog/posts/slug/fixture-post-1', '/admin/projects/slug/fixture-project-1']) {
    for (let attempt = 0; attempt < 2; attempt++) {
      const saved = await route({ method: 'PUT', path: endpoint, authorization, body: { tags: ['TypeScript', '로컬 검증'] } });
      assert.equal(saved.status, 200);
      const loaded = await route({ method: 'GET', path: endpoint, authorization });
      assert.deepEqual(loaded.body.data.tags.map(tag => tag.name), ['TypeScript', '로컬 검증']);
      assert.ok(loaded.body.data.tags.every(tag => typeof tag.id === 'string' && typeof tag.type === 'string'));
    }
  }
});

test('fixture 장애 주입은 검증 토큰을 요구하고 지정 상세에만 한 번 실패한 뒤 원래 데이터로 복구한다', async () => {
  const { createFixtureRouter } = require('../scripts/isolated-api.js');
  const route = createFixtureRouter();
  const request = (method, path, body = {}, authorization = 'Bearer isolated-fixture-token') => route({ method, path, body, authorization });
  assert.equal((await request('POST', '/__fixture/faults', { path: '/public/projects/fixture-project-1', status: 503 }, '')).status, 401);
  assert.equal((await request('POST', '/__fixture/faults', { path: '/admin/users', status: 503 })).status, 400);
  assert.equal((await request('POST', '/__fixture/faults', { path: '/public/projects/fixture-project-1', status: 503 })).status, 200);
  assert.equal((await request('GET', '/public/projects/fixture-project-2')).status, 200);
  assert.equal((await request('GET', '/public/projects/fixture-project-1')).status, 503);
  assert.equal((await request('GET', '/public/projects/fixture-project-1')).body.data.slug, 'fixture-project-1');
  const state = await request('GET', '/__fixture/faults');
  assert.equal(state.body.data.requests['/public/projects/fixture-project-1'], 2);
  assert.deepEqual(state.body.data.pending, []);
  await request('POST', '/__fixture/faults', { path: '/public/posts/fixture-post-2', status: 200 });
  const failedBody = await request('GET', '/public/posts/fixture-post-2');
  assert.equal(failedBody.status, 200);
  assert.equal(failedBody.body.success, false);
  assert.equal((await request('GET', '/public/posts/fixture-post-2')).body.success, true);
});

test('격리 API도 소셜 공개 범위, 설정 버전, 작성 도구 옵션을 실제 응답 형태로 제공한다', async () => {
  const route = require('../scripts/isolated-api.js').createFixtureRouter();
  const admin = (path, method = 'GET', body) => route({ path: '/admin/' + path, method, body, authorization: 'Bearer isolated-fixture-token' });
  const links = async () => (await route({ path: '/public/profile' })).body.data.social_links;
  assert.equal((await route({ path: '/admin/social-links' })).status, 401);
  const created = await admin('social-links', 'POST', { platform: '작업실', url: 'https://sample.invalid/', is_active: true, display_order: 1 });
  assert.equal(created.status, 201);
  assert.equal((await links())[0].platform, '작업실');
  await admin('social-links/' + created.body.data.id, 'PUT', { is_active: false });
  assert.deepEqual(await links(), []);
  assert.deepEqual((await route({ path: '/public/social-links' })).body.data, []);
  const initial = (await admin('settings?defaults=1')).body;
  assert.equal(initial.defaults.providerConfigured, false);
  assert.ok(initial.defaults.ai_settings.summaryPrompt.trim());
  assert.ok(initial.defaults.ai_settings.keywordPrompt.trim());
  const change = { settings: { ai_settings: { value: { summaryLength: 204 }, revision: null, is_public: false } } };
  const saved = (await admin('settings', 'PUT', change)).body.data;
  assert.ok(saved.revisions.ai_settings);
  assert.equal((await admin('settings')).body.data.ai_settings.revision, saved.revisions.ai_settings);
  assert.equal((await admin('settings', 'PUT', change)).status, 409);
  assert.deepEqual((await admin('ai/options')).body.data, { summaryLength: 204, providerConfigured: false });
  assert.equal((await route({ path: '/public/settings' })).body.data.ai_settings, undefined);
});
