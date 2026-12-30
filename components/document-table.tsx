import type { DocumentRow } from "@/lib/context/documents";
import {
  documentCountryNames,
  documentKindNames,
  employmentTypeNames,
} from "@/lib/friendly-names";
import { googleDocLink } from "@/lib/links";
import { DocumentStatus } from "./document-status";
import { LocalTime } from "./local-time";

type Column = {
  label: string;
  show: (document: DocumentRow) => React.ReactNode;
  /** Can be any length, so it is allowed to wrap. */
  wraps?: boolean;
};

const columns: Column[] = [
  { label: "Title", show: (d) => d.title, wraps: true },
  { label: "Kind", show: (d) => documentKindNames[d.kind] },
  { label: "Country", show: (d) => documentCountryNames[d.country] },
  {
    label: "Employment type",
    show: (d) =>
      d.employmentType
        ? employmentTypeNames[d.employmentType]
        : d.kind === "template" && "Any",
  },
  { label: "Version", show: (d) => d.versionNo },
  {
    label: "Status",
    show: (d) => <DocumentStatus status={d.indexStatus} isActive={d.isActive} />,
  },
  { label: "Sections", show: (d) => d.sectionCount || null },
  {
    label: "Uploaded",
    show: (d) => <LocalTime time={d.createdAt.toISOString()} />,
    wraps: true,
  },
  { label: "Original", show: (d) => <OriginalLink document={d} /> },
];

/** A table on wide screens. On smaller ones, each document becomes a card. */
export function DocumentTable({ documents }: { documents: DocumentRow[] }) {
  return (
    <table className="block w-full text-left text-sm lg:table">
      <thead className="hidden lg:table-header-group">
        <tr className="border-b border-gray-200 text-gray-600">
          {columns.map(({ label }) => (
            <th key={label} className="py-2 pr-4 align-bottom font-medium">
              {label}
            </th>
          ))}
        </tr>
      </thead>
      <tbody className="block space-y-3 lg:table-row-group">
        {documents.map((document) => (
          <DocumentEntry key={document.id} document={document} />
        ))}
      </tbody>
    </table>
  );
}

function DocumentEntry({ document }: { document: DocumentRow }) {
  return (
    <tr className="block rounded-lg border border-gray-200 p-4 lg:table-row lg:rounded-none lg:border-0 lg:border-b">
      {columns.map(({ label, show, wraps }) => (
        <td
          key={label}
          className="grid grid-cols-[8rem_1fr] py-1 first:font-medium lg:table-cell lg:py-3 lg:pr-4"
        >
          <span className="font-normal text-gray-600 lg:hidden">{label}</span>
          <span className={wraps ? "wrap-anywhere" : "whitespace-nowrap"}>
            {show(document) || "—"}
          </span>
        </td>
      ))}
    </tr>
  );
}

function OriginalLink({ document }: { document: DocumentRow }) {
  const { driveFileId, kind, isActive } = document;
  const isEditable = kind === "template" && isActive;

  return (
    <a
      href={
        isEditable
          ? googleDocLink(driveFileId)
          : `https://drive.google.com/file/d/${encodeURIComponent(driveFileId)}/view`
      }
      target="_blank"
      rel="noreferrer"
      className="font-medium underline"
    >
      {isEditable ? "Edit in Drive" : "Open"}
    </a>
  );
}
