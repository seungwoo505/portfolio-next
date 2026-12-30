
const test = require('node:test');
const assert = require('node:assert/strict');
const { loadWithMocks } = require('./helpers/react-harness.cjs');

process.env.NEXT_PUBLIC_SITE_URL = 'https://site.example.org';
process.env.NEXT_PUBLIC_API_URL = 'https://api.example.org';
process.env.NEXT_PUBLIC_IMAGE_ORIGINS = 'https://images.example.org,https://images.example.net';
process.env.NEXT_PUBLIC_LEGACY_MEDIA_ORIGINS = 'https://old.example.org';
delete process.env.SERVER_PUBLIC_API_FALLBACK_URL;
const { SITE_URL, DEFAULT_OG_IMAGE_URL } = require('@/lib/site-config');
const { getServerPublicApiFallbackBaseUrl } = require('@/lib/api-config');
const { managedImage, mediaPath } = require('@/lib/media');
const { shouldBypassImageOptimization } = require('@/lib/image-policy');

test('웹의 공유·API 대체·관리 이미지 주소는 빌드 설정을 따르고 과거 이미지는 지정한 도메인만 인정한다', () => {
  assert.equal(SITE_URL, 'https://site.example.org');
  assert.equal(DEFAULT_OG_IMAGE_URL, SITE_URL + '/og-image.svg');
  assert.equal(getServerPublicApiFallbackBaseUrl(), 'https://api.example.org');
  const path = '/api/media/' + 'a'.repeat(64) + '.gif';
  for (const origin of [SITE_URL, 'https://old.example.org']) {
    assert.equal(mediaPath(origin + path), path);
    assert.equal(managedImage(origin + path).extension, 'gif');
  }
  assert.equal(managedImage('https://old.example.org.extra' + path), undefined);
  assert.equal(shouldBypassImageOptimization('https://images.example.net/test.jpg'), false);
  assert.equal(shouldBypassImageOptimization('https://images.example.org/test.jpg'), false);
  assert.equal(shouldBypassImageOptimization('https://images.example.net.extra/test.jpg'), true);
  assert.equal(shouldBypassImageOptimization('https://seungwoo.i234.me/test.jpg'), true);
});

test('브라우저 API 설정의 URL 사용자 정보도 거절한다', () => {
  const original = process.env.NEXT_PUBLIC_API_URL;
  try {
    process.env.NEXT_PUBLIC_API_URL = 'https://u:p@api.example.org';
    assert.throws(() => loadWithMocks(require.resolve('@/lib/site-config'), {}), /NEXT_PUBLIC_API_URL/);
  } finally {
    process.env.NEXT_PUBLIC_API_URL = original;
  }
});

test('잘못된 공개 주소를 기본 운영 주소로 바꾸거나 신뢰 목록에 넣지 않는다', () => {
  for (const key of ['NEXT_PUBLIC_SITE_URL', 'NEXT_PUBLIC_IMAGE_ORIGINS', 'NEXT_PUBLIC_LEGACY_MEDIA_ORIGINS']) {
    const original = process.env[key];
    try {
      for (const input of ['https://x.invalid/path', 'https://user@site.invalid', 'http://example.org',
        'https://*.example.org', 'https://localhost', 'https://127.0.0.1', 'https://cdn.example.org:0']) {
        process.env[key] = input;
        assert.throws(() => loadWithMocks(require.resolve('@/lib/site-config'), {}), new RegExp(key));
      }
    } finally {
      process.env[key] = original;
    }
  }
});
