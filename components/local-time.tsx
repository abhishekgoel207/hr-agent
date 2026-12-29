"use client";

import { Suspense, use } from "react";
import { browser } from "react-dom";

type TimeProps = {
  /** A moment such as "2026-12-29T07:42:10.000Z". */
  time: string;
};

/** Shows a moment in the visitor's own time zone, which only their browser knows. */
export function LocalTime({ time }: TimeProps) {
  return (
    <Suspense fallback={<time dateTime={time}>{inUtc(time)}</time>}>
      <BrowserTime time={time} />
    </Suspense>
  );
}

function BrowserTime({ time }: TimeProps) {
  use(browser());
  return <time dateTime={time}>{new Date(time).toLocaleString()}</time>;
}

/** Shown for an instant, until the browser takes over. */
function inUtc(time: string): string {
  return `${time.slice(0, 16).replace("T", " ")} UTC`;
}
