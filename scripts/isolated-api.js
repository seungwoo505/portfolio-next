// All content and credentials in this file are synthetic local verification data.
const http = require('node:http');
const { isLoopback } = require('./isolated-network');
const timestamp = '2026-10-27T00:00:00.000Z';
const credentials = { username: 'fixture-admin', password: 'fixture-only-password' };
const token = 'isolated-fixture-token';
const refreshToken = 'isolated-fixture-refresh-token';
const cover = process.env.ISOLATED_RASTER_IMAGES === '1' ? `http://127.0.0.1:${Number(process.env.ISOLATED_API_PORT) || 4319}/__fixture/images/cover.jpg` : 'data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="720"><rect width="1200" height="720" fill="#f4f4f5"/><rect x="120" y="120" width="960" height="480" rx="24" fill="#0f766e"/><text x="600" y="375" text-anchor="middle" fill="white" font-size="48">LOCAL FIXTURE / TEST DATA</text></svg>');

function createFixtureRouter() {
  let sequence = 100;
  const faults = new Map();
  const detailRequests = new Map();
  const viewExpirations = new Map();
  const dates = { created_at: timestamp, updated_at: timestamp };
  const tags = [
    { id: 'tag-1', name: 'TypeScript', slug: 'typescript', type: 'project', color: '#0f766e', usage_count: 8, ...dates },
    { id: 'tag-2', name: '로컬 검증', slug: 'local-test', type: 'general', color: '#52525b', usage_count: 6, ...dates },
    { id: 'tag-3', name: 'API 설계', slug: 'api-design', type: 'project', color: '#0f766e', usage_count: 6, ...dates },
    { id: 'tag-4', name: '접근성', slug: 'accessibility', type: 'general', color: '#52525b', usage_count: 6, ...dates },
    { id: 'tag-5', name: '문제 해결', slug: 'problem-solving', type: 'blog', color: '#0f766e', usage_count: 6, ...dates },
    { id: 'tag-6', name: '개발 기록', slug: 'development-notes', type: 'blog', color: '#52525b', usage_count: 6, ...dates },
  ];
  const profile = { id: 'fixture-profile', full_name: '[검증 데이터] 개발자', name: '[검증 데이터] 개발자', title: '로컬 화면 검증용 프로필', bio: '실제 경력과 무관한 명시적 로컬 검증 데이터입니다.', about: '이 소개는 레이아웃과 긴 한글 본문을 확인하는 테스트 데이터입니다.', email: 'fixture@example.invalid', location: '[검증] 서울', ...dates };
  const skills = [{ id: 'skill-1', name: 'TypeScript', proficiency_level: 80, category_id: 'category-1', category_name: '개발', display_order: 1, is_featured: true }];
  const categories = [{ id: 'category-1', name: '개발', display_order: 1, ...dates }];
  const settings = { site_title: '[검증 데이터] 포트폴리오', site_description: '실제 성과가 아닌 로컬 격리 검증 데이터', contact_email: 'fixture@example.invalid', contact_description: '이 폼은 로컬 메모리에만 저장됩니다.', enable_contact_form: true, contact_form_success_message: '로컬 검증 메시지가 저장되었습니다.', enable_search: true };
  const revisions = new Map(Object.keys(settings).map(key => [key, 'initial']));
  const socialLinks = [];
  const visibleLinks = () => socialLinks.filter(item => item.is_active).sort((a, b) => a.display_order - b.display_order);
  const privateKeys = new Set(['mail_settings', 'ai_settings', 'upload_max_mib', 'maintenance_mode', 'session_timeout', 'max_login_attempts', 'allowed_file_types']);
  const isContactFormEnabled = () => (settings.enable_contact_form ?? settings.contact_enabled) !== false;
  settings.personal_title = '이전 설정의 직책';
  settings.personal_bio = '푸터에만 쓰는 로컬 소개';
  const shortContent = '<h2>로컬 검증 데이터</h2><p>실제 프로젝트나 경력의 주장이 아닌 화면 검증 전용 본문입니다. 검색, 필터, 상세 및 관리자 저장을 확인합니다.</p><ul><li>외부 네트워크 요청 없음</li><li>메모리 안에서만 저장</li></ul>';
  const readingBenchmark = process.env.ISOLATED_CONTENT_BENCHMARK === '1';
  const content = shortContent + (readingBenchmark ? Array.from({ length: 8 }, (_, index) => `<${index % 2 ? 'h3' : 'h2'}>${index === 5 ? '검증 과정' : index === 3 ? '검증 과정' : `검증 항목 ${index + 1}`}</${index % 2 ? 'h3' : 'h2'}><p>${'실제 성과와 무관한 로컬 합성 본문입니다. 화면의 읽기 흐름과 목차 이동, 기존 저장 내용을 그대로 보존하는지 확인합니다. '.repeat(9)}</p>`).join('') : '');
  const richFixture = process.env.ISOLATED_RASTER_IMAGES === '1' ? `<section data-rich-fixture><h3>호환 본문</h3><p style="text-align:center">가운데 정렬 본문 <strong>굵게</strong> <em>기울임</em> <u>밑줄</u> <s>취소선</s></p><p><span style="color:rgb(180,40,50);background-color:rgb(245,230,170)">색상 유지</span> <a href="#compatibility">내부 링크</a></p><blockquote>인용문과 줄 간격</blockquote><ul><li>중첩 목록<ul><li>안쪽 항목</li></ul></li></ul><ol start="3"><li>시작 번호</li><li>다음 번호</li></ol><p data-text-alignment="right">속성 정렬 본문</p><pre><code>const local = true;</code></pre><figure><img src="${cover}" width="360" height="203" loading="lazy" alt="호환 본문 이미지" /><figcaption>로컬 합성 이미지</figcaption></figure><table><thead><tr><th data-text-alignment="center">가운데 헤더</th><th>헤더</th></tr></thead><tbody><tr><td data-text-alignment="right">오른쪽 셀</td><td><p>중첩 문단</p></td></tr><tr><td colspan="2" data-text-color="red">병합 셀</td></tr></tbody></table></section>` : '';
  const projects = Array.from({ length: 14 }, (_, index) => ({ id: `project-${index + 1}`, slug: `fixture-project-${index + 1}`, title: `[검증 데이터] 프로젝트 ${index + 1}`, description: `로컬 격리 환경의 프로젝트 ${index + 1} 설명입니다.`, content, content_html: content + richFixture, content_text: '로컬 검증 프로젝트 본문', featured_image: cover, image_url: cover, status: 'completed', featured: index < 3, is_published: true, is_ongoing: false, view_count: 12 + index, display_order: index, start_date: '2026-01-01', end_date: '2026-02-01', technologies: 'TypeScript', tags: index % 2 ? [tags[0]] : tags, skills, ...dates }));
  const posts = Array.from({ length: 14 }, (_, index) => ({ id: `post-${index + 1}`, slug: `fixture-post-${index + 1}`, title: `[검증 데이터] 개발 기록 ${index + 1}`, excerpt: '로컬 검증을 위한 글 목록과 본문입니다.', content, content_html: content + richFixture, content_text: '로컬 검증 개발 기록 본문', is_published: true, featured: index < 3, view_count: index + 5, reading_time: 3, published_at: timestamp, tags: index % 2 ? [tags[0]] : tags, ...dates }));
  // 이전 API의 시간대 없는 발행 시각으로 서울 자정 경계를 확인한다.
  posts[0].published_at = '2026-11-14 15:50:16';
  if (readingBenchmark) {
    for (const post of posts) post.content_json = { blocks: Array.from({ length: 45 }, (_, index) => ({ id: `local-block-${index}`, text: '홈 카드에서 사용하지 않는 로컬 합성 편집 데이터입니다. '.repeat(12) })) };
  }
  let showcase = null;
  const collections = {
    tags, projects, 'blog/posts': posts, 'social-links': socialLinks, skills, 'skills/categories': categories,
    contacts: [{ id: 'contact-1', name: '[검증] 방문자', email: 'fixture@example.invalid', subject: '[검증] 문의', message: '명시적인 로컬 검증 메시지', status: 'unread', ...dates }],
    experiences: [{ id: 'experience-1', title: '[검증 데이터] 경험', company: '[검증] 가상 기관', company_or_institution: '[검증] 가상 기관', type: 'work', description: '실제 경력과 무관한 화면 검증 데이터', start_date: '2026-01-01', end_date: '2026-02-01', achievements: [], ...dates }],
    contributions: [{ id: 1, repository: 'example/project', title: '[검증 데이터] 문서 예제 수정', description: '로컬 화면 확인용 기여 항목입니다.', pr_url: 'https://example.invalid/project/pull/1', status: 'merged' }],
    interests: [{ id: 'interest-1', title: '[검증 데이터] 기술 탐구', description: '로컬 검증 관심사', category: 'technical', display_order: 1, ...dates }],
    users: [{ id: 'user-1', username: credentials.username, email: 'fixture@example.invalid', role: 'super_admin', status: 'active', is_active: 1, ...dates }], logs: [],
  };
  const success = (data, extra = {}) => ({ status: 200, body: { success: true, data: structuredClone(data), ...extra } });
  const failure = (status, message) => ({ status, body: { success: false, message } });
  function list(items, params) {
    let found = [...items];
    const search = params.get('search')?.toLowerCase();
    if (search) found = found.filter((item) => `${item.title || item.name} ${item.description || item.excerpt || ''}`.toLowerCase().includes(search));
    if (params.get('featured') === 'true') found = found.filter((item) => item.featured);
    if (params.get('featured') === 'false') found = found.filter((item) => !item.featured);
    if (params.get('status') === 'published') found = found.filter((item) => item.is_published);
    if (params.get('status') === 'draft') found = found.filter((item) => !item.is_published);
    for (const field of ['tags', 'skills']) {
      const selected = params.get(field)?.split(',');
      if (selected) found = found.filter((item) => selected.every((value) => (item[field] || []).some((entry) => [entry.id, entry.slug, entry.name].includes(value))));
    }
    if (params.has('category')) found = found.filter((item) => item.category === params.get('category'));
    if (params.has('type')) found = found.filter((item) => item.type === params.get('type'));
    const sort = params.get('sort');
    if (sort) found.sort((a, b) => String(a[sort]).localeCompare(String(b[sort]), 'ko', { numeric: true }) * (params.get('order') === 'asc' ? 1 : -1));
    const limit = Math.max(1, Math.min(100, Number(params.get('limit')) || 50));
    const page = Math.max(1, Number(params.get('page')) || 1);
    return success(found.slice((page - 1) * limit, page * limit), { pagination: { page, limit, total: found.length, totalPages: Math.max(1, Math.ceil(found.length / limit)) } });
  }
  return async ({ method = 'GET', path, body = {}, authorization, userAgent = '' }) => {
    const url = new URL(path, 'http://127.0.0.1');
    const pathname = decodeURIComponent(url.pathname).replace(/\/$/, '');
    if (pathname === '/health') return { status: 200, body: { status: 'healthy', fixture: true, timestamp, uptime: '1s' } };
    // Fault controls belong only to this synthetic, loopback-bound verification API.
    if (pathname === '/__fixture/faults') {
      if (authorization !== `Bearer ${token}`) return failure(401, '로컬 검증 토큰이 필요합니다.');
      if (method === 'GET') return success({ pending: [...faults].map(([path, fault]) => ({ path, ...fault })), requests: Object.fromEntries(detailRequests) });
      if (method === 'DELETE') { faults.clear(); return success({ cleared: true }); }
      if (method !== 'POST') return failure(405, '허용되지 않는 검증 작업');
      if (body.path === '/public/contact/status' && [200, 503].includes(body.status)) {
        faults.set(body.path, { status: body.status, remaining: 1 });
        return success({ path: body.path });
      }
      const remaining = body.remaining ?? 1;
      if (typeof body.path !== 'string' || !/^\/public\/(projects|posts)\/[^/?#]+$/.test(body.path) || ![200, 503].includes(body.status) || !Number.isInteger(remaining) || remaining < 1 || remaining > 10) return failure(400, '상세 경로와 명시적 검증 오류만 허용합니다.');
      faults.set(body.path, { status: body.status, remaining });
      return success({ path: body.path, status: body.status, remaining });
    }
    if (method === 'GET' && /^\/public\/(projects|posts)\/[^/]+$/.test(pathname)) {
      detailRequests.set(pathname, (detailRequests.get(pathname) || 0) + 1);
      const fault = faults.get(pathname);
      if (fault) {
        fault.remaining -= 1;
        if (!fault.remaining) faults.delete(pathname);
        return failure(fault.status, '[검증] 일시적인 로컬 상세 응답 오류입니다.');
      }
    }
    if (pathname === '/admin/login' && method === 'POST') {
      return body.username === credentials.username && body.password === credentials.password
        ? success({ user: collections.users[0], token, refreshToken, permissions: ['*', 'users.manage', 'settings.manage'] })
        : failure(401, '로컬 검증 계정이 일치하지 않습니다.');
    }
    if (pathname === '/admin/refresh' && method === 'POST') return body.refreshToken === refreshToken ? success({ token, refreshToken }) : failure(401, '검증 refresh token 오류');
    if (pathname.startsWith('/admin/') && authorization !== `Bearer ${token}`) return failure(401, '로컬 검증 로그인이 필요합니다.');
    if (pathname === '/public/visits' && method === 'POST') return { status: 204 };
    if (['/admin/analytics', '/admin/analytics/ips', '/admin/analytics/ips/pages'].includes(pathname) && method === 'GET') {
      const dataset = url.searchParams.get('dataset') || 'live';
      const lastSeen = '2026-10-19T05:02:03Z';
      const path = '/blog/' + posts[0].slug;
      if (pathname.endsWith('/ips/pages')) {
        const order = url.searchParams.get('order') || 'pages';
        const record = { path, title: posts[0].title, available: true, at: lastSeen };
        const valid = dataset === 'legacy' && url.searchParams.get('recordId') === '17';
        const rows = order === 'timeline'
          ? [{ ...record, at: '2026-10-19T05:00:00Z', position: 1 }, { ...record, position: 2 }]
          : [{ ...record, count: 2 }];
        return success({ dataset, order, page: 1, hasNext: false, rows: valid ? rows : [] });
      }
      if (pathname.endsWith('/ips')) return success({ dataset, page: 1, hasNext: false, rows: dataset === 'legacy'
        ? [{ recordId: 17, ip: '192.0.2.17', country: 'KR', requests: 2, lastSeen }] : [] });
      const window = { start: '2026-10-11T09:00:00+09:00', end: '2026-10-20T18:00:00+09:00' };
      const previous = { requests: 2, uniqueIps: 1 };
      if (dataset === 'legacy') return success({
        dataset, window, from: '2026-10-11', to: '2026-10-20', country: '',
        selected: previous, daily: [{ ...previous, key: '2026-10-19' }],
        countries: [{ ...previous, key: 'KR' }], pages: [{ ...previous, key: path }],
      });
      const empty = { views: 0, visitors: 0 };
      const today = timestamp.slice(0, 10);
      return success({
        dataset, window, today, from: '2026-10-21', to: today, country: '', todayStats: empty, total: empty, selected: empty,
        daily: [], countries: [], pages: [], devices: [], sources: [],
      });
    }
    if (pathname === '/admin/me') return success({ user: collections.users[0], permissions: ['*', 'users.manage', 'settings.manage'] });
    if (pathname === '/admin/logout') return success({ message: '로컬 로그아웃' });
    if (pathname === '/admin/password') return success({ message: '로컬 비밀번호 검증 완료' });
    if (pathname === '/admin/upload/policy') return success({
      maxBytes: (settings.upload_max_mib ?? 20) * 1024 * 1024, formats: settings.allowed_file_types ?? ['jpeg', 'png', 'gif', 'webp'],
    });
    if (pathname === '/admin/upload/image') return success({ url: cover });
    if (pathname === '/admin/dashboard') return success({ blog: { total: posts.length, published: posts.length, drafts: 0 }, projects: { total: projects.length, featured: 3 }, contacts: { total: collections.contacts.length, unread: collections.contacts.filter((item) => item.status === 'unread').length }, activities: { total_activities: '24', today: '2' } });
    if (pathname === '/public/profile') return success({ ...profile, social_links: visibleLinks() });
    if (pathname === '/admin/ai/options') return success({ summaryLength: settings.ai_settings?.summaryLength ?? 160, providerConfigured: false });
    if (pathname === '/admin/personal-info') {
      if (method === 'PUT') Object.assign(profile, body);
      return success(profile);
    }
    if (pathname === '/admin/two-factor' && method === 'GET') return success({ enabled: false, remainingCodes: 0 });
    if (pathname === '/admin/comments' && method === 'GET') return success([], { next: null });
    if (pathname === '/public/settings') return success(Object.fromEntries(Object.entries(settings).filter(([key]) => !privateKeys.has(key))));
    if (pathname === '/admin/settings') {
      if (method === 'PUT') {
        const entries = Object.entries(body.settings || {});
        if (entries.some(([key, entry]) => Object.hasOwn(entry, 'revision') && entry.revision !== (revisions.get(key) ?? null))) {
          return failure(409, '다른 화면에서 먼저 설정을 변경했습니다.');
        }
        for (const [key, entry] of entries) {
          revisions.set(key, String(++sequence));
          settings[key] = entry.value;
          if (entry.is_public === false) privateKeys.add(key);
          if (entry.is_public === true && !['mail_settings', 'ai_settings', 'upload_max_mib'].includes(key)) privateKeys.delete(key);
        }
        return success({ revisions: Object.fromEntries(entries.map(([key]) => [key, revisions.get(key)])) });
      }
      const defaults = {
        providerConfigured: false,
        keywordCeiling: 20, uploadCeiling: 50, upload_max_mib: 20,
        mail_settings: {
          enabled: false, visitorEnabled: true, ownerEnabled: true, sender: '', noSubject: '(제목 없음)', senderName: '로컬 검증', owner: '',
          visitorSubject: '문의 접수', visitorBody: '{{name}} 님의 문의입니다.\\n{{message}}',
          ownerSubject: '{{subject}}', ownerBody: '{{message}}',
        },
        ai_settings: {
          summaryPrompt: '검증할 글의 핵심을 간결하게 정리하세요.', keywordPrompt: '글에서 주요 기술과 개념을 찾으세요.',
          summaryLength: 160, keywordCount: 10, priorityKeywords: ['개발'], techTerms: ['TypeScript'], fallbackKeywords: ['기술'], model: '',
        },
      };
      return success(Object.fromEntries(Object.entries(settings).map(([key, value]) => [key, {
        value, revision: revisions.get(key) ?? null, type: typeof value === 'object' ? 'json' : typeof value, is_public: !privateKeys.has(key), description: '', updated_at: timestamp,
      }])), url.searchParams.get('defaults') === '1' ? { defaults } : {});
    }
    if (pathname === '/public/skills') return success({ skills, categories, skillsByCategory: categories.map((category) => ({ ...category, skills })) });
    if (pathname === '/public/skills/featured') return success(skills.filter((skill) => skill.is_featured));
    if (pathname === '/public/social-links') return success(visibleLinks());
    if (pathname === '/public/contact/status' && method === 'GET') {
      const fault = faults.get(pathname);
      faults.delete(pathname);
      if (fault?.status === 503) return failure(503, '접수 상태 확인 실패');
      return success({ enabled: !fault && isContactFormEnabled() });
    }
    if (pathname === '/public/contact' && method === 'POST') {
      if (!isContactFormEnabled()) return {
        status: 403,
        body: { success: false, message: '현재 문의 접수가 비활성화되었습니다.', code: 'CONTACT_FORM_DISABLED' },
      };
      const item = { ...body, id: `contact-${++sequence}`, status: 'unread', ...dates };
      collections.contacts.push(item);
      return success({ id: item.id }, { message: '로컬 검증 메시지가 저장되었습니다.' });
    }
    let resource = pathname.replace(/^\/(public|admin)\//, '');
    const isPublic = pathname.startsWith('/public/');
    if (isPublic && resource.startsWith('posts')) resource = resource.replace(/^posts/, 'blog/posts');
    resource = resource.replace(/^experiences\/timeline$/, 'experiences');
    const key = Object.keys(collections).sort((a, b) => b.length - a.length).find((name) => resource === name || resource.startsWith(`${name}/`));
    if (!key) return failure(404, `정의되지 않은 로컬 fixture 경로: ${pathname}`);
    const items = collections[key];
    // 편집 폼은 이름을 보내고 조회 화면은 태그 메타데이터를 사용한다.
    const storedBody = ['blog/posts', 'projects'].includes(key) && body && Array.isArray(body.tags)
      ? { ...body, tags: body.tags.map(tag => typeof tag === 'string' ? tags.find(item => item.name === tag || item.id === tag) || tag : tag) }
      : body;
    const remainder = resource.slice(key.length).replace(/^\/slug\//, '/').replace(/^\//, '');
    if (!isPublic && method === 'GET' && key === 'logs' && remainder === 'stats') {
      return success({ total: items.length, today: 0, uniqueUsers: 0, uniqueResources: 0, users: [], actions: [], resources: [] });
    }
    if (!isPublic && method === 'GET' && key === 'contacts' && !remainder) {
      const status = url.searchParams.get('status');
      const search = url.searchParams.get('search')?.toLowerCase();
      return list(items.filter(item => (!status || status === 'all' || status === item.status) &&
        (!search || [item.name, item.email, item.subject, item.message].some(value => value?.toLowerCase().includes(search)))), url.searchParams);
    }
    if (key === 'contributions') {
      if (!isPublic && method === 'PUT' && remainder === 'showcase') {
        const ids = body.featured_ids;
        if (!Array.isArray(ids) || ids.length > (body.limit ?? 3) || (body.limit ?? 3) > 20 || (body.limit ?? 3) < 1 || new Set(ids).size !== ids.length) return failure(400, '대표 PR 선택 오류');
        if (ids.some(id => !items.some(item => item.id === id))) return failure(409, '등록되지 않은 기여입니다.');
        showcase = structuredClone(body);
        return success(showcase);
      }
      if (!remainder && method === 'GET') {
        const selected = showcase ? showcase.featured_ids.map(id => items.find(item => item.id === id)).filter(Boolean) : items.slice(0, 3);
        if (!isPublic) return success(items, {
          showcase: showcase && { ...showcase, featured_ids: selected.map(item => item.id) },
        });
        return success(selected, {
          showcase: { ...(showcase?.limit && { limit: showcase.limit }), pulls_url: showcase?.pulls_url ?? '', project_name: showcase?.project_name ?? '' },
        });
      }
    }
    if (!remainder) {
      if (key === 'social-links' && method === 'GET') return success(items);
      if (method === 'GET') return list(items, url.searchParams);
      if (!isPublic && method === 'POST') {
        const item = { ...dates, ...storedBody, id: ['contributions', 'social-links'].includes(key) ? ++sequence : `fixture-${++sequence}` };
        if (key === 'contributions') items.unshift(item);
        else items.push(item);
        if (key === 'social-links') return { ...success(item), status: 201 };
        return success(item);
      }
    }
    const [id, action] = remainder.split('/');
    const index = items.findIndex((item) => String(item.id) === id || item.slug === id);
    if (index === -1) return failure(404, '로컬 검증 데이터를 찾을 수 없습니다.');
    if (isPublic && action === 'view' && method === 'POST' && ['blog/posts', 'projects'].includes(key)) {
      const item = items[index];
      if (!item.is_published) return failure(404, '로컬 검증 데이터를 찾을 수 없습니다.');
      const viewKey = JSON.stringify([key, item.id, userAgent]);
      const now = Date.now();
      if (viewExpirations.get(viewKey) > now) {
        return success({ counted: false, view_count: item.view_count ?? 0 }, { message: '조회수가 변경되지 않았습니다.' });
      }
      viewExpirations.set(viewKey, now + 300_000);
      item.view_count = (item.view_count ?? 0) + 1;
      return success({ counted: true, view_count: item.view_count }, { message: '조회수가 증가되었습니다.' });
    }
    if (isPublic && method !== 'GET') return failure(405, '허용되지 않는 fixture 작업');
    if (method === 'DELETE') { items.splice(index, 1); return success({ message: '로컬 삭제 완료' }); }
    if (method === 'PUT' || method === 'PATCH') Object.assign(items[index], storedBody, action === 'read' ? { status: 'read' } : {});
    return success(items[index]);
  };
}

function startFixtureApi({ port = 4319 } = {}) {
  const route = createFixtureRouter();
  const server = http.createServer(async (req, res) => {
    const origin = req.headers.origin;
    if (origin && !isLoopback(new URL(origin).hostname)) { res.writeHead(403).end(); return; }
    res.setHeader('Access-Control-Allow-Origin', origin || 'http://127.0.0.1:4318');
    res.setHeader('Access-Control-Allow-Methods', 'GET,HEAD,POST,PUT,PATCH,DELETE,OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type,Authorization,Cache-Control,Pragma,Expires,Last-Modified,X-Refresh-Token');
    res.setHeader('Cache-Control', 'no-store');
    if (req.method === 'OPTIONS') { res.writeHead(204).end(); return; }
    if (process.env.ISOLATED_RASTER_IMAGES === '1' && req.method === 'GET' && req.url === '/__fixture/images/cover.jpg') {
      const fs = require('node:fs');
      const path = require('node:path');
      const asset = path.resolve(__dirname, '../.verification/performance/fixtures/cover.jpg');
      if (!fs.existsSync(asset)) { res.writeHead(404).end('Prepare the synthetic performance fixture first.'); return; }
      const data = fs.readFileSync(asset);
      res.writeHead(200, { 'Content-Type': 'image/jpeg', 'Content-Length': data.length });
      res.end(data);
      return;
    }
    try {
      const chunks = [];
      let size = 0;
      for await (const chunk of req) {
        size += chunk.length;
        if (size > 8 * 1024 * 1024) { res.writeHead(413).end(); return; }
        chunks.push(chunk);
      }
      const raw = Buffer.concat(chunks).toString();
      const body = req.headers['content-type']?.includes('application/json') && raw ? JSON.parse(raw) : {};
      const result = await route({ method: req.method, path: req.url, body, authorization: req.headers.authorization, userAgent: req.headers['user-agent'] });
      res.writeHead(result.status, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify(result.body));
    } catch (error) {
      res.writeHead(400, { 'Content-Type': 'application/json' }).end(JSON.stringify({ success: false, message: error.message }));
    }
  });
  server.listen(port, '127.0.0.1');
  return server;
}
if (require.main === module) {
  const server = startFixtureApi({ port: Number(process.env.ISOLATED_API_PORT) || 4319 });
  server.on('listening', () => console.log(`Local fixture API: http://127.0.0.1:${server.address().port} (test data only)`));
  for (const signal of ['SIGINT', 'SIGTERM']) process.on(signal, () => server.close(() => process.exit(0)));
}
module.exports = { createFixtureRouter, startFixtureApi, credentials };
