const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { createHarness, loadWithMocks, nodes } = require('./helpers/react-harness.cjs');

test('모바일 메뉴는 HTML disclosure로 열리고 라우트 변경과 Escape에서 닫힌다', async t => {
  const harness = createHarness();
  const previous = { window: global.window, document: global.document };
  const noop = () => null;
  const media = { matches: false, addEventListener() {}, removeEventListener() {} };
  const listeners = new Map();
  global.window = { matchMedia: () => media };
  global.document = { documentElement: { classList: { contains: () => false } }, addEventListener(type, fn) { listeners.set(type, fn); }, removeEventListener(type) { listeners.delete(type); } };
  t.after(() => { harness.cleanup(); Object.assign(global, previous); });
  let pathname = '/about';
  const Header = loadWithMocks(path.resolve(__dirname, '../src/components/Header.tsx'), {
    'next/image': 'img',
    react: { ...harness.react, useLayoutEffect: harness.react.useEffect },
    './site/brand-motion.css': {}, 'next/link': noop,
    'next/navigation': { usePathname: () => pathname },
    'lucide-react': { ArrowUpRight: noop, Menu: noop, Moon: noop, Sun: noop, X: noop },
  }).default;
  harness.mount(Header); await harness.flush();
  const menu = nodes(harness.tree(), node => node.type === 'details')[0];
  const toggle = nodes(menu, node => node.type === 'summary')[0];
  assert.equal(toggle.props['aria-controls'], 'mobile-navigation');
  assert.equal(toggle.props.onClick, undefined, '기본 disclosure는 JS 클릭 처리에 의존하지 않는다');
  const disclosure = { open: false, removeAttribute(name) { assert.equal(name, 'open'); this.open = false; } };
  let focused = false;
  menu.props.ref.current = disclosure;
  toggle.props.ref.current = { focus() { focused = true; } };
  for (const destination of ['/', '/projects']) {
    disclosure.open = true;
    pathname = destination; harness.mount(Header); await harness.flush();
    assert.equal(disclosure.open, false, '새 경로에서 이전 메뉴가 열린 채 유지되면 안 된다');
  }
  disclosure.open = true;
  listeners.get('keydown')({ key: 'Escape', preventDefault() {} });
  assert.equal(disclosure.open, false);
  assert.equal(focused, true);
});
