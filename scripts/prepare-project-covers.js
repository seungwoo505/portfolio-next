const { createHash } = require('node:crypto');
const { mkdir, writeFile } = require('node:fs/promises');
const path = require('node:path');
const timers = require('node:timers/promises');
const { promisify } = require('node:util');
const { brotliCompress } = require('node:zlib');
const covers = require('../src/lib/project-previews.json');

async function compressCover(data, sha256) {
  if (createHash('sha256').update(data).digest('hex') !== sha256) {
    throw new Error('등록된 GIF와 원본이 일치하지 않습니다.');
  }
  return promisify(brotliCompress)(data);
}

async function downloadCover(source, sha256, attempt = 1) {
  let response;
  let data;
  try {
    response = await fetch(source, { signal: AbortSignal.timeout(30000) });
    if (!response.ok) {
      await response.body?.cancel();
      throw new Error('표지 조회 실패 (' + response.status + ')');
    }
    data = Buffer.from(await response.arrayBuffer());
  } catch (error) {
    const retryable = !response || response.ok || response.status === 429 || response.status >= 500;
    if (!retryable || attempt >= 3) throw error;
    await timers.setTimeout(500 * attempt);
    return downloadCover(source, sha256, attempt + 1);
  }
  return compressCover(data, sha256);
}

async function prepare() {
  const directory = path.join(__dirname, '..', 'build', 'project-covers');
  await mkdir(directory, { recursive: true });
  for (const [source, { slug, sha256 }] of Object.entries(covers)) {
    if (!sha256) continue;
    const packed = await downloadCover(source, sha256);
    await writeFile(path.join(directory, sha256 + '.gif.br'), packed);
    console.log(slug, '원본 일치, 압축 후', packed.length, 'B');
  }
}

if (require.main === module) prepare().catch(error => {
  console.error('프로젝트 GIF 준비 실패', error.message);
  process.exitCode = 1;
});

module.exports = { compressCover, downloadCover };
