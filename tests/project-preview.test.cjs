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
  for (const [source, url] of Object.entries(previews)) {
    assert.equal(projectPreview(null, source), url);
    assert.equal(projectPreview(' /my.webp ', source), '/my.webp');
    assert.equal(projectPreview('', source + '?other'), source + '?other');
    assert.equal(toHomeProject({ featured_image: source }).image_url, url);
    assert.equal(shouldBypassImageOptimization(url), false);
    const metadata = await require('sharp')(path.join(__dirname, '../public', url)).metadata();
    assert.equal(metadata.format, 'webp');
    assert.equal(metadata.pages ?? 1, 1);
    assert.ok(metadata.width <= 960);
  }
});
