const DEFAULT_SIGNIN_MESSAGE = 'Belum berhasil masuk. Silakan coba lagi.';
const DEFAULT_SIGNUP_MESSAGE = 'Akun belum berhasil dibuat. Silakan coba lagi.';

export function getAuthErrorMessage(error, isSignup) {
  const code = error && typeof error.code === 'string' ? error.code.toLowerCase() : '';
  const message = error && typeof error.message === 'string' ? error.message.toLowerCase() : '';
  const details = `${code} ${message}`;

  if (/email_not_confirmed|email not confirmed/.test(details)) {
    return 'Email Anda belum dikonfirmasi. Buka tautan di email konfirmasi, lalu coba masuk.';
  }
  if (/user_already_exists|already registered|already been registered/.test(details)) {
    return 'Email ini sudah digunakan. Coba masuk atau gunakan email lain.';
  }
  if (/email_address_invalid|unable to validate email address|invalid email/.test(details)) {
    return 'Format email belum benar. Periksa kembali alamat email Anda.';
  }
  if (/weak_password|password should|password is too short/.test(details)) {
    return 'Kata sandi belum cukup kuat. Coba gunakan lebih banyak karakter dan gabungkan huruf serta angka.';
  }
  if (/over_email_send_rate_limit|over_request_rate_limit|rate_limit|too many requests/.test(details)) {
    return 'Terlalu banyak percobaan. Tunggu sebentar, lalu coba lagi.';
  }
  if (/signup_disabled|signups not allowed|registration.*disabled/.test(details)) {
    return 'Pendaftaran akun sedang tidak tersedia. Coba lagi nanti.';
  }
  if (/failed to fetch|fetch failed|network|connection|timed? ?out|load failed/.test(details)) {
    return 'Tidak dapat terhubung. Periksa koneksi internet Anda, lalu coba lagi.';
  }
  if (/invalid_credentials|invalid login credentials/.test(details)) {
    return 'Email atau kata sandi belum benar. Periksa kembali lalu coba lagi.';
  }

  return isSignup ? DEFAULT_SIGNUP_MESSAGE : DEFAULT_SIGNIN_MESSAGE;
}
