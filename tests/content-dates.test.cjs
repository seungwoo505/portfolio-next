const test = require('node:test');
const assert = require('node:assert/strict');
const { contentDate, postDate } = require('@/lib/content-summary');

test('자정 경계의 생성·수정 시각은 서버와 방문자의 시간대에 관계없이 같은 서울 날짜가 된다', () => {
  const previous = process.env.TZ;
  try {
    for (const zone of ['UTC', 'Asia/Seoul', 'America/Los_Angeles']) {
      process.env.TZ = zone;
      const calendar = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Seoul' });
      const migrated = postDate({ published_at: '2026-11-14 15:50:16' });
      assert.equal(migrated, '2026-11-14T15:50:16+09:00');
      assert.equal(calendar.format(new Date(migrated)), '2026-11-14');
      assert.equal(postDate({ published_at: '2026-11-14T15:50:16Z' }), '2026-11-14T15:50:16Z');
      assert.equal(postDate({ published_at: 'invalid', created_at: '2026-11-14 06:50:16' }), '2026-11-14T06:50:16Z');
      for (const raw of ['2026-11-14 15:50:16', '2026-11-14T15:50:16', '2026-11-14T15:50:16Z', '2026-11-15T00:50:16+09:00']) {
        const value = contentDate(raw);
        assert.equal(Date.parse(value), Date.UTC(2026, 10, 14, 15, 50, 16), zone + ' ' + raw);
        assert.equal(calendar.format(new Date(value)), '2026-11-15');
      }
      assert.equal(calendar.format(new Date(contentDate('2026-11-14 14:59:59.123456'))), '2026-11-14');
    }
  } finally {
    if (previous === undefined) delete process.env.TZ;
    else process.env.TZ = previous;
  }
});

test('날짜만 있는 값과 명시된 시차를 유지하고 잘못된 달력 날짜는 표시하지 않는다', () => {
  for (const text of ['2024-02-29', '2026-11-14T12:30:00+09:00', '2026-11-14T15:50:16.123Z']) {
    assert.equal(contentDate(text), text);
  }
  for (const invalid of [null, undefined, '', '2026-02-29', '2026-02-30 00:00:00', '0000-00-00 00:00:00', '2026-01-01 25:00:00', 'invalid']) {
    assert.equal(contentDate(invalid), undefined, String(invalid));
  }
});
