const fs = require('node:fs');
const path = require('node:path');
const { DatabaseSync } = require('node:sqlite');

function createSensorHistoryStore(databasePath) {
  fs.mkdirSync(path.dirname(databasePath), { recursive: true });

  const database = new DatabaseSync(databasePath);
  database.exec(`
    PRAGMA journal_mode = WAL;
    CREATE TABLE IF NOT EXISTS sensor_readings (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      received_at INTEGER NOT NULL,
      payload_json TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_sensor_readings_received_at
      ON sensor_readings (received_at DESC, id DESC);
  `);

  const insertReading = database.prepare(
    'INSERT INTO sensor_readings (received_at, payload_json) VALUES (?, ?)'
  );
  const listLatest = database.prepare(
    'SELECT id, received_at, payload_json FROM sensor_readings ORDER BY id DESC LIMIT ?'
  );
  const listBeforeId = database.prepare(
    'SELECT id, received_at, payload_json FROM sensor_readings WHERE id < ? ORDER BY id DESC LIMIT ?'
  );

  return {
    saveReading(payload, receivedAt = Date.now()) {
      if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
        throw new TypeError('Payload sensor harus berupa objek.');
      }
      if (!Number.isSafeInteger(receivedAt) || receivedAt < 0) {
        throw new TypeError('Waktu penerimaan sensor tidak valid.');
      }

      const result = insertReading.run(receivedAt, JSON.stringify(payload));
      return Number(result.lastInsertRowid);
    },

    listReadings({ cursor, limit }) {
      if (!Number.isInteger(limit) || limit < 1 || limit > 100) {
        throw new RangeError('Batas riwayat harus antara 1 dan 100.');
      }
      if (cursor !== undefined && (!Number.isSafeInteger(cursor) || cursor < 1)) {
        throw new TypeError('Cursor riwayat tidak valid.');
      }

      const rows = cursor === undefined
        ? listLatest.all(limit + 1)
        : listBeforeId.all(cursor, limit + 1);
      const hasMore = rows.length > limit;
      const items = rows.slice(0, limit).map((row) => ({
        id: Number(row.id),
        receivedAt: Number(row.received_at),
        data: JSON.parse(row.payload_json)
      }));

      return {
        items,
        hasMore,
        nextCursor: hasMore ? items[items.length - 1].id : null
      };
    },

    close() {
      database.close();
    }
  };
}

let defaultStore;

function getSensorHistoryStore() {
  if (!defaultStore) {
    const databasePath = process.env.HEALTHBIKE_DATABASE_PATH
      || path.join(__dirname, '..', 'data', 'health-bike.sqlite');
    defaultStore = createSensorHistoryStore(databasePath);
  }
  return defaultStore;
}

module.exports = { createSensorHistoryStore, getSensorHistoryStore };
