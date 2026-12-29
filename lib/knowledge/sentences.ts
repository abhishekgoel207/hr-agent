const segmenter = new Intl.Segmenter("en", { granularity: "sentence" });

/** A full stop after one of these, or after a single letter, doesn't end a sentence. */
const abbreviation =
  /(?:^|[\s("“])(?:[a-z]|(?:[a-z]\.)+[a-z]|etc|vs|no|nos|sec|art|para|dept|approx|mr|mrs|ms|dr|st|inc|ltd|co|corp)\.\s*$/i;

/** Splits a text into sentences. Spaces and line breaks stay with the sentence before them. */
export function splitSentences(text: string): string[] {
  const sentences: string[] = [];
  for (const { segment } of segmenter.segment(text)) {
    const previous = sentences.at(-1);
    if (previous !== undefined && abbreviation.test(previous)) {
      sentences[sentences.length - 1] = previous + segment;
    } else {
      sentences.push(segment);
    }
  }
  return sentences;
}
