const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const { tmpdir } = require('node:os');
const { brotliDecompressSync } = require('node:zlib');

test('빌드 시 정적 스타일과 스크립트만 압축하고 응답 협상, 재검증, 손상 시 복구를 지원한다', async t => {
  const { prepareChunks } = require('../scripts/prepare-chunks.js');
  const { sendChunk } = require('@/lib/static-chunks');
  const root = await fs.mkdtemp(path.join(tmpdir(), 'noonday-static-'));
  t.after(() => fs.rm(root, { recursive: true, force: true }));
  const chunks = path.join(root, 'static', 'chunks');
  await fs.mkdir(chunks, { recursive: true });
  const css = Buffer.from('body{color:blue}'.repeat(500));
  const js = Buffer.from('console.log("hello");'.repeat(500));
  const file = '0_css-chunk.css';
  await fs.writeFile(path.join(chunks, file), css);
  await fs.writeFile(path.join(chunks, 'app-chunk.js'), js);
  await fs.writeFile(path.join(chunks, 'tiny.js'), 'a=1');
  await fs.writeFile(path.join(chunks, 'app.js.map'), 'not public');
  const index = await prepareChunks(root);
  assert.deepEqual(Object.keys(index).sort(), [file, 'app-chunk.js']);
  const get = async (name = file, encoding = 'gzip, deflate, br, zstd', method = 'GET', etag) => {
    const request = { method, headers: { 'accept-encoding': encoding, 'if-none-match': etag } };
    const res = new (require('node:http').ServerResponse)(request);
    let body;
    res.end = bytes => { body = bytes; };
    await sendChunk(root, name, index, request, res);
    return { status: res.statusCode, headers: res.getHeaders(), body };
  };
  const result = await get();
  assert.equal(result.status, 200);
  assert.equal(result.headers['content-encoding'], 'br');
  assert.match(result.headers['content-type'], /text\/css/);
  assert.match(result.headers.vary, /Accept-Encoding/i);
  assert.match(result.headers['cache-control'], /immutable/);
  assert.deepEqual(brotliDecompressSync(result.body), css);
  assert.deepEqual(brotliDecompressSync((await get('app-chunk.js', 'BR;q=1')).body), js);
  assert.equal((await get(file, 'br', 'HEAD')).body, undefined);
  assert.equal((await get(file, 'br', 'GET', result.headers.etag)).status, 304);
  for (const value of ['br;q=0', 'gzip, br;q=0.2', 'identity', 'gzip', 'br;q=0,*;q=1']) {
    const { body, headers } = await get(file, value);
    assert.deepEqual(body, css);
    assert.equal(headers['content-encoding'], undefined);
    assert.notEqual(headers.etag, result.headers.etag);
  }
  assert.equal((await get('tiny.js')).body.toString(), 'a=1');
  for (const name of ['../private.js', 'absent.css', 'app.js.map', '0_css-chunk.css.br']) {
    assert.equal((await get(name)).status, 404);
  }
  assert.equal((await get(file, 'br', 'POST')).status, 405);
  await fs.writeFile(path.join(root, 'compressed', file + '.br'), 'broken');
  assert.deepEqual((await get()).body, css);
  assert.equal((await get(file, 'br,identity;q=0')).status, 406);
});

test('기본 탭 아이콘은 공개 SVG와 바이트가 같고 사용자가 설정한 주소는 유지한다', async () => {
  const { siteIcons } = require('@/lib/site-icons');
  const svg = await fs.readFile(path.join(__dirname, '../public/favicon.svg'));
  for (const path of [undefined, '/favicon.svg', 'https://noonday.io/favicon.svg']) {
    const icons = siteIcons(path);
    assert.match(icons.icon, /^data:image\/svg\+xml;base64,/);
    assert.deepEqual(Buffer.from(icons.icon.split(',')[1], 'base64'), svg);
    assert.equal(icons.apple, '/favicon.svg');
  }
  for (const path of ['/custom.ico', 'https://noonday.io/api/media/' + 'b'.repeat(64) + '.png']) {
    assert.equal(siteIcons(path).icon, path);
  }
});
