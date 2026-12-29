/** Where the manager works. It decides what "today" is. */
export const TIME_ZONE = "America/Los_Angeles";

/** Today's date as text, such as "2027-03-01". */
export function today(): string {
  // The Swedish format happens to be the one that databases use.
  return new Intl.DateTimeFormat("sv-SE", { timeZone: TIME_ZONE }).format();
}

/** Turns "2027-03-01" into "Monday, March 1, 2027". */
export function longDate(date: string): string {
  return new Intl.DateTimeFormat("en-US", {
    dateStyle: "full",
    timeZone: "UTC",
  }).format(new Date(date));
}
