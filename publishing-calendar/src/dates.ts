export function dayKey(date: Date) {
  return [
    String(date.getFullYear()).padStart(4, "0"),
    String(date.getMonth() + 1).padStart(2, "0"),
    String(date.getDate()).padStart(2, "0"),
  ].join("-");
}

export function monthStart(date: Date, offset = 0) {
  const month = new Date(date);
  month.setMonth(month.getMonth() + offset, 1);
  month.setHours(0, 0, 0, 0);
  return month;
}

export function monthRange(date: Date) {
  return { from: monthStart(date).toISOString(), until: monthStart(date, 1).toISOString() };
}

export function monthDays(date: Date) {
  const first = monthStart(date);
  const last = monthStart(date, 1);
  last.setDate(0);
  const days = Array.from({ length: last.getDate() }, (_, offset) => {
    const day = new Date(first);
    day.setDate(offset + 1);
    return day;
  });
  return { leading: (first.getDay() + 6) % 7, days };
}
