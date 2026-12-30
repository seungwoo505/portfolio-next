const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { renderToStaticMarkup } = require('react-dom/server');
const { createHarness, loadWithMocks, nodes } = require('./helpers/react-harness.cjs');
const { startPublicList, completePublicList } = require('@/lib/public-content-list');

test('featured and standard counts from a legacy API produce an exact total and fetch the last batch', async () => {
  const featured = Array.from({ length: 2 }, (_, index) => ({ id: `featured-${index + 1}` }));
  const standard = Array.from({ length: 51 }, (_, index) => ({ id: `standard-${index + 1}` }));
  const requests = [];
  const fetchBatch = async ({ featured: isFeatured, page, limit }) => {
    requests.push({ featured: isFeatured, page, limit });
    const items = isFeatured ? featured : standard;
    return {
      success: true,
      data: items.slice((page - 1) * limit, page * limit),
      pagination: { page, limit, total: isFeatured ? 2 : '51' },
    };
  };

  const seed = await startPublicList(fetchBatch);
  assert.equal(seed.total, 53);
  assert.equal(seed.items.length, 52);
  assert.deepEqual(seed.remaining, [{ featured: false, page: 2, limit: 50 }]);

  const complete = await completePublicList(seed, fetchBatch);
  assert.deepEqual(complete.items, [...featured, ...standard]);
  assert.equal(complete.total, 53);
  assert.deepEqual(requests, [
    { featured: true, page: 1, limit: 50 },
    { featured: false, page: 1, limit: 50 },
    { featured: false, page: 2, limit: 50 },
  ]);
});

for (const [section, endpoint] of [['blog', '/public/posts'], ['projects', '/public/projects']]) {
  const standard = Array.from({ length: 7 }, (_, index) => ({
    id: String(index), slug: `local-${index}`, title: `화면 ${index + 1}`, content: '본문', excerpt: '요약',
    created_at: `2026-01-0${7 - index}T00:00:00Z`, tags: [], skills: [],
  }));
  const featured = [{ ...standard[0], id: 'featured', slug: 'featured', title: '과거 대표 항목', created_at: '2025-01-01T00:00:00Z' }];

  test(`${section} first HTML shows the latest entries and native pagination before fetching later batches`, async () => {
    const requests = [];
    const html = await renderList(section, {}, async (url, { searchParams, revalidateSeconds } = {}) => {
      if (url !== endpoint) return { success: true, data: [] };
      requests.push(searchParams);
      assert.equal(searchParams.page, 1);
      assert.notEqual(revalidateSeconds, 0, '공개 목록은 두 워커가 같은 캐시를 사용한다');
      assert.equal(searchParams.view, 'list');
      const data = searchParams.featured ? featured : standard.slice(0, 6);
      return { success: true, data, pagination: { total: searchParams.featured ? 1 : 7, totalPages: searchParams.featured ? 1 : 2 } };
    });
    assert.equal(requests[0].projection, 'cards');
    assert.deepEqual(requests.slice(1).map(request => request.featured), [true, false]);
    assert.equal((html.match(/<article /g) || []).length, 6);
    assert.match(html, new RegExp(`href="/${section}/local-0"`));
    assert.doesNotMatch(html, /과거 대표 항목/);
    assert.match(html, new RegExp(`href="/${section}\\?page=2#`));
  });

  test(`${section} native search applies Korean initial consonants across later batches`, async () => {
    const html = await renderList(section, { q: 'ㅎㅁ 7' }, async (url, { searchParams } = {}) => {
      if (url !== endpoint) return { success: true, data: [] };
      const data = searchParams.featured ? featured : searchParams.page === 1 ? standard.slice(0, 6) : standard.slice(6);
      return { success: true, data, pagination: { total: searchParams.featured ? 1 : 7, totalPages: searchParams.featured ? 1 : 2 } };
    });
    assert.equal((html.match(/<article /g) || []).length, 1);
    assert.match(html, new RegExp(`href="/${section}/local-6"`));
  });

  test(`${section} keeps first results visible while background batches load`, async t => {
    const harness = createHarness();
    const later = Promise.withResolvers();
    const client = section === 'blog' ? 'BlogListClient' : 'ProjectsListClient';
    const fetchMethod = section === 'blog' ? 'getPosts' : 'getProjects';
    const fetches = [];
    const listApi = {
      [fetchMethod]: params => { fetches.push(params); return later.promise; },
      getAllProjects: async params => {
        assert.equal(params.view, 'search');
        return { success: true, data: standard };
      },
    };
    const List = loadWithMocks(path.resolve(__dirname, `../src/app/(site)/${section}/${client}.tsx`), {
      react: harness.react, 'next/link': 'a', '@/components/ProjectCoverImage': () => null,
      '@/lib/public-api': { blogApi: listApi, projectApi: listApi },
    }).default;
    t.after(() => harness.cleanup());
    harness.mount(List, {
      initialList: { items: standard.slice(0, 6), total: 7, featuredCount: 0, remaining: [{ featured: false, page: 2, limit: 6 }] },
      initialTags: [], initialSettings: {}, initialTechs: [], initialGithubUrl: 'https://example.invalid/',
    });
    const cards = () => nodes(harness.tree(), node => node.type === 'article');
    const busy = () => nodes(harness.tree(), node => node.props['aria-busy'] !== undefined)[0].props['aria-busy'];
    await harness.flush();
    assert.equal(fetches.length, 1);
    assert.equal(fetches[0].page, 2);
    assert.equal(cards().length, 6);
    assert.equal(busy(), false);
    nodes(harness.tree(), node => node.type === 'input' && node.props.type === 'search')[0].props.onChange({ target: { value: 'ㅎㅁ 7' } });
    await harness.flush();
    assert.equal(busy(), true);
    later.resolve({ success: true, data: standard.slice(6) });
    await harness.flush();
    assert.equal(busy(), false);
    assert.deepEqual(cards().map(card => card.props['data-layout-id']), ['6']);
  });

  test(`${section} first HTML exposes a native retry after a failed list request`, async () => {
    const html = await renderList(section, {}, async url => {
      if (url === endpoint) throw new Error('로컬 목록 실패');
      return { success: true, data: [] };
    });
    assert.match(html, /role="alert"/);
    assert.match(html, new RegExp(`<a href="/${section}"[^>]*>다시 시도</a>`));
  });
}

async function listElement(section, searchParams, serverFetch) {
  const route = loadWithMocks(path.resolve(__dirname, `../src/app/(site)/${section}/page.tsx`), {
    '@/lib/server-fetch': { serverFetch },
    '@/lib/public-site-data': { getPublicSettings: () => serverFetch('/public/settings'), getPublicProfile: () => serverFetch('/public/profile') },
  });
  return route.default({ searchParams: Promise.resolve(searchParams) });
}

async function renderList(...args) {
  return renderToStaticMarkup(await listElement(...args));
}

for (const section of ['blog', 'projects']) {
  test(section + ' 25,001건의 화면도 나머지 전체와 본문을 요청하지 않고 전역 필터와 마지막 쪽을 표시한다', async () => {
    const calls = [];
    const element = await listElement(section, { page: '9000', filter: ['C#, .NET'], q: 'ㄱㅂ' }, async (url, { searchParams } = {}) => {
      if (!searchParams) return { success: true, data: {} };
      calls.push(searchParams);
      return {
        success: true, data: [{ id: '7', title: '마지막', slug: 'last', tags: [], skills: [] }],
        facets: { tags: [{ id: 9, name: '기술', slug: 'sql', post_count: 180 }], technologies: ['SQL'] },
        pagination: { total: 25001, totalPages: 4167, page: 4167, limit: 6 },
      };
    });
    assert.equal(calls.length, 1);
    assert.equal(calls[0].projection, 'cards');
    assert.equal(calls[0].limit, 6);
    assert.equal(calls[0].search, 'ㄱㅂ');
    assert.equal(calls[0].filter, '["C#, .NET"]');
    assert.deepEqual(element.props.initialList.remaining, []);
    const html = renderToStaticMarkup(element);
    assert.match(html, /마지막/);
    assert.match(html, section === 'blog' ? /25001편/ : /25001개/);
    assert.ok(html.includes(section === 'blog' ? '기술 (180)' : 'SQL'));
    assert.match(html, /page=4166/);
  });
}

test('50건 안의 글은 한 번만 요청하고 긴 본문의 지연 검색 표시를 보존한다', async () => {
  const calls = [];
  const element = await listElement('blog', {}, async (url, { searchParams } = {}) => {
    if (!searchParams) return { success: true, data: {} };
    calls.push(searchParams);
    return {
      success: true,
      data: [{ id: '1', slug: 'test', title: '글', content_text: '가'.repeat(179) + ' ', deferredBody: true, tag_details: [] }],
      pagination: { page: 1, limit: 50, total: 1 }, facets: { complete: true },
    };
  });
  assert.equal(calls.length, 1);
  assert.equal(element.props.initialList.items[0].deferredBody, true);
  assert.equal(element.props.initialList.items[0].content_text, '가'.repeat(179) + ' ');
  assert.match(renderToStaticMarkup(element), /\/blog\/test/);
});

test('프로젝트 카드 요약은 한 번과 두 번을 줄 끝에서 둘로 나누지 않는다', async () => {
  const excerpt = '계정 연결을 한 번 해제할 때 요청이 두 번 가던 문제를 고쳤습니다.';
  const html = await renderList('projects', {}, listFixture([{ ...entries[0], excerpt }]));
  const card = html.match(/<article[\s\S]*?<\/article>/)[0];
  assert.match(card, /한\u00a0번 해제할 때 요청이 두\u00a0번/);
});

test('프로젝트 카드에서 이름과 맡은 일을 표지 링크보다 먼저 읽을 수 있다', async () => {
  const html = await renderList('projects', {}, listFixture([{ ...entries[0], title: '연습 앱', excerpt: '검색을 구현했습니다.' }]));
  const card = html.match(/<article[\s\S]*?<\/article>/)[0];
  const cover = card.indexOf('id="list-cover-');
  assert.ok(card.indexOf('연습 앱</') > 0 && card.indexOf('연습 앱</') < cover);
  assert.ok(card.indexOf('검색을 구현했습니다.') > 0 && card.indexOf('검색을 구현했습니다.') < cover);
});

function listFixture(items, settings = {}, profile = {}) {
  return async (endpoint, { searchParams } = {}) => {
    if (endpoint === '/public/settings') return { success: true, data: settings };
    if (endpoint === '/public/profile') return { success: true, data: profile };
    if (endpoint === '/public/tags') return { success: true, data: [] };
    return { success: true, data: searchParams.featured ? [] : items };
  };
}

const entries = Array.from({ length: 7 }, (_, i) => ({
  id: String(i), slug: 'sample-' + i, title: '개발 프로젝트 ' + i, content: '기록',
  description: '설명', created_at: '2026-01-01', tags: [], skills: [],
}));

for (const section of ['blog', 'projects']) {
  test(section + '는 완성된 한글을 초성으로 바꿔서 엉뚱한 결과를 보여주지 않는다', async () => {
    const fetch = listFixture(entries);
    const unrelated = section === 'blog' ? '고발' : '파리주택';
    assert.doesNotMatch(await renderList(section, { q: unrelated }, fetch), /<article /);
    assert.match(await renderList(section, { q: 'ㄱㅂ 프로' }, fetch), /<article /);
    assert.doesNotMatch(await renderList(section, { q: 'ㄱㅂ 파리' }, fetch), /<article /);
  });

  test(section + ' 검색 비활성화와 페이지당 3개 설정을 첫 응답과 페이지 링크에 반영한다', async () => {
    const html = await renderList(section, { q: '숨은검색어', page: '2' },
      listFixture(entries, { enable_search: false, posts_per_page: 3, projects_per_page: 3 }));
    assert.doesNotMatch(html, /type="search"|숨은검색어|\?q=/);
    assert.equal((html.match(/<article /g) || []).length, 3);
    assert.match(html, /sample-3/);
    assert.match(html, /\?page=3#/);
  });
}

test('프로젝트 연락 영역에는 공개된 프로필 링크가 있을 때만 GitHub 버튼이 있다', async () => {
  const html = await renderList('projects', {}, listFixture([], {}, { github_url: 'https://github.com/my-profile' }));
  assert.match(html, /href="https:\/\/github.com\/my-profile"/);
  assert.doesNotMatch(await renderList('projects', {}, listFixture([])), /GitHub 보기/);
});

test('블로그 검색과 미리보기는 HTML 속성 대신 사람이 읽을 수 있는 본문을 사용한다', async () => {
  const fetch = listFixture([{ ...entries[0], content: '<p class="hidden-class">짧은 &amp; 글</p>' }]);
  assert.doesNotMatch(await renderList('blog', { q: 'hidden-class' }, fetch), /<article /);
  assert.match(await renderList('blog', { q: '짧은' }, fetch), /짧은 &amp; 글/);
});

test('긴 본문은 초기 목록에 포함하지 않고 맨 끝의 단어까지 검색하며 새 검색에서만 한 번 가져온다', async t => {
  const content_text = '개발 기록 '.repeat(3000) + '마지막 단어';
  const raw = { ...entries[0], content_text, content: '<p>원본 HTML</p>', content_json: { raw: content_text } };
  const element = await listElement('blog', { q: '마지막' }, listFixture([raw]));
  assert.match(renderToStaticMarkup(element), /<article /);
  assert.ok(JSON.stringify(element.props).length < 2000);
  assert.doesNotMatch(JSON.stringify(element.props.initialList), /원본 HTML|마지막 단어/);
  const harness = createHarness();
  t.after(() => harness.cleanup());
  let calls = 0;
  const List = loadWithMocks(path.resolve(__dirname, '../src/app/(site)/blog/BlogListClient.tsx'), {
    react: harness.react, 'next/link': 'a',
    '@/lib/public-api': { blogApi: { getAllPosts: async () => { calls++; return { success: true, data: [raw] }; } } },
  }).default;
  harness.mount(List, element.props);
  await harness.flush();
  assert.equal(calls, 0);
  for (const [value, count] of [['단어', 1], ['없는키워드', 0], ['마지막', 1]]) {
    nodes(harness.tree(), n => n.type === 'input' && n.props.type === 'search')[0].props.onChange({ target: { value } });
    await harness.flush();
    assert.equal(nodes(harness.tree(), n => n.type === 'article').length, count);
  }
  assert.equal(calls, 1);
});

test('프로젝트 목록에서 본문과 갤러리는 제외하고 설명이 비면 짧은 미리보기를 남긴다', async () => {
  const raw = { ...entries[0], description: '', content_text: '긴 글'.repeat(5000), long_description: '상세'.repeat(5000), images: ['bulk'] };
  const element = await listElement('projects', {}, listFixture([raw]));
  assert.match(renderToStaticMarkup(element), /긴 글/);
  assert.ok(JSON.stringify(element.props.initialList).length < 1500);
});

test('프로젝트 카드에서 개발 기간과 구별해 한국 시간 등록일을 표시한다', async () => {
  const project = { ...entries[0], start_date: '2025-03-13', end_date: '2025-03-21', created_at: '2025-09-10T15:00:00Z' };
  const html = await renderList('projects', {}, listFixture([project]));
  assert.match(html, /등록일 <time dateTime="2025-09-10T15:00:00Z">2025\. 9\. 11\.<\/time>/i);

  const undated = await renderList('projects', {}, listFixture([{ ...project, created_at: null }]));
  assert.doesNotMatch(undated.match(/<article[\s\S]*?<\/article>/)[0], /등록일|<time\b/);
  assert.match(html, /등록일순/);
  assert.doesNotMatch(html, /생성일순/);
});

test('프로젝트 검색 URL은 태그, 스킬, 기존 기술명에만 있는 단어도 찾는다', async () => {
  const fetch = listFixture([
    { ...entries[0], tags: [{ name: 'React' }, { name: '서버' }] },
    { ...entries[1], skills: ['React'] },
    { ...entries[2], technologies: 'React, Redis', tags: ['React'] },
    entries[3],
  ]);
  const html = await renderList('projects', { q: 'eAcT' }, fetch);
  assert.equal((html.match(/<article /g) || []).length, 3);
  for (const id of [0, 1, 2]) assert.ok(html.includes('href="/projects/sample-' + id + '"'));
  const initials = await renderList('projects', { q: 'ㅅㅂ' }, fetch);
  assert.equal((initials.match(/<article /g) || []).length, 1);
  assert.match(initials, /href="\/projects\/sample-0"/);
});

test('프로젝트 카드의 기술명, 태그와 실제 필터 대상을 일치시키며 중복을 제거한다', async () => {
  const items = [{ ...entries[0], skills: ['Node.js', 'MySQL'], tags: [{ name: '서버' }], technologies: 'Node.js, Redis' }];
  const html = await renderList('projects', {}, listFixture(items));
  const card = html.match(/<article[\s\S]*?<\/article>/)[0];
  assert.equal((card.match(/>Node.js</g) || []).length, 1);
  for (const name of ['서버', 'Node.js', 'MySQL', 'Redis']) {
    assert.ok(card.includes('>' + name + '<'), name);
    assert.ok(html.includes('value="' + name + '"'), name);
  }
  assert.doesNotMatch(card, /대표 이미지가 등록되지 않았습니다/);
});


for (const section of ['blog', 'projects']) {
  test(section + ' 검색을 끄면 과거 검색 주소에서도 첫 목록을 즉시 표시한다', async () => {
    const pages = [];
    const html = await renderList(section, { q: '과거 검색' }, async (endpoint, { searchParams } = {}) => {
      if (endpoint === '/public/settings') return { success: true, data: { enable_search: false } };
      if (endpoint === '/public/tags' || endpoint === '/public/profile') return { success: true, data: [] };
      pages.push(searchParams.page);
      if (searchParams.page !== 1) throw new Error('추가 페이지 응답 지연');
      return {
        success: true, data: searchParams.featured ? [] : entries,
        pagination: { total: searchParams.featured ? 0 : 51, totalPages: searchParams.featured ? 1 : 2 },
      };
    });
    assert.deepEqual(pages, [1, 1, 1]);
    assert.match(html, /<article /);
    assert.doesNotMatch(html, /과거 검색|type="search"/);
  });

  test(section + ' 문자열로 저장된 검색 및 출력 개수 설정을 해석한다', async () => {
    const html = await renderList(section, { q: '무시할 검색어' },
      listFixture(entries, { enable_search: 'false', posts_per_page: '4', projects_per_page: '4' }));
    assert.doesNotMatch(html, /type="search"|무시할 검색어/);
    assert.equal((html.match(/<article /g) || []).length, 4);
  });

  test(section + ' 유효하지 않은 필터로 결과가 비어도 목록으로 돌아갈 수 있다', async () => {
    const html = await renderList(section, { filter: ['없는 태그'] }, listFixture(entries, { enable_search: false }));
    assert.ok(html.includes('href="/' + section + '"'));
    assert.match(html, /조건 초기화/);
    assert.doesNotMatch(html, /다른 검색어를 입력/);
  });
}

test('예전 프로젝트의 긴 상세 설명은 첫 데이터에 160자까지만 남긴다', async () => {
  const { props } = await listElement('projects', {}, listFixture([{
    ...entries[0], description: '', excerpt: '', content: '', detailed_description: '안내'.repeat(230),
  }]));
  assert.equal(props.initialList.items[0].content_text, '안내'.repeat(80));
  assert.equal(props.initialList.items[0].detailed_description, undefined);
});

test('프로젝트 검색은 긴 본문과 기술 문자열까지 찾고 본문은 새 검색에서 한 번만 요청한다', async t => {
  const raw = { ...entries[0], content_text: '기록'.repeat(3000) + 'Next_100%', technologies: 'MariaDB',
    content: '구형본문', short_description: '간단설명', detailed_description: '상세설명' };
  const views = [];
  const mock = listFixture([raw]);
  const element = await listElement('projects', { q: 'Next' }, async (url, params) => {
    if (url === '/public/projects') views.push(params.searchParams.view);
    return mock(url, params);
  });
  assert.deepEqual(views, ['list', 'search', 'search']);
  assert.match(renderToStaticMarkup(element), /<article /);
  assert.doesNotMatch(JSON.stringify(element.props.initialList), /100%|상세설명|구형본문/);
  const harness = createHarness();
  t.after(() => harness.cleanup());
  let calls = 0;
  const List = loadWithMocks(path.resolve(__dirname, '../src/app/(site)/projects/ProjectsListClient.tsx'), {
    react: harness.react, 'next/link': 'a',
    '@/lib/public-api': { projectApi: { getAllProjects: async params => {
      calls++;
      assert.equal(params.view, 'search');
      return { success: true, data: [raw] };
    } } },
  }).default;
  harness.mount(List, element.props);
  await harness.flush();
  assert.equal(calls, 0);
  for (const value of ['_', '100%', 'ㅅㅅㅅㅁ', '간단', '구형', 'mariadb', '없는키워드', 'Next']) {
    nodes(harness.tree(), n => n.type === 'input' && n.props.type === 'search')[0].props.onChange({ target: { value } });
    await harness.flush();
    assert.equal(nodes(harness.tree(), n => n.type === 'article').length, value === '없는키워드' ? 0 : 1, value);
  }
  assert.equal(calls, 1);
});

test('인기 순위나 원래 유형에 상관없이 실제로 연결된 블로그 태그와 메타 키워드로 찾을 수 있다', async () => {
  const tags = Array.from({ length: 25 }, (_, i) => ({ id: i + 1, name: '태그, ' + i, slug: 'tag-' + i, type: 'project' }));
  const raw = { ...entries[0], tag_details: tags, tags: tags.map(t => t.name), meta_keywords: '비동기키워드' };
  const html = await renderList('blog', { filter: 'tag-24', q: '비동기키워드' }, listFixture([raw]));
  assert.match(html, /<article /);
  assert.match(html, /value="tag-24"/);
  assert.equal((html.match(/data-blog-tag="true"/g) || []).length, tags.length);
});

test('프로젝트에 연결된 항목만 기술 필터로 표시하고 태그 목록을 중복 요청하지 않는다', async () => {
  const requests = [];
  const mock = listFixture([{ ...entries[0], tags: ['사용중'] }]);
  const html = await renderList('projects', {}, async (url, params) => {
    if (url === '/public/tags') {
      requests.push(url);
      return { success: true, data: [{ name: '미사용' }] };
    }
    return mock(url, params);
  });
  assert.match(html, /사용중/);
  assert.doesNotMatch(html, /미사용/);
  assert.deepEqual(requests, []);
});

test('기존 Next 필터 주소로도 Next.js 프로젝트를 볼 수 있다', async () => {
  const page = await listElement('projects', { filter: 'Next' },
    listFixture([], { technology_aliases: [{ from: 'Next', to: 'Next.js' }] }));
  assert.deepEqual(page.props.initialQuery.filters, ['Next.js']);
});

for (const section of ['blog', 'projects']) {
  test(section + ' 초기 정렬과 표시 정보를 적용하며 주소의 정렬을 우선한다', async () => {
    const fetch = listFixture([{ ...entries[0], reading_time: 3, view_count: 4567, description: '', content: '가'.repeat(250) }],
      { display_options: { blogSort: 'title', projectSort: 'title', showDate: false, showReadingTime: false, showViews: false,
        blogLength: 38, projectLength: 38 } });
    const page = await listElement(section, {}, fetch);
    assert.equal(page.props.initialQuery.sort, 'title');
    assert.equal((await listElement(section, { sort: 'view_count' }, fetch)).props.initialQuery.sort, 'view_count');
    const html = renderToStaticMarkup(page);
    assert.doesNotMatch(html, /<time|조회 4567|3분 읽기/);
    assert.match(html, /가{38}</);
    const empty = await renderList(section, { q: '없음' }, listFixture([], {
      page_content: { blogNoResults: '맞는 기록이 없어요', projectsNoResults: '맞는 기록이 없어요', listReset: '필터 지우기' }
    }));
    assert.match(empty, /맞는 기록이 없어요/);
    assert.match(empty, /필터 지우기/);
  });
}

for (const section of ['blog', 'projects']) {
  test(section + '에서 바꾼 정렬 이름을 보여 주고 주소와 페이지 이동은 유지한다', async () => {
    const settings = { posts_per_page: 3, projects_per_page: 3, page_content: {
      sortTitle: '가나다 순서', viewsLabel: '읽은 횟수', listNext: '뒷장', listApply: '목록 갱신',
      readingSuffix: '분 예상', registeredLabel: '게시 날짜',
    } };
    const html = await renderList(section, { sort: 'title' }, listFixture(entries.map(item => ({
      ...item, reading_time: 7, view_count: 98, created_at: '2026-02-01',
    })), settings));
    assert.match(html, /value="title" selected="">가나다 순서/);
    assert.match(html, /sort=title/);
    assert.match(html, /뒷장/);
    assert.match(html, /목록 갱신/);
    assert.match(html, /읽은 횟수 98/);
    assert.match(html, section === 'blog' ? /7분 예상/ : /게시 날짜/);
  });
}
