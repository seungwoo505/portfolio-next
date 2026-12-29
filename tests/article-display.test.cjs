const test = require('node:test');
const assert = require('node:assert/strict');
const { JSDOM } = require('jsdom');

test('제목에서 가운뎃점으로 연결된 표현을 묶어도 원문과 기호가 유지된다', () => {
  const { createElement } = require('react');
  const { renderToStaticMarkup } = require('react-dom/server');
  const ContentTitle = require('@/components/site/ContentTitle').default;
  for (const [title, group] of [
    ['글의 저장·응답·DB 복원 순서', '저장·응답·DB'],
    ['유메이트(U:Mate) · 통신 요금제 상담과 비교', '유메이트(U:Mate) · 통신'],
    ['<script> & A · B', 'A · B'],
  ]) {
    const html = renderToStaticMarkup(createElement(ContentTitle, null, title));
    const root = JSDOM.fragment(html);
    assert.equal(root.textContent, title);
    assert.equal(root.querySelector('span')?.textContent, group);
    assert.equal(root.querySelector('script'), null);
  }
});

test('글 제목과 같은 첫 대제목만 생략하고 실제 소제목과 본문은 유지한다', () => {
  const { withoutRepeatedTitle } = require('@/lib/article-title');
  const body = '<h2>문제 상황</h2><p>본문</p><h1>후속 제목</h1>';
  assert.equal(withoutRepeatedTitle('  <h1>카드 게임</h1>\n' + body, '카드  게임'), body);
  const different = '<h1>Vite 로딩 성능 개선</h1>' + body;
  assert.equal(withoutRepeatedTitle(different, 'Vite 로딩 속도 개선'), different);
  assert.equal(withoutRepeatedTitle(different, 'Vite 로딩 속도 개선', 'hide'), body);
  assert.equal(withoutRepeatedTitle(different, 'Vite 로딩 성능 개선', 'keep'), different);
  assert.equal(withoutRepeatedTitle('<h1 id="a">제목</h1>', '제목', 'hide'), '<h1 id="a">제목</h1>');
  assert.equal(withoutRepeatedTitle('<h1>A &amp; B</h1>' + body, 'A & B'), body);
  for (const first of ['<h1>카드 게임 2</h1>', '<h2>카드 게임</h2>', '<h1 id="ref">카드 게임</h1>',
    '<h1><a href="/">카드 게임</a></h1>', '<p>시작</p><h1>카드 게임</h1>']) {
    assert.equal(withoutRepeatedTitle(first + body, '카드 게임'), first + body);
  }
});

test('가로로 넘치는 표와 코드에만 키보드 이동과 안내를 제공하고 화면 크기 변경과 정리를 처리한다', () => {
  const { watchArticleOverflow } = require('@/lib/article-overflow');
  const { window } = new JSDOM('<article><table></table><pre aria-label="예제"></pre><pre></pre></article>');
  const content = window.document.querySelector('article');
  const [table, code, short] = content.children;
  let resize, disconnected = false, width = 280;
  window.ResizeObserver = class {
    constructor(callback) { resize = callback; }
    observe() {}
    disconnect() { disconnected = true; }
  };
  for (const el of [table, code, short]) {
    Object.defineProperties(el, {
      clientWidth: { get: () => width }, scrollWidth: { value: el === short ? 200 : 480 },
    });
  }
  const before = content.innerHTML;
  const cleanup = watchArticleOverflow(content);
  assert.equal(table.tabIndex, 0);
  assert.ok(table.getAttribute('aria-label'));
  assert.equal(code.getAttribute('aria-label'), '예제');
  assert.equal(short.hasAttribute('tabindex'), false);
  assert.equal(content.querySelectorAll('.article-scroll-hint').length, 2);
  const arrow = (key, options = {}) => table.dispatchEvent(new window.KeyboardEvent('keydown', { key, ...options }));
  arrow('ArrowRight', { altKey: true });
  assert.equal(table.scrollLeft, 0);
  arrow('ArrowRight');
  assert.ok(table.scrollLeft > 0);
  arrow('ArrowLeft');
  assert.equal(table.scrollLeft, 0);
  table.scrollLeft = 200;
  table.dispatchEvent(new window.Event('scroll'));
  assert.equal(table.previousElementSibling.style.visibility, 'hidden');
  width = 600;
  resize();
  assert.equal(content.innerHTML, before);
  width = 280;
  resize();
  assert.equal(code.tabIndex, 0);
  cleanup();
  assert.equal(disconnected, true);
  assert.equal(content.innerHTML, before);
  window.close();
});
