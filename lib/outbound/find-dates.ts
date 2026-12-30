const MONTHS = "january|february|march|april|may|june|july|august|september|october|november|december".split("|");
const MONTH = MONTHS.map((month) => `${month.slice(0, 3)}(?:${month.slice(3)})?`).join("|");

const PATTERN = new RegExp(
  `\\b(?:(${MONTH})\\.?\\s+(\\d{1,2})(?:st|nd|rd|th)?(?:,?\\s+(\\d{4}))?|(\\d{1,2})(?:st|nd|rd|th)?\\s+(?:of\\s+)?(${MONTH})\\b\\.?(?:,?\\s+(\\d{4}))?|(\\d{4})-(\\d{2})-(\\d{2}))\\b|\\b\\d{1,2}[/.]\\d{1,2}[/.]\\d{2,4}\\b`,
  "gi",
);

/** Every date in a text, worded like "March 1, 2027". One that can't be read for sure stays as written. */
export function findDates(text: string): string[] {
  return [...text.matchAll(PATTERN)]
    // "May" is also an ordinary word, but not in front of a day.
    .map(([whole, monthA, dayA, yearA, dayB, monthB, yearB, year, monthNo, day]) => {
      if (year) return word(MONTHS[Number(monthNo) - 1], day, year);
      const month = monthA ?? monthB;
      if (!month) return whole;
      const name = MONTHS.find((one) => one.startsWith(month.slice(0, 3).toLowerCase()));
      return word(name, dayA ?? dayB, yearA ?? yearB);
    });
}

function word(month: string | undefined, day: string, year: string | undefined): string {
  if (!month) return `${day} ${year}`;
  return `${month[0].toUpperCase()}${month.slice(1)} ${Number(day)}${year ? `, ${year}` : ""}`;
}

/** Whether a date is one of these. A date without a year matches the same day in any year given. */
export function isKnownDate(date: string, known: (string | null)[]): boolean {
  return known.some((one) => one !== null && (one === date || (!/\d{4}$/.test(date) && one.startsWith(`${date},`))));
}
