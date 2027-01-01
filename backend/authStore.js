const fs = require('node:fs');
const path = require('node:path');
const { DatabaseSync } = require('node:sqlite');

function createAuthStore(databasePath) {
  fs.mkdirSync(path.dirname(databasePath), { recursive: true });

  const database = new DatabaseSync(databasePath);
  database.exec(`
    PRAGMA journal_mode = WAL;
    PRAGMA foreign_keys = ON;
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      email TEXT NOT NULL COLLATE NOCASE UNIQUE,
      password_hash TEXT NOT NULL,
      created_at INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS auth_sessions (
      token_hash TEXT PRIMARY KEY,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      expires_at INTEGER NOT NULL,
      created_at INTEGER NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_auth_sessions_expires_at
      ON auth_sessions (expires_at);
  `);

  const insertUser = database.prepare(
    'INSERT INTO users (name, email, password_hash, created_at) VALUES (?, ?, ?, ?)'
  );
  const findUserByEmail = database.prepare(
    'SELECT id, name, email, password_hash FROM users WHERE email = ?'
  );
  const findUserById = database.prepare(
    'SELECT id, name, email FROM users WHERE id = ?'
  );
  const insertSession = database.prepare(
    'INSERT INTO auth_sessions (token_hash, user_id, expires_at, created_at) VALUES (?, ?, ?, ?)'
  );
  const findSession = database.prepare(`
    SELECT users.id, users.name, users.email
    FROM auth_sessions
    JOIN users ON users.id = auth_sessions.user_id
    WHERE auth_sessions.token_hash = ? AND auth_sessions.expires_at > ?
  `);
  const deleteSession = database.prepare(
    'DELETE FROM auth_sessions WHERE token_hash = ?'
  );
  const deleteExpiredSessions = database.prepare(
    'DELETE FROM auth_sessions WHERE expires_at <= ?'
  );

  return {
    createUser({ name, email, passwordHash }, createdAt = Date.now()) {
      const result = insertUser.run(name, email, passwordHash, createdAt);
      return {
        id: Number(result.lastInsertRowid),
        name,
        email
      };
    },

    findUserByEmail(email) {
      return findUserByEmail.get(email) || null;
    },

    findUserById(userId) {
      return findUserById.get(userId) || null;
    },

    createSession(userId, tokenHash, expiresAt, createdAt = Date.now()) {
      deleteExpiredSessions.run(createdAt);
      insertSession.run(tokenHash, userId, expiresAt, createdAt);
    },

    findSession(tokenHash, now = Date.now()) {
      deleteExpiredSessions.run(now);
      return findSession.get(tokenHash, now) || null;
    },

    deleteSession(tokenHash) {
      deleteSession.run(tokenHash);
    },

    close() {
      database.close();
    }
  };
}

function getAuthStore() {
  const databasePath = process.env.HEALTHBIKE_DATABASE_PATH
    || path.join(__dirname, '..', 'data', 'health-bike.sqlite');
  return createAuthStore(databasePath);
}

module.exports = { createAuthStore, getAuthStore };
