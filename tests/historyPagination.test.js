const assert = require('node:assert/strict');
const test = require('node:test');
const pagination = import('../frontend/src/lib/historyPagination.js');

test('parses valid composite history cursors without losing timestamp precision', async () => {
  const { parseHistoryCursor } = await pagination;
  const cursor = {
    id: '9223372036854775807',
    receivedAt: '2026-12-31T20:00:00.123456+07:00'
  };

  assert.deepEqual(parseHistoryCursor(JSON.stringify(cursor)), cursor);
});

test('rejects invalid or unsafe history cursors', async () => {
  const { parseHistoryCursor } = await pagination;
  assert.equal(parseHistoryCursor('not-json'), null);
  assert.equal(parseHistoryCursor(JSON.stringify({
    id: '9223372036854775808',
    receivedAt: '2026-12-31T20:00:00Z'
  })), null);
  assert.equal(parseHistoryCursor(JSON.stringify({
    id: '4,owner_id.eq.anything',
    receivedAt: '2026-12-31T20:00:00Z'
  })), null);
  assert.equal(parseHistoryCursor(JSON.stringify({
    id: '4',
    receivedAt: '2026-02-31T20:00:00Z'
  })), null);
});

test('builds a lexicographic cursor filter for both page directions', async () => {
  const { buildHistoryCursorFilter } = await pagination;
  const cursor = {
    id: '25',
    receivedAt: '2026-12-31T20:00:00.123456+07:00'
  };

  assert.equal(
    buildHistoryCursorFilter(cursor, 'older'),
    'received_at.lt.2026-12-31T20:00:00.123456+07:00,and(received_at.eq.2026-12-31T20:00:00.123456+07:00,id.lt.25)'
  );
  assert.equal(
    buildHistoryCursorFilter(cursor, 'newer'),
    'received_at.gt.2026-12-31T20:00:00.123456+07:00,and(received_at.eq.2026-12-31T20:00:00.123456+07:00,id.gt.25)'
  );
});
