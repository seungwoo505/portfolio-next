const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { toHomeProject } = require('@/lib/home-payload');
const { shouldBypassImageOptimization } = require('@/lib/image-policy');

test('홈은 지정한 프로젝트 썸네일을 먼저 쓰고, 비어 있으면 기존 이미지 순서를 유지한다', () => {
  const row = { featured_image: '/cover.gif', image_url: '/alias.jpg', thumbnail_image: ' /thumb.webp ' };
  assert.equal(toHomeProject(row).image_url, '/thumb.webp');
  assert.equal(toHomeProject({ ...row, thumbnail_image: ' ' }).image_url, '/alias.jpg');
  assert.equal(toHomeProject({ featured_image: '/cover.gif' }).image_url, '/cover.gif');
  assert.equal(toHomeProject({}).image_url, undefined);
});

test('프로젝트 목록은 원본과 정확히 대응하는 로컬 정적 표지만 사용한다', async () => {
  const { projectPreview } = require('@/lib/project-preview');
  const previews = require('../src/lib/project-previews.json');
  assert.ok(Object.keys(previews).length > 0);
  for (const [source, { preview: url, portrait }] of Object.entries(previews)) {
    assert.equal(projectPreview(null, source), url);
    assert.equal(projectPreview(' /my.webp ', source), '/my.webp');
    assert.equal(projectPreview('', source + '?other'), source + '?other');
    assert.equal(toHomeProject({ featured_image: source }).image_url, url);
    assert.equal(shouldBypassImageOptimization(url), false);
    const metadata = await require('sharp')(path.join(__dirname, '../public', url)).metadata();
    assert.equal(metadata.format, 'webp');
    assert.equal(metadata.pages ?? 1, 1);
    assert.ok(metadata.width <= 960);
    assert.equal(portrait, metadata.height > metadata.width);
  }
});

test('등록된 외부 원본에만 연결을 준비하고, 같은 사이트에서 제공하는 GIF와 데이터 절약 모드는 제외한다', () => {
  const { projectImageOrigins } = require('@/lib/project-preview');
  const external = 'https://github.com/user-attachments/assets/51650964-d1d8-47aa-ad34-6dc2b639a614';
  const local = 'https://github.com/user-attachments/assets/9ef81647-4677-4267-9436-361011f8dc25';
  assert.deepEqual(projectImageOrigins(external, '요금제'), [
    'https://github.com', 'https://github-production-user-asset-6210df.s3.amazonaws.com',
  ]);
  assert.deepEqual(projectImageOrigins(local, '데이터-거래-플랫폼'), []);
  assert.deepEqual(projectImageOrigins(external, '요금제', true), []);
  assert.deepEqual(projectImageOrigins(external + '?other', '요금제'), []);
  assert.deepEqual(projectImageOrigins('https://unknown.example/cover.png', '요금제'), []);
});
