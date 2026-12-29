"use client";

import { useState } from "react";

const SHORT_LENGTH = 300;

/** Shows the start of a long text, and the rest on request. */
export function ShortenedText({ text }: { text: string }) {
  const [isOpen, setIsOpen] = useState(false);
  const isLong = text.length > SHORT_LENGTH;

  return (
    <>
      <p className="whitespace-pre-wrap wrap-anywhere">
        {isLong && !isOpen ? `${text.slice(0, SHORT_LENGTH).trimEnd()}…` : text}
      </p>
      {isLong && (
        <button
          type="button"
          aria-expanded={isOpen}
          onClick={() => setIsOpen(!isOpen)}
          className="mt-2 font-medium underline"
        >
          {isOpen ? "Show less" : "Show more"}
        </button>
      )}
    </>
  );
}
