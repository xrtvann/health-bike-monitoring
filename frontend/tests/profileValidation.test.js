import assert from 'node:assert/strict';
import { test } from 'node:test';
import { isValidProfileName, normalizeProfileName } from '../src/lib/supabase/profileValidation.js';

test('normalizes and validates profile names', () => {
  assert.equal(normalizeProfileName('  Alice Rider  '), 'Alice Rider');
  assert.equal(isValidProfileName(' Alice Rider '), true);
  assert.equal(isValidProfileName('   '), false);
  assert.equal(isValidProfileName('a'.repeat(101)), false);
});
