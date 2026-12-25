const vietnamCalendar = new Intl.DateTimeFormat('sv-SE', {
  timeZone: 'Asia/Ho_Chi_Minh',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

export function inspectionToday(now = new Date()) {
  return vietnamCalendar.format(now);
}

// MySQL stores the inspection schedule as a local datetime.
export function scheduleDay(date: Date) {
  return [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, '0'),
    String(date.getDate()).padStart(2, '0'),
  ].join('-');
}

export function inspectionDay(date: Date) {
  return vietnamCalendar.format(date);
}
