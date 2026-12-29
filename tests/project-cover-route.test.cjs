const assert = require('node:assert/strict');
const test = require('node:test');
const path = require('node:path');
const { createHash } = require('node:crypto');
const { Writable } = require('node:stream');
const { brotliCompressSync, brotliDecompressSync } = require('node:zlib');
const { loadWithMocks } = require('./helpers/react-harness.cjs');

const gif = Buffer.from('R0lGODlhAQABAIAAAAAAAP///ywAAAAAAQABAAACAUwAOw==', 'base64');
const packed = brotliCompressSync(gif);
const digest = data => createHash('sha256').update(data).digest('hex');
const sha256 = digest(gif);
const filename = sha256 + '.gif';
const video = Buffer.from('example-mp4-stream');
const item = { video_sha256: digest(video), filename, size_bytes: gif.length, preview_sha256: digest(Buffer.from('preview')), br_sha256: digest(packed) };

function site(t) {
  const state = { change: 1n, reads: 0, lookups: 0, item, packed, gif };
  t.mock.method(global, 'fetch', async (url, options) => {
    state.lookups++;
    state.lookup = [url, options];
    if (state.notFound) return new Response(null, { status: 404 });
    if (state.offline) throw new Error('offline');
    return Response.json({ success: true, data: state.item });
  });
  const { default: serve } = loadWithMocks(path.resolve(__dirname, '../src/pages/api/media/[file].ts'), {
    '@/lib/api-config': { getServerApiBaseUrl: () => 'https://api.noonday.test' },
    'node:fs/promises': {
      async lstat(file) {
        const value = file.endsWith('.mp4') ? state.mp4 ?? video : file.endsWith('.br') ? state.packed : state.gif;
        return { isFile: () => true, dev: 1n, ino: 1n, size: BigInt(value.length), ctimeNs: state.change, mtimeNs: 1n };
      },
      async readFile(file) {
        state.reads++;
        state.file = file;
        if (file.endsWith('.mp4')) return state.mp4 ?? video;
        if (file.endsWith('.br')) return state.packed;
        if (file.endsWith('.webp')) return Buffer.from('preview');
        return state.gif;
      },
    },
  });
  return Object.assign(state, {
    serve,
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

test('조각 영상도 권한을 먼저 검사하고 전용 해시, 조건부 요청과 범위를 구분한다', async t => {
  const ctx = site(t);
  const file = filename + '.stream.mp4';
  assert.equal((await ctx.get({}, file)).status, 404);
  const stream = Buffer.from('fragment-test-mp4');
  ctx.mp4 = stream;
  ctx.item = { ...item, stream_sha256: digest(stream) };
  const result = await ctx.get({}, file);
  assert.equal(result.status, 200);
  assert.equal(path.basename(ctx.file), 'stream.mp4');
  assert.deepEqual(Buffer.from(await result.arrayBuffer()), stream);
  assert.equal(result.headers.get('content-type'), 'video/mp4');
  const etag = '"' + digest(stream) + '"';
  assert.equal(result.headers.get('etag'), etag);
  assert.equal((await ctx.get({}, file, 'HEAD')).headers.get('content-length'), String(stream.length));
  assert.equal((await ctx.get({ 'if-none-match': etag }, file)).status, 304);
  const part = await ctx.get({ range: 'bytes=2-8' }, file);
  assert.equal(part.status, 206);
  assert.deepEqual(Buffer.from(await part.arrayBuffer()), stream.subarray(2, 9));
  ctx.notFound = true;
  assert.equal((await ctx.get({ 'if-none-match': etag }, file)).status, 404);
  assert.equal((await ctx.get({}, file, 'HEAD')).status, 404);
  ctx.notFound = false;
  ctx.change++;
  ctx.mp4 = video;
  assert.equal((await ctx.get({}, file)).status, 503);
  assert.equal((await ctx.get({}, file.replace('.gif.', '.png.'))).status, 404);
  assert.equal((await ctx.get({}, filename + '.motion.mp4')).status, 200);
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
  assert.equal(ctx.reads, 2);
  assert.equal(ctx.lookup[0], 'https://api.noonday.test/public/media/' + filename);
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
  for (const data of [null, { ...item, filename: 'wrong.jpg' }]) {
    ctx.item = data;
    const res = await ctx.get({ 'if-none-match': initial.headers.get('etag') });
    assert.notEqual(res.status, 304);
    assert.equal(res.headers.get('cache-control'), 'no-store');
    assert.equal(res.headers.get('location'), null);
  }
  ctx.item = item;
  ctx.notFound = true;
  for (const name of [filename, filename + '.preview.webp', filename + '.motion.mp4']) {
    for (const method of ['GET', 'HEAD']) {
      assert.equal((await ctx.get({ 'if-none-match': '*' }, name, method)).status, 404);
    }
  }
  ctx.notFound = false;
  ctx.offline = true;
  const res = await ctx.get();
  assert.equal(res.status, 503);
  assert.equal(res.headers.get('cache-control'), 'no-store');
  assert.equal(res.headers.get('location'), null);
});

test('잘못된 경로로는 공개 API와 파일을 읽지 않는다', async t => {
  const ctx = site(t);
  for (const file of ['../missing.gif', 'other', filename + '.br', sha256 + '.svg']) {
    assert.equal((await ctx.get({}, file)).status, 404);
  }
  assert.equal((await ctx.get({}, filename, 'DELETE')).status, 405);
  assert.equal(ctx.reads, 0);
  assert.equal(ctx.lookups, 0);
});

test('전송용 압축본이 손상되면 검증된 자체 원본만 사용하고 복구 후 다시 읽는다', async t => {
  const ctx = site(t);
  const opts = { 'accept-encoding': 'br' };
  ctx.packed = Buffer.from('bad');
  const fallback = await ctx.get(opts);
  assert.equal(fallback.headers.get('content-encoding'), null);
  assert.deepEqual(Buffer.from(await fallback.arrayBuffer()), gif);
  ctx.gif = Buffer.from('bad');
  assert.equal((await ctx.get(opts)).status, 503);
  ctx.packed = packed;
  assert.equal((await ctx.get(opts)).headers.get('content-encoding'), 'br');
  assert.equal((await ctx.get(opts, filename + '.preview.webp')).headers.get('content-type'), 'image/webp');
});

test('겹친 같은 파일 읽기만 합치고 요청이 끝나면 대용량 버퍼를 보관하지 않는다', async t => {
  const ctx = site(t);
  await Promise.all(Array.from({ length: 6 }, () => ctx.get()));
  assert.equal(ctx.reads, 1);
  await ctx.get();
  assert.equal(ctx.reads, 2);
  assert.equal(ctx.lookups, 7);
});

test('이미 검사한 파일의 HEAD와 304는 상태만 비교하고 파일이 바뀌면 다시 검증한다', async t => {
  const ctx = site(t);
  const res = await ctx.get();
  const validator = { 'if-none-match': res.headers.get('etag') };
  assert.equal((await ctx.get(validator)).status, 304);
  const head = await ctx.get({}, filename, 'HEAD');
  assert.equal(head.headers.get('content-length'), String(gif.length));
  assert.equal(ctx.lookups, 3);
  assert.equal(ctx.reads, 1);
  ctx.gif = Buffer.alloc(gif.length);
  ctx.change++;
  assert.equal((await ctx.get(validator)).status, 503);
  assert.equal((await ctx.get({}, filename, 'HEAD')).status, 503);
  ctx.gif = gif;
  assert.equal((await ctx.get(validator)).status, 304);
  assert.equal(ctx.reads, 4);
});

test('큰 GIF는 나눠 보내고 연결이 끊기면 쓰기를 멈춘다', async t => {
  const ctx = site(t);
  ctx.gif = Buffer.concat([gif, Buffer.alloc(4 * 1024 * 1024, 0x42)]);
  const hash = digest(ctx.gif);
  const file = hash + '.gif';
  ctx.item = { ...item, filename: file, size_bytes: ctx.gif.length, br_sha256: null };
  const etag = '"' + hash + '"';
  async function download(abort) {
    const chunks = [];
    const headers = new Map();
    const sink = new Writable({
      highWaterMark: 1024,
      write(bytes, _encoding, done) {
        chunks.push(bytes);
        if (abort) this.destroy();
        setImmediate(done);
      },
    });
    sink.setHeader = (key, value) => {
      assert.equal(chunks.length, 0);
      headers.set(key, value);
    };
    await ctx.serve({ headers: {}, query: { file }, method: 'GET' }, sink);
    assert.equal(headers.get('Content-Length'), ctx.gif.length);
    assert.equal(headers.get('ETag'), etag);
    assert.notEqual(sink.statusCode, 503);
    return chunks;
  }
  const chunks = await download(false);
  assert.ok(chunks.length > 1 && chunks.every(part => part.length <= 128 * 1024));
  assert.equal(digest(Buffer.concat(chunks)), hash);
  assert.equal((await download(true)).length, 1);
  assert.equal((await ctx.get({ 'if-none-match': etag }, file)).status, 304);
  assert.equal((await ctx.get({}, file, 'HEAD')).headers.get('content-length'), String(ctx.gif.length));
  ctx.notFound = true;
  assert.equal((await ctx.get({ 'if-none-match': etag }, file)).status, 404);
});

test('동영상은 전체 무결성과 공개 여부 확인 후에만 단일 바이트 범위를 제공한다', async t => {
  const ctx = site(t);
  const src = filename + '.motion.mp4';
  const result = await ctx.get({ range: 'bytes=0-3', 'accept-encoding': 'br' }, src);
  assert.equal(result.status, 206);
  assert.equal(result.headers.get('content-type'), 'video/mp4');
  assert.equal(result.headers.get('content-range'), 'bytes 0-3/' + video.length);
  assert.equal(result.headers.get('content-encoding'), null);
  assert.equal(result.headers.get('accept-ranges'), 'bytes');
  assert.equal(await result.text(), 'exam');
  assert.equal(await (await ctx.get({ range: 'bytes=-6' }, src)).text(), 'stream');
  assert.equal(await (await ctx.get({ range: 'bytes=8-' }, src)).text(), 'mp4-stream');
  assert.equal((await ctx.get({ range: 'bytes=33-35' }, src)).status, 416);
  assert.equal((await ctx.get({ range: 'bytes=0-0', 'if-range': '"wrong"' }, src)).status, 200);
  assert.equal((await ctx.get({ 'if-none-match': result.headers.get('etag') }, src)).status, 304);
  ctx.mp4 = Buffer.from('broken');
  assert.equal((await ctx.get({ range: 'bytes=0-3' }, src)).status, 503);
  ctx.item = { ...item, video_sha256: null };
  assert.equal((await ctx.get({}, src)).status, 404);
  assert.equal((await ctx.get({}, sha256 + '.png.motion.mp4')).status, 404);
});

test('기존 공유 주소도 공개 상태와 현재 대표 이미지가 일치할 때만 연결한다', async t => {
  const file = '6ca43dc84521a7caf137270e5fc049af5b46c4394d5a87ce9deb1bf2b3c884bf.gif';
  let current = true;
  const { default: share } = loadWithMocks(path.resolve(__dirname, '../src/pages/api/project-covers/[file].ts'), {
    '@/lib/api-config': { getServerApiBaseUrl: () => 'https://api.noonday.test' },
  });
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    assert.equal(url, 'https://api.noonday.test/public/projects/covers/' + file);
    assert.equal(options.cache, 'no-store');
    return current ? Response.json({ success: true, data: { file } }) : new Response(null, { status: 404 });
  });
  const res = {
    setHeader(name, value) { this[name] = value; },
    status(code) { this.code = code; return this; }, end() {},
    redirect(code, target) { this.code = code; this.target = target; },
  };
  await share({ method: 'GET', query: { file } }, res);
  assert.equal(res.code, 307);
  assert.equal(res.target, '/api/media/' + file);
  current = false;
  await share({ method: 'HEAD', query: { file } }, res);
  assert.equal(res.code, 404);
  assert.equal(res['Cache-Control'], 'no-store');
});
