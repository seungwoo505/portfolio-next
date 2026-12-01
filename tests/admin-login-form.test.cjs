const assert = require('node:assert/strict');
const path = require('node:path');
const test = require('node:test');
const { createElement } = require('react');
const { renderToStaticMarkup } = require('react-dom/server');
const { loadWithMocks } = require('./helpers/react-harness.cjs');

test('로그인 초기 HTML은 비밀번호가 URL에 실리는 기본 제출을 방지한다', () => {
  const noop = () => null;
  const Login = loadWithMocks(path.resolve(__dirname, '../src/app/admin-login/page.tsx'), {
    'next/link': 'a',
    'next/navigation': { useRouter: () => ({ push: noop }) },
    '@/contexts/AdminContext': { AdminProvider: ({ children }) => children, useAdmin: () => ({ login: noop }) },
    '@/components/ui/button': { Button: props => createElement('button', props) },
    '@/components/ui/heading': { Heading: 'h1' },
    '@/components/ui/text': { Text: 'p' },
    'lucide-react': { Eye: noop, EyeOff: noop, Lock: noop, User: noop },
  }).default;

  const html = renderToStaticMarkup(createElement(Login));
  const form = html.match(/<form[^>]*>/)?.[0];
  assert.match(form, /method="post"/);
  assert.match(form, /action="\/admin-login"/);
  assert.match(html, /<button[^>]*type="submit"[^>]*disabled=""/);
  assert.match(html, /<input[^>]*type="password"[^>]*name="password"/);
});
