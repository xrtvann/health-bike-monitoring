import assert from 'node:assert/strict';
import { test } from 'node:test';
import { validateNewPassword } from '../src/lib/supabase/passwordValidation.js';

test('requires a password within the accepted length and a matching confirmation', () => {
  assert.notEqual(validateNewPassword('short', 'short'), '');
  assert.notEqual(validateNewPassword('a'.repeat(129), 'a'.repeat(129)), '');
  assert.notEqual(validateNewPassword('valid-password', 'different-password'), '');
  assert.equal(validateNewPassword('12345678', '12345678'), '');
  assert.equal(validateNewPassword('a'.repeat(128), 'a'.repeat(128)), '');
  assert.equal(validateNewPassword('valid-password', 'valid-password'), '');
});
