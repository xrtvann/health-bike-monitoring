import assert from 'node:assert/strict';
import { test } from 'node:test';
import { AuthSessionMissingError } from '@supabase/supabase-js';
import { isAuthSessionMissingError } from '../src/lib/supabase/authSession.js';

test('recognizes a missing Supabase auth session separately from other errors', () => {
  assert.equal(isAuthSessionMissingError(new AuthSessionMissingError()), true);
  assert.equal(isAuthSessionMissingError(new Error('Network request failed')), false);
  assert.equal(isAuthSessionMissingError(null), false);
});
