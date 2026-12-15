const assert = require('node:assert/strict');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');
const { createHarness, loadWithMocks, nodes } = require('./helpers/react-harness.cjs');

const layout = loadWithMocks(path.resolve(__dirname, '../src/app/layout.tsx'), {
  '@/components/ErrorBoundary': () => null,
  'react-hot-toast': { Toaster: () => null },
});
const bootstrap = nodes(layout.default({ children: null }), node => node.props?.id === 'theme-initializer')[0];

function runBootstrap({ systemDark = false, saved = null, legacy = null, cookie = '' } = {}) {
  const classes = new Set();
  const attributes = {};
  const root = {
    classList: {
      contains: name => classes.has(name),
      toggle(name, enabled) { if (enabled) classes.add(name); else classes.delete(name); },
    },
    getAttribute(name) { return attributes[name] ?? null; },
    setAttribute(name, value) { attributes[name] = value; },
    removeAttribute(name) { delete attributes[name]; },
  };
  const meta = { content: 'light dark' };
  const values = new Map([['theme-preference', saved], ['theme', legacy]]);
  const storage = {
    get value() { return this.getItem('theme-preference'); },
    getItem(key) { return values.get(key) ?? null; },
    setItem(key, value) { values.set(key, value); },
    removeItem(key) { values.delete(key); },
  };
  const document = { documentElement: root, querySelector: () => meta, cookie };
  const media = Object.assign(new EventTarget(), { matches: systemDark });
  const window = Object.assign(new EventTarget(), { localStorage: storage, matchMedia: () => media });
  vm.runInNewContext(bootstrap.props.dangerouslySetInnerHTML.__html, { document, window });
  return { attributes, classes, document, media, meta, storage, window };
}

test('첫 방문은 시스템의 다크 모드를 즉시 적용하고 수동 설정을 저장하지 않는다', () => {
  const { attributes, classes, meta, storage } = runBootstrap({ systemDark: true });
  assert.equal(attributes['data-theme'], 'dark');
  assert.equal(classes.has('dark'), true);
  assert.equal(storage.value, null);
  assert.equal(storage.getItem('theme'), null);
  assert.equal(meta.content, 'light dark');
});

test('미리 저장한 라이트 모드는 새로고침 후 시스템 다크 모드보다 우선한다', () => {
  const { attributes, classes, meta, storage } = runBootstrap({ systemDark: true, saved: 'light' });
  assert.equal(attributes['data-theme'], 'light');
  assert.equal(classes.has('dark'), false);
  assert.equal(storage.value, 'light');
  assert.equal(meta.content, 'light');
});

test('인식할 수 없는 저장값은 시스템 설정으로 해석한다', () => {
  const { attributes, classes, meta } = runBootstrap({ systemDark: true, saved: 'invalid' });
  assert.equal(attributes['data-theme'], 'dark');
  assert.equal(classes.has('dark'), true);
  assert.equal(meta.content, 'light dark');
});

test('이전 버전이 자동 저장한 값은 제거하고 현재 시스템 설정을 적용한다', () => {
  const { attributes, meta, storage } = runBootstrap({ systemDark: true, legacy: 'light' });
  assert.equal(attributes['data-theme'], 'dark');
  assert.equal(meta.content, 'light dark');
  assert.equal(storage.value, null);
  assert.equal(storage.getItem('theme'), null);
});

test('이전 수동 선택은 일치하는 테마 쿠키가 있을 때 새 기본 설정 키로 옮긴다', () => {
  const { attributes, meta, storage } = runBootstrap({ systemDark: true, legacy: 'light', cookie: 'other=1; theme=light' });
  assert.equal(attributes['data-theme'], 'light');
  assert.equal(meta.content, 'light');
  assert.equal(storage.value, 'light');
  assert.equal(storage.getItem('theme'), null);
});

test('이전 저장값과 테마 쿠키가 일치하지 않으면 시스템 설정을 적용한다', () => {
  const { attributes, meta, storage } = runBootstrap({ systemDark: true, legacy: 'light', cookie: 'theme=dark' });
  assert.equal(attributes['data-theme'], 'dark');
  assert.equal(meta.content, 'light dark');
  assert.equal(storage.value, null);
  assert.equal(storage.getItem('theme'), null);
});

test('새 키에 저장한 선택은 일치하는 이전 키와 쿠키보다 우선한다', () => {
  const { attributes, storage } = runBootstrap({ saved: 'light', legacy: 'dark', cookie: 'theme=dark' });
  assert.equal(attributes['data-theme'], 'light');
  assert.equal(storage.value, 'light');
  assert.equal(storage.getItem('theme'), null);
});

test('수동 설정이 없으면 열려 있는 페이지에서도 시스템 모드 변경을 반영한다', async t => {
  const theme = await mountTheme(t);
  theme.setSystem(true);
  assert.equal(theme.attributes['data-theme'], 'dark');
  assert.equal(theme.meta.content, 'light dark');
  assert.equal(theme.storage.value, null);
});

test('수동 설정은 시스템과 같아져도 유지되고 버튼으로 시스템 설정에 돌아갈 수 있다', async t => {
  const theme = await mountTheme(t);
  theme.toggle();
  assert.equal(theme.storage.value, 'dark');
  assert.equal(theme.meta.content, 'dark');
  theme.setSystem(true);
  assert.equal(theme.storage.value, 'dark');
  theme.setSystem(false);
  assert.equal(theme.attributes['data-theme'], 'dark');
  theme.toggle();
  assert.equal(theme.storage.value, null);
  assert.equal(theme.meta.content, 'light dark');
  theme.setSystem(true);
  assert.equal(theme.attributes['data-theme'], 'dark');
});

test('다른 탭에서 변경한 수동 설정과 저장소 초기화를 반영한다', async t => {
  const theme = await mountTheme(t);
  theme.storage.setItem('theme-preference', 'dark');
  theme.window.dispatchEvent(Object.assign(new Event('storage'), { key: 'theme-preference', storageArea: theme.storage }));
  assert.equal(theme.attributes['data-theme'], 'dark');
  assert.equal(theme.meta.content, 'dark');
  theme.storage.removeItem('theme-preference');
  theme.window.dispatchEvent(Object.assign(new Event('storage'), { key: null, storageArea: theme.storage }));
  assert.equal(theme.attributes['data-theme'], 'light');
  assert.equal(theme.meta.content, 'light dark');
});

test('공개 사이트의 기본 테마는 기기를 따르는 방문자에게만 적용하고 선택은 보존한다', async t => {
  const theme = await mountTheme(t);
  theme.document.documentElement.setAttribute('data-site-theme', 'dark');
  theme.setSystem(false);
  assert.equal(theme.attributes['data-theme'], 'dark');
  assert.equal(theme.storage.value, null);
  theme.toggle();
  assert.equal(theme.attributes['data-theme'], 'light');
  assert.equal(theme.storage.value, 'light');
  theme.setSystem(true);
  assert.equal(theme.attributes['data-theme'], 'light');
  theme.toggle();
  assert.equal(theme.storage.value, null);
});

async function mountTheme(t) {
  const theme = runBootstrap();
  const harness = createHarness();
  const headerHarness = createHarness();
  const previous = { document: global.document, window: global.window };
  Object.assign(global, { document: Object.assign(theme.document, { addEventListener() {}, removeEventListener() {} }), window: theme.window });
  t.after(() => { headerHarness.cleanup(); harness.cleanup(); Object.assign(global, previous); });

  const { ThemeSync } = loadWithMocks(path.resolve(__dirname, '../src/components/SiteTheme.tsx'), { react: harness.react });
  harness.mount(ThemeSync);
  await harness.flush();

  const header = loadWithMocks(path.resolve(__dirname, '../src/components/Header.tsx'), {
    'next/image': 'img',
    react: { ...headerHarness.react, useLayoutEffect: headerHarness.react.useEffect },
    'next/navigation': { usePathname: () => '/' },
  }).default;
  headerHarness.mount(header);
  await headerHarness.flush();
  const button = nodes(headerHarness.tree(), node => node.type === 'button' && node.props?.title === '테마 전환')[0];

  return {
    ...theme,
    toggle: button.props.onClick,
    setSystem(dark) {
      theme.media.matches = dark;
      theme.media.dispatchEvent(new Event('change'));
    },
  };
}
