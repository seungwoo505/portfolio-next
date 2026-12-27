const assert = require('node:assert/strict');
const path = require('node:path');
const test = require('node:test');
const { createHarness, loadWithMocks, nodes, textContent } = require('./helpers/react-harness.cjs');

for (const [route, itemLabel] of [['projects', '프로젝트'], ['blog', '글']]) {
  const unit = route === 'blog' ? '편' : '개';
  test(`${route}: 정렬, 필터, 검색이 현재 결과와 정렬을 한 곳에 알린다`, async t => {
    t.mock.timers.enable({ apis: ['setTimeout'] });
    const page = createHarness();
    const status = createHarness();
    const filters = loadWithMocks(path.resolve(__dirname, '../src/components/site/ResponsiveListFilters.tsx'), { react: status.react });
    const items = Array.from({ length: 8 }, (_, index) => ({
      id: String(index), slug: `item-${index}`, title: `검증 ${index}`, content: '',
      created_at: `2026-01-0${index + 1}`, published_at: `2026-01-0${index + 1}`,
      skills: [], tags: index === 7 ? ['React'] : [],
    }));
    const tag = { id: 'react', name: 'React', slug: 'react', type: 'blog' };
    const toasts = [];
    const list = Promise.withResolvers();
    const noop = () => null;
    const client = route === 'blog' ? 'BlogListClient' : 'ProjectsListClient';
    const Page = loadWithMocks(path.resolve(__dirname, `../src/app/(site)/${route}/${client}.tsx`), {
      react: page.react, 'next/link': 'a', 'react-hot-toast': (...args) => toasts.push(args),
      '@/components/ScrollProgress': noop, '@/components/ProjectCoverImage': noop,
      '@/components/Pagination': noop, '@/components/site/ResponsiveListFilters': filters,
      '@/lib/public-api': {
        projectApi: { getAllProjects: () => list.promise },
        blogApi: { getAllPosts: () => list.promise, getTags: async () => ({ success: true, data: [tag] }) },
        api: { get: async (endpoint, params) => ({ success: true, data: endpoint === '/settings' ? {} : params.type === 'project' ? [tag] : [] }) },
      },
    }).default;
    t.after(() => { page.cleanup(); status.cleanup(); });

    async function renderStatus() {
      await page.flush();
      const regions = nodes(page.tree(), node => typeof node.type === 'function' && node.type === filters.ListResultsStatus);
      assert.equal(regions.length, 1, '결과 영역은 처음부터 하나만 렌더링한다');
      status.mount(regions[0].type, regions[0].props);
      await status.flush();
      return status.tree();
    }

    async function settleAnnouncement() {
      await renderStatus();
      t.mock.timers.tick(500);
      await status.flush();
      return textContent(status.tree());
    }

    page.mount(Page);
    const region = await renderStatus();
    assert.equal(region.props.role, 'status');
    assert.match(region.props.className, /\bsr-only\b/);
    assert.equal(textContent(region), '');
    list.resolve({ success: true, data: items });
    assert.equal(await settleAnnouncement(), '');

    const find = (type, match = () => true) => nodes(page.tree(), node => node.type === type && match(node))[0];
    find('select').props.onChange({ target: { value: 'title' } });
    assert.equal(await settleAnnouncement(), `${itemLabel} 8${unit}. 제목순.`);
    assert.equal(nodes(page.tree(), node => node.type === 'article').length, 6);

    const tagLabel = route === 'blog' ? 'React (1)' : 'React';
    find('button', node => textContent(node) === tagLabel).props.onClick();
    assert.equal(await settleAnnouncement(), `${itemLabel} 1${unit}. 제목순.`);
    assert.equal(find('button', node => textContent(node) === tagLabel).props['aria-pressed'], true);
    assert.deepEqual(toasts, [], '선택한 필터를 팝업으로 가리지 않는다');

    find('input', node => node.props.type === 'search').props.onChange({ target: { value: '검증 7' } });
    await renderStatus();
    find('input', node => node.props.type === 'search').props.onChange({ target: { value: '없는 검색어' } });
    await renderStatus();
    assert.equal(textContent(status.tree()), `${itemLabel} 1${unit}. 제목순.`);
    assert.equal(await settleAnnouncement(), `${itemLabel} 0${unit}. 제목순.`);
    const announcedKey = status.tree().props.children.key;
    find('select').props.onChange({ target: { value: 'title' } });
    assert.equal(await settleAnnouncement(), `${itemLabel} 0${unit}. 제목순.`);
    assert.equal(status.tree().props.children.key, announcedKey, '현재 정렬을 다시 선택해도 알림을 갱신하지 않는다');

    find('input', node => node.props.type === 'search').props.onChange({ target: { value: '또 다른 없는 검색어' } });
    assert.equal(await settleAnnouncement(), `${itemLabel} 0${unit}. 제목순.`);
    assert.notEqual(status.tree().props.children.key, announcedKey, '같은 개수라도 다른 검색의 결과를 알린다');
  });
}
