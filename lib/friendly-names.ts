import type { DocumentCountry, DocumentKind } from "./context/schema";
import type {
  Country,
  EmploymentType,
  EngagedThrough,
  LetterStatus,
} from "./db/schema";

/** How stored values are worded on screen. */

export const employmentTypeNames: Record<EmploymentType, string> = {
  full_time: "Full-time",
  contractor: "Contractor",
};

export const countryNames: Record<Country, string> = {
  IN: "India",
  US: "United States",
};

export const engagedThroughNames: Record<EngagedThrough, string> = {
  independent: "Independent",
  parent_company: "Parent company",
};

export const letterStatusNames: Record<LetterStatus, string> = {
  draft: "Draft",
  waiting_approval: "Waiting for approval",
  approved: "Approved",
  sent: "Sent",
  replaced: "Replaced",
  accepted: "Accepted",
};

export const documentKindNames: Record<DocumentKind, string> = {
  policy: "Policy",
  template: "Template",
};

export const documentCountryNames: Record<DocumentCountry, string> = {
  ...countryNames,
  BOTH: "Both",
};
