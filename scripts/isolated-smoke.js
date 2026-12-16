const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { JSDOM } = require('jsdom');
const { assertLocalDestination } = require('./isolated-network');
const { credentials } = require('./isolated-api');
const { chromium } = require(process.env.ISOLATED_PLAYWRIGHT_PATH || 'playwright');
const baseUrl = process.env.ISOLATED_APP_URL || 'http://127.0.0.1:4318';
const apiUrl = process.env.ISOLATED_API_URL || 'http://127.0.0.1:4319';
assertLocalDestination(baseUrl);
assertLocalDestination(apiUrl);
const allowedOrigins = new Set([new URL(baseUrl).origin, new URL(apiUrl).origin]);
const output = path.resolve(__dirname, '../.verification/isolated-smoke');
fs.mkdirSync(output, { recursive: true });
const report = { startedAt: new Date().toISOString(), baseUrl, apiUrl, checks: [], blockedRequests: [], browserErrors: [], fixture: true };
let browser;

async function createContext({ mobile = false, theme = 'light', javaScriptEnabled = true, timezoneId = 'Asia/Seoul' } = {}) {
  const context = await browser.newContext({ viewport: mobile ? { width: 390, height: 844 } : { width: 1440, height: 1000 }, isMobile: mobile, deviceScaleFactor: 1, colorScheme: theme, reducedMotion: 'reduce', serviceWorkers: 'block', javaScriptEnabled, timezoneId });
  await context.addInitScript((value) => {
    if (!['http:', 'https:'].includes(location.protocol)) return;
    try {
      if (!localStorage.getItem('theme')) localStorage.setItem('theme', value);
    } catch {
      // Browser-created blank or restricted frames may not expose storage.
    }
  }, theme);
  await context.route('**/*', async (route) => {
    const url = new URL(route.request().url());
    if (['data:', 'blob:'].includes(url.protocol) || allowedOrigins.has(url.origin)) return route.continue();
    report.blockedRequests.push(url.toString());
    return route.abort('blockedbyclient');
  });
  if (context.routeWebSocket) await context.routeWebSocket('**/*', (socket) => {
    const url = new URL(socket.url());
    if (['127.0.0.1', 'localhost', '[::1]'].includes(url.hostname)) socket.connectToServer();
    else { report.blockedRequests.push(url.toString()); socket.close(); }
  });
  context.on('page', (page) => page.on('pageerror', (error) => report.browserErrors.push(error.message)));
  context.on('console', message => {
    if (message.type() === 'error' && /hydration|Minified React error/i.test(message.text())) report.browserErrors.push(message.text());
  });
  return context;
}
async function check(name, run) {
  try { await run(); report.checks.push({ name, passed: true }); console.log(`PASS ${name}`); }
  catch (error) { report.checks.push({ name, passed: false, error: error.message }); throw error; }
}
async function goto(page, pathname) {
  const response = await page.goto(`${baseUrl}${pathname}`, { waitUntil: 'networkidle', timeout: 60000 });
  assert.ok(response.ok(), `${pathname} HTTP ${response.status()}`);
  await page.locator('main').first().waitFor({ state: 'visible' });
  assert.ok((await page.locator('body').innerText()).trim().length > 50, `${pathname} blank page`);
  return response;
}
async function noOverflow(page, name) {
  const size = await page.evaluate(() => ({ width: document.documentElement.clientWidth, content: document.documentElement.scrollWidth }));
  assert.ok(size.content <= size.width + 1, `${name}: horizontal overflow ${JSON.stringify(size)}`);
}

async function publicScreens() {
  const paths = ['/', '/projects', '/projects/fixture-project-1', '/blog', '/blog/fixture-post-1', '/about', '/contact', '/settings'];
  for (const mobile of [false, true]) for (const theme of ['light', 'dark']) {
    const context = await createContext({ mobile, theme });
    const page = await context.newPage();
    for (const pathname of paths) await check(`${mobile ? 'mobile' : 'desktop'} ${theme} ${pathname}`, async () => {
      await goto(page, pathname);
      await page.waitForFunction((value) => document.documentElement.classList.contains('dark') === (value === 'dark'), theme);
      await noOverflow(page, pathname);
      if (pathname === '/') {
        const summary = page.locator('#selected-work article').first().getByText('로컬 격리 환경의 프로젝트 1 설명입니다.');
        const box = await summary.boundingBox();
        assert.ok(box && box.height > 1 && box.width > 1, '대표 프로젝트 설명이 화면에 보여야 합니다.');
      }
      await page.screenshot({ path: path.join(output, `${mobile ? 'mobile' : 'desktop'}-${theme}-${pathname.replace(/\//g, '_') || 'home'}.png`), fullPage: true });
    });
    await context.close();
  }
}
async function checkBlogDates() {
  for (const timezoneId of ['Asia/Seoul', 'UTC', 'America/Los_Angeles']) await check(`블로그 발행일과 서버 HTML 일치 · ${timezoneId}`, async () => {
    const context = await createContext({ timezoneId });
    const page = await context.newPage();
    const response = await goto(page, '/blog');
    const first = page.locator('article time').first();
    const html = await response.text();
    const serverTime = new JSDOM(html).window.document.querySelector('article time');
    assert.equal(serverTime.dateTime, '2026-11-14T15:50:16+09:00');
    assert.equal(serverTime.textContent, '2026년 11월 14일');
    assert.equal(await first.getAttribute('datetime'), serverTime.dateTime);
    assert.equal(await first.textContent(), serverTime.textContent);
    await context.close();
  });
}

async function checkEmptyResults(page, region, label, message) {
  const list = page.getByRole('region', { name: region, exact: true });
  const input = page.getByRole('searchbox', { name: label });
  await list.getByRole('article').first().waitFor();
  await input.fill('no-matching-fixture');
  await list.getByRole('heading', { name: message, exact: true }).waitFor();
  assert.equal(await list.getByRole('article').count(), 0);
  await list.getByRole('link', { name: '조건 초기화' }).click();
  await list.getByRole('article').first().waitFor();
  assert.equal(await input.inputValue(), '');
}

async function publicInteractions() {
  const context = await createContext();
  const page = await context.newPage();
  await check('project search, multiple filters, sorting and pagination', async () => {
    await goto(page, '/projects');
    await checkEmptyResults(page, '프로젝트 목록', '프로젝트 검색', '조건에 맞는 프로젝트가 없습니다.');
    const filters = page.locator('[aria-label="기술 스택 필터"] button').filter({ hasNotText: '전체' });
    assert.ok(await filters.count() >= 2);
    await filters.nth(0).click(); await filters.nth(1).click();
    const selectedFilters = page.locator('[aria-label="기술 스택 필터"] button[aria-pressed="true"]');
    await selectedFilters.nth(1).waitFor({ state: 'visible' });
    assert.equal(await selectedFilters.count(), 2);
    await page.locator('[data-all-projects]').click();
    await page.getByRole('combobox', { name: '프로젝트 정렬 방식 선택' }).selectOption('title');
    const pagination = page.getByRole('navigation', { name: '페이지 이동' });
    await pagination.getByRole('link', { name: '다음', exact: true }).click();
    await page.waitForFunction(() => document.activeElement?.id === 'project-list-results');
    await page.getByRole('status').filter({ hasText: '2페이지.' }).waitFor({ state: 'attached' });
    await pagination.getByRole('link', { name: '이전', exact: true }).click();
  });
  await check('blog search, multiple tags and sorting', async () => {
    await goto(page, '/blog');
    await checkEmptyResults(page, '블로그 목록', '글 검색', '조건에 맞는 글이 없습니다.');
    const tags = page.locator('[data-blog-tag]');
    assert.ok(await tags.count() >= 2);
    await tags.nth(0).click(); await tags.nth(1).click();
    assert.equal(await page.locator('[data-blog-tag][aria-pressed="true"]').count(), 2);
    await page.locator('[data-all-posts]').click();
    await page.getByRole('combobox', { name: '블로그 정렬 방식 선택' }).selectOption('view_count');
  });
  await check('contact pointer submits an invalid focused draft to native validation on the first click', async () => {
    await goto(page, '/contact');
    const email = page.locator('#email');
    await email.pressSequentially('invalid-email');
    const contactPosts = [];
    const collectPost = (request) => {
      if (request.url() === `${apiUrl}/public/contact` && request.method() === 'POST') contactPosts.push(request);
    };
    page.on('request', collectPost);
    try {
      await page.getByRole('button', { name: '메시지 전송', exact: true }).click();
      await page.waitForFunction(() => document.activeElement?.id === 'name');
      await page.locator('#name-error').waitFor();
      await page.locator('#email-error').waitFor();
      await page.locator('#message-error').waitFor();
      assert.equal(await email.getAttribute('aria-invalid'), 'true');
      assert.equal(await email.getAttribute('aria-describedby'), 'email-error');
      assert.equal(contactPosts.length, 0);
    } finally {
      page.off('request', collectPost);
    }
  });
  await check('contact submits only to local fixture', async () => {
    await goto(page, '/contact');
    await page.locator('#name').fill('[검증] 브라우저 방문자');
    await page.locator('#email').fill('browser@example.invalid');
    await page.locator('#subject').fill('[검증] 로컬 문의');
    await page.locator('#message').fill('브라우저 자동 검증으로 전송한 로컬 메시지입니다.');
    const response = page.waitForResponse((res) => res.url().startsWith(`${apiUrl}/public/contact`) && res.request().method() === 'POST');
    await page.getByRole('button', { name: '메시지 전송', exact: true }).click();
    assert.equal((await (await response).json()).success, true);
    await page.waitForFunction(() => document.querySelector('#message').value === '');
  });
  await check('contact rate limit shows retry guidance and preserves the draft', async () => {
    const pattern = `${apiUrl}/public/contact`;
    const message = '문의 요청이 너무 많습니다. 잠시 후 다시 시도해주세요.';
    const draft = '요청 제한 후 다시 전송할 로컬 문의입니다.';
    await context.route(pattern, (route) => route.request().method() === 'POST'
      ? route.fulfill({
        status: 429,
        contentType: 'application/json',
        headers: { 'Access-Control-Allow-Origin': new URL(baseUrl).origin },
        json: { success: false, message },
      })
      : route.fallback());
    try {
      await goto(page, '/contact');
      await page.locator('#name').fill('[검증] 브라우저 방문자');
      await page.locator('#email').fill('browser@example.invalid');
      await page.locator('#message').fill(draft);
      await page.getByRole('button', { name: '메시지 전송', exact: true }).click();
      await page.locator('form [role="alert"]').getByText(message, { exact: true }).waitFor();
      await page.getByRole('button', { name: '다시 전송', exact: true }).waitFor();
      assert.equal(await page.locator('#message').inputValue(), draft);
    } finally {
      await context.unroute(pattern);
    }
  });
  await check('theme toggle persists across navigation', async () => {
    await goto(page, '/');
    const before = await page.evaluate(() => document.documentElement.classList.contains('dark'));
    await page.getByRole('button', { name: /모드|테마/ }).filter({ visible: true }).first().click();
    await page.waitForFunction((previous) => document.documentElement.classList.contains('dark') !== previous, before);
    await goto(page, '/about');
    assert.notEqual(await page.evaluate(() => document.documentElement.classList.contains('dark')), before);
  });
  await check('public lists render without duplicate browser list requests', async () => {
    const requests = [];
    const collectList = request => {
      const url = new URL(request.url());
      if (url.origin === new URL(apiUrl).origin && ['/public/projects', '/public/posts'].includes(url.pathname)) requests.push(url.href);
    };
    page.on('request', collectList);
    try {
      for (const [path, label] of [['/projects', '프로젝트 목록'], ['/blog', '블로그 목록']]) {
        await goto(page, path);
        const list = page.getByRole('region', { name: label, exact: true });
        assert.equal(await list.getAttribute('aria-busy'), 'false');
        assert.equal(await list.getByRole('article').count(), 6);
      }
      assert.deepEqual(requests, []);
    } finally { page.off('request', collectList); }
  });
  await check('fresh contact status overrides cached public settings', async () => {
    const settingsPattern = `${apiUrl}/public/settings**`;
    const statusPattern = `${apiUrl}/public/contact/status**`;
    const respond = (data) => (route) => route.request().method() === 'GET'
      ? route.fulfill({ headers: { 'Access-Control-Allow-Origin': new URL(baseUrl).origin }, json: { success: true, data } })
      : route.fallback();
    await context.route(settingsPattern, respond({ enable_contact_form: true }));
    await context.route(statusPattern, respond({ enabled: false }));
    try {
      await goto(page, '/contact');
      await page.getByRole('heading', { name: '연락처 폼이 비활성화되었습니다' }).waitFor();
      assert.equal(await page.locator('form').count(), 0);
    } finally {
      await context.unroute(statusPattern);
      await context.unroute(settingsPattern);
    }
  });
  await context.close();
  const mobileContext = await createContext({ mobile: true });
  const mobilePage = await mobileContext.newPage();
  await check('mobile menu opens and navigates', async () => {
    await goto(mobilePage, '/');
    await mobilePage.locator('summary[aria-controls="mobile-navigation"]').click();
    const menu = mobilePage.getByRole('navigation', { name: '모바일 메뉴', exact: true });
    await menu.getByRole('link', { name: '소개', exact: true }).click();
    await mobilePage.waitForURL(`${baseUrl}/about`);
    await noOverflow(mobilePage, 'mobile menu');
  });
  await mobileContext.close();
  await check('no-JavaScript mobile pages show real lists, search, pagination and detail body', async () => {
    const readingContext = await createContext({ mobile: true, javaScriptEnabled: false });
    try {
      const reading = await readingContext.newPage();
      for (const [path, label, searchLabel, searchValue] of [
        ['/projects', '프로젝트 목록', '프로젝트 검색', '프로젝트 14'],
        ['/blog', '블로그 목록', '글 검색', '개발 기록 14'],
      ]) {
        await goto(reading, path);
        const list = reading.getByRole('region', { name: label, exact: true });
        assert.equal(await list.getByRole('article').count(), 6);
        if (path === '/projects') {
          const covers = list.locator('[data-project-image] img');
          assert.equal(await covers.first().getAttribute('fetchpriority'), 'high');
          assert.equal(await covers.nth(1).getAttribute('loading'), 'lazy');
        }
        const firstItem = await list.getByRole('heading', { level: 3 }).first().textContent();
        const pagination = reading.getByRole('navigation', { name: '페이지 이동' });
        await pagination.getByRole('link', { name: '2 페이지', exact: true }).click();
        await reading.waitForURL(url => url.searchParams.get('page') === '2');
        assert.notEqual(await list.getByRole('heading', { level: 3 }).first().textContent(), firstItem);
        await reading.getByRole('searchbox', { name: searchLabel }).fill(searchValue);
        await reading.getByRole('button', { name: '검색 및 정렬 적용' }).click();
        await reading.waitForURL(url => url.searchParams.get('q') === searchValue);
        assert.equal(await list.getByRole('article').count(), 1);
        await list.getByRole('heading', { level: 3 }).getByRole('link').click();
        await reading.getByRole('heading', { name: '로컬 검증 데이터', exact: true }).waitFor();
        await noOverflow(reading, `${path} without JavaScript`);
      }
    } finally { await readingContext.close(); }
  });
}
async function responsiveAdminScreens() {
  for (const options of [{ mobile: false, theme: 'dark' }, { mobile: true, theme: 'light' }, { mobile: true, theme: 'dark' }]) {
    const label = `admin ${options.mobile ? 'mobile' : 'desktop'} ${options.theme}`;
    const context = await createContext(options);
    const page = await context.newPage();
    await check(`${label} navigation, editors and logout`, async () => {
      await goto(page, '/admin-login');
      await page.locator('#username').fill(credentials.username);
      await page.locator('#password').fill(credentials.password);
      await page.locator('form button[type="submit"]').click();
      await page.waitForURL(`${baseUrl}/admin`);
      for (const pathname of ['/admin/projects', '/admin/settings', '/admin/blog/new', '/admin/projects/new']) {
        await goto(page, pathname);
        if (pathname.endsWith('/new')) await page.locator('.bn-editor').first().waitFor({ state: 'visible' });
        await noOverflow(page, `${label} ${pathname}`);
        await page.screenshot({ path: path.join(output, `${label.replace(/ /g, '-')}-${pathname.replace(/\//g, '_')}.png`), fullPage: true });
      }
      if (options.mobile) {
        await goto(page, '/admin/contacts');
        await page.locator('button[aria-controls="contact-message-detail"]').first().click();
        const deleteMessage = page.locator('#contact-message-detail').getByRole('button', { name: '삭제', exact: true });
        await deleteMessage.waitFor({ state: 'visible' });
        for (const width of [390, 320]) {
          await page.setViewportSize({ width, height: 844 });
          await noOverflow(page, `${label} selected contact at ${width}px`);
          const rect = await deleteMessage.boundingBox();
          assert.ok(rect && rect.x >= 0 && rect.x + rect.width <= width + 1, `${label} contact delete is outside ${width}px: ${JSON.stringify(rect)}`);
        }
        await deleteMessage.click();
        await page.getByRole('dialog').getByRole('button', { name: '취소', exact: true }).click();
        await page.setViewportSize({ width: 390, height: 844 });
        const toggle = page.getByRole('button', { name: '관리자 메뉴 열기', exact: true });
        await toggle.click();
        await page.getByRole('navigation', { name: '관리자 메뉴', exact: true }).getByRole('link', { name: '대시보드', exact: true }).click();
        await page.waitForURL(`${baseUrl}/admin`);
        assert.equal(await toggle.getAttribute('aria-expanded'), 'false');
      }
      await page.getByRole('button', { name: '로그아웃', exact: true }).click();
      await page.waitForURL(`${baseUrl}/admin-login`);
    });
    await context.close();
  }
}

async function adminInteractions() {
  const context = await createContext();
  const page = await context.newPage();
  await check('admin authentication uses explicit fixture credentials', async () => {
    await goto(page, '/admin-login');
    await page.locator('#username').fill(credentials.username);
    await page.locator('#password').fill(credentials.password);
    await page.locator('form button[type="submit"]').click();
    await page.waitForURL(`${baseUrl}/admin`, { timeout: 30000 });
  });
  for (const pathname of ['/admin', '/admin/projects', '/admin/blog', '/admin/tags', '/admin/skills', '/admin/personal-info', '/admin/experiences', '/admin/interests', '/admin/contacts', '/admin/comments', '/admin/users', '/admin/logs', '/admin/settings']) await check(`admin read ${pathname}`, async () => {
    await goto(page, pathname);
    assert.equal(new URL(page.url()).pathname, pathname);
    await noOverflow(page, pathname);
    await page.screenshot({ path: path.join(output, `${pathname.replace(/\//g, '_')}.png`), fullPage: true });
  });
  await check('설정에서 비공개 연락처를 저장한 뒤 공개 여부만 바꿔 적용한다', async () => {
    await goto(page, '/admin/settings');
    const save = async () => {
      const pending = page.waitForResponse(r => r.url() === `${apiUrl}/admin/settings` && r.request().method() === 'PUT');
      await page.getByRole('button', { name: '설정 저장', exact: true }).click();
      assert.equal((await pending).status(), 200);
      await page.getByText('변경된 설정이 없습니다.', { exact: true }).waitFor();
    };
    await page.locator('#settings-tab-security').click();
    await page.getByRole('button', { name: '인증 앱 등록하기' }).waitFor();
    assert.equal(await page.locator('#visibility-allowed_file_types').count(), 0);
    await page.locator('#settings-tab-contact').click();
    const visible = page.locator('#visibility-contact_phone');
    assert.equal(await visible.isChecked(), false);
    await page.locator('#setting-contact_phone').fill('02-0000-0000');
    await save();
    const read = async () => (await (await context.request.get(apiUrl + '/public/settings')).json()).data;
    assert.equal((await read()).contact_phone, undefined);
    await visible.check();
    await save();
    assert.equal((await read()).contact_phone, '02-0000-0000');
    await visible.uncheck();
    await save();
    assert.equal((await read()).contact_phone, undefined);
  });
  await check('개인정보 저장 직후 홈과 소개에 새 직책을 표시하고 푸터 문구를 분리한다', async () => {
    await goto(page, '/admin/personal-info');
    const title = page.locator('#personal-title');
    const bio = page.locator('#personal-bio');
    const original = [await title.inputValue(), await bio.inputValue()];
    const save = async (role, intro) => {
      await title.fill(role);
      await bio.fill(intro);
      const saved = page.waitForResponse(r => r.url() === `${apiUrl}/admin/personal-info` && r.request().method() === 'PUT');
      await page.locator('form button[type=submit]').click();
      assert.equal((await (await saved).json()).success, true);
      await page.getByText('개인정보를 저장했습니다.', { exact: true }).first().waitFor();
    };
    await save('풀스택 개발자', '관리자에서 수정한 소개입니다.');
    for (const pathname of ['/', '/about']) {
      await goto(page, pathname);
      const main = await page.locator('main').textContent();
      assert.match(main, /풀스택 개발자/);
      assert.match(main, /관리자에서 수정한 소개입니다\./);
      assert.doesNotMatch(main, /이전 설정의 직책|푸터에만 쓰는 로컬 소개/);
      assert.match(await page.locator('footer').textContent(), /푸터에만 쓰는 로컬 소개/);
    }
    await goto(page, '/admin/personal-info');
    await save(...original);
  });
  await check('관리자가 선택한 대표 PR과 전체 PR 링크를 홈에 표시한다', async () => {
    await goto(page, '/admin/contributions');
    await page.getByRole('button', { name: '홈 표시 설정' }).click();
    const dialog = page.getByRole('dialog');
    const url = dialog.locator('input[name="pulls_url"]');
    const link = 'https://github.com/example/project/pulls?q=is%3Apr+author%3Afixture';
    await url.fill(link);
    await dialog.locator('input[name="project_name"]').fill('테스트');
    await dialog.getByRole('combobox', { name: '대표 PR 1순위' }).selectOption('1');
    await dialog.getByRole('button', { name: '설정 저장' }).click();
    await url.waitFor({ state: 'hidden' });
    await goto(page, '/');
    assert.equal(await page.locator('#open-source li').count(), 1);
    assert.equal(await page.locator('#open-source .work-heading a').getAttribute('href'), link);
  });
  await check('admin tag create, cancel, edit and delete', async () => {
    await goto(page, '/admin/tags');
    await page.getByRole('button', { name: '새 태그', exact: true }).first().click();
    await page.locator('#tag-name').fill('브라우저 취소 검증');
    await page.getByRole('dialog').getByRole('button', { name: '취소', exact: true }).click();
    assert.equal(await page.getByRole('heading', { name: '브라우저 취소 검증', exact: true }).count(), 0);
    await page.getByRole('button', { name: '새 태그', exact: true }).first().click();
    await page.locator('#tag-name').fill('브라우저 생성 검증');
    await page.getByRole('dialog').getByRole('button', { name: '생성', exact: true }).click();
    await page.getByRole('heading', { name: '브라우저 생성 검증', exact: true }).waitFor();
    await page.getByRole('button', { name: '브라우저 생성 검증 편집', exact: true }).click();
    await page.locator('#tag-name').fill('브라우저 수정 검증');
    await page.getByRole('dialog').getByRole('button', { name: '수정', exact: true }).click();
    await page.getByRole('heading', { name: '브라우저 수정 검증', exact: true }).waitFor();
    await page.getByRole('button', { name: '브라우저 수정 검증 삭제', exact: true }).click();
    await page.getByRole('dialog').getByRole('button', { name: '삭제', exact: true }).click();
    await page.getByRole('heading', { name: '브라우저 수정 검증', exact: true }).waitFor({ state: 'detached' });
  });
  await context.close();
}

(async () => {
  try {
    browser = await chromium.launch({ channel: process.env.ISOLATED_BROWSER_CHANNEL, headless: true, args: ['--disable-background-networking', '--disable-component-update', '--disable-sync', '--disable-quic', '--no-first-run', '--proxy-server=http://127.0.0.1:9', '--proxy-bypass-list=127.0.0.1;localhost;[::1]'] });
    if (!process.argv.includes('--interactions-only')) await publicScreens();
    await checkBlogDates();
    await publicInteractions();
    await adminInteractions();
    await responsiveAdminScreens();
    assert.deepEqual(report.blockedRequests, [], 'Unexpected external browser request attempted');
    assert.deepEqual(report.browserErrors, [], 'Unhandled browser errors');
    report.passed = true;
  } catch (error) {
    report.passed = false; report.error = error.stack; console.error(error); process.exitCode = 1;
  } finally {
    report.finishedAt = new Date().toISOString();
    fs.writeFileSync(path.join(output, 'report.json'), JSON.stringify(report, null, 2));
    await browser?.close();
    console.log(`Report: ${path.join(output, 'report.json')}`);
  }
})();
