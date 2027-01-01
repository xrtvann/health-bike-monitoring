import assert from 'node:assert/strict';
import { test } from 'node:test';
import { getAuthErrorMessage } from '../src/lib/supabase/authErrorMessage.js';

test('shows clear Indonesian messages for common sign-in and signup errors', () => {
  assert.equal(
    getAuthErrorMessage({ code: 'invalid_credentials' }, false),
    'Email atau kata sandi belum benar. Periksa kembali lalu coba lagi.'
  );
  assert.equal(
    getAuthErrorMessage({ message: 'User already registered' }, true),
    'Email ini sudah digunakan. Coba masuk atau gunakan email lain.'
  );
  assert.equal(
    getAuthErrorMessage({ code: 'weak_password' }, true),
    'Kata sandi belum cukup kuat. Coba gunakan lebih banyak karakter dan gabungkan huruf serta angka.'
  );
  assert.equal(
    getAuthErrorMessage({ message: 'Email not confirmed' }, false),
    'Email Anda belum dikonfirmasi. Buka tautan di email konfirmasi, lalu coba masuk.'
  );
});

test('does not expose technical details for unrecognized or connection errors', () => {
  assert.equal(
    getAuthErrorMessage({ message: 'Failed to fetch: internal network details' }, true),
    'Tidak dapat terhubung. Periksa koneksi internet Anda, lalu coba lagi.'
  );
  assert.equal(
    getAuthErrorMessage({ code: 'unexpected_error', message: 'private server detail' }, false),
    'Belum berhasil masuk. Silakan coba lagi.'
  );
});
