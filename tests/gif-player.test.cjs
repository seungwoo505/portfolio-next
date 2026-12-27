const test = require('node:test');
const assert = require('node:assert/strict');
const { runInNewContext } = require('node:vm');
const { readFileSync } = require('node:fs');
const { JSDOM } = require('jsdom');

const src = 'https://noonday.io/api/media/' + 'e'.repeat(64) + '.gif';
function play(t, { connection, sheet, codec = true, blocked = false, cached, previewLoaded, background,
  entries = [], setup, age = 0 } = {}) {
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
  window.HTMLVideoElement.prototype.canPlayType = () => codec ? 'probably' : '';
  video.load = () => {};
  video.play = async () => {
    if (blocked) throw new window.DOMException('자동 재생 제한', 'NotAllowedError');
    video.dispatchEvent(new window.Event('playing'));
  };
  if (cached !== undefined) window.localStorage.setItem('media-rate', JSON.stringify([Date.now() - age, cached]));
  const env = {
    customElements: window.customElements, HTMLElement: window.HTMLElement, document: window.document,
    navigator: { connection }, localStorage: window.localStorage, location: window.location, URL, window,
    performance: { getEntriesByType: () => sheet ? [resource('a.css', 30000, 0, 20, sheet), ...entries] : entries },
  };
  setup?.({ env, window, root, image, video });
  runInNewContext(readFileSync(require.resolve('../public/gif-player.js'), 'utf8'), env);
  return { image, video, window, changes, root };
}

function resource(file, size, wait, body, extra) {
  return {
    name: file.startsWith('https://') ? file : 'https://noonday.io/_next/static/' + file,
    encodedBodySize: size, transferSize: size + 300, startTime: 1, responseStart: wait + 1,
    responseEnd: wait + body + 1, duration: wait + body, ...extra,
  };
}

test('목록에서도 실제 전송한 CSS로 다음 탭의 회선을 기록하고 매체를 미리 받지 않는다', t => {
  const entries = [];
  let update;
  const { window, image, video } = play(t, {
    entries,
    setup({ root, window }) {
      root.remove();
      window.PerformanceObserver = class {
        constructor(callback) { update = callback; }
        observe() {}
        disconnect() {}
      };
    },
  });
  entries.push(resource('base.css', 22800, 84, 51));
  assert.equal(typeof update, 'function');
  update();
  assert.equal(JSON.parse(window.localStorage.getItem('media-rate'))[1], true);
  assert.equal(window.document.querySelector('link[rel=preload]'), null);
  assert.equal(image.src, src + '.preview.webp');
  assert.equal(video.hasAttribute('src'), false);
});

test('캐시 적중이나 304를 회선 기록으로 간주하지 않고 유효한 기록만 쓴다', t => {
  for (const transferSize of [0, 300]) {
    const { video } = play(t, { cached: true, sheet: { transferSize, responseStart: 15, responseEnd: 17 } });
    assert.equal(video.src, src + '.motion.mp4');
  }
  for (const age of [-50000, 121000]) assert.equal(play(t, { cached: true, age }).image.src, src);
});

test('현재 표지와 압축 CSS가 이전 탭의 판정을 갱신하고 명시적 절약 설정을 존중한다', t => {
  const fast = resource(src + '.preview.webp', 5200, 103, 3);
  const slow = resource(src + '.preview.webp', 5200, 98, 22);
  assert.equal(play(t, { cached: true, entries: [fast] }).image.src, src);
  assert.equal(play(t, { cached: false, entries: [slow] }).video.src, src + '.motion.mp4');
  assert.equal(play(t, { entries: [resource('base.css', 21000, 93, 34)] }).video.src, src + '.motion.mp4');
  assert.equal(play(t, { connection: { saveData: true }, entries: [fast] }).video.src, src + '.motion.mp4');
  assert.equal(play(t, { entries: [resource('a.css', 700, 99, 21), resource('b.css', 600, 100, 18)] }).image.src, src);
});

test('공통 응답 지연으로 큰 CSS만 느리게 관측된 고속 연결과 실제 저속을 구분한다', t => {
  const small = [resource('a.css', 588, 95, 40), resource('b.css', 660, 94, 44)];
  assert.equal(play(t, { entries: [...small, resource('base.css', 22000, 96, 49)] }).image.src, src);
  assert.equal(play(t, { entries: [...small, resource('base.css', 22000, 96, 90)] }).video.src, src + '.motion.mp4');
});

test('저장소가 막힌 환경에서는 현재 전송만으로 동작하고 외부 파일은 제외한다', t => {
  const { video } = play(t, {
    entries: [resource('https://example.org/test.gif.preview.webp', 7200, 73, 2), resource('base.css', 22800, 84, 51)],
    setup({ env }) { Object.defineProperty(env, 'localStorage', { get() { throw Error('차단'); } }); },
  });
  assert.equal(video.src, src + '.motion.mp4');
});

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

function cover({ root, window }, url = src, bytes = 1306284) {
  const meta = window.document.createElement('meta');
  meta.name = 'noonday-cover';
  meta.content = new URL(url).pathname;
  meta.dataset.bytes = String(bytes);
  window.document.head.appendChild(meta);
  root.remove();
}

test('상세의 작은 원본만 현재의 빠른 전송 근거가 있을 때 한 번 선요청한다', t => {
  const entries = [resource('a.css', 588, 40, 0.3), resource('b.css', 730, 42, 0.3)];
  const { window, root, video, image } = play(t, { setup: cover, entries });
  const links = () => window.document.querySelectorAll('link[rel=preload]');
  assert.equal(links().length, 1);
  assert.equal(links()[0].href, src);
  assert.equal(links()[0].as, 'image');
  assert.equal(links()[0].fetchPriority, 'high');
  entries.push(resource('base.css', 28000, 100, 120));
  window.document.body.append(root);
  assert.equal(links().length, 1);
  assert.equal(image.src, src);
  assert.equal(video.hasAttribute('src'), false);
});

test('큰 파일, 출처 불명, 느린 전송, 저장 기록만 있는 경우에는 원본을 선요청하지 않는다', t => {
  const fast = [resource('main.css', 29000, 41, 15)];
  for (const options of [
    { entries: fast, setup: args => cover(args, src, 7642260) },
    { entries: fast, setup: args => cover(args, src, 0) },
    { entries: fast, setup: args => cover(args, 'https://noonday.io/api/media/invalid.gif') },
    { entries: fast, connection: { saveData: true } }, { cached: false },
    { entries: [resource('main.css', 22000, 80, 45)] },
  ]) {
    const { window } = play(t, { setup: cover, ...options });
    assert.equal(window.document.querySelector('link[rel=preload]'), null);
  }
});

function streamStub(state, fail = '') {
  return ({ window }) => {
    class MediaSource extends window.EventTarget {
      static isTypeSupported = type => type.includes('avc1.') && fail !== 'unsupported';
      readyState = 'closed';
      addSourceBuffer(type) {
        state.codec = type;
        const buffer = new window.EventTarget();
        buffer.buffered = { length: 0 };
        buffer.appendBuffer = data => {
          state.bytes.push(data.length);
          buffer.buffered = { length: 1, end: () => 0.5 };
          queueMicrotask(() => buffer.dispatchEvent(new window.Event(fail === 'decode' ? 'error' : 'updateend')));
        };
        return buffer;
      }
      endOfStream() { state.done = true; }
    }
    window.MediaSource = MediaSource;
    window.ReadableStream = ReadableStream;
    window.URL.createObjectURL = source => {
      queueMicrotask(() => {
        source.readyState = 'open';
        source.dispatchEvent(new window.Event('sourceopen'));
      });
      return 'blob:https://noonday.io/player';
    };
    window.URL.revokeObjectURL = () => { state.revoked = true; };
    window.fetch = async (path, { signal }) => {
      state.urls.push(path);
      state.signal = signal;
      if (fail === 'missing') return new Response(null, { status: 404 });
      return new Response(new ReadableStream({
        start(controller) {
          const data = new Uint8Array(1200);
          data.set(Buffer.from('avcC\x01\x64\x00\x16', 'latin1'), 540);
          controller.enqueue(data.subarray(0, 542));
          controller.enqueue(data.subarray(542));
          controller.enqueue(new Uint8Array(31000));
          if (fail !== 'waiting') controller.close();
        },
      }));
    };
  };
}

const flush = () => new Promise(resolve => setImmediate(resolve));
test('조각 영상은 한 번만 받아 헤더와 첫 구간부터 넣고 URL을 해제한다', async t => {
  const state = { urls: [], bytes: [] };
  const { image, video, root } = play(t, { cached: true, setup: streamStub(state) });
  await flush();
  assert.deepEqual(state.urls, [new URL(src).pathname + '.stream.mp4']);
  assert.equal(state.codec, 'video/mp4; codecs="avc1.640016"');
  assert.deepEqual(state.bytes, [1200, 31000]);
  assert.equal(state.done && state.revoked, true);
  assert.match(video.src, /^blob:/);
  assert.equal(image.src, src + '.preview.webp');
  root.remove();
  assert.equal(state.signal.aborted, true);
});

test('지원하지 않는 코덱, 잘못된 영상, 전송 중단을 구분하고 대체 영상도 실패하면 원본으로 복구한다', async t => {
  for (const fail of ['unsupported', 'decode', 'missing']) {
    const state = { urls: [], bytes: [] };
    const { video, image, window } = play(t, { cached: true, setup: streamStub(state, fail) });
    await flush();
    assert.equal(state.urls.length, fail === 'unsupported' ? 0 : 1);
    assert.equal(video.src, src + '.motion.mp4');
    assert.equal(image.src, src + '.preview.webp');
    video.dispatchEvent(new window.Event('error'));
    assert.equal(image.src, src);
    assert.equal(video.hidden, true);
  }
});

test('상세 선요청을 재사용하며 연결이 끊긴 요소의 요청은 중지하고 다른 표지와 섞지 않는다', async t => {
  const state = { urls: [], bytes: [] };
  const { window, root, image } = play(t, {
    connection: { saveData: true },
    setup(args) { streamStub(state, 'waiting')(args); cover(args); },
  });
  assert.equal(state.urls.length, 1);
  window.document.body.append(root);
  await flush();
  assert.equal(state.urls.length, 1);
  const active = state.signal;
  const next = src.replace('e'.repeat(64), 'd'.repeat(64));
  root.dataset.src = next;
  await flush();
  assert.equal(active.aborted, true);
  assert.equal(state.urls[1], new URL(next).pathname + '.stream.mp4');
  assert.equal(image.src, next + '.preview.webp');
  root.remove();
  await flush();
  assert.equal(state.signal.aborted, true);
  assert.equal(state.urls.length, 2);
});

test('화면 밖 본문은 진입할 때만 재생하고 한 페이지의 두 영상은 각자 관리한다', async t => {
  const state = { urls: [], bytes: [] };
  const listeners = [];
  const { window, root } = play(t, {
    connection: { saveData: true },
    setup(args) {
      streamStub(state)(args);
      args.image.loading = 'lazy';
      args.window.IntersectionObserver = class {
        constructor(fn) { listeners.push(fn); }
        observe() {}
        disconnect() {}
      };
    },
  });
  assert.equal(state.urls.length, 0);
  listeners[0]([{ isIntersecting: true }]);
  const second = root.cloneNode(true);
  const next = src.replace('e'.repeat(64), 'a'.repeat(64));
  second.dataset.src = next;
  const video = second.querySelector('video');
  video.canPlayType = () => 'probably';
  video.load = () => {};
  video.play = async () => {};
  second.querySelector('img').src = next + '.preview.webp';
  window.document.body.append(second);
  await flush();
  assert.deepEqual(state.urls, [src, next].map(url => new URL(url).pathname + '.stream.mp4'));
  root.remove();
  assert.equal(state.signal.aborted, false);
  second.remove();
});

test('상세의 큰 CSS가 캐시되면 새 표지를 먼저 확인해 이전 회선 선택을 바꾼다', t => {
  for (const slow of [true, false]) {
    const entries = [resource('main.css', 22500, 1, 0, { transferSize: 0 })];
    const { window, image, video, root } = play(t, { setup: cover, entries, cached: !slow });
    window.document.body.append(root);
    assert.equal(video.hasAttribute('src'), false);
    assert.equal(image.src, src + '.preview.webp');
    entries.push(resource(src + '.preview.webp', 5218, 49, slow ? 9 : 2));
    image.dispatchEvent(new window.Event('load'));
    assert.equal(video.hasAttribute('src'), slow);
    assert.equal(image.src, slow ? src + '.preview.webp' : src);
    assert.equal(JSON.parse(window.localStorage.getItem('media-rate'))[1], slow);
  }
});

test('304 표지는 남아 있는 최근 관측을 유지하고 대기 중 떠난 페이지에서 재생을 시작하지 않는다', t => {
  const entries = [resource('base.css', 22000, 1, 0, { transferSize: 0 })];
  const { window, root, image, video } = play(t, { entries, setup: cover, cached: true });
  window.document.body.append(root);
  root.remove();
  entries.push(resource(src + '.preview.webp', 5200, 52, 1, { transferSize: 300 }));
  image.dispatchEvent(new window.Event('load'));
  assert.equal(video.hasAttribute('src'), false);
  window.document.body.append(root);
  assert.equal(video.src, src + '.motion.mp4');
});

test('공통 대기가 긴 회선은 큰 CSS가 오기 전의 표지 하나로 저속을 확정하지 않는다', async t => {
  for (const [body, slow] of [[120, false], [151, false], [188, true]]) {
    const state = { urls: [], bytes: [] };
    const entries = [resource('a.css', 588, 7, 111), resource('b.css', 521, 8, 112),
      resource(src + '.preview.webp', 18712, 9, 115)];
    const { root, image, window } = play(t, {
      entries, setup(args) { streamStub(state)(args); cover(args); },
    });
    assert.deepEqual(state.urls, []);
    assert.equal(window.localStorage.getItem('media-rate'), null);
    entries.push(resource('base.css', 22891, 7, body));
    window.document.body.append(root);
    await flush();
    assert.equal(image.src, slow ? src + '.preview.webp' : src);
    assert.equal(state.urls.length, slow ? 1 : 0);
  }
});

test('재생 가능한 코덱이 없으면 상세 선요청도 원본만 받는다', async t => {
  const state = { urls: [], bytes: [] };
  const { root, image, window } = play(t, {
    codec: false, connection: { saveData: true },
    setup(args) { streamStub(state)(args); cover(args); },
  });
  window.document.body.append(root);
  await flush();
  assert.deepEqual(state.urls, []);
  assert.equal(image.src, src);
});

test('전송이 계속되면 제한 시간을 갱신하고 마지막 수신 뒤 멈췄을 때만 일반 영상으로 바꾼다', async t => {
  const state = { urls: [], bytes: [] };
  const alarms = new Map();
  let n = 0;
  const { video } = play(t, {
    cached: true, setup(args) {
      streamStub(state, 'waiting')(args);
      args.window.setTimeout = (fn, ms) => {
        assert.equal(ms, 12000);
        alarms.set(++n, fn);
        return n;
      };
      args.window.clearTimeout = id => alarms.delete(id);
    },
  });
  await flush();
  assert.ok(n > 1);
  assert.equal(alarms.size, 1);
  assert.equal(state.signal.aborted, false);
  alarms.get(n)();
  assert.equal(alarms.size, 0);
  assert.equal(state.signal.aborted, true);
  assert.equal(video.src, src + '.motion.mp4');
});

test('같은 표지의 재방문에서는 304를 기다리지 않고 새 표지나 만료된 기록은 다시 확인한다', t => {
  for (const slow of [false, true]) {
    const first = play(t, {
      setup: cover,
      entries: [resource('base.css', 22800, slow ? 88 : 44, slow ? 52 : 2),
        resource(src + '.preview.webp', 5218, slow ? 91 : 48, slow ? 24 : 2)],
    });
    const record = first.window.localStorage.getItem('media-rate');
    assert.ok(record && !record.includes('https://'));
    assert.equal(JSON.parse(record)[1], slow);
    for (const mode of ['same', 'different', 'expired', 'changed']) {
      const entries = [resource('base.css', 22800, 1, 0, { transferSize: 0 })];
      const other = src.replace('e'.repeat(64), 'c'.repeat(64));
      if (mode === 'changed') entries.push(resource(src + '.preview.webp', 5218, 80, slow ? 1 : 20));
      const { window, root, image, video } = play(t, {
        entries,
        setup(args) {
          const value = JSON.parse(record);
          if (mode === 'expired') value[0] -= 121000;
          args.window.localStorage.setItem('media-rate', JSON.stringify(value));
          if (mode === 'different') {
            args.root.dataset.src = other;
            args.image.src = other + '.preview.webp';
          }
          cover(args, args.root.dataset.src);
        },
      });
      window.document.body.append(root);
      if (mode === 'different' || mode === 'expired') {
        assert.equal(video.hasAttribute('src'), false);
        assert.ok(image.src.endsWith('.preview.webp'));
      } else {
        const useVideo = mode === 'changed' ? !slow : slow;
        assert.equal(video.hasAttribute('src'), useVideo);
        assert.equal(image.src, useVideo ? src + '.preview.webp' : src);
      }
    }
  }
});

test('목록에서 본 미리보기만으로 상세를 재방문한 것으로 판단하지 않는다', t => {
  const entries = [resource('base.css', 22891, 80, 70)];
  let update;
  const list = play(t, { entries, setup({ root, window }) {
    root.remove();
    window.PerformanceObserver = class {
      constructor(fn) { update = fn; }
      observe() {}
      disconnect() {}
    };
  } });
  const first = list.window.localStorage.getItem('media-rate');
  entries.push(resource(src + '.preview.webp', 5218, 90, 30));
  update();
  const after = list.window.localStorage.getItem('media-rate');
  assert.equal(JSON.parse(first)[1], true);
  assert.equal(JSON.parse(after)[1], true);
  assert.equal(list.window.document.querySelector('link[rel=preload]'), null);
  const detail = play(t, {
    entries: [resource('base.css', 22891, 1, 0, { transferSize: 0 })],
    setup(args) {
      args.window.localStorage.setItem('media-rate', after);
      cover(args);
    },
  });
  detail.window.document.body.append(detail.root);
  assert.equal(detail.video.hasAttribute('src'), false);
  detail.image.dispatchEvent(new detail.window.Event('load'));
  assert.equal(detail.video.src, src + '.motion.mp4');
});

test('이전 버전의 목록에서 보관한 표지 목록으로 새 상세의 첫 전송 확인을 건너뛰지 않는다', t => {
  const entries = [resource('base.css', 22000, 1, 0, { transferSize: 0 })];
  const { root, window, image, video } = play(t, {
    entries,
    setup(args) {
      cover(args);
      args.window.localStorage.setItem('media-rate', JSON.stringify([Date.now(), false, ['e'.repeat(16)]]));
    },
  });
  window.document.body.append(root);
  assert.equal(image.src, src + '.preview.webp');
  entries.push(resource(src + '.preview.webp', 5218, 91, 23));
  image.dispatchEvent(new window.Event('load'));
  assert.equal(video.src, src + '.motion.mp4');
});

test('목록 뒤 304 표지로 연 새 탭에서는 방금 받은 문서와 CSS로 회선 전환을 확인한다', t => {
  for (const [wait, body, cssWait, cssBody, slow] of [
    [54, 33, 42, 17, true], [55, 6, 42, 0.3, false],
    [10, 85, 3, 59, true], [10, 62, 3, 59, false],
    [10, 116, 3, 110, false],
  ]) {
    const doc = resource('https://noonday.io/', 19500, wait, body, { requestStart: 1 });
    const entries = [resource('base.css', 22000, 1, 0, { transferSize: 0 }),
      resource('detail.css', 521, cssWait, cssBody),
      resource(src + '.preview.webp', 5218, 50, 1, { transferSize: 300 })];
    const { root, window, image, video } = play(t, {
      entries, cached: !slow,
      setup(args) {
        cover(args);
        args.env.performance.getEntriesByType = type => type === 'navigation' ? [doc] : entries;
      },
    });
    window.document.body.append(root);
    assert.equal(video.hasAttribute('src'), slow, '문서 수신 시간 ' + body);
    assert.equal(image.src, slow ? src + '.preview.webp' : src);
  }
});

test('첫 본문 조각과 상세 CSS에 공통 지연이 크면 CSS 요청 뒤의 문서 전송으로 판정한다', t => {
  for (const [start, end, cssAt, cssDuration, slow] of [
    [7.4, 88.1, 63.2, 67.8, true], [6.8, 143.1, 116.4, 123, true],
    [10.7, 143.4, 118.6, 122.6, true], [7.3, 80.2, 68.1, 59.9, false],
    [7.1, 135, 123.5, 116, false],
    [51.4, 72.2, 60.6, 21.6, false], [53.6, 89.7, 62.7, 23, true],
  ]) {
    const doc = resource('https://noonday.io/', 19298, start - 1, end - start, { requestStart: 0.5 });
    const entries = [resource('base.css', 22891, 1, 0, { transferSize: 0 }),
      resource('detail.css', 521, cssAt + 2, cssDuration - 3, { startTime: cssAt, duration: cssDuration }),
      resource(src + '.preview.webp', 5218, 132, 0.2, { transferSize: 300 })];
    const { window, root, image, video } = play(t, {
      entries, cached: !slow, previewLoaded: true,
      setup(args) {
        cover(args, src, 7642260);
        args.env.performance.getEntriesByType = type => type === 'navigation' ? [doc] : entries;
      },
    });
    window.document.body.append(root);
    assert.equal(image.src, slow ? src + '.preview.webp' : src);
    assert.equal(video.hasAttribute('src'), slow);
    assert.equal(JSON.parse(window.localStorage.getItem('media-rate'))[1], slow);
  }
});

test('문서를 다 받고 CSS와 함께 요청한 미리보기가 늦게 도착해도 고속 기록을 유지한다', t => {
  const doc = resource('https://noonday.io/', 19692, 7, 54.4, { requestStart: 0.5 });
  const entries = [resource('base.css', 22891, 1, 0, { transferSize: 0 }),
    resource('detail.css', 521, 65, 59.3, { startTime: 63.5, duration: 61.8 })];
  const { window, root, image } = play(t, {
    entries, cached: true,
    setup(args) {
      cover(args);
      args.window.PerformanceObserver = class {
        observe() {}
        disconnect() {}
      };
      args.env.performance.getEntriesByType = type => type === 'navigation' ? [doc] : entries;
    },
  });
  window.document.body.append(root);
  assert.equal(image.src, src);
  entries.push(resource(src + '.preview.webp', 18712, 66, 62.6, { startTime: 63.4, duration: 66.2 }));
  window.dispatchEvent(new window.Event('load'));
  const [, slow, coverKey] = JSON.parse(window.localStorage.getItem('media-rate'));
  assert.equal(slow, false);
  assert.equal(coverKey, 'e'.repeat(16));
  const revisit = play(t, { cached: slow, previewLoaded: true });
  assert.equal(revisit.image.src, src);
});

test('이번 문서가 이미 빠르면 늦게 끝난 미리보기 단독 속도로 저속을 저장하지 않는다', t => {
  const doc = resource('https://noonday.io/', 20130, 54.5, 18.1, { requestStart: 1.6 });
  const entries = [resource('base.css', 22891, 1, 0, { transferSize: 0 }),
    resource('detail.css', 521, 102, 18.6, { startTime: 62.7, duration: 58.9 }),
    resource(src + '.preview.webp', 18712, 106.9, 30, { startTime: 62.6, duration: 75.3 })];
  const { window, root, image } = play(t, {
    entries, cached: true,
    setup(args) {
      cover(args);
      args.env.performance.getEntriesByType = type => type === 'navigation' ? [doc] : entries;
    },
  });
  window.document.body.append(root);
  assert.equal(image.src, src);
  assert.equal(JSON.parse(window.localStorage.getItem('media-rate'))[1], false);
});

test('새로 받은 큰 미리보기와 작은 CSS의 공통 지연을 제외하고 회선을 판정한다', t => {
  for (const [extra, slow] of [[16, false], [32, true]]) {
    const doc = resource('https://noonday.io/', 21342, 15.5, slow ? 77 : 60.4, { requestStart: 0.9 });
    const entries = [resource('base.css', 22891, 1, 0, { transferSize: 0 }),
      resource('detail.css', 521, 66, 55, { startTime: 64, duration: 58 }),
      resource(src + '.preview.webp', 18712, 66, 55 + extra, { startTime: 64, duration: 58 + extra })];
    const { window, root, video, image } = play(t, {
      entries, cached: !slow, previewLoaded: true, setup(args) {
        cover(args);
        args.env.performance.getEntriesByType = type => type === 'navigation' ? [doc] : entries;
      },
    });
    window.document.body.append(root);
    assert.equal(video.hasAttribute('src'), slow);
    assert.equal(image.src, slow ? src + '.preview.webp' : src);
  }
});

test('긴 공통 대기 중에는 재생기만으로 저속을 확정하지 않고 표지와 CSS의 합산 전송을 확인한다', t => {
  for (const [extra, slow] of [[46.7, false], [56.4, false], [75, true]]) {
    const requests = { urls: [], bytes: [] };
    const entries = [resource('a.css', 658, 5, 55.4), resource('b.css', 521, 5, 56.6),
      resource('https://noonday.io/gif-player.js', 5590, 5, 80.9)];
    const { window, root, image } = play(t, { entries, setup(args) { streamStub(requests)(args); cover(args); } });
    assert.deepEqual(requests.urls, []);
    entries.push(resource(src + '.preview.webp', 18712, 5, 52 + extra),
      resource('base.css', 22891, 5, 55.4 + extra));
    window.document.body.append(root);
    assert.equal(image.src, slow ? src + '.preview.webp' : src);
    assert.equal(requests.urls.length, slow ? 1 : 0);
  }
});

function delayedDetail(t, { connection, previewLoaded, entries = [] } = {}) {
  const doc = resource('https://noonday.io/', 19337, 58, 57, { requestStart: 0.6 });
  entries.unshift(resource('base.css', 22891, 1, 0, { transferSize: 0 }),
    resource('detail.css', 521, 116, 0.2, { startTime: 63 }));
  if (previewLoaded) entries.push(resource(src + '.preview.webp', 5218, 144, 0.2, { transferSize: 300 }));
  const player = play(t, {
    entries, cached: true, connection, previewLoaded,
    setup(args) {
      cover(args, src, 7642260);
      args.env.performance.getEntriesByType = type => type === 'navigation' ? [doc] : entries;
    },
  });
  player.window.document.body.append(player.root);
  return player;
}

test('새 탭에서 문서가 지연되고 표지가 304면 방금 받은 스크립트로 이전의 느린 회선 기록을 정정한다', t => {
  for (const previewLoaded of [false, true]) {
    const entries = [];
    const { window, image, video } = delayedDetail(t, { entries, previewLoaded });
    if (!previewLoaded) {
      entries.push(resource(src + '.preview.webp', 5218, 144, 0.2, { transferSize: 300 }));
      image.dispatchEvent(new window.Event('load'));
    }
    assert.equal(video.hasAttribute('src'), false);
    entries.push(resource('chunks/detail.js', 9314, 164, 0.5, { startTime: 64 }));
    window.dispatchEvent(new window.Event('load'));
    assert.equal(image.src, src);
    assert.equal(video.hasAttribute('src'), false);
    assert.equal(JSON.parse(window.localStorage.getItem('media-rate'))[1], false);
  }
});

test('캐시, 다른 문서, 외부, 작거나 느린 스크립트로는 빠른 회선으로 바꾸지 않는다', t => {
  for (const change of [
    { transferSize: 0 }, { transferSize: 300 }, { startTime: 1 }, { encodedBodySize: 8191 },
    { name: 'https://other.example/_next/static/chunks/detail.js' }, { responseEnd: 210 },
  ]) {
    const chunk = resource('chunks/detail.js', 9314, 164, 0.5, { startTime: 64, ...change });
    const { window, video } = delayedDetail(t, { entries: [chunk], previewLoaded: true });
    window.dispatchEvent(new window.Event('load'));
    assert.equal(video.src, src + '.motion.mp4');
  }
});

test('대기 중 떠나면 재생하지 않고 데이터 절약 설정을 빠른 스크립트보다 우선한다', t => {
  const { window, root, image, video } = delayedDetail(t, { previewLoaded: true });
  root.remove();
  window.dispatchEvent(new window.Event('load'));
  assert.equal(image.src, src + '.preview.webp');
  assert.equal(video.hasAttribute('src'), false);
  for (const connection of [{ saveData: true }, { downlink: 0.8 }, { effectiveType: '3g' }]) {
    const entries = [resource('chunks/detail.js', 9314, 164, 0.5, { startTime: 64 })];
    const player = delayedDetail(t, { entries, previewLoaded: true, connection });
    assert.equal(player.video.src, src + '.motion.mp4');
  }
});

test('문서에서 먼저 요청한 표지는 추가 전송 기록이 생겨도 한 번만 내려받는다', t => {
  const entries = [resource('base.css', 22891, 1, 0, { transferSize: 0 })];
  const { window, image, video, root } = play(t, {
    entries, cached: true,
    setup(args) {
      cover(args);
      const link = args.window.document.createElement('link');
      link.rel = 'preload';
      link.as = 'image';
      link.href = new URL(src).pathname;
      link.dataset.cover = '';
      args.window.document.head.appendChild(link);
      entries.push(resource(src + '.preview.webp', 5218, 49, 20));
    },
  });
  window.document.body.append(root);
  assert.equal(image.src, src);
  assert.equal(video.hasAttribute('src'), false);
  assert.equal(window.document.querySelectorAll('link[rel=preload]').length, 1);
});

test('같은 문서의 빠른 전송은 CSS가 캐시된 새 탭에서도 작은 원본을 한 번만 준비한다', t => {
  for (const [bytes, saveData, count] of [[1306284, false, 1], [7642260, false, 0], [1306284, true, 0]]) {
    const doc = resource('https://noonday.io/', 19500, 54, 6, { requestStart: 1 });
    const entries = [resource('base.css', 22000, 1, 0, { transferSize: 0 })];
    const { root, window, video, image } = play(t, {
      entries, cached: true, connection: { saveData },
      setup(args) {
        cover(args, src, bytes);
        args.env.performance.getEntriesByType = type => type === 'navigation' ? [doc] : entries;
      },
    });
    assert.equal(window.document.querySelectorAll('link[rel=preload]').length, count);
    entries.push(resource(src + '.preview.webp', 5200, 55, 1, { transferSize: 300 }));
    window.document.body.append(root);
    assert.equal(video.hasAttribute('src'), saveData);
    assert.equal(image.src, saveData ? src + '.preview.webp' : src);
  }
});

test('다른 주소, 본문 없는 응답, 미완료 문서와 속도가 불분명한 캐시 방문은 새 판정에 쓰지 않는다', t => {
  for (const change of [{ name: 'https://noonday.io/projects' }, { transferSize: 300 },
    { responseEnd: 0 }, { encodedBodySize: 0 }, { cssCached: true }]) {
    const doc = resource('https://noonday.io/', 19500, 54, change.cssCached ? 33 : 5, { requestStart: 1, ...change });
    const entries = [resource('base.css', 22000, 1, 0, { transferSize: 0 }),
      resource('detail.css', 521, 42, 0.2, change.cssCached ? { transferSize: 0 } : {}),
      resource(src + '.preview.webp', 5218, 49, 1, { transferSize: 300 })];
    const { root, window, video } = play(t, {
      entries, cached: true, setup(args) {
        cover(args);
        args.env.performance.getEntriesByType = type => type === 'navigation' ? [doc] : entries;
      },
    });
    window.document.body.append(root);
    assert.equal(video.src, src + '.motion.mp4');
  }
});

test('동시에 받은 작은 CSS 두 개와 재생기 크기 차이로 느린 전송을 확인하면 본문 전에 영상 한 건만 요청한다', async t => {
  const state = { urls: [], bytes: [] };
  const entries = [resource('a.css', 588, 51, 12), resource('b.css', 521, 56, 13),
    resource('https://noonday.io/gif-player.js?v=5', 4900, 60, 35)];
  const { root, window, image } = play(t, {
    entries, setup(args) { streamStub(state)(args); cover(args); },
  });
  assert.equal(state.urls.length, 1);
  entries.push(resource('base.css', 22891, 64, 75));
  window.document.body.append(root);
  await flush();
  assert.equal(state.urls.length, 1);
  assert.equal(image.src, src + '.preview.webp');
  assert.equal(window.document.querySelector('link[rel=preload]'), null);
});

test('작은 CSS보다 재생기 전송이 더 늦고 본문도 느리면 큰 CSS를 기다리지 않는다', t => {
  const css = [resource('a.css', 588, 48, 13), resource('b.css', 521, 48, 12)];
  const player = 'https://noonday.io/gif-player.js?v=8';
  for (const [wait, body, early] of [[74, 26, true], [61, 26, false], [74, 22, false]]) {
    const state = { urls: [], bytes: [] };
    play(t, {
      entries: [...css, resource(player, 5835, wait, body)],
      setup(args) { streamStub(state)(args); cover(args); },
    });
    assert.deepEqual(state.urls, early ? [new URL(src).pathname + '.stream.mp4'] : [], `응답 대기 ${wait}ms, 본문 ${body}ms`);
  }
});

test('공통 지연과 서로 다른 시점의 요청이나 단독 소형 CSS로는 미리 영상을 선택하지 않는다', t => {
  const first = resource('a.css', 588, 10, 103);
  const second = resource('b.css', 521, 10, 105);
  const player = resource('https://noonday.io/gif-player.js?v=5', 4900, 10, 137);
  for (const entries of [
    [first, second, { ...player, duration: 122, responseEnd: 123 }],
    [first, second, { ...player, startTime: 51, responseStart: 61, responseEnd: 198 }],
    [first, player],
    [first, second, { ...player, transferSize: 300 }],
    [first, second, { ...player, name: 'https://noonday.io/_next/static/other.css' }],
  ]) {
    const state = { urls: [], bytes: [] };
    const { window } = play(t, {
      entries, setup(args) { streamStub(state)(args); cover(args); },
    });
    assert.deepEqual(state.urls, []);
    assert.equal(window.localStorage.getItem('media-rate'), null);
  }
});
