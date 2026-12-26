const assert = require('node:assert/strict');
const test = require('node:test');
const path = require('node:path');
const { createHash } = require('node:crypto');
const { brotliCompressSync, brotliDecompressSync } = require('node:zlib');
const { loadWithMocks } = require('./helpers/react-harness.cjs');

const source = 'https://github.com/user-attachments/assets/test';
const slug = '공개-프로젝트';
const gif = Buffer.from('R0lGODlhAQABAIAAAAAAAP///ywAAAAAAQABAAACAUwAOw==', 'base64');
const sha256 = createHash('sha256').update(gif).digest('hex');
const filename = sha256 + '.gif';
const item = { slug, featured_image: source, is_published: 1 };

function site(t, stored = brotliCompressSync(gif)) {
  const state = { reads: 0, lookups: 0, item };
  t.mock.method(global, 'fetch', async (url, options) => {
    state.lookups++;
    state.lookup = [url, options];
    if (state.notFound) return new Response(null, { status: 404 });
    if (state.offline) throw new Error('offline');
    return Response.json({ success: true, data: state.item });
  });
  const { default: serve } = loadWithMocks(path.resolve(__dirname, '../src/pages/api/project-covers/[file].ts'), {
    '@/lib/project-previews.json': { [source]: { slug, sha256 } },
    '@/lib/api-config': { getServerApiBaseUrl: () => 'https://api.noonday.test' },
    'node:fs/promises': {
      async readFile(file) {
        state.reads++;
        state.file = file;
        if (!stored) throw new Error('unavailable');
        return stored;
      },
    },
  });
  return Object.assign(state, {
    async get(headers = {}, file = filename, method = 'GET') {
      const request = { headers, query: { file }, method };
      const response = new (require('node:http').ServerResponse)(request);
      let result;
      response.end = bytes => {
        result = new Response(bytes, { status: response.statusCode, headers: response.getHeaders() });
      };
      await serve(request, response);
      return result;
    },
  });
}

test('배포용 사전 압축은 등록한 원본만 허용하고 압축 해제 후 모든 바이트를 유지한다', async () => {
  const { compressCover } = require('../scripts/prepare-project-covers.js');
  assert.deepEqual(brotliDecompressSync(await compressCover(gif, sha256)), gif);
  await assert.rejects(compressCover(gif.subarray(0, -1), sha256));
});

test('빌드 중 일시적인 원본 전송 실패만 재시도하고 반복 실패나 다른 파일은 배포하지 않는다', async t => {
  const { downloadCover } = require('../scripts/prepare-project-covers.js');
  t.mock.method(require('node:timers/promises'), 'setTimeout', async () => {});
  let count = 0;
  const request = t.mock.method(global, 'fetch', async () => {
    count++;
    if (count === 1) return new Response(null, { status: 503 });
    if (count === 2) throw new TypeError('connection reset');
    return new Response(gif);
  });
  assert.deepEqual(brotliDecompressSync(await downloadCover(source, sha256)), gif);
  assert.equal(request.mock.callCount(), 3);
  request.mock.mockImplementation(async () => new Response(gif.subarray(0, -1)));
  await assert.rejects(downloadCover(source, sha256), /일치하지 않습니다/);
  assert.equal(request.mock.callCount(), 4);
  request.mock.mockImplementation(async () => new Response(null, { status: 404 }));
  await assert.rejects(downloadCover(source, sha256), /404/);
  assert.equal(request.mock.callCount(), 5);
  request.mock.mockImplementation(async () => { throw new TypeError('connection reset'); });
  await assert.rejects(downloadCover(source, sha256), /connection reset/);
  assert.equal(request.mock.callCount(), 8);
});

test('같은 GIF의 Brotli와 원본 응답, 우선순위, HEAD 및 ETag를 구분한다', async t => {
  const ctx = site(t);
  const [br, raw] = await Promise.all([ctx.get({ 'accept-encoding': 'gzip, br' }), ctx.get()]);
  for (const r of [br, raw]) {
    assert.equal(r.status, 200);
    assert.equal(r.headers.get('content-type'), 'image/gif');
    assert.match(r.headers.get('vary'), /Accept-Encoding/i);
    assert.match(r.headers.get('cache-control'), /private.*no-cache/);
    assert.ok(r.headers.get('etag'));
  }
  assert.equal(br.headers.get('content-encoding'), 'br');
  assert.equal(raw.headers.get('content-encoding'), null);
  assert.notEqual(br.headers.get('etag'), raw.headers.get('etag'));
  const packed = Buffer.from(await br.arrayBuffer());
  assert.equal(Number(br.headers.get('content-length')), packed.length);
  assert.deepEqual(brotliDecompressSync(packed), gif);
  assert.deepEqual(Buffer.from(await raw.arrayBuffer()), gif);
  assert.equal(ctx.reads, 1);
  assert.equal(path.basename(ctx.file), filename + '.br');
  assert.equal(ctx.lookup[0], 'https://api.noonday.test/public/projects/' + encodeURIComponent(slug) + '?projection=detail');
  assert.equal(ctx.lookup[1].cache, 'no-store');
  const head = await ctx.get({}, filename, 'HEAD');
  assert.equal(head.headers.get('content-length'), String(gif.length));
  assert.equal((await head.arrayBuffer()).byteLength, 0);
  for (const value of ['gzip, br;q=0', 'gzip, *;q=1, br;q=0', 'br;q=0.4, identity;q=0.8']) {
    const res = await ctx.get({ 'accept-encoding': value });
    assert.equal(res.headers.get('content-encoding'), null);
    assert.deepEqual(Buffer.from(await res.arrayBuffer()), gif);
  }
  assert.equal((await ctx.get({ 'accept-encoding': 'br;q=0, identity;q=0' })).status, 406);
  const revalidate = { 'accept-encoding': 'br', 'if-none-match': '"unrelated", W/' + br.headers.get('etag') };
  assert.equal((await ctx.get(revalidate)).status, 304);
  assert.equal((await ctx.get({ 'if-none-match': br.headers.get('etag') })).status, 200);
});

test('캐시가 있어도 비공개 전환·교체·삭제·API 오류에는 원본과 재사용 허가를 주지 않는다', async t => {
  const ctx = site(t);
  const initial = await ctx.get();
  for (const data of [null, { ...item, is_published: 0 }, { ...item, is_published: '0' }, { ...item, slug: '새-주소' }, { ...item, featured_image: source + '?v2' }]) {
    ctx.item = data;
    const res = await ctx.get({ 'if-none-match': initial.headers.get('etag') });
    assert.equal(res.status, 404);
    assert.equal(res.headers.get('cache-control'), 'no-store');
    assert.equal(res.headers.get('location'), null);
  }
  ctx.notFound = true;
  assert.equal((await ctx.get()).status, 404);
  ctx.notFound = false;
  ctx.offline = true;
  const res = await ctx.get();
  assert.equal(res.status, 503);
  assert.equal(res.headers.get('cache-control'), 'no-store');
  assert.equal(res.headers.get('location'), null);
});

test('등록되지 않은 이름으로 파일이나 공개 API를 읽지 않는다', async t => {
  const ctx = site(t);
  for (const file of ['missing.gif', 'other', filename + '.br', '0'.repeat(64) + '.gif']) {
    assert.equal((await ctx.get({}, file)).status, 404);
  }
  assert.equal((await ctx.get({}, filename, 'DELETE')).status, 405);
  assert.equal(ctx.reads, 0);
  assert.equal(ctx.lookups, 0);
});

test('배포 파일 누락, 손상, 다른 원본은 공개 상태를 확인한 외부 주소로만 복구한다', async t => {
  for (const file of [null, Buffer.from('bad'), brotliCompressSync(gif.subarray(0, 10))]) {
    const response = await site(t, file).get({ 'accept-encoding': 'br' });
    assert.equal(response.status, 307);
    assert.equal(response.headers.get('location'), source);
    assert.equal(response.headers.get('cache-control'), 'no-store');
  }
});
