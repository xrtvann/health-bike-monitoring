const assert = require('node:assert/strict');
const test = require('node:test');
const { isBuzzerActive, parseBpmThreshold } = require('../backend/buzzerRule');

test('buzzer turns on only when BPM is strictly above the configured threshold', () => {
  assert.equal(isBuzzerActive(108, 170), false);
  assert.equal(isBuzzerActive(170, 170), false);
  assert.equal(isBuzzerActive(171, 170), true);
  assert.equal(isBuzzerActive(171, 170.85), true);
});

test('threshold parser defaults to 170 when no threshold is configured', () => {
  assert.equal(parseBpmThreshold(undefined), 170);
});

test('threshold parser rejects malformed and out-of-range values', () => {
  assert.throws(() => parseBpmThreshold('NaN'), /HEALTHBIKE_BPM_THRESHOLD/);
  assert.throws(() => parseBpmThreshold(''), /HEALTHBIKE_BPM_THRESHOLD/);
  assert.throws(() => parseBpmThreshold('301'), /antara 0 dan 300/);
});

test('threshold parser preserves fractional thresholds', () => {
  assert.equal(parseBpmThreshold('170.85'), 170.85);
});
