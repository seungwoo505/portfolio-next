const assert = require('node:assert/strict');
const test = require('node:test');
const { setImmediate: turn } = require('node:timers/promises');
const { ImageQueue } = require('../src/app/admin/components/image-queue');
const { validateImage, imageFiles } = require('../src/app/admin/components/media-upload');

test('세 개씩 처리하고 요청이 끝나는 순서가 달라도 지정한 블록에만 쓰며 실패한 파일만 다시 보낸다', async () => {
  const waiting = new Map(), submitted = [], updated = {};
  let busy = 0, maxBusy = 0, rows;
  const queue = new ImageQueue(async (file, progress) => {
    submitted.push(file.name);
    maxBusy = Math.max(maxBusy, ++busy);
    progress(42);
    try { return await new Promise((resolve, reject) => waiting.set(file.name, { resolve, reject })); }
    finally { busy--; }
  }, (target, url) => { updated[target] = url; }, snapshot => { rows = snapshot; });
  queue.add(Array.from({ length: 7 }, (_, index) => ({ id: 'b' + index, file: new File(['1'], String(index)) })));
  assert.deepEqual(submitted, ['0', '1', '2']);
  assert.equal(rows[1].progress, 42);
  for (const index of [1, 2, 4, 0, 5, 6, 3]) {
    if (index === 2) waiting.get('2').reject(Error('테스트 실패'));
    else waiting.get(String(index)).resolve('/' + index);
    await turn();
  }
  assert.equal(rows[2].state, 'failed');
  assert.equal(rows.filter(row => row.state === 'done').length, 6);
  queue.retry('b4');
  queue.retry('b2');
  queue.retry('b2');
  waiting.get('2').resolve('/2');
  await turn();
  assert.equal(maxBusy, 3);
  assert.deepEqual(submitted, ['0', '1', '2', '3', '4', '5', '6', '2']);
  assert.deepEqual(rows.map(r => updated[r.id]), ['/0', '/1', '/2', '/3', '/4', '/5', '/6']);
  assert.ok(rows.every(r => r.progress === 100));
});

test('취소 후 도착한 응답은 기존 이미지와 문서를 수정하지 않는다', async () => {
  let finish;
  const queue = new ImageQueue(() => new Promise(r => { finish = r; }), () => assert.fail(), () => {});
  queue.add([{ id: 'b', file: new File(['q'], 'old.gif') }]);
  queue.cancel('b');
  finish('/old');
  await turn();
});

test('공통 입력이 파일당 20MiB·허용 형식을 검사하고 텍스트 붙여넣기를 가로채지 않는다', () => {
  const limit = 20 * 1024 * 1024;
  const file = { type: 'image/gif', name: 'Snac.gif', size: limit };
  assert.doesNotThrow(() => validateImage(file));
  assert.throws(() => validateImage({ ...file, size: limit + 1 }), /20/);
  assert.throws(() => validateImage({ ...file, name: 'wrong.png' }));
  assert.throws(() => validateImage({ ...file, name: 'image.svg', type: 'image/svg+xml' }));
  assert.deepEqual(imageFiles({ files: [], getData: () => '일반 텍스트' }), []);
  assert.deepEqual(imageFiles({ files: [file, file] }), [file, file]);
});
