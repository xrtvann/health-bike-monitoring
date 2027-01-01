import assert from 'node:assert/strict';
import { test } from 'node:test';
import { getTrustedAppOrigin } from '../src/lib/supabase/recoveryRedirect.js';

test('accepts the configured HTTPS app origin and rejects untrusted callback hosts', () => {
  assert.equal(
    getTrustedAppOrigin('https://bike.example/auth/callback?code=abc', 'https://bike.example', false),
    'https://bike.example'
  );
  assert.equal(
    getTrustedAppOrigin('https://attacker.example/auth/callback?code=abc', 'https://bike.example', false),
    null
  );
});

test('requires a configured production origin and HTTPS outside local development', () => {
  assert.throws(() => getTrustedAppOrigin('https://bike.example/auth/callback', '', false), /NEXT_PUBLIC_APP_URL/);
  assert.throws(
    () => getTrustedAppOrigin('http://bike.example/auth/callback', 'http://bike.example', false),
    /HTTPS/
  );
  assert.equal(
    getTrustedAppOrigin('http://localhost:3001/auth/callback', '', true),
    'http://localhost:3001'
  );
});
