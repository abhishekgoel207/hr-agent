import type { EmployeeRow } from "@/lib/db/employees";
import { formatDate } from "@/lib/format-date";
import { countryNames, employmentTypeNames } from "@/lib/friendly-names";
import { StatusLabel } from "./status-label";

type Column = {
  label: string;
  show: (person: EmployeeRow) => React.ReactNode;
  /** Typed by people, so it can be any length and is allowed to wrap. */
  freeText?: boolean;
};

const columns: Column[] = [
  {
    label: "Name",
    show: (p) => `${p.firstName} ${p.lastName}`,
    freeText: true,
  },
  {
    label: "Designation",
    show: (p) => p.designation?.trim(),
    freeText: true,
  },
  {
    label: "Employment type",
    show: (p) => p.employmentType && employmentTypeNames[p.employmentType],
  },
  { label: "Country", show: (p) => p.country && countryNames[p.country] },
  { label: "Start date", show: (p) => p.startDate && formatDate(p.startDate) },
  { label: "Status", show: (p) => <StatusLabel status={p.status} /> },
];

/** A table on wide screens. On a phone, each person becomes a small card. */
export function EmployeeTable({ employees }: { employees: EmployeeRow[] }) {
  return (
    <table className="block w-full text-left text-sm md:table">
      <thead className="hidden md:table-header-group">
        <tr className="border-b border-gray-200 text-gray-600">
          {columns.map(({ label }) => (
            <th key={label} className="py-2 pr-4 font-medium whitespace-nowrap">
              {label}
            </th>
          ))}
        </tr>
      </thead>
      <tbody className="block space-y-3 md:table-row-group">
        {employees.map((person, index) => (
          <EmployeeEntry key={index} person={person} />
        ))}
      </tbody>
    </table>
  );
}

function EmployeeEntry({ person }: { person: EmployeeRow }) {
  return (
    <tr className="block rounded-lg border border-gray-200 p-4 md:table-row md:rounded-none md:border-0 md:border-b">
      {columns.map(({ label, show, freeText }) => (
        <td
          key={label}
          className="grid grid-cols-[8rem_1fr] py-1 first:font-medium md:table-cell md:py-3 md:pr-4"
        >
          <span className="font-normal text-gray-600 md:hidden">{label}</span>
          <span className={freeText ? "wrap-anywhere" : "whitespace-nowrap"}>
            {show(person) || "—"}
          </span>
        </td>
      ))}
    </tr>
  );
}
