const assert = require('node:assert/strict');
const test = require('node:test');
const { JSDOM } = require('jsdom');
const { act, createElement } = require('react');
const { renderToStaticMarkup } = require('react-dom/server');
const { createRoot } = require('react-dom/client');
const ProjectCoverImage = require('@/components/ProjectCoverImage').default;

const recipe = 'https://github.com/user-attachments/assets/a88a3dba-b22b-4ad0-a9f3-60f0f53ee781';
const mobile = 'https://github.com/user-attachments/assets/51650964-d1d8-47aa-ad34-6dc2b639a614';
const snac = 'https://github.com/user-attachments/assets/9ef81647-4677-4267-9436-361011f8dc25';

function cover(src, props) {
  return createElement(ProjectCoverImage, { src, alt: '표지', transitionKey: 'test', fitPortrait: true, ...props });
}

function markup(src, props) {
  return JSDOM.fragment(renderToStaticMarkup(cover(src, props)));
}

test('첫 HTML부터 세로형 원본과 카드 미리보기를 자르지 않고 가로형과 미등록 사진은 기존 배치를 유지한다', () => {
  for (const src of [recipe, mobile, '/images/project-previews/recipe-3eaf470653.webp', '/images/project-previews/mobile-plans-0fcea60268.webp']) {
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
  const preview = '/images/project-previews/recipe-3eaf470653.webp';
  const card = markup(preview);
  const detail = markup(recipe, { transitionRole: 'detail', priority: true });
  const img = detail.querySelector('img');
  const cardSrc = card.querySelector('img').getAttribute('src');
  const request = new URL(cardSrc, 'https://noonday.test');
  assert.equal(request.pathname, '/_next/image');
  assert.equal(request.searchParams.get('url'), preview);
  assert.ok(Number(request.searchParams.get('w')) <= 640);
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

const recipeDetail = { transitionRole: 'detail', transitionKey: '반려동물-레시피-공유-플랫폼', priority: true };
const recipeFile = '/api/project-covers/6a2aa753e0f7e7a0d52b5e85a3006e4d7986de35b0f881f36eb9b770de4bd89a.gif';

test('표지 주소와 프로젝트가 모두 일치하는 상세에서만 검증된 GIF를 직접 요청한다', () => {
  const image = markup(recipe, recipeDetail).querySelector('img');
  assert.equal(image.getAttribute('src'), recipeFile);
  assert.equal(image.hasAttribute('srcset'), false);
  assert.equal(markup(recipe, { ...recipeDetail, transitionKey: '다른-작업' }).querySelector('img').getAttribute('src'), recipe);
  assert.equal(markup(recipe + '?v2', recipeDetail).querySelector('img').getAttribute('src'), recipe + '?v2');
  assert.equal(markup(recipe).querySelector('img').getAttribute('src'), recipe);
});

test('자체 제공 실패 시 공개 표지를 재확인하고 원본 실패까지 이어지면 대체 표지를 사용한다', async t => {
  const { container, show, fail } = await mount(t);
  const data = { slug: recipeDetail.transitionKey, is_published: 1, featured_image: recipe };
  const request = t.mock.method(global, 'fetch', async () => Response.json({ success: true, data }));
  const local = await show(recipe, recipeDetail);
  await fail(local);
  const original = container.querySelector('img');
  assert.equal(original?.getAttribute('src'), recipe);
  assert.equal(request.mock.callCount(), 1);
  await fail(original);
  assert.equal(container.querySelector('img'), null);
  assert.match(container.textContent, /표지/);
  assert.equal(request.mock.callCount(), 1);
});

test('비공개로 바뀌거나 교체된 표지에는 이전 외부 주소로 재시도하지 않는다', async t => {
  const { container, show, fail } = await mount(t);
  let data = { slug: recipeDetail.transitionKey, is_published: 0, featured_image: recipe };
  t.mock.method(global, 'fetch', async () => Response.json({ success: true, data }));
  for (const next of [data, { ...data, is_published: 1, featured_image: mobile }]) {
    data = next;
    await show('/other.gif');
    await fail(await show(recipe, recipeDetail));
    assert.equal(container.querySelector('img'), null);
  }
});
