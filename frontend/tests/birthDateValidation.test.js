import assert from 'node:assert/strict';
import { test } from 'node:test';
import { isValidBirthDate } from '../src/lib/supabase/birthDateValidation.js';

test('accepts dates at least one year before today', () => {
  const today = new Date(2027, 0, 1);
  assert.equal(isValidBirthDate('2000-02-29', today), true);
  assert.equal(isValidBirthDate('2026-01-01', today), true);
});

test('rejects dates less than one year before today', () => {
  const today = new Date(2027, 0, 1);
  assert.equal(isValidBirthDate('', today), false);
  assert.equal(isValidBirthDate('2027-02-29', today), false);
  assert.equal(isValidBirthDate('2026-01-02', today), false);
  assert.equal(isValidBirthDate('2027-01-01', today), false);
  assert.equal(isValidBirthDate('2027-01-02', today), false);
});

test('uses the last valid day when the previous year has no leap day', () => {
  assert.equal(isValidBirthDate('2024-02-28', new Date(2025, 1, 28)), true);
  assert.equal(isValidBirthDate('2024-02-29', new Date(2025, 1, 28)), false);
});
