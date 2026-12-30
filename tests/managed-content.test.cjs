const test = require('node:test');
const assert = require('node:assert/strict');
const {
  defaultCopy, defaultLayout, defaultLimits, menuItems, pageCopy, readLayout, readLimit, resolveTechnologyFilters,
} = require('@/lib/site-content');
const { canonicalOrigin, publicOrigin } = require('@/lib/public-settings');
const { SITE_URL } = require('@/lib/site-config');
const { homeContributions } = require('@/lib/contribution-showcase');
const { readDraft, validateDraft, cleanDraft, serializeDraft, copyLabels, sections } = require('@/app/admin/content/content-model');
const { validateImage } = require('@/app/admin/components/media-upload');

const defaults = {
  keywordCeiling: 20,
  mail_settings: {
    enabled: false, noSubject: '(제목 없음)', senderName: '테스트', owner: '', sender: '',
    visitorSubject: '문의 접수', visitorBody: '{{name}} 님, {{message}}', ownerSubject: '{{subject}}', ownerBody: '{{message}}',
  },
  ai_settings: { summaryPrompt: '기본 요약', keywordPrompt: '기본 키워드', summaryLength: 160, keywordCount: 10, priorityKeywords: ['개발'], model: '', techTerms: ['Node.js'], fallbackKeywords: ['기술'] },
};
const draft = (data = {}) => readDraft(data, defaults);

test('편집 화면은 모든 문구에 이름을 제공하며 수정한 설정만 저장한다', () => {
  assert.deepEqual(Object.keys(copyLabels).sort(), Object.keys(defaultCopy).sort());
  const before = draft({ mail_settings: { value: { senderName: '기존 발신자' } } });
  assert.equal(before.mail_settings.ownerBody, '{{message}}');
  assert.equal(validateDraft(before, defaults), undefined);
  assert.deepEqual(serializeDraft(before, before), {});
  const after = structuredClone(before);
  after.page_content.homeSkillsDescription = '';
  after.page_content.projectsTitle = '   사례   ';
  after.ai_settings.techTerms = ['맞춤 기술', '  맞춤 기술 ', ''];
  const payload = serializeDraft(cleanDraft(after), before);
  assert.deepEqual(Object.keys(payload).sort(), ['ai_settings', 'page_content']);
  assert.deepEqual(payload.page_content.value, { homeSkillsDescription: '', projectsTitle: '사례' });
  assert.equal(payload.page_content.is_public, true);
  assert.equal(payload.ai_settings.is_public, false);
  assert.deepEqual(payload.ai_settings.value.techTerms, ['맞춤 기술']);
  const restored = draft(payload);
  assert.equal(restored.page_content.homeSkillsDescription, '');
  assert.deepEqual(serializeDraft(before, restored).page_content.value, {});
});

test('모든 공개 문구가 편집 화면에 한 번씩 표시되고 입력란과 라벨이 연결된다', () => {
  const { createElement } = require('react');
  const { renderToStaticMarkup } = require('react-dom/server');
  const { ContentControls } = require('@/app/admin/content/ContentControls');
  const html = Object.keys(sections).filter(key => key !== 'mail' && key !== 'ai')
    .map(panel => renderToStaticMarkup(createElement(ContentControls, {
      panel, draft: draft(), disabled: false, set() {},
    }))).join('');
  for (const attr of ['id', 'for']) {
    const keys = [...html.matchAll(new RegExp(' ' + attr + '="copy-([^"]+)"', 'g'))].map(match => match[1]);
    assert.deepEqual(keys.sort(), Object.keys(defaultCopy).sort());
  }
});

test('저장 오류는 해당 분류로 안내하고 올바른 공개 주소와 템플릿은 허용한다', () => {
  for (const [panel, overrides] of [
    ['home', { home_project_limit: 0 }], ['home', { home_layout: defaultLayout.map(s => ({ ...s, visible: false })) }],
    ['about', { page_content: { ...defaultCopy, siteName: ' ' } }], ['lists', { blog_featured_limit: 51 }],
    ['navigation', { header_links: [{ href: '//example.org', label: '주소' }] }],
    ['aliases', { technology_aliases: [{ from: 'Old', to: 'New' }, { from: 'new', to: 'old' }] }],
    ['mail', { mail_settings: { ...defaults.mail_settings, visitorSubject: '{{message}}' } }],
    ['mail', { mail_settings: { ...defaults.mail_settings, noSubject: '{{name}}' } }],
    ['ai', { ai_settings: { ...defaults.ai_settings, keywordCount: 21 } }],
    ['ai', { ai_settings: { ...defaults.ai_settings, priorityKeywords: ['가'.repeat(41)] } }],
  ]) assert.equal(validateDraft({ ...draft(), ...overrides }, defaults)[0], panel);
  const after = draft();
  after.page_content.heroPrimaryUrl = 'https://example.org/link';
  after.mail_settings.ownerBody = '{{id}} {{name}} {{email}} {{message}}';
  assert.equal(validateDraft(after, defaults), undefined);
  assert.equal(serializeDraft(after, draft()).mail_settings.is_public, false);
});

test('숨긴 메뉴와 지운 버튼을 유지하며 손상된 링크와 순서는 안전하게 처리한다', () => {
  const page_content = { homeContactUrl: '', siteName: ' ', homeProjectsTitle: '고른 사례', aboutContactUrl: 'javascript:x' };
  const copy = pageCopy({ page_content });
  assert.equal(copy.homeContactUrl, '');
  assert.equal(copy.siteName, defaultCopy.siteName);
  assert.equal(copy.homeProjectsTitle, '고른 사례');
  assert.equal(copy.aboutContactUrl, '/contact');
  assert.deepEqual(menuItems({ header_links: [] }, 'header'), []);
  const footer_links = ['/blog?tag=a', '/projects/item', '/rss.xml', '//invalid', '/about#noonday', '/contact']
    .map(href => ({ href, label: '메뉴' }));
  assert.deepEqual(menuItems({
    footer_links, enable_projects: false, enable_blog: false, enable_rss: true, page_content: { brandStory: '' },
  }, 'footer'), [{ href: '/contact', label: '메뉴' }]);
  for (const items of [undefined, [], [defaultLayout[0], ...defaultLayout.slice(0, -1)], defaultLayout.map(s => ({ ...s, visible: false }))]) {
    assert.deepEqual(readLayout(items), defaultLayout);
  }
  for (const key of Object.keys(defaultLimits)) {
    assert.equal(readLimit(key, 51), defaultLimits[key]);
    assert.equal(readLimit(key, 5), 5);
  }
  assert.equal(readLimit('blog_featured_limit', 0), 0);
});

test('프로젝트 기술 주소와 대표 PR 노출 수에 관리자 설정을 적용한다', () => {
  const terms = ['OldName', '다른 기술', '기술명'];
  assert.deepEqual(resolveTechnologyFilters(terms, [{ from: 'oldname', to: '기술명' }]), ['기술명', '다른 기술']);
  assert.deepEqual(resolveTechnologyFilters(['Next'], []), ['Next']);
  const data = [1, 2, 3, 4, 5].map(id => ({ id }));
  assert.deepEqual(homeContributions({ success: true, data, showcase: { limit: 4 } }).contributions, data.slice(0, 4));
  assert.deepEqual(homeContributions({ success: true, data }).contributions, data.slice(0, 3));
});

test('전체 정규 주소는 HTTPS 원점으로 제한하고 홈 전용 설정과 구분한다', () => {
  for (const value of ['/relative', 'https://x:y@example.org', 'https://example.org/page', 'https://example.org/?q=1', 'http://example.org']) {
    assert.equal(canonicalOrigin(value), undefined);
    assert.equal(publicOrigin({ canonical_url: value, canonical_scope: 'site' }), SITE_URL);
  }
  const canonical_url = 'https://example.org/';
  assert.equal(publicOrigin({ canonical_url }), SITE_URL);
  assert.equal(publicOrigin({ canonical_url, canonical_scope: 'site' }), 'https://example.org');
});

test('파일 선택과 API 양쪽에 사용하는 정책을 파일 크기와 실제 확장자에 적용한다', () => {
  const policy = { maxBytes: 1048576, formats: ['png'] };
  const png = { size: policy.maxBytes, type: 'image/png', name: '표지.PNG' };
  assert.doesNotThrow(() => validateImage(png, policy));
  assert.throws(() => validateImage({ ...png, size: png.size + 1 }, policy), /1MiB/);
  assert.throws(() => validateImage({ ...png, name: '파일.jpg' }, policy), /PNG/);
  assert.throws(() => validateImage({ ...png, name: '파일.jpg', type: 'image/jpeg' }, policy), /PNG/);
});

test('문구를 초기화할 때 저장 전 값을 함께 보내 변경한 필드를 구별한다', () => {
  const before = draft({ page_content: { value: { heroName: '이름', blogTitle: '기록' } } });
  const after = structuredClone(before);
  after.page_content.heroName = '';
  const { page_content } = serializeDraft(after, before);
  assert.deepEqual(page_content.base, { heroName: '이름', blogTitle: '기록' });
  assert.deepEqual(page_content.value, { blogTitle: '기록' });
});

test('같은 사이트의 절대주소와 경로가 다른 표기도 비활성화된 메뉴에서 숨긴다', () => {
  const entries = ['/blog/old','/projects/x', SITE_URL+'/blog?query=hi', SITE_URL+'/projects/x', SITE_URL+'/rss.xml',
    '/other/../blog#top','https://external.example/blog','/about'].map(href => ({ label: '링크', href }));
  for (const key of ['header','footer']) {
    const items = menuItems({ enable_blog: false, enable_projects: false, [key + '_links']: entries }, key);
    assert.deepEqual(items.map(i => i.href), ['https://external.example/blog', '/about']);
  }
});

test('목록 표시 설정을 복원하고 잘못된 입력은 저장 전에 알린다', () => {
  const before = draft();
  const loaded = draft({ display_options: { value: { blogSort: 'title', showViews: false, projectLength: 41 } } });
  assert.equal(loaded.display_options.showViews, false);
  assert.equal(loaded.display_options.showReadingTime, true);
  assert.equal(serializeDraft(loaded, before).display_options.value.projectLength, 41);
  assert.equal(loaded.display_options.rssLength, 240);
  assert.equal(loaded.page_content.rssDescription, '');
  loaded.page_content = { ...loaded.page_content, rssDescription: '최근 블로그 글' };
  assert.equal(serializeDraft(loaded, before).page_content.value.rssDescription, '최근 블로그 글');
  loaded.display_options.blogLength = 501;
  assert.equal(validateDraft(loaded, defaults)[0], 'lists');
});

test('기존 발송 설정은 두 스위치에 반영되고 개별 선택은 비공개로 저장된다', () => {
  const { MailControls } = require('@/app/admin/content/PrivateControls');
  const { nodes } = require('./helpers/react-harness.cjs');
  for (const enabled of [true, false]) {
    const before = draft({ mail_settings: { value: { enabled, owner: 'team@example.org', sender: 'send@example.org' } } });
    const after = { ...before };
    const switches = () => nodes(MailControls({ draft: after, defaults, set: (key, value) => { after[key] = value; } }),
      node => node.type === 'input' && node.props.type === 'checkbox');
    assert.deepEqual(switches().map(input => input.props.checked), [enabled, enabled]);
    switches()[0].props.onChange({ target: { checked: !enabled } });
    const saved = serializeDraft(cleanDraft(after), before).mail_settings;
    assert.equal(saved.is_public, false);
    assert.equal(saved.value.visitorEnabled, !enabled);
    assert.equal(saved.value.ownerEnabled, enabled);
    assert.equal(saved.value.enabled, true);
    switches()[enabled ? 1 : 0].props.onChange({ target: { checked: false } });
    assert.equal(after.mail_settings.enabled, false);
  }
});

test('화면 문구와 숫자 자리 표시는 복원·검증 후 기준값과 함께 저장한다', () => {
  const before = draft();
  const changed = structuredClone(before);
  changed.page_content.tocCount = '목차 {{count}}곳';
  changed.page_content.contactLength = '최대 {{limit}}자';
  changed.page_content.setting_site_title = '포트폴리오 이름';
  assert.equal(validateDraft(changed, defaults), undefined);
  const payload = serializeDraft(changed, before);
  assert.equal(payload.page_content.value.setting_site_title, '포트폴리오 이름');
  assert.equal(draft(payload).page_content.tocCount, '목차 {{count}}곳');
  for (const invalid of ['수 없음', '{{limit}}개', '{{count}} {{typo}}']) {
    changed.page_content.tocCount = invalid;
    assert.equal(validateDraft(changed, defaults)[0], 'messages');
  }
  changed.page_content.tocCount = defaultCopy.tocCount;
  changed.page_content.setting_site_title = ' ';
  assert.equal(validateDraft(changed, defaults)[0], 'settings');
});

test('글 표시 기준과 공유 이미지의 선택값은 분리하여 검증하고 AI 지침은 비공개로 저장한다', () => {
  const before = draft({ ai_settings: { value: { model: 'legacy' } } });
  assert.equal(before.ai_settings.model, 'legacy');
  assert.equal(before.ai_settings.summaryPrompt, defaults.ai_settings.summaryPrompt);
  for (const [field, value, panel] of [
    ['tocMinLength', -1, 'lists'], ['tocMinHeadings', 0, 'lists'], ['wordsPerMinute', NaN, 'lists'],
    ['minReadingTime', 0, 'lists'], ['commentsPerPage', 51, 'lists'], ['seoLength', 501, 'sharing'],
    ['ogTitleLength', 0, 'sharing'], ['ogLayout', 'bad', 'sharing'], ['ogForeground', 'red', 'sharing'],
  ]) {
    const changed = structuredClone(before);
    changed.display_options[field] = value;
    assert.equal(validateDraft(changed, defaults)[0], panel);
  }
  const changed = structuredClone(before);
  changed.ai_settings.summaryPrompt = '모의 지침\n두 번째 줄';
  const stored = serializeDraft(cleanDraft(changed), before);
  assert.equal(stored.ai_settings.value.summaryPrompt, changed.ai_settings.summaryPrompt);
  assert.equal(stored.ai_settings.is_public, false);
  assert.equal(stored.page_content, undefined);
  changed.ai_settings.keywordPrompt = ' ';
  assert.equal(validateDraft(changed, defaults)[0], 'ai');
});
