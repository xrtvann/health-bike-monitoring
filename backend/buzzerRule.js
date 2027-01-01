function parseBpmThreshold(value = '170') {
  if (typeof value !== 'string' || !/^(?:\d+(?:\.\d*)?|\.\d+)$/.test(value.trim())) {
    throw new TypeError('HEALTHBIKE_BPM_THRESHOLD harus berupa angka dari konfigurasi server.');
  }

  const threshold = Number(value);
  if (!Number.isFinite(threshold) || threshold < 0 || threshold > 300) {
    throw new RangeError('Ambang BPM harus berada antara 0 dan 300.');
  }

  return threshold;
}

function isBuzzerActive(bpm, threshold) {
  if (!Number.isFinite(bpm) || !Number.isFinite(threshold)) {
    throw new TypeError('BPM dan ambang harus berupa angka valid.');
  }

  return bpm > threshold;
}

module.exports = { isBuzzerActive, parseBpmThreshold };
