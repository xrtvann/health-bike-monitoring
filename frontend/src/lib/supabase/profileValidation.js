export function normalizeProfileName(value) {
  return typeof value === 'string' ? value.trim() : '';
}

export function isValidProfileName(value) {
  const name = normalizeProfileName(value);
  return name.length > 0 && name.length <= 100;
}
