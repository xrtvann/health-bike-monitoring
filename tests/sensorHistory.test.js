const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const test = require('node:test');
const { createSensorHistoryStore } = require('../backend/sensorHistory');

test('persists sensor readings and returns older pages by cursor', (t) => {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'health-bike-history-'));
  const databasePath = path.join(directory, 'sensor-history.sqlite');
  let store = createSensorHistoryStore(databasePath);

  t.after(() => {
    if (store) store.close();
    fs.rmSync(directory, { recursive: true, force: true });
  });

  const firstId = store.saveReading({ bpm: 72 }, 1000);
  const secondId = store.saveReading({ bpm: 81 }, 2000);
  const thirdId = store.saveReading({ bpm: 95 }, 3000);
  store.close();
  store = createSensorHistoryStore(databasePath);

  const latestPage = store.listReadings({ limit: 2 });
  assert.deepEqual(latestPage.items.map((item) => item.id), [thirdId, secondId]);
  assert.deepEqual(latestPage.items.map((item) => item.data.bpm), [95, 81]);
  assert.equal(latestPage.items[0].receivedAt, 3000);
  assert.equal(latestPage.hasMore, true);
  assert.equal(latestPage.nextCursor, secondId);

  const olderPage = store.listReadings({ cursor: latestPage.nextCursor, limit: 2 });
  assert.deepEqual(olderPage.items.map((item) => item.id), [firstId]);
  assert.equal(olderPage.hasMore, false);
  assert.equal(olderPage.nextCursor, null);
});

test('rejects invalid sensor payloads and pagination limits', (t) => {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'health-bike-history-'));
  const store = createSensorHistoryStore(path.join(directory, 'sensor-history.sqlite'));
  t.after(() => {
    store.close();
    fs.rmSync(directory, { recursive: true, force: true });
  });

  assert.throws(() => store.saveReading([], 1000), TypeError);
  assert.throws(() => store.listReadings({ limit: 101 }), RangeError);
  assert.throws(() => store.listReadings({ cursor: 0, limit: 1 }), TypeError);
});
