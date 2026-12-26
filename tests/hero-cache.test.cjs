const test = require('node:test');
const assert = require('node:assert/strict');
const { join } = require('node:path');
const { mkdir, mkdtemp, rm, readdir, writeFile, readFile } = require('node:fs/promises');
const { installHeroImages } = require('../src/lib/hero-cache.ts');

async function directory(t) {
  const root = await mkdtemp(join(__dirname, '.image-cache-'));
  t.after(() => rm(root, { recursive: true, force: true }));
  return root;
}

test('빌드에서 만든 이미지가 없는 개발 환경에서는 캐시를 건드리지 않는다', async t => {
  const root = await directory(t);
  await installHeroImages(root);
  assert.deepEqual(await readdir(root), []);
});

test('여러 워커가 동시에 시작해도 완성된 파일만 사용하고 재시작 때 캐시를 보존한다', async t => {
  const root = await directory(t);
  const source = join(root, 'hero-images', 'key');
  const live = join(root, 'cache', 'images', 'key', 'logo.avif');
  await mkdir(source, { recursive: true });
  await writeFile(join(source, 'logo.avif'), '준비한 파일');
  await Promise.all(Array.from({ length: 4 }, () => installHeroImages(root)));
  assert.equal(await readFile(live, 'utf8'), '준비한 파일');
  assert.deepEqual(await readdir(join(root, 'cache')), ['images']);
  await writeFile(live, '최신 파일');
  await installHeroImages(root);
  assert.equal(await readFile(live, 'utf8'), '최신 파일');
});
