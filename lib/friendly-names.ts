import type { DocumentCountry, DocumentKind } from "./context/schema";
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

export const documentKindNames: Record<DocumentKind, string> = {
  policy: "Policy",
  template: "Template",
};

export const documentCountryNames: Record<DocumentCountry, string> = {
  ...countryNames,
  BOTH: "Both",
};
