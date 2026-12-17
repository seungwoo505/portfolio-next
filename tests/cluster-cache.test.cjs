const { test } = require('node:test');
const assert = require('node:assert/strict');
const { default: config } = require('../next.config.ts');

test('같은 릴리스를 실행하는 웹 워커는 Next 증분 캐시를 각자 메모리에 보관하지 않는다', () => {
  assert.equal(config.cacheMaxMemorySize, 0);
});
