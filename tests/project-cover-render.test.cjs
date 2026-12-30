const assert = require('node:assert/strict');
const test = require('node:test');
const { JSDOM } = require('jsdom');
const { act, createElement } = require('react');
const { renderToStaticMarkup } = require('react-dom/server');
const { createRoot } = require('react-dom/client');
const ProjectCoverImage = require('@/components/ProjectCoverImage').default;

const recipe = 'https://noonday.io/api/media/' + 'a'.repeat(64) + '-p.gif';
const mobile = 'https://noonday.io/api/media/' + 'b'.repeat(64) + '-p.png';
const snac = 'https://noonday.io/api/media/' + 'c'.repeat(64) + '.gif';

function cover(src, props) {
  return createElement(ProjectCoverImage, { src, alt: '표지', transitionKey: 'test', fitPortrait: true, ...props });
}

function markup(src, props) {
  return JSDOM.fragment(renderToStaticMarkup(cover(src, props)));
}

test('세로형 상세에만 확대 버튼을 두고 열기 전에는 이미지와 미디어를 한 번만 렌더링한다', () => {
  for (const src of [mobile, recipe]) {
    const detail = markup(src, { transitionRole: 'detail' });
    const button = detail.querySelector('button[aria-haspopup="dialog"]');
    assert.match(button?.getAttribute('aria-label') ?? '', /확대/);
    assert.equal(detail.querySelectorAll('img').length, 1);
    assert.equal(detail.querySelectorAll('video').length, src === recipe ? 1 : 0);
    assert.equal(markup(src).querySelector('button'), null);
  }
  assert.equal(markup(snac, { transitionRole: 'detail' }).querySelector('button'), null);
});

test('첫 HTML부터 세로형 원본과 카드 미리보기를 자르지 않고 가로형과 미등록 사진은 기존 배치를 유지한다', () => {
  for (const src of [recipe, mobile, recipe + '.preview.webp', mobile + '.preview.webp']) {
    assert.equal(markup(src).querySelector('img').className, 'object-contain', src);
  }
  for (const src of [snac, recipe + '?other', '/images/new.jpg']) {
    assert.equal(markup(src).querySelector('img').className, 'object-cover', src);
  }
  assert.equal(markup(recipe, { fitPortrait: false }).querySelector('img').className, 'object-cover');
});

async function mount(t) {
  const dom = new JSDOM('<main></main>', { url: 'https://noonday.io/' });
  const { window } = dom;
  const previous = { window: global.window, document: global.document, IS_REACT_ACT_ENVIRONMENT: global.IS_REACT_ACT_ENVIRONMENT };
  Object.assign(global, { window, document: window.document, IS_REACT_ACT_ENVIRONMENT: true });
  const container = window.document.querySelector('main');
  const root = createRoot(container);
  t.after(async () => {
    await act(async () => root.unmount());
    Object.assign(global, previous);
    window.close();
  });
  return {
    window, container,
    async show(src, props) {
      await act(async () => root.render(cover(src, props)));
      return container.querySelector('img');
    },
    async fail(image) { await act(async () => image.dispatchEvent(new window.Event('error'))); },
  };
}

test('이벤트 연결 전에 실패한 표지는 즉시 대체하고, 주소를 바꿨다가 돌아오면 다시 시도한다', async t => {
  const { window, container, show, fail } = await mount(t);
  let broken = true;
  Object.defineProperty(window.HTMLImageElement.prototype, 'complete', { get: () => broken });
  const src = '/a.gif';
  assert.ok(!await show(src));
  assert.match(container.textContent, /표지/);
  broken = false;
  const second = await show('/b.gif');
  assert.equal(second.getAttribute('src'), '/b.gif');
  const retry = await show(src);
  assert.equal(retry.getAttribute('src'), src);
  await fail(second);
  assert.equal(container.querySelector('img'), retry);
  await fail(retry);
  assert.equal(container.querySelector('img'), null);
});

test('상세에서는 등록한 원본에만 해당 카드의 정적 미리보기를 같은 비율로 먼저 표시한다', () => {
  const preview = recipe + '.preview.webp';
  const card = markup(preview);
  const detail = markup(recipe, { transitionRole: 'detail', priority: true });
  const img = detail.querySelector('img');
  const cardSrc = card.querySelector('img').getAttribute('src');
  assert.equal(cardSrc, new URL(preview).pathname);
  assert.equal(img.getAttribute('src'), new URL(preview).pathname);
  assert.equal(detail.querySelector('noonday-gif').dataset.src, new URL(recipe).pathname);
  assert.ok(detail.querySelector('video[muted][playsinline][loop]:not([src])'));
  assert.ok(!detail.querySelector('link[href$=".gif"]'));
  assert.equal(card.querySelector('img').hasAttribute('srcset'), false);
  assert.equal(detail.querySelector('[data-project-image]').dataset.projectPreview, preview);
  assert.equal(card.querySelector('[data-project-image]').dataset.projectPreview, preview);
  assert.ok(img.style.backgroundImage.includes(cardSrc));
  assert.equal(img.style.backgroundSize, 'contain');
  assert.equal(img.getAttribute('loading'), 'eager');
  assert.equal(img.getAttribute('fetchpriority'), 'high');
  assert.equal(markup(snac, { transitionRole: 'detail' }).querySelector('img').style.backgroundSize, 'cover');
  assert.equal(markup(recipe + '?other', { transitionRole: 'detail' }).querySelector('img').style.backgroundImage, '');
  assert.equal(card.querySelector('img').style.backgroundImage, '');
});

test('관리 이미지가 비공개 또는 누락이면 외부 원본을 추측해 다시 요청하지 않는다', async t => {
  const { container, show, fail } = await mount(t);
  const request = t.mock.method(global, 'fetch', async () => { throw Error('예상하지 않은 재조회'); });
  const image = await show(recipe, { transitionRole: 'detail', priority: true });
  assert.equal(image.getAttribute('src'), new URL(recipe + '.preview.webp').pathname);
  assert.equal(image.hasAttribute('srcset'), false);
  await fail(image);
  assert.equal(container.querySelector('img'), null);
  assert.match(container.textContent, /표지/);
  assert.equal(request.mock.callCount(), 0);
});
