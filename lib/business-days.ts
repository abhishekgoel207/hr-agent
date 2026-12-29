/** The candidate must accept at least this many business days before the start date. */
const ACCEPTANCE_DAYS = 3;

/** The last day to accept an offer. Dates are text, such as "2027-03-01". */
export function acceptByDate(startDate: string): string {
  let date = startDate;
  let daysLeft = ACCEPTANCE_DAYS;
  while (daysLeft > 0) {
    date = dayBefore(date);
    if (isBusinessDay(date)) daysLeft -= 1;
  }
  return date;
}

/** Monday to Friday for now. Holidays can be added here later. */
export function isBusinessDay(date: string): boolean {
  const weekday = new Date(date).getUTCDay();
  return weekday !== 0 && weekday !== 6;
}

function dayBefore(date: string): string {
  const day = new Date(date);
  day.setUTCDate(day.getUTCDate() - 1);
  return day.toISOString().slice(0, 10);
}
