const assert = require('node:assert/strict');
const test = require('node:test');
const { JSDOM } = require('jsdom');
const { act, createElement } = require('react');
const { createRoot } = require('react-dom/client');
const Hero = require('@/app/components/home/HomeHeroSection').default;

async function mount(t, { reduced = false, disabled = false } = {}) {
  const { window } = new JSDOM('<main class="site-shell"></main>', { url: 'http://127.0.0.1/', pretendToBeVisual: true });
  const { document } = window;
  const globals = { window, document, self: window, MutationObserver: window.MutationObserver, IS_REACT_ACT_ENVIRONMENT: true };
  const previous = Object.fromEntries(Object.keys(globals).map(key => [key, global[key]]));
  Object.assign(global, globals);
  const host = document.querySelector('main');
  if (disabled) host.classList.add('reduced-motion');
  const root = createRoot(host);
  t.after(() => {
    act(() => root.unmount());
    window.close();
    Object.assign(global, previous);
  });

  const preference = Object.assign(new window.EventTarget(), { matches: reduced });
  window.matchMedia = () => preference;
  const pending = new Map();
  let frame = 0, now = 0;
  window.requestAnimationFrame = fn => { pending.set(++frame, fn); return frame; };
  window.cancelAnimationFrame = id => pending.delete(id);
  function advance(ms) {
    const end = now + ms;
    while (now < end) {
      now = Math.min(now + 20, end);
      const callbacks = [...pending.values()];
      pending.clear();
      callbacks.forEach(fn => fn(now));
    }
  }

  // jsdom에는 2D 렌더러가 없어 한 프레임에 그려진 광원의 위치만 기록한다.
  const positions = [];
  const gradient = { addColorStop() {} };
  window.HTMLCanvasElement.prototype.getContext = () => ({
    setTransform() {}, save() {}, restore() {}, scale() {}, rotate() {}, beginPath() {}, clip() {},
    fillRect() {}, arc() {}, stroke() {}, createRadialGradient: () => gradient, createLinearGradient: () => gradient,
    translate(x, y) { positions.push([x, y]); }, clearRect() { positions.length = 0; },
  });
  window.HTMLCanvasElement.prototype.getBoundingClientRect = () => new window.DOMRect(20, 40, 800, 600);
  await act(async () => root.render(createElement(Hero, { displayName: '', displayDescription: '', titleWords: [] })));
  const link = host.querySelector('.noon-meaning');
  const load = (theme = 'light') => {
    const image = host.querySelector(`img[data-glass="${theme}"]`);
    assert.ok(image, theme + ' 테마 구체가 있어야 합니다.');
    Object.defineProperty(image, 'complete', { value: true, configurable: true });
    Object.defineProperty(image, 'naturalWidth', { value: 800, configurable: true });
    image.dispatchEvent(new window.Event('load'));
  };
  const point = (type, x, pointerType = 'mouse') => {
    const target = type === 'pointerleave' ? host.querySelector('.noon-stage') : link;
    return target.dispatchEvent(new window.PointerEvent(type, {
      bubbles: type !== 'pointerleave', cancelable: true, clientX: x, clientY: 340, pointerType,
    }));
  };
  return { host, window, document, preference, positions, pending, advance, point, load };
}

test('구체 이미지가 준비되면 클릭 없이 빛이 한 번만 흐르고 유휴 프레임이 남지 않는다', async t => {
  const { host, positions, pending, advance, load } = await mount(t);
  advance(400);
  assert.equal(positions.length, 0);
  load();
  advance(400);
  assert.ok(positions.length > 0);
  const first = positions.slice();
  advance(750);
  assert.notDeepEqual(positions, first);
  advance(1100);
  assert.equal(positions.length, 0);
  assert.equal(pending.size, 0);
  load();
  advance(400);
  assert.equal(positions.length, 0);
  assert.equal(host.querySelector('canvas').getAttribute('aria-hidden'), 'true');
  assert.equal(host.querySelector('.noon-meaning').getAttribute('href'), '/about#noonday');
});

test('숨겨진 테마 이미지가 먼저 도착해도 화면에 보이는 구체가 준비될 때만 빛이 흐른다', async t => {
  const { load, advance, positions, pending, document } = await mount(t);
  document.documentElement.classList.add('dark');
  await Promise.resolve();
  load('light');
  advance(400);
  assert.equal(positions.length, 0);
  assert.equal(pending.size, 0);
  load('dark');
  advance(400);
  assert.ok(positions.length > 0);
});

test('테마를 바꾸면 이전 반사광을 지우고 새 구체 로딩 후 진입 효과를 반복하지 않는다', async t => {
  const { load, advance, positions, pending, point, document } = await mount(t);
  load();
  advance(2400);
  point('pointermove', 340);
  advance(230);
  assert.ok(positions.length > 0);
  document.documentElement.classList.add('dark');
  await Promise.resolve();
  assert.equal(positions.length, 0);
  assert.equal(pending.size, 0);
  load('dark');
  advance(350);
  assert.equal(positions.length, 0);
  point('pointermove', 420);
  advance(350);
  assert.ok(positions.length > 0);
  document.documentElement.classList.remove('dark');
  await Promise.resolve();
  advance(350);
  assert.ok(positions.length > 0);
});

test('버튼을 누르지 않고 포인터를 움직이면 반사광이 따라오고 벗어나면 사라진다', async t => {
  const { load, advance, point, positions, pending } = await mount(t);
  load();
  advance(2600);
  point('pointermove', 310);
  advance(900);
  assert.ok(positions.length > 0);
  const left = positions.slice();
  point('pointermove', 580);
  advance(900);
  assert.notDeepEqual(positions, left);
  assert.equal(pending.size, 0);
  point('pointerleave', 700);
  advance(1600);
  assert.equal(positions.length, 0);
  assert.equal(pending.size, 0);
});

test('짧은 터치도 반사광을 남기며 기본 링크 및 스크롤 동작을 막지 않는다', async t => {
  const { load, advance, point, positions, pending } = await mount(t);
  load();
  advance(2400);
  for (const event of ['pointerdown', 'pointerup', 'pointerleave']) assert.ok(point(event, 460, 'touch'));
  advance(140);
  assert.ok(positions.length > 0);
  advance(2000);
  assert.equal(positions.length, 0);
  assert.equal(pending.size, 0);
});

test('시스템 동작 줄이기와 관리자의 애니메이션 해제는 첫 화면과 포인터에 모두 적용된다', async t => {
  const { load, advance, point, positions, pending, preference, window, document } = await mount(t, { reduced: true });
  load();
  point('pointermove', 480);
  advance(300);
  assert.equal(positions.length, 0);
  preference.matches = false;
  preference.dispatchEvent(new window.Event('change'));
  point('pointermove', 480);
  advance(200);
  assert.ok(positions.length > 0);
  document.documentElement.classList.add('reduced-motion');
  await Promise.resolve();
  assert.equal(pending.size, 0);
  assert.equal(positions.length, 0);
  document.documentElement.classList.remove('reduced-motion');
  await Promise.resolve();
  advance(300);
  assert.equal(positions.length, 0);
});

test('비활성 탭에서는 즉시 멈추고 돌아왔을 때 진입 효과가 반복되지 않는다', async t => {
  const { load, advance, positions, pending, window, document } = await mount(t);
  load();
  advance(400);
  assert.ok(positions.length > 0);
  for (const hidden of [true, false]) {
    Object.defineProperty(document, 'hidden', { value: hidden, configurable: true });
    document.dispatchEvent(new window.Event('visibilitychange'));
    assert.equal(pending.size, 0);
    assert.equal(positions.length, 0);
  }
});

test('사이트에서 애니메이션을 끄면 루트 설정이 동기화되기 전에도 움직이지 않는다', async t => {
  const { load, advance, point, positions, pending } = await mount(t, { disabled: true });
  load();
  point('pointermove', 360);
  advance(400);
  assert.equal(positions.length, 0);
  assert.equal(pending.size, 0);
});
