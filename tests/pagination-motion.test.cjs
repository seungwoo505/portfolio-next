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
      '@/lib/api': {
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
