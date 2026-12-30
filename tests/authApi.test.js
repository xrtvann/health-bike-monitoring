const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const test = require('node:test');
const express = require('express');
const { createAuthStore } = require('../backend/authStore');
const { registerAuthApi } = require('../backend/authApi');
const { registerApiCors } = require('../backend/apiCors');

async function createApi(t) {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'health-bike-auth-'));
  const authStore = createAuthStore(path.join(directory, 'auth.sqlite'));
  const app = express();
  registerApiCors(app, 'http://localhost:3001');
  app.use(express.json());
  registerAuthApi(app, authStore, 'http://localhost:3001');
  const server = app.listen(0, '127.0.0.1');
  await new Promise((resolve, reject) => {
    server.once('listening', resolve);
    server.once('error', reject);
  });

  t.after(async () => {
    await new Promise((resolve, reject) => {
      server.close((error) => (error ? reject(error) : resolve()));
    });
    authStore.close();
    fs.rmSync(directory, { recursive: true, force: true });
  });

  return `http://127.0.0.1:${server.address().port}/api/auth`;
}

function sessionCookie(response) {
  const cookie = response.headers.get('set-cookie');
  return cookie ? cookie.split(';', 1)[0] : '';
}

test('signs up, creates a secure session, signs in, and signs out', async (t) => {
  const baseUrl = await createApi(t);
  const originHeader = { Origin: 'http://localhost:3001' };

  const signupResponse = await fetch(`${baseUrl}/signup`, {
    method: 'POST',
    headers: { ...originHeader, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      name: 'Bike Rider',
      email: 'Rider@example.com',
      password: 'strong-password'
    })
  });
  assert.equal(signupResponse.status, 201);
  const signupBody = await signupResponse.json();
  assert.equal(signupBody.user.name, 'Bike Rider');
  assert.equal(signupBody.user.email, 'rider@example.com');
  const cookie = sessionCookie(signupResponse);
  assert.match(signupResponse.headers.get('set-cookie'), /HttpOnly/);
  assert.match(signupResponse.headers.get('set-cookie'), /SameSite=Lax/);
  assert.match(signupResponse.headers.get('set-cookie'), /Path=\//);
  assert.ok(cookie);

  const sessionResponse = await fetch(`${baseUrl}/session`, {
    headers: { Cookie: cookie }
  });
  assert.equal(sessionResponse.status, 200);
  assert.equal((await sessionResponse.json()).user.email, 'rider@example.com');

  const failedSignin = await fetch(`${baseUrl}/signin`, {
    method: 'POST',
    headers: { ...originHeader, 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'rider@example.com', password: 'wrong-password' })
  });
  assert.equal(failedSignin.status, 401);

  const signinResponse = await fetch(`${baseUrl}/signin`, {
    method: 'POST',
    headers: { ...originHeader, 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'rider@example.com', password: 'strong-password' })
  });
  assert.equal(signinResponse.status, 200);
  assert.ok(sessionCookie(signinResponse));

  const signoutResponse = await fetch(`${baseUrl}/signout`, {
    method: 'POST',
    headers: { ...originHeader, Cookie: cookie }
  });
  assert.equal(signoutResponse.status, 204);
  assert.match(signoutResponse.headers.get('set-cookie'), /Max-Age=0/);

  const endedSessionResponse = await fetch(`${baseUrl}/session`, {
    headers: { Cookie: cookie }
  });
  assert.equal(endedSessionResponse.status, 401);
});

test('rejects invalid signup data, duplicate emails, and untrusted origins', async (t) => {
  const baseUrl = await createApi(t);
  const signup = (body, origin = 'http://localhost:3001') => fetch(`${baseUrl}/signup`, {
    method: 'POST',
    headers: { Origin: origin, 'Content-Type': 'application/json' },
    body: JSON.stringify(body)
  });

  const invalidPassword = await signup({
    name: 'Bike Rider',
    email: 'rider@example.com',
    password: 'short'
  });
  assert.equal(invalidPassword.status, 400);

  const created = await signup({
    name: 'Bike Rider',
    email: 'rider@example.com',
    password: 'strong-password'
  });
  assert.equal(created.status, 201);

  const duplicate = await signup({
    name: 'Another Rider',
    email: 'RIDER@example.com',
    password: 'strong-password'
  });
  assert.equal(duplicate.status, 409);

  const untrustedOrigin = await signup({
    name: 'Bike Rider',
    email: 'other@example.com',
    password: 'strong-password'
  }, 'http://untrusted.example');
  assert.equal(untrustedOrigin.status, 403);
});
