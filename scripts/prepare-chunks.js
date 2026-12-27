const { createHash } = require('node:crypto');
const { mkdir, readdir, readFile, writeFile } = require('node:fs/promises');
const { join } = require('node:path');
const { brotliCompressSync, brotliDecompressSync, constants } = require('node:zlib');

async function prepareChunks(root) {
  const source = join(root, 'static', 'chunks');
  const folder = join(root, 'compressed');
  await mkdir(folder, { recursive: true });
  const index = {};
  for (const file of await readdir(source, { withFileTypes: true })) {
    if (!file.isFile() || !/^[\w-]+\.(js|css)$/.test(file.name)) continue;
    const bytes = await readFile(join(source, file.name));
    if (bytes.length < 1024) continue;
    const packed = brotliCompressSync(bytes, { params: {
      [constants.BROTLI_PARAM_MODE]: constants.BROTLI_MODE_TEXT,
      [constants.BROTLI_PARAM_QUALITY]: 11,
    } });
    if (packed.length >= bytes.length) continue;
    if (!brotliDecompressSync(packed).equals(bytes)) throw new Error('정적 파일 압축 검증 실패');
    await writeFile(join(folder, file.name + '.br'), packed);
    index[file.name] = createHash('sha256').update(packed).digest('hex');
  }
  await writeFile(join(folder, 'index.json'), JSON.stringify(index));
  return index;
}

module.exports = { prepareChunks };
if (require.main === module) prepareChunks('.next').then(index => {
  console.log('정적 파일 Brotli 검증 완료', Object.keys(index).length);
});
