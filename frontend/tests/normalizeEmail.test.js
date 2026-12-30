import assert from 'node:assert/strict';
import { test } from 'node:test';
import { normalizeEmail } from '../src/lib/supabase/normalizeEmail.js';

test('normalizes copied email input before Supabase Auth requests', () => {
  assert.equal(normalizeEmail('  Irvn@Gmail.com  '), 'irvn@gmail.com');
  assert.equal(normalizeEmail(null), '');
});
