const assert = require('node:assert/strict');
const test = require('node:test');
const { JSDOM } = require('jsdom');
const { renderServerArticle, renderServerRichText } = require('@/lib/server-rich-text');
const { renderToStaticMarkup } = require('react-dom/server');
const { createElement } = require('react');
const ArticleContents = require('@/components/site/ArticleContents').default;

test('글 소제목의 횟수만 묶고 목차, 링크 속성, 본문과 코드의 공백은 유지한다', () => {
  const post = { title: '횟수', content_html: '<h2 id="count">닫기 버튼 한 번에 <em>두 번</em></h2><h3><a title="한 번" href="#count">한 번</a></h3><h4>다양한 번호 <code>두 번</code></h4><p>한 번</p>' };
  for (const showToc of [true, false]) {
    const { html, items } = renderServerArticle(post, { showToc, tocMinHeadings: 2, tocMinLength: 0 });
    const dom = JSDOM.fragment(html);
    assert.equal(dom.querySelector('h2').textContent, '닫기 버튼 한\u00a0번에 두\u00a0번');
    assert.equal(dom.querySelector('a').textContent, '한\u00a0번');
    assert.equal(dom.querySelector('a').title, '한 번');
    assert.equal(dom.querySelector('p').textContent, '한 번');
    assert.equal(dom.querySelector('h4').textContent, '다양한 번호 두 번');
    assert.equal(dom.querySelector('h2').id, 'count');
    assert.deepEqual(items.map(x => x.text), showToc ? ['닫기 버튼 한 번에 두 번', '한 번'] : []);
  }
});

test('첫 HTML에 정화된 본문의 목차와 정확히 일치하는 중복 없는 앵커를 싣는다', () => {
  const post = {
    title: '제목', is_published: true,
    content_html: '<h1>제목</h1><script>나쁜 코드</script><h2>설계</h2><h3>설계</h3><h2 id="actual">결과 &amp; 회고</h2><p>' + '가'.repeat(1200) + '</p>',
  };
  const { html, items } = renderServerArticle(post);
  assert.equal(/<h1|<script|나쁜 코드/.test(html), false);
  assert.deepEqual(items.map(item => item.id), ['section-설계', 'section-설계-2', 'actual']);
  const menu = renderToStaticMarkup(createElement(ArticleContents, {
    contentRef: { current: null }, contentKey: 'post', initialItems: items,
  }));
  const document = new JSDOM(menu + '<article>' + html + '</article>').window.document;
  const links = Array.from(document.querySelectorAll('details nav a'));
  assert.equal(links.length, 3);
  for (const a of links) {
    const anchor = document.getElementById(decodeURIComponent(a.hash.slice(1)));
    assert.equal(anchor?.textContent, a.textContent);
    assert.equal(anchor?.tabIndex, -1);
  }
  assert.deepEqual(renderServerArticle(post), { html, items });
  assert.match(renderServerArticle({ ...post, title: '수정' }).html, /<h1>/);
  assert.deepEqual(renderServerArticle({ ...post, content_html: '<p>짧은 글</p>' }).items, []);
});

test('동일한 글에서 HTML, 마크다운, 제목이 달라지면 이전 변환 결과를 사용하지 않는다', () => {
  const base = { is_published: 1, title: '본문', content_html: '<script>제거</script>', content: '처음' };
  assert.match(renderServerRichText(base), /처음/);
  assert.match(renderServerRichText({ ...base, content: '수정' }), /수정/);
  assert.match(renderServerArticle({ ...base, content: '본문 변경' }).html, /본문 변경/);
  assert.match(renderServerRichText({ ...base, content_html: '<p>변경 완료</p>' }), /변경 완료/);
  assert.equal(renderServerRichText({ content: '', content_html: '' }), '');
});

test('동일한 공개 글에서도 목차 기준을 바꾸면 캐시된 목차와 앵커를 다시 만든다', () => {
  const { displayOptions } = require('@/lib/display-options');
  const post = { title: '짧은 글', is_published: 1, content_html: '<h2>하나</h2><h3>둘</h3><p>가나다</p>' };
  const show = displayOptions({ tocMinLength: 6, tocMinHeadings: 2 });
  assert.equal(renderServerArticle(post).items.length, 0);
  assert.equal(renderServerArticle(post, show).items.length, 2);
  for (const patch of [{ showToc: false }, { tocMinLength: 7 }, { tocMinHeadings: 3 }]) {
    const result = renderServerArticle(post, { ...show, ...patch });
    assert.deepEqual(result.items, []);
    assert.doesNotMatch(result.html, /tabindex/);
  }
});
