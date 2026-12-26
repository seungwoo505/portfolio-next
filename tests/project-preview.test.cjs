const test = require('node:test');
const assert = require('node:assert/strict');
const { toHomeProject } = require('@/lib/home-payload');
const { shouldBypassImageOptimization } = require('@/lib/image-policy');

test('홈은 지정한 프로젝트 썸네일을 먼저 쓰고, 비어 있으면 기존 이미지 순서를 유지한다', () => {
  const row = { featured_image: '/cover.gif', image_url: '/alias.jpg', thumbnail_image: ' /thumb.webp ' };
  assert.equal(toHomeProject(row).image_url, '/thumb.webp');
  assert.equal(toHomeProject({ ...row, thumbnail_image: ' ' }).image_url, '/alias.jpg');
  assert.equal(toHomeProject({ featured_image: '/cover.gif' }).image_url, '/cover.gif');
  assert.equal(toHomeProject({}).image_url, undefined);
});

test('자체 저장한 원본에 대해서만 미리보기를 요청하며 Next 이미지의 장기 캐시를 우회한다', () => {
  const { projectPreview } = require('@/lib/project-preview');
  for (const file of ['.png', '-p.gif', '.webp', '.jpg']) {
    const src = 'https://noonday.io/api/media/' + '9'.repeat(64) + file;
    const preview = src + '.preview.webp';
    assert.equal(projectPreview(null, src), preview);
    assert.equal(projectPreview(' /my.webp ', src), '/my.webp');
    assert.equal(projectPreview('', src + '?other'), src + '?other');
    assert.equal(toHomeProject({ featured_image: src }).image_url, preview);
    for (const url of [preview, src, new URL(src).pathname]) assert.equal(shouldBypassImageOptimization(url), true);
  }
});
