const test = require('node:test');
const assert = require('node:assert/strict');
const { runInNewContext } = require('node:vm');
const { readFileSync } = require('node:fs');
const { JSDOM } = require('jsdom');

const src = 'https://noonday.io/api/media/' + 'e'.repeat(64) + '.gif';
function play(t, { connection, sheet, codec = true, blocked = false, cached, previewLoaded, background } = {}) {
  const dom = new JSDOM('<noonday-gif data-src="' + src + '"><img src="' + src + '.preview.webp"><video hidden></video></noonday-gif>', { url: 'https://noonday.io/' });
  const { window } = dom;
  t.after(() => window.close());
  const root = window.document.querySelector('noonday-gif');
  const video = root.querySelector('video');
  const image = root.querySelector('img');
  if (previewLoaded) {
    Object.defineProperty(image, 'complete', { value: true });
    Object.defineProperty(image, 'naturalWidth', { value: 640 });
  }
  if (background) image.style.backgroundImage = 'url("' + image.src + '")';
  const changes = new window.MutationObserver(() => {});
  changes.observe(image, { attributeFilter: ['src'], attributeOldValue: true });
  video.canPlayType = () => codec ? 'probably' : '';
  video.load = () => {};
  video.play = async () => {
    if (blocked) throw new window.DOMException('자동 재생 제한', 'NotAllowedError');
    video.dispatchEvent(new window.Event('playing'));
  };
  if (cached) window.localStorage.setItem('media-rate', JSON.stringify([Date.now(), true]));
  const env = {
    customElements: window.customElements, HTMLElement: window.HTMLElement, document: window.document,
    navigator: { connection }, localStorage: window.localStorage, location: window.location, URL, window,
    performance: { getEntriesByType: () => sheet ? [{ name: 'https://noonday.io/_next/static/a.css', encodedBodySize: 30000, transferSize: 30300, ...sheet }] : [] },
  };
  runInNewContext(readFileSync(require.resolve('../public/gif-player.js'), 'utf8'), env);
  return { image, video, window, changes };
}

test('먼저 로드된 표지는 배경에 남기고 새 GIF는 전송 중에도 그릴 수 있게 연결한다', t => {
  const { image, video, changes } = play(t, { previewLoaded: true, background: true });
  assert.deepEqual(changes.takeRecords().map(record => record.oldValue), [src + '.preview.webp', null]);
  assert.ok(image.style.backgroundImage.includes(src + '.preview.webp'));
  assert.equal(image.src, src);
  assert.equal(video.hasAttribute('src'), false);
});

test('배경이 없는 본문과 로딩 중인 표지, 동영상으로 전환할 표지는 비우지 않는다', t => {
  for (const options of [{ previewLoaded: true }, { background: true }]) {
    const { changes } = play(t, options);
    assert.deepEqual(changes.takeRecords().map(record => record.oldValue), [src + '.preview.webp']);
  }
  const { image, changes } = play(t, { previewLoaded: true, background: true, connection: { saveData: true } });
  assert.equal(changes.takeRecords().length, 0);
  assert.equal(image.src, src + '.preview.webp');
});

test('실측 CSS 수신 속도를 우선하며 회선 정보가 없을 때도 원본 하나만 연다', t => {
  for (const options of [{}, { connection: { effectiveType: '4g', downlink: 1.5 }, sheet: { responseStart: 40, responseEnd: 65, duration: 65 } }, { connection: { saveData: true }, codec: false }]) {
    const { image, video } = play(t, options);
    assert.equal(image.src, src);
    assert.equal(video.hasAttribute('src'), false);
  }
});

test('연결 대기가 길어도 전송 자체가 빠르면 이전의 저속 판정을 지우고 원본을 표시한다', t => {
  const { image, video, window } = play(t, {
    cached: true,
    connection: { effectiveType: '4g', downlink: 1.5 },
    sheet: { encodedBodySize: 29860, responseStart: 378.3, responseEnd: 422.8, duration: 124 },
  });
  assert.equal(image.src, src);
  assert.equal(video.hasAttribute('src'), false);
  assert.equal(JSON.parse(window.localStorage.getItem('media-rate'))[1], false);
});

test('5Mbps 수준과 데이터 절약 모드는 무음 반복 영상만 요청하고 선택을 잠시 재사용한다', t => {
  for (const options of [{ sheet: { responseStart: 55, responseEnd: 120, duration: 120 } }, { connection: { saveData: true } }, { connection: { effectiveType: '3g' } }, { cached: true }]) {
    const { image, video, window } = play(t, options);
    assert.equal(video.src, src + '.motion.mp4');
    assert.equal(video.muted && video.playsInline && video.loop, true);
    assert.equal(video.hidden, false);
    assert.equal(image.src, src + '.preview.webp');
    video.dispatchEvent(new window.Event('error'));
    assert.equal(image.src, src);
    assert.equal(video.hasAttribute('src'), false);
  }
});

test('자동 재생이 차단되면 받은 영상을 직접 재생할 수 있게 유지한다', async t => {
  const { image, video } = play(t, { connection: { saveData: true }, blocked: true });
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(video.controls, true);
  assert.equal(image.src, src + '.preview.webp');
  assert.equal(video.src, src + '.motion.mp4');
});
