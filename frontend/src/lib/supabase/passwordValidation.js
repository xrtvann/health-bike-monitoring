export function validateNewPassword(password, confirmation) {
  if (typeof password !== 'string' || password.length < 8) {
    return 'Gunakan kata sandi dengan setidaknya 8 karakter.';
  }
  if (password.length > 128) {
    return 'Kata sandi maksimal 128 karakter.';
  }
  if (password !== confirmation) {
    return 'Kata sandi dan konfirmasinya belum sama. Periksa kembali keduanya.';
  }
  return '';
}
