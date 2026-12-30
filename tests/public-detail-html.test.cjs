const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { renderToStaticMarkup } = require('react-dom/server');
const { loadWithMocks } = require('./helpers/react-harness.cjs');

for (const section of ['blog', 'projects']) {
  test(`${section} first HTML renders stored rich text and removes unsafe elements and attributes`, async () => {
    const html = await renderDetail(section, {
      content_html: '<h2>기존 본문</h2><div data-block-type="paragraph"><strong>강조</strong></div><img alt="예시" src="/example.png" onerror="UNSAFE_EVENT"><script>UNSAFE_SCRIPT</script>',
      content: 'Markdown 후순위',
    });
    assert.match(html, /<h2>기존 본문<\/h2>/);
    assert.match(html, /<div data-block-type="paragraph"><strong>강조<\/strong><\/div>/);
    assert.match(html, /<img alt="예시" src="\/example.png">/);
    assert.doesNotMatch(html, /UNSAFE_EVENT|UNSAFE_SCRIPT|Markdown 후순위|렌더링하는 중/);
  });

  test(`${section} first HTML falls back to Markdown when sanitizing removes the stored HTML`, async () => {
    const html = await renderDetail(section, {
      content_html: '<!-- 빈 HTML -->',
      content: '## 대체 본문\n\n```html\n<div>예시</div>\n```',
    });
    assert.match(html, /<h2>대체 본문<\/h2>/);
    assert.match(html, /<code class="language-html">&lt;div&gt;예시&lt;\/div&gt;<\/code>/);
    assert.doesNotMatch(html, /렌더링하는 중/);
  });

  test(`${section} serves the reserved slug canonically and preserves the legacy query redirect`, async () => {
    const slug = section === 'blog' ? 'post' : 'detail';
    const detail = { id: '1', slug, title: '기존 상세', tags: [], skills: [], content: '기존 본문', created_at: '2026-01-01T00:00:00Z' };
    const canonicalFile = path.resolve(__dirname, `../src/app/(site)/${section}/[slug]/page.tsx`);
    const canonical = loadWithMocks(canonicalFile, {
      '@/lib/public-site-data': require('./helpers/public-site.cjs')(),
      '@/lib/server-fetch': { serverFetch: async () => ({ success: true, data: detail }) },
    });
    const legacy = loadWithMocks(path.resolve(__dirname, `../src/app/(site)/${section}/${slug}/page.tsx`), {
      '../[slug]/page': canonical,
      'next/navigation': { permanentRedirect: href => { throw new Error(href); } },
    });

    const pathParams = { searchParams: Promise.resolve({}) };
    assert.match(renderToStaticMarkup(await legacy.default(pathParams)), /기존 본문/);
    const metadata = await legacy.generateMetadata(pathParams);
    assert.match(metadata.title, /기존 상세/);
    assert.equal(new URL(metadata.alternates.canonical).pathname, `/${section}/${slug}`);
    await assert.rejects(legacy.default({ searchParams: Promise.resolve({ slug: ['한글', 'other'] }) }),
      { message: `/${section}/${encodeURIComponent('한글')}` });
    await assert.rejects(legacy.default({ searchParams: Promise.resolve({ slug }) }),
      { message: `/${section}/${slug}` });
  });
}

test('home and blog detail display a Seoul date regardless of the renderer time zone', async () => {
  const timestamp = '2026-10-27T00:00:00Z';
  const previous = process.env.TZ;
  const HomeLatestArticles = require('@/app/components/home/HomeLatestContent').HomeLatestArticles;
  const pickDate = html => html.match(/<time[^>]*>([^<]*)<\/time>/)[1];

  try {
    const rendered = [];
    for (const timezone of ['Asia/Seoul', 'Pacific/Honolulu']) {
      process.env.TZ = timezone;
      const home = renderToStaticMarkup(HomeLatestArticles({ loading: false, posts: [{ id: 'local', slug: 'local', title: '로컬 상세', created_at: timestamp }] }));
      const detail = await renderDetail('blog', { created_at: timestamp, content: '본문' });
      rendered.push([pickDate(home), pickDate(detail)]);
    }
    assert.deepEqual(rendered[0], ['2026. 10. 27.', '2026년 10월 27일']);
    assert.deepEqual(rendered[1], rendered[0]);
  } finally {
    if (previous === undefined) delete process.env.TZ;
    else process.env.TZ = previous;
  }
});

async function renderDetail(section, content, settings = {}) {
  const detail = {
    id: '1', slug: 'local', title: '로컬 상세', tags: [], skills: [],
    created_at: '2026-01-01T00:00:00Z', excerpt: '상세 요약', ...content,
  };
  const route = loadWithMocks(path.resolve(__dirname, `../src/app/(site)/${section}/[slug]/page.tsx`), {
    '@/lib/public-site-data': require('./helpers/public-site.cjs')(settings),
    '@/lib/server-fetch': { serverFetch: async () => ({ success: true, data: detail }) },
  });
  return renderToStaticMarkup(await route.default({ params: Promise.resolve({ slug: detail.slug }) }));
}

test('프로젝트 상세도 목록과 같은 이전 본문 열에서 자동 요약과 검색 설명을 만든다', async () => {
  const { JSDOM } = require('jsdom');
  for (const field of ['detailed_description', 'long_description']) {
    const html = await renderDetail('projects', { excerpt: null, description: null, [field]: '<p>' + '이'.repeat(222) + '</p>' },
      { display_options: { projectLength: 31, seoLength: 49 } });
    const doc = new JSDOM(html).window.document;
    assert.equal(doc.querySelector('.page-intro')?.textContent, '이'.repeat(31));
    assert.equal(JSON.parse(doc.querySelector('script[type="application/ld+json"]').textContent).description, '이'.repeat(49));
  }
});

test('블로그 상세는 작성일과 발행일이 다르면 발행일을 서울 시간으로 표시한다', async () => {
  const html = await renderDetail('blog', { published_at: '2026-04-08T22:45:00Z', content: '본문' });
  assert.match(html, /<time dateTime="2026-04-08T22:45:00Z">2026년 4월 9일<\/time>/i);
});

test('이미지 없는 프로젝트는 같은 소개를 반복하지 않고 본문보다 먼저 링크를 제공한다', async () => {
  const html = await renderDetail('projects', {
    description: '프로젝트의 목적', excerpt: '', tags: ['React'], skills: ['React', 'Redis'],
    technologies: 'Redis', github_url: 'https://github.com/sample/project', content_html: '<p>구현 기록</p>',
  });
  const visible = html.replace(/<script[^>]*>[\s\S]*?<\/script>/g, '');
  assert.equal((visible.match(/프로젝트의 목적/g) || []).length, 1);
  assert.equal((visible.match(/>React</g) || []).length, 1);
  assert.equal((visible.match(/>Redis</g) || []).length, 1);
  assert.doesNotMatch(visible, /대표 이미지가 등록|대표 이미지 없음/);
  assert.ok(visible.includes('GitHub 저장소') && visible.indexOf('GitHub 저장소') < visible.indexOf('구현 기록'));
});

test('상세 하단에는 비활성화한 다른 섹션으로 가는 링크를 숨긴다', async () => {
  assert.doesNotMatch(await renderDetail('blog', { content: '글' }, { enable_projects: false }), /href="\/projects"/);
  assert.doesNotMatch(await renderDetail('projects', { content: '내용' }, { enable_blog: false }), /href="\/blog"/);
});


for (const section of ['blog', 'projects']) {
  test(section + ' 본문의 첫 제목은 기본 문단 여백이 중복되지 않도록 본문 컨테이너 바로 아래에 둔다', async () => {
    const { JSDOM } = require('jsdom');
    const html = await renderDetail(section, { content_html: '<h2>첫 제목</h2><p>설명</p>' });
    const dom = new JSDOM(html);
    assert.equal(dom.window.document.querySelector('article .prose-content > h2:first-child')?.textContent, '첫 제목');
    dom.window.close();
  });
}

test('사용자 지정 프로젝트 상태와 색상을 반영하고 체크를 해제한 통계는 상세에서 숨긴다', async () => {
  const options = { display_options: { completedColor: '#123abc', showViews: false, showReadingTime: false, showDate: false },
    page_content: { projectCompleted: '제작 마침' } };
  const project = await renderDetail('projects', { status: 'completed', view_count: 77, content: '본문' }, options);
  assert.match(project, /제작 마침/);
  assert.match(project, /#123abc/);
  assert.doesNotMatch(project, />조회<|>77</);
  const post = await renderDetail('blog', { reading_time: 7, view_count: 89, content: '본문' }, options);
  assert.doesNotMatch(post, /<time |7분 읽기|조회 89/);
});

test('없는 페이지 안내에는 저장한 문구를 쓰고 API 장애 시 기본 안내로 복귀한다', async () => {
  for (const broken of [false, true]) {
    const view = loadWithMocks(require.resolve('@/app/not-found.tsx'), { '@/lib/public-site-data': {
      getPublicSettings: async () => {
        if (broken) throw new Error('연결 끊김');
        return { success: true, data: { page_content: { notFoundTitle: '없는 문서예요', notFoundHome: '시작으로' } } };
      }
    } }).default;
    const html = renderToStaticMarkup(await view());
    assert.match(html, broken ? /홈으로 돌아가기/ : /없는 문서예요/);
    if (!broken) assert.match(html, /시작으로/);
  }
});

for (const section of ['blog', 'projects']) {
  test(section + ' 상세는 화면 제목과 검색용 제목·설명을 구분하고 비우면 원래 제목과 요약을 쓴다', async () => {
    for (const custom of [true, false]) {
      const data = {
        id: '1', slug: 'custom', title: '화면 제목', excerpt: '목록 요약', content: '본문', tags: [], skills: [],
        meta_title: custom ? '검색 제목' : ' ', meta_description: custom ? '검색 설명' : null,
      };
      const route = loadWithMocks(path.resolve(__dirname, '../src/app/(site)/' + section + '/[slug]/page.tsx'), {
        '@/lib/public-site-data': require('./helpers/public-site.cjs')({ site_title: '기록', page_content: { blogMetaTitle: '개발 일지' } }),
        '@/lib/server-fetch': { serverFetch: async () => ({ success: true, data }) },
      });
      const props = { params: Promise.resolve({ slug: data.slug }) };
      const meta = await route.generateMetadata(props);
      assert.equal(meta.title, (custom ? '검색 제목' : '화면 제목') + ' | 기록');
      assert.equal(meta.openGraph.title, meta.title);
      assert.equal(meta.description, custom ? '검색 설명' : '목록 요약');
      const html = renderToStaticMarkup(await route.default(props));
      assert.match(html, /<h1[^>]*>화면 제목<\/h1>/);
      if (section === 'blog') assert.match(html, /기록 개발 일지/);
    }
  });
}

test('상세의 경로와 통계 문구는 사이트 콘텐츠를 따른다', async () => {
  const page_content = { breadcrumbHome: '첫 화면', viewsLabel: '읽은 수', readingSuffix: '분 소요' };
  for (const section of ['blog', 'projects']) {
    const html = await renderDetail(section, { reading_time: 12, view_count: 54, content: '본문' }, { page_content });
    assert.ok(html.includes('첫 화면') && html.includes('읽은 수'));
    if (section === 'blog') assert.ok(html.includes('12분 소요'));
  }
});

for (const section of ['blog', 'projects']) {
  test(section + ' 검색 메타데이터와 구조화 데이터는 같은 자동 설명을 쓰고 첫 HTML에도 설정한 목차를 표시한다', async () => {
    const { JSDOM } = require('jsdom');
    const data = { id: '1', slug: 'summary', title: '제목', tags: [], skills: [],
      content_text: '가'.repeat(600), content_html: '<h2>소제목</h2><p>본문</p>' };
    const display_options = { seoLength: 42, projectLength: 31, tocMinLength: 0, tocMinHeadings: 1 };
    const route = loadWithMocks(path.resolve(__dirname, '../src/app/(site)/' + section + '/[slug]/page.tsx'), {
      '@/lib/public-site-data': require('./helpers/public-site.cjs')({ display_options }),
      '@/lib/server-fetch': { serverFetch: async () => ({ success: true, data }) },
    });
    const props = { params: Promise.resolve({ slug: data.slug }) };
    const meta = await route.generateMetadata(props);
    assert.equal(meta.description, '가'.repeat(42));
    assert.equal(meta.openGraph.description, meta.description);
    const doc = new JSDOM(renderToStaticMarkup(await route.default(props))).window.document;
    assert.equal(JSON.parse(doc.querySelector('script[type="application/ld+json"]').textContent).description, meta.description);
    assert.equal(doc.querySelector('details nav a').textContent, '소제목');
    if (section === 'projects') assert.equal(doc.querySelector('.page-intro').textContent, '가'.repeat(31));
  });
}
