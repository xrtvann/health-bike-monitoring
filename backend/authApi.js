const { createHash, randomBytes, scrypt: scryptCallback, timingSafeEqual } = require('node:crypto');
const { promisify } = require('node:util');

const scrypt = promisify(scryptCallback);
const SESSION_COOKIE = 'healthbike_session';
const SESSION_DURATION_MS = 14 * 24 * 60 * 60 * 1000;
const SCRYPT_KEY_LENGTH = 64;

function hashToken(token) {
  return createHash('sha256').update(token).digest('hex');
}

function readSessionToken(req) {
  const cookieHeader = req.get('cookie') || '';
  for (const cookie of cookieHeader.split(';')) {
    const separator = cookie.indexOf('=');
    if (separator < 0 || cookie.slice(0, separator).trim() !== SESSION_COOKIE) continue;
    const token = cookie.slice(separator + 1).trim();
    return /^[A-Za-z0-9_-]{40,60}$/.test(token) ? token : null;
  }
  return null;
}

function setSessionCookie(res, token) {
  const attributes = [
    `${SESSION_COOKIE}=${token}`,
    'HttpOnly',
    'SameSite=Lax',
    'Path=/',
    `Max-Age=${Math.floor(SESSION_DURATION_MS / 1000)}`
  ];
  if (process.env.NODE_ENV === 'production') attributes.push('Secure');
  res.setHeader('Set-Cookie', attributes.join('; '));
}

function clearSessionCookie(res) {
  const attributes = [
    `${SESSION_COOKIE}=`,
    'HttpOnly',
    'SameSite=Lax',
    'Path=/',
    'Max-Age=0'
  ];
  if (process.env.NODE_ENV === 'production') attributes.push('Secure');
  res.setHeader('Set-Cookie', attributes.join('; '));
}

async function hashPassword(password) {
  const salt = randomBytes(16);
  const derivedKey = await scrypt(password, salt, SCRYPT_KEY_LENGTH);
  return `scrypt$${salt.toString('base64url')}$${derivedKey.toString('base64url')}`;
}

async function verifyPassword(password, passwordHash) {
  const [algorithm, encodedSalt, encodedHash] = passwordHash.split('$');
  if (algorithm !== 'scrypt' || !encodedSalt || !encodedHash) return false;
  const salt = Buffer.from(encodedSalt, 'base64url');
  const expectedHash = Buffer.from(encodedHash, 'base64url');
  if (salt.length !== 16 || expectedHash.length !== SCRYPT_KEY_LENGTH) return false;
  const actualHash = await scrypt(password, salt, SCRYPT_KEY_LENGTH);
  return timingSafeEqual(expectedHash, actualHash);
}

function normalizeEmail(value) {
  return typeof value === 'string' ? value.trim().toLowerCase() : '';
}

function validateCredentials(body, includeName) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return { error: 'Data formulir tidak valid.' };
  }
  const email = normalizeEmail(body.email);
  if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return { error: 'Alamat email tidak valid.' };
  }
  if (typeof body.password !== 'string'
    || body.password.length < 8
    || Buffer.byteLength(body.password, 'utf8') > 128) {
    return { error: 'Password harus terdiri dari minimal 8 karakter dan maksimal 128 byte.' };
  }

  let name;
  if (includeName) {
    name = typeof body.name === 'string' ? body.name.trim() : '';
    if (!name || name.length > 100) {
      return { error: 'Nama wajib diisi dan maksimal 100 karakter.' };
    }
  }
  return { name, email, password: body.password };
}

function isAllowedOrigin(req, frontendOrigin) {
  const origin = req.get('origin');
  return !origin || origin === frontendOrigin;
}

function registerAuthApi(app, authStore, frontendOrigin) {
  app.post('/api/auth/signup', async (req, res, next) => {
    if (!isAllowedOrigin(req, frontendOrigin)) {
      return res.status(403).json({ error: 'Origin tidak diizinkan.' });
    }
    const input = validateCredentials(req.body, true);
    if (input.error) return res.status(400).json({ error: input.error });

    try {
      if (authStore.findUserByEmail(input.email)) {
        return res.status(409).json({ error: 'Email sudah terdaftar.' });
      }
      const passwordHash = await hashPassword(input.password);
      let user;
      try {
        user = authStore.createUser({
          name: input.name,
          email: input.email,
          passwordHash
        });
      } catch (error) {
        if (authStore.findUserByEmail(input.email)) {
          return res.status(409).json({ error: 'Email sudah terdaftar.' });
        }
        throw error;
      }

      const token = randomBytes(32).toString('base64url');
      authStore.createSession(user.id, hashToken(token), Date.now() + SESSION_DURATION_MS);
      setSessionCookie(res, token);
      return res.status(201).json({ user });
    } catch (error) {
      return next(error);
    }
  });

  app.post('/api/auth/signin', async (req, res, next) => {
    if (!isAllowedOrigin(req, frontendOrigin)) {
      return res.status(403).json({ error: 'Origin tidak diizinkan.' });
    }
    const input = validateCredentials(req.body, false);
    if (input.error) return res.status(400).json({ error: input.error });

    try {
      const storedUser = authStore.findUserByEmail(input.email);
      if (!storedUser || !(await verifyPassword(input.password, storedUser.password_hash))) {
        return res.status(401).json({ error: 'Email atau password salah.' });
      }

      const token = randomBytes(32).toString('base64url');
      authStore.createSession(
        storedUser.id,
        hashToken(token),
        Date.now() + SESSION_DURATION_MS
      );
      setSessionCookie(res, token);
      return res.json({
        user: { id: Number(storedUser.id), name: storedUser.name, email: storedUser.email }
      });
    } catch (error) {
      return next(error);
    }
  });

  app.get('/api/auth/session', (req, res) => {
    const user = getSessionUser(req, authStore);
    if (!user) return res.status(401).json({ error: 'Sesi login tidak valid.' });
    return res.json({ user });
  });

  app.post('/api/auth/signout', (req, res) => {
    if (!isAllowedOrigin(req, frontendOrigin)) {
      return res.status(403).json({ error: 'Origin tidak diizinkan.' });
    }
    const token = readSessionToken(req);
    if (token) authStore.deleteSession(hashToken(token));
    clearSessionCookie(res);
    return res.sendStatus(204);
  });
}

function getSessionUser(req, authStore) {
  const token = readSessionToken(req);
  return token ? authStore.findSession(hashToken(token)) : null;
}

module.exports = { getSessionUser, registerAuthApi };
