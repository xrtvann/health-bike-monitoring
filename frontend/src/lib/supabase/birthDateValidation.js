export function isValidBirthDate(value, today = new Date()) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false;
  }

  const parsedDate = new Date(`${value}T00:00:00.000Z`);
  if (Number.isNaN(parsedDate.getTime()) || parsedDate.toISOString().slice(0, 10) !== value) {
    return false;
  }

  const minimumBirthYear = today.getFullYear() - 1;
  const minimumBirthMonth = today.getMonth() + 1;
  const daysInMinimumBirthMonth = new Date(
    minimumBirthYear,
    minimumBirthMonth,
    0
  ).getDate();
  const minimumBirthDateString = [
    String(minimumBirthYear).padStart(4, '0'),
    String(minimumBirthMonth).padStart(2, '0'),
    String(Math.min(today.getDate(), daysInMinimumBirthMonth)).padStart(2, '0')
  ].join('-');

  return value <= minimumBirthDateString;
}
