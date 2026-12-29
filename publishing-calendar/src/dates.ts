export function dayKey(date: Date) {
  return [
    String(date.getFullYear()).padStart(4, "0"),
    String(date.getMonth() + 1).padStart(2, "0"),
    String(date.getDate()).padStart(2, "0"),
  ].join("-");
}

export function shiftDay(date: Date, days: number) {
  const local = new Date(date);
  local.setDate(local.getDate() + days);
  return local;
}

export function weekStart(date: Date) {
  const monday = shiftDay(date, -((date.getDay() + 6) % 7));
  monday.setHours(0, 0, 0, 0);
  return monday;
}

export function weekRange(date: Date) {
  const monday = weekStart(date);
  return { from: monday.toISOString(), until: shiftDay(monday, 7).toISOString() };
}
