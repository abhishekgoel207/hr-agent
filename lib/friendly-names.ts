import type { Country, EmploymentType } from "./db/schema";

/** How stored values are worded on screen. */

export const employmentTypeNames: Record<EmploymentType, string> = {
  full_time: "Full-time",
  contractor: "Contractor",
};

export const countryNames: Record<Country, string> = {
  IN: "India",
  US: "United States",
};
