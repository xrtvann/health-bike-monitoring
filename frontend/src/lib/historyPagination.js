const MAX_CURSOR_ID = 9223372036854775807n;
const TIMESTAMP_PATTERN = /^(\d{4})-(\d{2})-(\d{2})T([01]\d|2[0-3]):([0-5]\d):([0-5]\d)(?:\.\d{1,6})?(?:Z|[+-](?:[01]\d|2[0-3]):[0-5]\d)$/;

function isValidTimestamp(value) {
  if (typeof value !== 'string') return false;
  const match = value.match(TIMESTAMP_PATTERN);
  if (!match || !Number.isFinite(Date.parse(value))) return false;
  const [, year, month, day] = match;
  const calendarDate = new Date(Date.UTC(Number(year), Number(month) - 1, Number(day)));
  return calendarDate.getUTCFullYear() === Number(year)
    && calendarDate.getUTCMonth() === Number(month) - 1
    && calendarDate.getUTCDate() === Number(day);
}

export function parseHistoryCursor(value) {
  if (typeof value !== 'string') return null;

  let cursor;
  try {
    cursor = JSON.parse(value);
  } catch {
    return null;
  }

  if (!cursor || typeof cursor !== 'object' || Array.isArray(cursor)) return null;
  if (typeof cursor.id !== 'string' || !/^[1-9]\d{0,18}$/.test(cursor.id)) return null;
  if (BigInt(cursor.id) > MAX_CURSOR_ID || !isValidTimestamp(cursor.receivedAt)) return null;

  return { id: cursor.id, receivedAt: cursor.receivedAt };
}

export function isValidHistoryTimestamp(value) {
  return isValidTimestamp(value);
}

export function buildHistoryCursorFilter(cursor, direction) {
  const operator = direction === 'newer' ? 'gt' : 'lt';
  return `received_at.${operator}.${cursor.receivedAt},and(received_at.eq.${cursor.receivedAt},id.${operator}.${cursor.id})`;
}
