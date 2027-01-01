export const DEFAULT_THEME = 'light';
export const DEFAULT_TIME_FORMAT = '24h';
export const THEME_COOKIE_NAME = 'healthbike_theme';

export function isValidTheme(value) {
  return value === 'light' || value === 'dark';
}

export function isValidTimeFormat(value) {
  return value === '24h' || value === '12h';
}

export function formatClockTime(timestamp, timeFormat = DEFAULT_TIME_FORMAT) {
  return new Date(timestamp).toLocaleTimeString('id-ID', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: timeFormat === '12h'
  });
}

export function formatDateTime(timestamp, timeFormat = DEFAULT_TIME_FORMAT) {
  return new Date(timestamp).toLocaleString('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: timeFormat === '12h'
  });
}
