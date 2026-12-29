type AiResultDetailsProps = {
  lines: string[];
  seconds: number;
  /** In US dollars, or null when OpenRouter didn't report it. */
  cost: number | null;
};

// These costs are tiny, so this keeps their first digits instead of rounding to cents.
const dollars = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  maximumSignificantDigits: 3,
});

/** What came back from an AI test, then how long it took and what it cost. */
export function AiResultDetails({ lines, seconds, cost }: AiResultDetailsProps) {
  return (
    <>
      {lines.map((line) => (
        <p key={line} className="whitespace-pre-wrap">
          {line}
        </p>
      ))}
      <p className="mt-1 text-gray-600">
        Time: {seconds.toFixed(1)} seconds. Cost:{" "}
        {cost === null ? "not reported" : dollars.format(cost)}.
      </p>
    </>
  );
}
