import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_TIME_FORMAT,
  formatClockTime,
  formatDateTime,
  isValidTheme,
  isValidTimeFormat
} from '../src/lib/preferences.js';

test('preference values accept only supported options', () => {
  assert.equal(isValidTheme('light'), true);
  assert.equal(isValidTheme('dark'), true);
  assert.equal(isValidTheme('system'), false);
  assert.equal(isValidTimeFormat('24h'), true);
  assert.equal(isValidTimeFormat('12h'), true);
  assert.equal(isValidTimeFormat('18h'), false);
});

test('clock and date-time formatting honor the saved 12-hour setting', () => {
  const timestamp = new Date(2027, 0, 1, 13, 5, 9);
  const clock24 = formatClockTime(timestamp, DEFAULT_TIME_FORMAT);
  const clock12 = formatClockTime(timestamp, '12h');

  assert.match(clock24, /13/);
  assert.notEqual(clock12, clock24);
  assert.match(formatDateTime(timestamp, '12h'), /2027/);
  assert.notEqual(formatDateTime(timestamp, '12h'), formatDateTime(timestamp, '24h'));
});
