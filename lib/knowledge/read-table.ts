import type { HTMLElement } from "node-html-parser";
import { isElement, readText } from "./read-text";

type Cell = { text: string; isBold: boolean };
/** One cell for each column. A merged cell appears in every place it covers. */
type Row = Cell[];

/** Turns a table into lines. Each row becomes one line that names its columns. */
export function readTable(table: HTMLElement): string[] {
  const { rows, headerCount } = readRows(table);
  const captions = countCaptions(rows);
  const titles = rows.slice(0, captions).map(plainLine);
  const body = rows.slice(captions);
  const headers = Math.max(headerCount - captions, 0) || guessHeaderCount(body);

  const names = columnNames(body.slice(0, headers));
  const lines = body
    .slice(headers)
    .map((row) => (headers > 0 ? namedLine(row, names) : plainLine(row)));
  return [...titles, ...lines].filter(Boolean);
}

function readRows(table: HTMLElement): { rows: Row[]; headerCount: number } {
  const groups = table.childNodes.filter(isElement);
  const inHeader = groups
    .filter(({ tagName }) => tagName === "THEAD")
    .flatMap(rowsIn);
  const others = groups.flatMap((group) => {
    if (group.tagName === "TR") return [group];
    return group.tagName === "THEAD" ? [] : rowsIn(group);
  });
  return {
    rows: fillGrid([...inHeader, ...others]),
    headerCount: inHeader.length,
  };
}

function rowsIn(group: HTMLElement): HTMLElement[] {
  return group.childNodes
    .filter(isElement)
    .filter(({ tagName }) => tagName === "TR");
}

/** Puts every cell in its column, and repeats merged cells where they belong. */
function fillGrid(rows: HTMLElement[]): Row[] {
  const grid: Row[] = rows.map(() => []);
  rows.forEach((row, rowNo) => {
    let column = 0;
    for (const element of row.childNodes.filter(isElement)) {
      while (grid[rowNo][column]) column += 1;
      const cell = readCell(element);
      const width = span(element, "colspan");
      const height = span(element, "rowspan");
      for (const covered of grid.slice(rowNo, rowNo + height)) {
        for (let i = 0; i < width; i += 1) covered[column + i] = cell;
      }
      column += width;
    }
  });
  // A gap can only come from a damaged table. An empty cell takes its place.
  return grid.map((row) =>
    Array.from(row, (cell) => cell ?? { text: "", isBold: false }),
  );
}

function span(cell: HTMLElement, side: "colspan" | "rowspan"): number {
  return Math.max(Number(cell.getAttribute(side)) || 1, 1);
}

function readCell(element: HTMLElement): Cell {
  const text = readText(element.childNodes).replaceAll("\n", "; ");
  const bold = readText(element.querySelectorAll("strong")).replaceAll("\n", "; ");
  return { text, isBold: text !== "" && bold.length >= text.length };
}

/** Rows at the top with one cell across the whole table are titles, not column names. */
function countCaptions(rows: Row[]): number {
  const first = rows.findIndex((row) => distinctCells(row).length > 1);
  return Math.max(first, 0);
}

/**
 * Word doesn't always mark the row with column names, so the first row is used.
 * The exception is a list of facts, such as "Owner | HR", where only the first
 * column is bold. Its rows already name themselves.
 */
function guessHeaderCount([first, ...rest]: Row[]): number {
  if (!first || rest.length === 0) return 0;
  const isListOfFacts =
    first.length === 2 && first[0].isBold && !first[1].isBold;
  return isListOfFacts ? 0 : 1;
}

/** Joins the names when a table has two or more rows of them. */
function columnNames(headers: Row[]): string[] {
  const width = Math.max(0, ...headers.map((row) => row.length));
  return Array.from({ length: width }, (_, column) => {
    const cells = headers.map((row) => row[column]).filter(Boolean);
    return distinctCells(cells)
      .map(({ text }) => text)
      .filter(Boolean)
      .join(" ");
  });
}

function namedLine(row: Row, names: string[]): string {
  return row
    .map((cell, column) => ({ cell, name: names[column] }))
    .filter(({ cell }, column) => cell.text && row.indexOf(cell) === column)
    .map(({ cell, name }) => (name ? `${name}: ${cell.text}` : cell.text))
    .join(" | ");
}

function plainLine(row: Row): string {
  const texts = distinctCells(row)
    .map(({ text }) => text)
    .filter(Boolean);
  return texts.join(texts.length === 2 ? ": " : " | ");
}

function distinctCells(cells: Cell[]): Cell[] {
  return [...new Set(cells)];
}
