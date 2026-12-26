const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { createHarness, loadWithMocks, nodes } = require('./helpers/react-harness.cjs');

for (const section of ['projects', 'blog']) for (const preference of ['os', 'app', 'normal', 'unsupported']) {
  test(`${section}: ${preference} 설정에 맞춰 페이지를 넘긴 뒤 스크롤한다`, async t => {
    const harness = createHarness();
    const previous = { window: global.window, document: global.document };
    const calls = [];
    const browserEvents = new Map();
    const history = [];
    const replacements = [];
    const setLocation = href => { global.window.location = new URL(href, 'http://127.0.0.1'); };
    global.window = {
      scrollTo: options => calls.push(options),
      history: {
        pushState: (_, __, href) => { history.push(href); setLocation(href); },
        replaceState: (_, __, href) => { replacements.push(href); setLocation(href); },
      },
      addEventListener: (event, callback) => browserEvents.set(event, callback),
      removeEventListener: event => browserEvents.delete(event),
      ...(preference === 'unsupported' ? {} : { matchMedia: () => ({ matches: preference === 'os' }) }),
    };
    setLocation(`/${section}`);
    global.document = { documentElement: { classList: { contains: name => name === 'reduced-motion' && preference === 'app' } } };
    t.after(() => { harness.cleanup(); Object.assign(global, previous); });
    const items = Array.from({ length: 8 }, (_, index) => ({ id: String(index), slug: `local-${index}`, title: `검증 ${index}`, description: '검증', excerpt: '검증', content: '', tags: [], skills: [], created_at: '2026-01-01', published_at: '2026-01-01', status: 'completed', is_published: true }));
    const noop = () => null;
    function Pagination() { return null; }
    const client = section === 'blog' ? 'BlogListClient' : 'ProjectsListClient';
    const page = loadWithMocks(path.resolve(__dirname, `../src/app/(site)/${section}/${client}.tsx`), {
      react: harness.react, 'next/link': noop, 'react-hot-toast': Object.assign(noop, { error() {} }),
      '@/components/Pagination': Pagination, '@/components/ScrollProgress': noop, '@/components/ProjectCoverImage': noop,
      '@/lib/public-api': {
        projectApi: { getAllProjects: async () => ({ success: true, data: items }) },
        blogApi: { getAllPosts: async () => ({ success: true, data: items }), getTags: async () => ({ success: true, data: [] }) },
        api: { get: async endpoint => ({ success: true, data: endpoint === '/settings' ? {} : [] }) },
      },
    }).default;
    harness.mount(page); await harness.flush();
    const searchInput = () => nodes(harness.tree(), node => node.type === 'input' && node.props.type === 'search')[0];
    const search = preference === 'normal' ? '검증' : '';
    if (search) {
      searchInput().props.onChange({ target: { value: search } });
      await harness.flush();
      assert.equal(window.location.searchParams.get('q'), search, '페이지 이동 전에도 검색 주소를 복사할 수 있다');
    }
    const heading = nodes(harness.tree(), node => node.type === 'h2' && node.props.tabIndex === -1)[0];
    heading.props.ref.current = { focus: options => calls.push(options) };
    nodes(harness.tree(), node => node.type === Pagination)[0].props.onPageChange(2); await harness.flush();
    assert.equal(nodes(harness.tree(), node => node.type === 'article').length, 2);
    assert.deepEqual(calls, [{ top: 0, behavior: preference === 'os' || preference === 'app' ? 'instant' : 'smooth' }, { preventScroll: true }]);
    const query = search ? `q=${encodeURIComponent(search)}` : '';
    const resultsId = section === 'blog' ? 'blog-list-results' : 'project-list-results';
    assert.deepEqual(history, [`/${section}?${query ? `${query}&` : ''}page=2#${resultsId}`]);
    assert.deepEqual(replacements, query ? [`/${section}?${query}`] : []);
    setLocation(replacements[0] ?? `/${section}`);
    browserEvents.get('popstate')(); await harness.flush();
    assert.equal(nodes(harness.tree(), node => node.type === 'article').length, 6);
    assert.equal(searchInput().props.value, search);
    setLocation(history[0]);
    browserEvents.get('popstate')(); await harness.flush();
    assert.equal(nodes(harness.tree(), node => node.type === 'article').length, 2);
    assert.equal(calls.length, 2, 'history traversal leaves scroll restoration to the browser');
  });
}


test('목록 검색과 페이지 변경이 링크에 포함된 외부 유입 정보를 지우지 않는다', t => {
  const { replaceListQuery, pushListPage } = require('../src/lib/public-list-history.ts');
  const previous = global.window;
  t.after(() => { global.window = previous; });
  const update = (_state, _title, url) => { window.location = new URL(url, window.location.href); };
  global.window = {
    location: new URL('http://127.0.0.1/blog?utm_source=note&filter=old&toggle=old#anchor'),
    history: { replaceState: update, pushState: update },
  };
  const first = '/blog?q=react&filter=web&filter=api&sort=title#blog-list-results';
  replaceListQuery(first);
  assert.equal(window.location.searchParams.get('utm_source'), 'note');
  assert.equal(window.location.searchParams.has('toggle'), false);
  assert.deepEqual(window.location.searchParams.getAll('filter'), ['web', 'api']);
  assert.equal(window.location.hash, '#anchor');
  pushListPage(first, '/blog?q=react&filter=web&filter=api&sort=title&page=2#blog-list-results');
  assert.equal(window.location.searchParams.get('utm_source'), 'note');
  assert.equal(window.location.searchParams.get('page'), '2');
  assert.equal(window.location.hash, '#blog-list-results');
});

test('목록을 떠난 링크를 이전 기록에만 보존하고 복원할 때 스크롤을 바꾸지 않는다', t => {
  const { pushListPage, listenForListHistory } = require('../src/lib/public-list-history.ts');
  const { JSDOM } = require('jsdom');
  const dom = new JSDOM('<h2 id="results" tabindex="-1">글</h2><nav class="pagination-control"><a href="?page=2" aria-label="다음">다음</a></nav>', {
    url: 'https://example.com/blog?q=css&utm_source=note',
  });
  const previous = { window: global.window, document: global.document };
  global.window = dom.window;
  global.document = dom.window.document;
  t.after(() => { dom.window.close(); Object.assign(global, previous); });
  window.history.replaceState({ existing: true }, '');
  let saved, restored, frame;
  const replace = window.history.replaceState.bind(window.history);
  window.history.replaceState = (...args) => { replace(...args); saved = window.history.state; };
  window.requestAnimationFrame = callback => { frame = callback; return 1; };
  const cleanup = listenForListHistory('/blog', {}, '', query => { restored = query; });
  pushListPage('/blog?q=css', '/blog?q=css&page=2#results', '다음');
  assert.equal(saved.existing, true);
  const next = window.history.state;
  replace(saved, '', '/blog?q=css&utm_source=note');
  let focusOptions;
  document.querySelector('a').focus = options => { focusOptions = options; };
  window.dispatchEvent(new window.PopStateEvent('popstate', { state: saved }));
  assert.equal(restored.search, 'css');
  assert.equal(restored.page, 1);
  frame();
  assert.deepEqual(focusOptions, { preventScroll: true });
  replace(next, '', '/blog?q=css&page=2&utm_source=note#results');
  window.dispatchEvent(new window.PopStateEvent('popstate', { state: next }));
  frame();
  assert.equal(document.activeElement.id, 'results');
  cleanup();
});

test('상세에서 다시 마운트한 목록은 최초 서버 응답보다 방문 기록의 검색, 정렬, 필터와 페이지를 우선한다', t => {
  const { listDetailLink, restoredListQuery } = require('../src/lib/public-list-history.ts');
  const { JSDOM } = require('jsdom');
  const dom = new JSDOM('<button data-list-filter-toggle aria-expanded="true"></button>', {
    url: 'https://example.com/blog?q=API&sort=title&filter=next&filter=web&page=2&utm_source=note#blog-list-results',
  });
  const previous = { window: global.window, document: global.document };
  global.window = dom.window;
  global.document = dom.window.document;
  t.after(() => { dom.window.close(); Object.assign(global, previous); });
  const labels = { newest: '최신순', title: '제목순' };
  assert.equal(restoredListQuery('/blog', labels, 'newest'), undefined);
  listDetailLink('/blog/entry', 'title').onNavigate();
  assert.equal(window.history.state.listFocus.filtersOpen, true);
  assert.equal(restoredListQuery('/projects', labels, 'newest'), undefined);
  assert.deepEqual(restoredListQuery('/blog', labels, 'newest'), {
    search: 'API', sort: 'title', filters: ['next', 'web'], page: 2,
  });
});

test('상세에서 복귀하면 같은 글의 다른 링크가 아닌 진입한 링크에 초점이 돌아온다', t => {
  const { listDetailLink, restoreDetailFocus } = require('../src/lib/public-list-history.ts');
  const { JSDOM } = require('jsdom');
  const dom = new JSDOM('<main id="main-content" tabindex="-1"><input><article><a>제목</a><a>글 읽기</a></article></main>', {
    url: 'https://example.com/blog?q=css&page=2#blog-list-results',
    pretendToBeVisual: true,
  });
  const previous = { window: global.window, document: global.document };
  global.window = dom.window;
  global.document = dom.window.document;
  t.after(() => { dom.window.close(); Object.assign(global, previous); });
  const url = window.location.href;
  window.history.replaceState({ existing: true }, '');
  const links = [...document.querySelectorAll('a')];
  const props = ['title', 'action'].map(part => listDetailLink('/blog/entry', part));
  links.forEach((a, index) => { a.id = props[index].id; a.href = props[index].href; });
  props[1].onNavigate();
  assert.equal(window.history.state.existing, true);
  assert.equal(window.location.href, url);
  assert.equal(window.history.length, 1);
  let frame;
  window.requestAnimationFrame = callback => { frame = callback; return 1; };
  const focus = links[1].focus.bind(links[1]);
  links[1].focus = options => { assert.deepEqual(options, { preventScroll: true }); focus(options); };
  restoreDetailFocus();
  frame();
  assert.equal(document.activeElement, links[1]);

  document.querySelector('main').focus();
  restoreDetailFocus();
  frame();
  assert.equal(document.activeElement, links[1], 'WebKit에서 탭 후 본문에 남은 초점도 링크로 이동한다');

  const heading = document.createElement('h2');
  heading.id = 'blog-list-results';
  heading.tabIndex = -1;
  document.querySelector('main').prepend(heading);
  window.scrollY = 690;
  props[1].onNavigate();
  heading.focus();
  window.scrollY = 295;
  window.scrollTo = options => { window.scrollY = options.top; };
  restoreDetailFocus();
  frame();
  assert.equal(document.activeElement, links[1], '페이지 이동용 주소가 가리키는 제목보다 진입한 글의 링크를 우선한다');
  assert.equal(window.scrollY, 690);

  restoreDetailFocus();
  const input = document.querySelector('input');
  input.focus();
  frame();
  assert.equal(document.activeElement, input, '이미 다른 곳으로 옮긴 초점은 유지한다');
});
