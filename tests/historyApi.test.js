const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const test = require('node:test');
const { createHash, randomBytes } = require('node:crypto');
const express = require('express');
const { registerApiCors } = require('../backend/apiCors');
const { createAuthStore } = require('../backend/authStore');
const { registerHistoryApi } = require('../backend/historyApi');
const { createSensorHistoryStore } = require('../backend/sensorHistory');

test('serves paginated history only to the configured frontend origin', async () => {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'health-bike-api-'));
  const store = createSensorHistoryStore(path.join(directory, 'sensor-history.sqlite'));
  const authStore = createAuthStore(path.join(directory, 'sensor-history.sqlite'));
  store.saveReading({ bpm: 73 }, 1000);
  const newestId = store.saveReading({ bpm: 88 }, 2000);
  const user = authStore.createUser({
    name: 'Tester',
    email: 'tester@example.com',
    passwordHash: 'not-used-by-history-test'
  });
  const sessionToken = randomBytes(32).toString('base64url');
  authStore.createSession(
    user.id,
    createHash('sha256').update(sessionToken).digest('hex'),
    Date.now() + 60_000
  );

  const app = express();
  registerApiCors(app, 'http://localhost:3001');
  registerHistoryApi(app, store, authStore);
  const server = app.listen(0, '127.0.0.1');
  await new Promise((resolve, reject) => {
    server.once('listening', resolve);
    server.once('error', reject);
  });

  try {
    const baseUrl = `http://127.0.0.1:${server.address().port}/api/history`;
    const latestResponse = await fetch(`${baseUrl}?limit=1`, {
      headers: {
        Origin: 'http://localhost:3001',
        Cookie: `healthbike_session=${sessionToken}`
      }
    });
    assert.equal(latestResponse.status, 200);
    assert.equal(latestResponse.headers.get('access-control-allow-origin'), 'http://localhost:3001');
    assert.equal(latestResponse.headers.get('access-control-allow-credentials'), 'true');
    const latestPage = await latestResponse.json();
    assert.deepEqual(latestPage.items.map((item) => item.id), [newestId]);
    assert.equal(latestPage.hasMore, true);

    const olderResponse = await fetch(`${baseUrl}?limit=1&cursor=${latestPage.nextCursor}`, {
      headers: { Cookie: `healthbike_session=${sessionToken}` }
    });
    const olderPage = await olderResponse.json();
    assert.deepEqual(olderPage.items.map((item) => item.data.bpm), [73]);
    assert.equal(olderPage.hasMore, false);

    const invalidLimitResponse = await fetch(`${baseUrl}?limit=101`, {
      headers: { Cookie: `healthbike_session=${sessionToken}` }
    });
    assert.equal(invalidLimitResponse.status, 400);
    const invalidCursorResponse = await fetch(`${baseUrl}?cursor=invalid`, {
      headers: { Cookie: `healthbike_session=${sessionToken}` }
    });
    assert.equal(invalidCursorResponse.status, 400);

    const unauthorizedResponse = await fetch(baseUrl);
    assert.equal(unauthorizedResponse.status, 401);

    const disallowedOriginResponse = await fetch(baseUrl, {
      method: 'OPTIONS',
      headers: { Origin: 'http://untrusted.example' }
    });
    assert.equal(disallowedOriginResponse.status, 403);
  } finally {
    await new Promise((resolve, reject) => {
      server.close((error) => (error ? reject(error) : resolve()));
    });
    authStore.close();
    store.close();
    fs.rmSync(directory, { recursive: true, force: true });
  }
});
