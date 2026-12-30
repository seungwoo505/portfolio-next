const test = require('node:test');
const assert = require('node:assert/strict');
const { renderToStaticMarkup } = require('react-dom/server');
const { JSDOM } = require('jsdom');
const { loadWithMocks } = require('./helpers/react-harness.cjs');
const publicData = require('@/lib/public-site-data');

async function about({ experiences = [], profile = {}, skills = [], failSkills = false } = {}) {
  const Page = loadWithMocks(require.resolve('@/app/(site)/about/page'), {
    '@/lib/public-site-data': {
      ...publicData,
      getPublicSettings: async () => ({ success: true, data: {} }),
      getPublicProfile: async () => ({ success: true, data: profile }),
    },
    '@/lib/server-fetch': { serverFetch: async url => {
      if (url === '/public/skills') return failSkills ? { success: false } : { success: true, data: { skills } };
      return { success: true, data: url.endsWith('timeline') ? experiences : [] };
    } },
  }).default;
  return JSDOM.fragment(renderToStaticMarkup(await Page()));
}

test('기관이 없는 자격증과 기존 프로젝트도 올바른 유형으로 표시한다', async () => {
  const experiences = ['work', 'education', 'volunteer', 'certification', 'project'].map((type, id) =>
    ({ id, type, title: '경험', start_date: '2024-01-01', company_or_institution: id < 3 ? '기관' : null }));
  const dom = await about({ experiences });
  assert.deepEqual(Array.from(dom.querySelectorAll('ol li .tag'), tag => tag.textContent),
    ['직장', '교육', '봉사활동', '자격증', '프로젝트']);
});

test('빈 기간으로 1970년이나 재직 중을 만들어내지 않고 제공된 월을 우선한다', async () => {
  const dom = await about({ experiences: [
    { id: 1, title: '시작일 없음', type: 'education', start_date: null, end_date: '2026-04-01' },
    { id: 2, title: '일자 없음', type: 'certification', start_date: null, end_date: null },
    { id: 3, title: '진행', type: 'work', start_date: '2024-02-29T15:00:00Z', start_date_formatted: '2024.03', is_current: 1 },
  ] });
  const rows = dom.querySelectorAll('ol li');
  assert.doesNotMatch(rows[0].textContent, /1970|NaN/);
  assert.match(rows[0].textContent, /2026\.04/);
  assert.doesNotMatch(rows[1].textContent, /현재|진행|1970|NaN/);
  assert.match(rows[2].textContent, /2024\.03.*현재/);
});

test('기술 조회가 실패해도 미등록 숙련도를 노출하지 않는다', async () => {
  const dom = await about({ failSkills: true });
  const text = dom.querySelector('[aria-labelledby="about-skills"]').textContent;
  assert.doesNotMatch(text, /\d+%/);
  assert.match(text, /불러오/);
});

test('소개에서 프로필 이력서 링크를 사용할 수 있다', async () => {
  const dom = await about({ profile: { resume_url: 'https://example.invalid/resume.pdf' } });
  assert.match(dom.querySelector('a[href$="resume.pdf"]')?.textContent ?? '', /이력서/);
  assert.doesNotMatch((await about()).textContent, /이력서/);
});


test('종료일이 없다는 이유만으로 자격증이나 과거 경력을 진행 중이라고 표시하지 않는다', async () => {
  const dom = await about({ experiences: [
    { id: 1, type: 'certification', title: '취득', start_date: '2025-06-02', end_date_formatted: '진행중' },
    { id: 2, type: 'work', title: '이전 업무', start_date: '2025-01-31', is_current: 0, end_date_formatted: '진행중' },
    { id: 3, type: 'work', title: '업무', start_date: '2025-06-01', is_current: 1 },
  ] });
  const rows = dom.querySelectorAll('ol li');
  assert.match(rows[0].textContent, /2025\.06/);
  for (const row of [rows[0], rows[1]]) assert.doesNotMatch(row.textContent, /현재|진행/);
  assert.match(rows[2].textContent, /현재/);
});

test('실제 달력에 없는 경력 날짜를 다음 달로 넘겨 보여 주지 않는다', () => {
  const { experienceDate } = require('@/lib/experience');
  assert.equal(experienceDate('2025-02-29'), '');
  assert.equal(experienceDate('2024-02-29'), '2024-02-29');
  assert.equal(experienceDate('2024-02-29T15:00:00.000Z'), '2024-03-01');
});


test('사진이 없으면 이름만 한 번 표시하고 실제 프로필 사진은 유지한다', async () => {
  const profile = { full_name: '이개발' };
  const dom = await about({ profile });
  assert.equal(dom.querySelector('header h1').textContent, profile.full_name);
  assert.equal(dom.querySelector('header img, header span[aria-hidden="true"]'), null);
  const photo = await about({ profile: { ...profile, avatar_url: '/images/photo.webp' } });
  assert.equal(photo.querySelector('header img')?.alt, profile.full_name);
});

test('직장 경력은 회사명을 제목으로 쓰고 직급, 기간, 업무와 다른 경험의 제목을 보존한다', async () => {
  const dom = await about({ experiences: [
    { id: 1, type: 'work', title: '팀원', company_or_institution: '첫 회사', start_date: '2025-06-01', description: '서버 운영' },
    { id: 2, type: 'work', title: '팀원', company: '둘째 회사' },
    { id: 3, type: 'work', title: '개인 개발', company: ' ' },
    { id: 4, type: 'education', title: '개발 과정', company: '학교' },
  ] });
  assert.deepEqual(Array.from(dom.querySelectorAll('ol h3'), el => el.textContent), ['첫 회사', '둘째 회사', '개인 개발', '개발 과정']);
  const first = dom.querySelector('ol li').textContent;
  for (const label of ['팀원', '2025.06', '서버 운영']) assert.ok(first.includes(label));
  assert.ok(dom.querySelector('ol li:last-child').textContent.includes('학교'));
});

test('소개는 숙련도 수치 대신 실제 기술 활용을 보여 주고 나머지 기술명도 보존한다', async () => {
  const skills = ['서버 런타임', '유형 A', 'SQL', 'Node.js'].map((name, id) =>
    ({ id, name, usage_example: ['파일 핸들', '글 목록', '문의 저장', null][id], proficiency_level: 70, category_name: '사용 기술' }));
  const dom = await about({ skills });
  const section = dom.querySelector('[aria-labelledby="about-skills"]');
  const rows = Array.from(section.querySelectorAll('li'), row => row.textContent);
  assert.equal(rows.length, skills.length);
  assert.doesNotMatch(section.textContent, /%/);
  assert.match(rows[0], /서버 런타임.*파일 핸들/);
  assert.match(rows[1], /유형 A.*글/);
  assert.match(rows[2], /SQL.*문의/);
  assert.equal(rows[3], 'Node.js');
});
