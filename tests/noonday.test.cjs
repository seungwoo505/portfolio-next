const test = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { createElement } = require('react');
const { renderToStaticMarkup } = require('react-dom/server');
const { JSDOM } = require('jsdom');
const { createHarness, loadWithMocks, nodes } = require('./helpers/react-harness.cjs');

const render = element => new JSDOM(renderToStaticMarkup(element)).window.document;
const Hero = require('@/app/components/home/HomeHeroSection').default;
const Header = loadWithMocks(require.resolve('@/components/Header'), {
  'next/navigation': { usePathname: () => '/' },
}).default;

function hero(props = {}) {
  return render(createElement(Hero, { displayName: '', displayDescription: '', titleWords: [], ...props }));
}

test('사이트 로고가 없거나 잘못된 경우에만 정오 심벌을 사용하고 관리자가 정한 사이트명을 보존한다', () => {
  for (const logo of ['', 'invalid', '/custom.svg']) {
    const header = render(createElement(Header, { settings: { site_title: '새벽의 노트', site_logo: logo } }));
    const home = header.querySelector('a[aria-label="새벽의 노트 홈"]');
    assert.equal(home.textContent, '새벽의 노트');
    assert.equal(Boolean(home.querySelector('.noon-mark[aria-hidden="true"]')), logo !== '/custom.svg');
    assert.equal(home.querySelector('img')?.getAttribute('src'), logo === '/custom.svg' ? logo : undefined);
  }
});

test('이름의 의미는 프로필과 분리하고 홈과 푸터의 링크가 소개 안의 같은 설명에 도달한다', async () => {
  const success = data => Promise.resolve({ success: true, data });
  const body = {
    getPublicSettings: () => success({}),
    getPublicProfile: () => success(null),
    getPublicData: result => result.value?.data,
    mergePublicProfile: () => ({}),
  };
  const about = loadWithMocks(require.resolve('@/app/(site)/about/page'), {
    '@/lib/public-site-data': body,
    '@/lib/server-fetch': { serverFetch: () => success([]) },
  }).default;
  const footer = require('@/components/Footer').SiteFooter;
  const doc = render(await about());
  const section = doc.querySelector('#noonday');
  assert.match(section?.textContent || '', /정오/);
  assert.match(section.textContent, /무엇을 만들었고 왜 그렇게 만들었는지/);
  assert.equal(section.getAttribute('tabindex'), '-1');
  assert.equal(doc.querySelector('#about-story'), null);
  for (const view of [hero(), render(createElement(footer))]) {
    const link = view.querySelector('a[href="/about#noonday"]');
    assert.ok(link?.textContent.toLowerCase().includes('noonday'));
  }
});

test('첫 화면은 표지와 PR 설정에 상관없이 로컬 유리 구체를 표시하고 이름의 뜻으로 연결한다', () => {
  const doc = hero({ siteTitle: '개발 일지', showProjects: false });
  assert.equal(doc.querySelector('h1').textContent.trim(), '개발 일지');
  assert.ok(doc.querySelector('.noon-art a[href="/about#noonday"]'));
  assert.equal(doc.querySelector('aside, a[href="/projects"],a[href="#open-source"]'), null);
  assert.ok(doc.querySelector('a[href="/contact"]'));
  assert.ok(doc.querySelector('a[href="/about"]'));
});

test('밝은 테마와 어두운 테마는 같은 비율의 전용 구체를 쓰고 숨겨진 이미지의 다운로드를 강제하지 않는다', () => {
  const doc = hero();
  for (const [theme, file] of [['light', 'noonday-glass-light.webp'], ['dark', 'noonday-glass.webp']]) {
    const art = doc.querySelector(`.noon-art img[data-glass="${theme}"]`);
    assert.ok(art, theme);
    assert.equal(art.alt, '');
    assert.ok(decodeURIComponent(art.getAttribute('src')).includes('/images/' + file));
    assert.equal(Number(art.width) / Number(art.height), 4 / 3);
    assert.equal(art.getAttribute('loading'), 'lazy');
    assert.equal(art.getAttribute('fetchpriority'), 'high');
    assert.equal(readFileSync(join(__dirname, '../public/images', file)).toString('ascii', 8, 12), 'WEBP');
  }
  assert.equal(doc.querySelector('link[rel="preload"][as="image"]'), null);
});

test('이름과 직무, 줄바꿈, 마지막 문장 부호를 보존하고 시안의 문구를 삽입하지 않는다', () => {
  for (const displayDescription of ['작업을 기록합니다.', '어디서든\n읽기 쉬운 글', '시작해 볼까요?', '이야기'.repeat(70)]) {
    const displayName = '긴이름'.repeat(28);
    const doc = hero({ displayName, displayDescription, titleWords: ['데이터 분석가'] });
    assert.ok(doc.querySelector('h1').textContent.includes(displayName));
    assert.match(doc.body.textContent, /데이터 분석가/);
    assert.ok(doc.body.textContent.includes(displayDescription));
    assert.doesNotMatch(doc.body.textContent, /게임 서버와|승우|Seungwoo|Server Developer|기록합니다\.\./);
    assert.equal(doc.querySelector('a[target="_blank"]'), null);
  }
});

test('대표 프로젝트로 바로 이동하고 빈 목록이면 전체 목록으로, 프로젝트를 끄면 소개로 이동한다', () => {
  const doc = hero({ hasFeaturedProjects: true });
  assert.equal(doc.querySelector('.action-primary').getAttribute('href'), '#selected-work');
  assert.equal(hero().querySelector('.action-primary').getAttribute('href'), '/projects');
  const hidden = hero({ showProjects: false, hasFeaturedProjects: true });
  assert.equal(hidden.querySelector('a[href^="/projects"],a[href="#selected-work"]'), null);
  assert.equal(hidden.querySelector('.action-primary').getAttribute('href'), '/about');
});

test('프로필 GitHub 주소가 없으면 등록된 기여나 소개로 연결한다', () => {
  const doc = hero({ githubUrl: 'https://github.com/demo-user', hasContributions: true });
  const link = doc.querySelector('a[href="https://github.com/demo-user"]');
  assert.equal(link?.target, '_blank');
  assert.match(link.rel, /noopener/);
  assert.ok(hero({ hasContributions: true }).querySelector('a[href="#open-source"]'));
  assert.ok(hero().querySelector('a[href="/about"]'));
});

test('기본 심벌과 공유 이미지가 독립 SVG이고 외부 리소스 없이 표시된다', async () => {
  const route = loadWithMocks(require.resolve('@/app/og-image.svg/route'), {
    '@/lib/public-site-data': require('./helpers/public-site.cjs')({ site_title: '개발 & <알림>' }),
  });
  const result = await route.GET();
  assert.match(result.headers.get('content-type'), /image\/svg\+xml/);
  for (const name of ['favicon.svg', 'images/logo.svg', 'og-image.svg']) {
    const svg = name === 'og-image.svg' ? await result.text() : readFileSync(join(__dirname, '../public', name), 'utf8');
    const doc = new JSDOM(svg, { contentType: 'image/svg+xml' }).window.document;
    if (name === 'og-image.svg') {
      assert.equal(doc.querySelector('title').textContent, '개발 & <알림>');
      assert.match(doc.querySelector('text').textContent, /개발 & <알림>/);
      assert.doesNotMatch(svg, /noonday/i);
    }
    assert.ok(doc.querySelector('circle'), name);
    assert.ok(doc.querySelector('ellipse'), name);
    assert.equal(doc.querySelector('script, image, foreignObject'), null);
  }
});

test('대표 작업은 번호와 기술이 있는 행으로 표시하며 등록한 표지만 불러온다', () => {
  const { HomeFeaturedProjects } = require('@/app/components/home/HomeLatestContent');
  const projects = ['one-1', 'one-2', 'custom'].map((slug, index) => ({
    slug, id: slug, title: '작업 ' + index, description: '설명', featured: true, skills: ['Go', 'Rust'],
    image_url: index === 2 ? '/images/cover.jpg' : undefined,
  }));
  const doc = render(createElement(HomeFeaturedProjects, { projects }));
  const target = doc.querySelector('#selected-work[role="region"][tabindex="-1"]');
  assert.ok(target);
  assert.equal(target.getAttribute('aria-labelledby'), target.querySelector('h2').id);
  assert.deepEqual([...doc.querySelectorAll('.work-index')].map(el => el.textContent), ['01', '02', '03']);
  assert.equal(doc.querySelectorAll('article a[data-project-link]').length, 3);
  assert.equal(doc.querySelectorAll('article [data-project-image]').length, 1);
  assert.ok(doc.querySelector('[data-project-image="custom"] img'));
  assert.equal(doc.querySelectorAll('article .work-tech').length, 3);
  assert.equal(doc.querySelector('.noon-poster'), null);
});

test('대표 PR의 행 전체가 해당 PR로 연결되고 상태와 설명은 공개 화면에 남는다', () => {
  const Contributions = require('@/app/components/home/HomeContributionsSection').default;
  const contributions = ['closed', 'merged', 'open'].map((status, index) => ({
    id: index + 1, status, repository: 'example/core', title: '변경 ' + index,
    description: '작업 설명 ' + index, pr_url: 'https://github.com/example/core/pull/' + (index + 1),
  }));
  const doc = render(createElement(Contributions, { contributions }));
  const rows = [...doc.querySelectorAll('#open-source li > a')];
  assert.deepEqual(rows.map(row => row.href), contributions.map(item => item.pr_url));
  rows.forEach((row, index) => {
    assert.equal(row.querySelector('h3').textContent, contributions[index].title);
    assert.equal(row.querySelector('p').textContent, contributions[index].description);
    assert.ok(row.textContent.includes(['종료됨', '병합됨', '진행 중'][index]));
    assert.equal(row.target, '_blank');
    assert.equal(row.rel, 'noopener noreferrer');
  });
});

test('상세 화면의 표지 오류에도 목록과 같은 대체 표지를 쓰고 표지를 등록하지 않은 본문은 그대로 둔다', () => {
  const Detail = loadWithMocks(require.resolve('@/app/(site)/projects/[slug]/ProjectDetailClient'), {
    '@/components/ProjectCoverImage': ({ fallback }) => fallback ?? null,
  }).default;
  const Poster = require('@/components/site/ProjectPoster').default;
  const project = { id: 'p1', slug: 'same-work', title: '작업', description: '설명' };
  const detail = image_url => render(createElement(Detail, {
    slug: project.slug, initialProject: { ...project, image_url },
  }));
  const card = render(createElement(Poster, { slug: project.slug }));
  assert.equal(detail('').querySelector('.noon-poster'), null);
  assert.equal(detail('/missing.jpg').querySelector('.noon-poster')?.outerHTML,
    card.querySelector('.noon-poster').outerHTML);
});

test('세로형 표지는 전체가 보이고 가로형으로 교체하면 원래 채우기 방식으로 돌아온다', async t => {
  const harness = createHarness();
  t.after(() => harness.cleanup());
  const Cover = loadWithMocks(require.resolve('@/components/ProjectCoverImage'), {
    react: harness.react, '@/components/SiteImage': 'img',
  }).default;
  const image = () => nodes(harness.tree(), node => node.type === 'img')[0];
  for (const [name, width, height, fit] of [['phone', 400, 840, 'contain'], ['web', 800, 450, 'cover']]) {
    harness.mount(Cover, { src: `/covers/${name}.jpg`, alt: '작업', fitPortrait: true });
    await harness.flush();
    image().props.onLoad({ currentTarget: { naturalWidth: width, naturalHeight: height } });
    await harness.flush();
    assert.equal(image().props.className, `object-${fit}`);
  }
});

test('표지를 불러오지 못하면 대체 표지를 보여주고 새 이미지가 오면 그 이미지를 사용한다', async t => {
  const harness = createHarness();
  t.after(() => harness.cleanup());
  const Cover = loadWithMocks(require.resolve('@/components/ProjectCoverImage'), {
    react: harness.react,
    '@/components/SiteImage': 'img',
  }).default;
  const fallback = createElement('span', { 'data-artwork': true });
  const image = () => nodes(harness.tree(), node => node.type === 'img')[0];
  harness.mount(Cover, { src: '/covers/one.jpg', alt: '작업', fallback });
  await harness.flush();
  const target = new EventTarget();
  const cleanup = image().props.ref(target);
  target.dispatchEvent(new Event('error'));
  cleanup();
  await harness.flush();
  assert.equal(image(), undefined);
  assert.equal(nodes(harness.tree(), node => node.props?.['data-artwork']).length, 1);
  harness.mount(Cover, { src: '/covers/two.jpg', alt: '작업', fallback });
  await harness.flush();
  assert.equal(image().props.src, '/covers/two.jpg');
  assert.equal(nodes(harness.tree(), node => node.props?.['data-artwork']).length, 0);
});

test('공유 이미지에 글자 단위 제목·배치·색상을 반영하고 잘못된 속성은 무시한다', async () => {
  const read = async display_options => {
    const route = loadWithMocks(require.resolve('@/app/og-image.svg/route'), {
      '@/lib/public-site-data': require('./helpers/public-site.cjs')({ site_title: '문🌤️자테스트<&', display_options }),
    });
    return new JSDOM(await (await route.GET()).text(), { contentType: 'image/svg+xml' }).window.document;
  };
  for (const ogLayout of ['left', 'center', 'right']) {
    const doc = await read({ ogTitleLength: 3, ogLayout, ogForeground: '#112233', ogBackground: '#abcdef', ogAccent: '#222ccc' });
    const label = doc.querySelector('text');
    assert.equal(label.textContent, '문🌤️…');
    assert.equal(label.getAttribute('fill'), '#112233');
    assert.equal(doc.querySelector('rect').getAttribute('fill'), '#abcdef');
    assert.ok(doc.querySelector('[fill="#222ccc"]'));
    const x = Number(label.getAttribute('x'));
    assert.ok(ogLayout === 'right' ? x > 600 : ogLayout === 'left' ? x < 200 : x > 200 && x < 600);
  }
  const doc = await read({ ogForeground: '" onload="bad', ogLayout: 'bad', ogTitleLength: 0 });
  assert.equal(doc.querySelector('[onload]'), null);
  assert.equal(doc.querySelector('text').textContent, '문🌤️자테스트<&');
});
