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
  status = async () => ({ success: true, data: { enabled: true } }),
  sendMessage,
} = {}) {
  const harness = createHarness();
  const pending = deferred();
  const sent = [], notices = [], requests = [];
  const page = loadWithMocks(path.resolve(__dirname, '../src/app/(site)/contact/page.tsx'), {
    react: harness.react,
    '@/lib/api': {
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
  harness.mount(page);
  await harness.flush();
  const tree = () => harness.tree();
  const form = () => nodes(tree(), node => node.type === 'form')[0];
  const button = () => nodes(tree(), node => node.type === 'button')[0];
  const state = () => nodes(tree(), node => node.props?.['data-submit-state'])[0]?.props['data-submit-state'];
  const input = id => nodes(tree(), node => node.props?.id === id)[0];
  const change = async (id, value) => { input(id).props.onChange({ target: { id, value } }); await harness.flush(); };
  return { harness, pending, sent, notices, requests, tree, form, button, state, input, change };
}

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
  assert.equal(nodes(env.tree(), node => node.props?.['aria-live'] || node.props?.role === 'status').length, 0);
  await env.change('name', '새 문의');
  assert.equal(env.state(), 'idle');
});

for (const network of [false, true]) test(`문의 ${network ? '네트워크 오류는' : '실패 응답은'} 입력을 보존하고 다음 입력에서 idle로 돌아간다`, async t => {
  const env = await setup(t);
  await env.change('message', '실패해도 보존');
  const submitted = env.form().props.onSubmit({ preventDefault() {} });
  if (network) env.pending.reject(new Error('local fixture'));
  else env.pending.resolve({ success: false, message: '다시 시도' });
  await submitted;
  await env.harness.flush();
  assert.equal(env.state(), 'error');
  assert.equal(env.input('message').props.value, '실패해도 보존');
  assert.deepEqual(env.notices, [['error', network ? '네트워크 오류가 발생했습니다.' : '다시 시도']]);
  assert.equal(env.button().props.disabled, false);
  await env.change('message', '다음 입력');
  assert.equal(env.state(), 'idle');
});

test('접수가 활성화되면 별도 공개 설정 없이도 필수 항목을 표시한다', async t => {
  const env = await setup(t);
  assert.equal(env.input('name').props.required, true);
  assert.equal(env.input('email').props.required, true);
  assert.equal(env.input('email').props.type, 'email');
  assert.equal(env.input('message').props.required, true);
  assert.equal(env.input('subject').props.required, undefined);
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
