const months = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];

/**
 * Turns a stored date such as "2027-03-01" into "Mar 1, 2027".
 * It works on the text itself, so no time zone can shift the day.
 */
export function formatDate(storedDate: string): string {
  const [year, month, day] = storedDate.split("-");
  return `${months[Number(month) - 1]} ${Number(day)}, ${year}`;
}
