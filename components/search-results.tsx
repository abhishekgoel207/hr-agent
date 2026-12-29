import type { PolicySection } from "@/lib/context/closest-sections";
import { documentCountryNames } from "@/lib/friendly-names";
import type { SearchResult } from "@/lib/knowledge/search-policies";
import { ColorLabel } from "./color-label";
import { ShortenedText } from "./shortened-text";

/** The sections that came back, "no policy", or why the search failed. */
export function SearchResults({ result }: { result: SearchResult }) {
  if (!result.ok) {
    return (
      <p className="mt-4 text-sm">
        <ColorLabel color="red">Search failed</ColorLabel> {result.reason}
      </p>
    );
  }
  if (result.sections.length === 0) {
    return <p className="mt-4 text-sm font-medium">No policy covers this.</p>;
  }
  return (
    <ol className="mt-6 space-y-4">
      {result.sections.map((section) => (
        <SectionEntry key={section.sectionId} section={section} />
      ))}
    </ol>
  );
}

function SectionEntry({ section }: { section: PolicySection }) {
  return (
    <li className="rounded-lg border border-gray-200 p-4 text-sm">
      <h3 className="font-medium wrap-anywhere">
        {section.sectionTitle ?? "Before the first heading"}
      </h3>
      <p className="mt-1 mb-3 text-gray-600 wrap-anywhere">
        {section.title}, version {section.versionNo} ·{" "}
        {documentCountryNames[section.country]} · Score{" "}
        {section.score.toFixed(2)}
      </p>
      <ShortenedText text={section.content} />
    </li>
  );
}
