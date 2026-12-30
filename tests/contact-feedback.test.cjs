const assert = require('node:assert/strict');
const test = require('node:test');
const path = require('node:path');
const { ApiClient } = require('@/lib/api-client');
const { createHarness, loadWithMocks, nodes, textContent } = require('./helpers/react-harness.cjs');

function deferred() {
  let resolve, reject;
  const promise = new Promise((yes, no) => { resolve = yes; reject = no; });
  return { promise, resolve, reject };
}
async function setup(t, {
  settings = {},
  initialStatus,
  status = async () => ({ success: true, data: { enabled: true } }),
  sendMessage,
} = {}) {
  const harness = createHarness();
  const pending = deferred();
  const sent = [], notices = [], requests = [];
  const page = loadWithMocks(path.resolve(__dirname, '../src/app/(site)/contact/ContactPageContent.tsx'), {
    react: harness.react,
    '@/lib/public-api': {
      api: { get: async endpoint => {
        requests.push(endpoint);
        if (endpoint === '/settings') return { success: true, data: settings };
        assert.equal(endpoint, '/public/contact/status');
        return status();
      } },
      contactApi: { sendMessage: body => { sent.push(body); return sendMessage ? sendMessage(body) : pending.promise; } },
    },
    '@/components/ScrollProgress': () => null,
    '@/components/ui/button': { Button: 'button' },
    'react-hot-toast': { success: message => notices.push(['success', message]), error: message => notices.push(['error', message]) },
    './contact-feedback.css': {},
  }).default;
  t.after(() => harness.cleanup());
  harness.mount(page, initialStatus ? { initialSettings: settings, initialStatus } : {});
  await harness.flush();
  const tree = () => harness.tree();
  const form = () => nodes(tree(), node => node.type === 'form')[0];
  const button = () => nodes(tree(), node => node.type === 'button')[0];
  const state = () => nodes(tree(), node => node.props?.['data-submit-state'])[0]?.props['data-submit-state'];
  const input = id => nodes(tree(), node => node.props?.id === id)[0];
  const messages = {};
  const change = async (id, value, validity = { valid: true }) => {
    input(id).props.onChange({
      currentTarget: { id, value, validity, setCustomValidity: message => { messages[id] = message; } },
    });
    await harness.flush();
  };
  return { harness, pending, sent, notices, requests, tree, form, button, state, input, change, messages };
}

test('문의 양식보다 앞에 설정된 이메일로 바로 연락할 링크를 제공한다', async t => {
  const env = await setup(t, { settings: { contact_email: 'hello@example.com' }, initialStatus: { enabled: true } });
  const header = nodes(env.tree(), n => n.type === 'header')[0];
  const mail = n => n.props?.href === 'mailto:hello@example.com';
  assert.equal(nodes(header, mail).length, 1);
  assert.equal(nodes(nodes(env.tree(), n => n.type === 'aside')[0], mail).length, 0);
  assert.ok(env.form());
});

test('서버에서 확인한 접수 상태가 오래된 설정보다 우선하고 중복 요청은 생기지 않는다', async t => {
  for (const enabled of [false, true]) {
    const env = await setup(t, {
      settings: { enable_contact_form: !enabled },
      initialStatus: { enabled, emailCopy: enabled },
    });
    assert.equal(Boolean(env.form()), enabled);
    assert.equal(Boolean(env.input('email-copy-hint')), enabled);
    assert.deepEqual(env.requests, []);
  }
});

test('접수 확인 메일을 보낼 때만 이메일 입력란에 문의 내역 발송을 안내한다', async t => {
  for (const emailCopy of [false, true]) {
    const env = await setup(t, { status: async () => ({ success: true, data: { enabled: true, emailCopy } }) });
    const help = env.input('email').props['aria-describedby'];
    if (emailCopy) {
      assert.ok(help);
      assert.equal(textContent(env.input(help)).trim(), '접수 결과는 이 화면에서 확인할 수 있습니다. 입력하신 이메일로 문의 사본도 보내드립니다.');
      assert.match(textContent(env.tree()), /이메일로 답변/);
      await env.change('email', 'a,b@example.org');
      assert.ok(env.messages.email);
      env.input('email').props.onBlur({ currentTarget: { id: 'email', value: 'a,b@example.org', validity: {}, setCustomValidity() {} } });
      await env.harness.flush();
      assert.deepEqual(env.input('email').props['aria-describedby'].split(' ').sort(), [help, 'email-error'].sort());
    } else {
      assert.equal(env.input('email-copy-hint'), undefined);
    }
  }
});

test('문의 전송은 실제 응답까지 pending이고 같은 프레임 중복 제출도 차단한다', async t => {
  const env = await setup(t);
  await env.change('name', '테스터');
  await env.change('email', 'local@example.test');
  await env.change('subject', '로컬 문의');
  await env.change('message', '테스트 메시지');
  const submit = env.form().props.onSubmit;
  const first = submit({ preventDefault() {} });
  const second = submit({ preventDefault() {} });
  await env.harness.flush();
  assert.equal(env.sent.length, 1);
  assert.equal(env.state(), 'pending');
  assert.equal(env.button().props.disabled, true);
  assert.equal(env.form().props['aria-busy'], true);
  assert.deepEqual(env.sent[0], { name: '테스터', email: 'local@example.test', subject: '로컬 문의', message: '테스트 메시지' });
  assert.equal(env.notices.length, 0);
  env.pending.resolve({ success: true, message: '완료' });
  await Promise.all([first, second]);
  await env.harness.flush();
  assert.equal(env.state(), 'success');
  assert.equal(env.input('message').props.value, '');
  assert.equal(env.button().props.disabled, false);
  assert.equal(nodes(env.tree(), node => node.type === 'svg' && node.props['data-submit-check'] !== undefined).length, 1);
  assert.deepEqual(env.notices, [['success', '완료']]);
  const announcements = nodes(env.tree(), node => node.props?.['aria-live'] || node.props?.role === 'status');
  assert.equal(announcements.length, 1);
  assert.equal(textContent(announcements[0]), '');
  await env.change('name', '새 문의');
  assert.equal(env.state(), 'idle');
});

for (const network of [false, true]) test(`문의 ${network ? '네트워크 오류는' : '실패 응답은'} 입력을 보존하고 다음 입력에서 idle로 돌아간다`, async t => {
  const env = await setup(t);
  await env.change('name', '테스터');
  await env.change('email', 'local@example.test');
  await env.change('message', '실패해도 보존');
  const submitted = env.form().props.onSubmit({ preventDefault() {} });
  if (network) env.pending.reject(new Error('local fixture'));
  else env.pending.resolve({ success: false, message: '다시 시도' });
  await submitted;
  await env.harness.flush();
  assert.equal(env.state(), 'error');
  assert.equal(env.input('message').props.value, '실패해도 보존');
  assert.deepEqual(env.notices, [['error', network ? '네트워크 오류가 발생했습니다.' : '다시 시도']]);
  assert.equal(textContent(nodes(env.tree(), node => node.props?.role === 'alert')[0]), network ? '네트워크 오류가 발생했습니다.' : '다시 시도');
  assert.equal(env.button().props.disabled, false);
  await env.change('message', '다음 입력');
  assert.equal(env.state(), 'idle');
  assert.equal(nodes(env.tree(), node => node.props?.role === 'alert').length, 0);
});

test('접수가 활성화되면 별도 공개 설정 없이도 필수 항목을 표시한다', async t => {
  const env = await setup(t);
  for (const id of ['name', 'email', 'subject', 'message']) assert.equal(env.input(id).props.name, id);
  assert.equal(env.input('name').props.autoComplete, 'name');
  assert.equal(env.input('email').props.autoComplete, 'email');
  assert.equal(env.input('name').props.required, true);
  assert.equal(env.input('email').props.required, true);
  assert.equal(env.input('email').props.type, 'email');
  assert.equal(env.input('message').props.required, true);
  assert.equal(env.input('subject').props.required, undefined);
  assert.ok(!env.form().props.noValidate);
});

test('브라우저가 허용하는 입력도 API 조건을 어기면 제출을 막고 첫 오류에 포커스를 둔다', async t => {
  const env = await setup(t, { sendMessage: async () => ({ success: true }) });
  await env.change('name', ' \t ');
  await env.change('email', 'hello@localhost');
  await env.change('subject', '제'.repeat(256));
  await env.change('message', '문'.repeat(5001));
  assert.match(env.messages.name, /이름.*입력/);
  assert.match(env.messages.email, /이메일 주소.*형식/);
  assert.match(env.messages.subject, /255/);
  assert.match(env.messages.message, /5000/);
  assert.equal(env.input('email').props['aria-invalid'], false);
  const focused = [];
  await env.form().props.onSubmit({
    preventDefault() {},
    currentTarget: { elements: { namedItem: name => ({ focus: () => focused.push(name) }) } },
  });
  await env.harness.flush();

  assert.equal(env.sent.length, 0);
  assert.deepEqual(focused, ['name']);
  for (const [field, message] of [['name', /이름.*입력/], ['email', /이메일 주소.*형식/], ['subject', /255/], ['message', /5000/]]) {
    const input = env.input(field);
    assert.equal(input.props['aria-invalid'], true);
    assert.match(textContent(env.input(input.props['aria-describedby'])), message);
  }
  await env.change('email', 'hello@example.test');
  assert.equal(env.input('email').props['aria-invalid'], false);
  assert.equal(env.messages.email, '');
});

test('문자 수를 검사하고 전송할 때 앞뒤 공백을 제외한다', async t => {
  const env = await setup(t, { sendMessage: async () => ({ success: true }) });
  await env.change('name', ` ${'이'.repeat(120)} `);
  await env.change('email', ' HELLO@EXAMPLE.TEST ');
  await env.change('subject', ` ${'제'.repeat(255)} `);
  await env.change('message', `\n${'문'.repeat(5000)}\n`);
  await env.form().props.onSubmit({ preventDefault() {} });
  await env.harness.flush();

  assert.equal(env.sent.length, 1);
  assert.equal(env.sent[0].name.length, 120);
  assert.equal(env.sent[0].email, 'hello@example.test');
  assert.equal(env.sent[0].subject.length, 255);
  assert.equal(env.sent[0].message.length, 5000);
});

test('편집한 이메일의 형식 오류를 포커스가 떠난 뒤 안내하고 수정하면 지운다', async t => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const env = await setup(t);
  const required = { valid: false, valueMissing: true };
  const malformed = { valid: false, typeMismatch: true };
  const blur = async (id, validity, userInvalid) => {
    const input = env.input(id);
    input.props.onBlur({ currentTarget: { id, value: input.props.value, validity, matches: () => userInvalid } });
    await env.harness.flush();
  };
  const announcement = () => textContent(nodes(env.tree(), node => node.props?.role === 'status')[0]);
  const description = id => env.input(id).props['aria-describedby'];

  assert.equal(env.input('email').props['aria-invalid'], false);
  await blur('email', required, false);
  assert.equal(description('email'), undefined);
  await env.change('email', 'not-an-email', malformed);
  assert.equal(description('email'), undefined);
  await blur('email', malformed, true);
  assert.equal(env.input('email').props['aria-invalid'], true);
  assert.match(textContent(env.input(description('email'))), /이메일 주소.*형식/);
  assert.equal(announcement(), '');

  t.mock.timers.tick(500);
  await env.harness.flush();
  assert.match(announcement(), /이메일 주소.*형식/);
  const errorId = description('email');
  await env.change('email', 'local@example.test');
  assert.equal(env.input('email').props['aria-invalid'], false);
  assert.equal(description('email'), undefined);
  assert.equal(env.input(errorId), undefined);
  assert.equal(announcement(), '');

  await env.change('email', 'invalid-again', malformed);
  assert.equal(env.input('email').props['aria-invalid'], true);
  assert.match(textContent(env.input(description('email'))), /이메일 주소.*형식/);
  assert.equal(announcement(), '');
});

test('새 필드 오류로 미뤄진 안내는 첫 필드를 다시 벗어날 때 읽는다', async t => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const env = await setup(t);
  const required = { valid: false, valueMissing: true };
  const leaveEmpty = async (id) => {
    env.input(id).props.onBlur({ currentTarget: { id, value: '', validity: required } });
    await env.harness.flush();
  };
  const announcement = () => textContent(nodes(env.tree(), node => node.props?.role === 'status')[0]);

  await env.change('name', '', required);
  await leaveEmpty('name');
  await env.change('message', '', required);
  await leaveEmpty('message');
  t.mock.timers.tick(500);
  await env.harness.flush();
  assert.match(announcement(), /메시지.*입력/);

  await leaveEmpty('name');
  t.mock.timers.tick(500);
  await env.harness.flush();
  assert.match(announcement(), /이름.*입력/);
});

test('기본 제출 검증이 거부한 필수 입력마다 오류 설명을 연결한다', async t => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const env = await setup(t);
  for (const [id, label] of [['name', '이름'], ['email', '이메일'], ['message', '메시지']]) {
    env.input(id).props.onInvalid({ currentTarget: { id, value: '', validity: { valid: false, valueMissing: true } } });
    await env.harness.flush();
    assert.equal(env.input(id).props['aria-invalid'], true);
    const errorId = env.input(id).props['aria-describedby'];
    assert.match(textContent(env.input(errorId)), new RegExp(`${label}.*입력`));
  }
  t.mock.timers.tick(500);
  await env.harness.flush();
  assert.equal(textContent(nodes(env.tree(), node => node.props?.role === 'status')[0]), '');
  assert.equal(env.input('subject').props['aria-describedby'], undefined);
  assert.equal(env.sent.length, 0);
});

test('문의 양식은 관리자 설정을 우선하고 이전 설정의 비활성 값도 반영한다', async t => {
  for (const settings of [
    { enable_contact_form: false },
    { enable_contact_form: false, contact_enabled: true },
    { contact_enabled: false },
    { enable_contact_form: null, contact_enabled: false },
  ]) {
    const disabled = await setup(t, { settings, status: async () => ({ success: false }) });
    assert.ok(!disabled.form(), JSON.stringify(settings));
    assert.match(textContent(disabled.tree()), /비활성화/);
    assert.equal(disabled.sent.length, 0);
  }
});

test('공개 설정이 먼저 도착해도 최신 문의 상태가 확인될 때까지 양식을 표시하지 않는다', async t => {
  const status = deferred();
  const env = await setup(t, { settings: { enable_contact_form: true }, status: () => status.promise });

  assert.ok(!env.form());
  assert.deepEqual(env.requests.sort(), ['/public/contact/status', '/settings']);
  assert.match(textContent(env.tree()), /접수 상태를 확인/);

  status.resolve({ success: true, data: { enabled: false } });
  await env.harness.flush();
  assert.ok(!env.form());
  assert.match(textContent(env.tree()), /비활성화/);
});

test('최신 문의 상태 조회가 실패하면 공개 설정의 비활성 값을 사용한다', async t => {
  const env = await setup(t, {
    settings: { enable_contact_form: false },
    status: async () => { throw new Error('local fixture'); },
  });
  assert.ok(!env.form());
  assert.match(textContent(env.tree()), /비활성화/);
});

test('최신 문의 상태가 불확실하면 양식을 숨기고 재확인할 수 있다', async t => {
  for (const settings of [
    {},
    { contact_enabled: true },
    { enable_contact_form: true, contact_enabled: false },
  ]) {
    let calls = 0;
    const env = await setup(t, {
      settings,
      status: async () => ++calls === 1
        ? { success: false }
        : { success: true, data: { enabled: true } },
    });
    assert.ok(!env.form(), JSON.stringify(settings));
    assert.match(textContent(env.tree()), /접수 상태를 확인하지 못했습니다/);
    assert.equal(textContent(env.button()), '다시 확인');
    env.button().props.onClick();
    await env.harness.flush();
    assert.ok(env.form());
  }
});

test('최신 문의 상태가 활성화이면 이전 비활성 설정으로 양식을 숨기지 않는다', async t => {
  const env = await setup(t, {
    settings: { enable_contact_form: false },
    status: async () => ({ success: true, data: { enabled: true } }),
  });
  assert.ok(env.form());
});

for (const [status, message] of [
  [403, '현재 이 요청을 처리할 수 없습니다.'],
  [429, '문의 요청이 너무 많습니다. 잠시 후 다시 시도해주세요.'],
  [503, '문의 접수가 지연되고 있습니다. 잠시 후 다시 시도해주세요.'],
]) test(`문의 HTTP ${status} 응답은 서버 안내를 표시하고 입력을 보존한다`, async t => {
  const client = new ApiClient('http://127.0.0.1:4319');
  t.mock.method(globalThis, 'fetch', async () => Response.json({ success: false, message }, { status }));
  const env = await setup(t, { sendMessage: body => client.post('/contact', body) });
  await env.change('name', '테스터');
  await env.change('email', 'local@example.test');
  await env.change('message', '다시 전송할 문의');
  await env.form().props.onSubmit({ preventDefault() {} });
  await env.harness.flush();
  assert.equal(env.state(), 'error');
  assert.equal(textContent(env.button()), '다시 전송');
  assert.equal(env.input('message').props.value, '다시 전송할 문의');
  assert.deepEqual(env.notices, [['error', message]]);
});

test('비활성화 코드가 있는 403은 양식을 숨기고 다시 확인한 뒤 작성 내용을 복구한다', async t => {
  const client = new ApiClient('http://127.0.0.1:4319');
  const response = deferred();
  const message = '현재 문의 접수가 비활성화되었습니다.';
  t.mock.method(globalThis, 'fetch', () => response.promise);
  const env = await setup(t, { sendMessage: body => client.post('/contact', body) });
  await env.change('name', '테스터');
  await env.change('email', 'local@example.test');
  await env.change('message', '처음 문의');
  const submitted = env.form().props.onSubmit({ preventDefault() {} });
  await env.change('message', '응답을 기다리는 동안 새로 입력한 문의');
  response.resolve(Response.json({ success: false, message, code: 'CONTACT_FORM_DISABLED' }, { status: 403 }));
  await submitted;
  await env.harness.flush();

  assert.ok(!env.form());
  assert.match(textContent(env.tree()), /비활성화/);
  assert.deepEqual(env.notices, [['error', message]]);
  assert.equal(textContent(env.button()), '다시 확인');
  env.button().props.onClick();
  await env.harness.flush();
  assert.equal(env.input('message').props.value, '응답을 기다리는 동안 새로 입력한 문의');
});

test('문의 성공 응답은 전송 대기 중 작성한 다음 문의를 지우거나 전송 완료로 표시하지 않는다', async t => {
  const env = await setup(t);
  await env.change('name', '첫 문의자');
  await env.change('email', 'first@example.test');
  await env.change('message', '이미 전송한 내용');
  const submitted = env.form().props.onSubmit({ preventDefault() {} });
  await env.harness.flush();
  await env.change('message', '응답 대기 중 새로 작성한 내용');
  await env.change('subject', '다음 문의 제목');
  assert.equal(env.state(), 'pending');
  env.pending.resolve({ success: true, message: '완료' });
  await submitted;
  await env.harness.flush();
  assert.equal(env.input('message').props.value, '응답 대기 중 새로 작성한 내용');
  assert.equal(env.input('subject').props.value, '다음 문의 제목');
  assert.equal(env.input('name').props.value, '첫 문의자');
  assert.equal(env.state(), 'idle');
  assert.equal(env.button().props.disabled, false);
  assert.deepEqual(env.sent[0], { name: '첫 문의자', email: 'first@example.test', subject: '', message: '이미 전송한 내용' });
  await env.form().props.onSubmit({ preventDefault() {} });
  await env.harness.flush();
  assert.deepEqual(env.sent[1], { name: '첫 문의자', email: 'first@example.test', subject: '다음 문의 제목', message: '응답 대기 중 새로 작성한 내용' });
  assert.equal(env.input('message').props.value, '');
});

test('접수 알림의 줄바꿈을 복원해도 문의자가 입력한 본문은 유지한다', async t => {
  const sent = [];
  const env = await setup(t, {
    settings: { contact_form_success_message: '접수 완료!\\n다시 연락드리겠습니다.' },
    sendMessage: async body => { sent.push(body); return { success: true }; },
  });
  const message = '코드 예시 \\n\n두 번째 줄';
  for (const [key, value] of Object.entries({ name: '테스터', email: 'a@example.test', message })) await env.change(key, value);
  await env.form().props.onSubmit({ preventDefault() {} });
  assert.equal(sent[0].message, message);
  assert.deepEqual(env.notices.at(-1), ['success', '접수 완료!\n다시 연락드리겠습니다.']);
});

test('실패 안내의 줄바꿈은 알림과 폼 아래 오류 문구에 모두 유지한다', async t => {
  const env = await setup(t, {
    settings: { contact_form_error_message: '전송 실패\\r\\n다시 시도해 주세요.' },
    sendMessage: async () => ({ success: false }),
  });
  for (const [key, value] of Object.entries({ name: '테스터', email: 'a@example.test', message: '문의' })) await env.change(key, value);
  await env.form().props.onSubmit({ preventDefault() {} });
  await env.harness.flush();
  const expected = '전송 실패\n다시 시도해 주세요.';
  assert.deepEqual(env.notices.at(-1), ['error', expected]);
  const alert = nodes(env.tree(), node => node.props?.role === 'alert').find(node => textContent(node) === expected);
  assert.ok(alert);
  assert.match(alert.props.className, /whitespace-pre-(line|wrap)/);
});

test('별도 성공 안내가 없을 때 관리자가 정한 접수 기본 문구가 서버의 일반 응답보다 우선한다', async t => {
  const env = await setup(t, {
    settings: { page_content: { contactSuccessFallback: '기본 접수 문구입니다.' } },
    sendMessage: async () => ({ success: true, message: '일반 응답' }),
  });
  for (const [key, value] of Object.entries({ name: '테스터', email: 'a@example.test', message: '메시지' })) await env.change(key, value);
  await env.form().props.onSubmit({ preventDefault() {} });
  assert.deepEqual(env.notices.at(-1), ['success', '기본 접수 문구입니다.']);
});

test('공개 문의 설정의 접수 시간과 버튼, 성공 문구를 사용한다', async t => {
  const env = await setup(t, { settings: {
    business_hours: '월요일 오후', contact_form_submit_text: '문의 접수',
    contact_form_success_message: '문의가 등록되었습니다.', page_content: { contactSuccessFallback: '기본 접수 문구입니다.' },
  }, sendMessage: async () => ({ success: true, message: '일반 응답' }) });
  assert.match(textContent(env.tree()), /월요일 오후/);
  assert.match(textContent(env.button()), /문의 접수/);
  for (const [key, value] of Object.entries({ name: '테스터', email: 'a@example.test', subject: '제목', message: '메시지' })) await env.change(key, value);
  await env.form().props.onSubmit({ preventDefault() {} });
  assert.deepEqual(env.notices.at(-1), ['success', '문의가 등록되었습니다.']);
});


test('공백만 등록된 이메일과 업무 시간은 연락 수단으로 노출하지 않는다', async t => {
  const env = await setup(t, { settings: { contact_email: '   ', business_hours: ' \n ', contact_description: '  ' } });
  assert.equal(nodes(env.tree(), node => node.props?.href?.startsWith('mailto:')).length, 0);
  assert.doesNotMatch(textContent(env.tree()), /연락 가능 시간/);
  assert.match(textContent(env.tree()), /메시지를 남겨주세요/);
});

test('문의 입력 안내와 통신 실패 문구를 관리자가 바꿀 수 있다', async t => {
  const env = await setup(t, { settings: { page_content: {
    contactOptional: '비워도 됩니다', contactInvalidEmail: '메일 형식을 확인하세요', contactNetwork: '잠시 후 전송해 주세요',
  } } });
  assert.ok(textContent(env.tree()).includes('비워도 됩니다'));
  await env.change('email', 'invalid');
  assert.equal(env.messages.email, '메일 형식을 확인하세요');
  await env.change('name', '테스터');
  await env.change('email', 'local@example.test');
  await env.change('message', '문의 예시');
  const submitted = env.form().props.onSubmit({ preventDefault() {} });
  env.pending.reject(new Error('offline'));
  await submitted;
  await env.harness.flush();
  assert.deepEqual(env.notices, [['error', '잠시 후 전송해 주세요']]);
});

for (const [status, key] of [[409, 'contactDuplicate'], [429, 'contactRateLimit']]) {
  test('문의 입력 제한과 전송 오류에 저장한 안내를 표시한다 ' + status, async t => {
    const client = new ApiClient('http://127.0.0.1:4319');
    t.mock.method(globalThis, 'fetch', async () => Response.json({ success: false, code: status === 409 ? 'CONTACT_DUPLICATE' : undefined, message: '이전 서버 안내' }, { status }));
    const env = await setup(t, {
      settings: { page_content: { [key]: '설정한 안내', contactLength: '최대 {{limit}}자' } },
      sendMessage: body => client.post('/contact', body),
    });
    await env.change('name', '가'.repeat(121));
    assert.equal(env.messages.name, '최대 120자');
    await env.change('name', '테스터');
    await env.change('email', 'local@example.test');
    await env.change('message', '다시 전송할 문의');
    await env.form().props.onSubmit({ preventDefault() {} });
    await env.harness.flush();
    assert.equal(env.input('message').props.value, '다시 전송할 문의');
    assert.deepEqual(env.notices, [['error', '설정한 안내']]);
  });
}
