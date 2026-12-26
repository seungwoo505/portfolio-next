// 배포용 빈 빌드에서 정적 홈 이미지 두 개만 실제 Next 이미지 최적화기로 준비한다.
const { once } = require('node:events');
const { createServer } = require('node:http');
const { existsSync } = require('node:fs');
const { rename, readdir } = require('node:fs/promises');
const assert = require('node:assert/strict');
const { installNetworkGuard } = require('./isolated-network');

async function prepare() {
  process.env.NODE_ENV = 'production';
  process.env.NEXT_TELEMETRY_DISABLED = '1';
  installNetworkGuard();
  const cache = '.next/cache/images';
  const target = '.next/hero-images';
  assert.ok(!existsSync(cache) && !existsSync(target), '기존 캐시가 없는 새 빌드에서 실행하세요.');
  const app = require('next')({ dev: false, hostname: '127.0.0.1' });
  await app.prepare();
  const handler = app.getRequestHandler();
  const server = createServer((req, res) => handler(req, res));
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const endpoint = 'http://127.0.0.1:' + server.address().port + '/_next/image?';
  let count = 0;
  try {
    for (const url of ['/images/noonday-glass-light.webp', '/images/noonday-glass.webp']) {
      const widths = [640, 750, 828, 1080, 1200, 1920, 2048, 3840];
      if (url.endsWith('glass.webp')) widths.push(64, 96, 128, 256, 384);
      for (const w of widths) for (const accept of ['image/webp', 'image/avif']) {
        const query = new URLSearchParams({ url, w, q: 75 });
        for (const expected of ['MISS', 'HIT']) {
          const result = await fetch(endpoint + query, {
            headers: { accept }, redirect: 'error', signal: AbortSignal.timeout(30000),
          });
          assert.equal(result.status, 200);
          assert.equal(result.headers.get('content-type'), accept);
          assert.ok((await result.arrayBuffer()).byteLength > 0);
          assert.equal(result.headers.get('x-nextjs-cache'), expected);
        }
        count++;
      }
    }
  } finally {
    server.close();
    await app.close();
  }
  assert.equal((await readdir(cache)).length, count);
  await rename(cache, target);
  console.log('홈 이미지 준비 완료', count);
}

prepare().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
