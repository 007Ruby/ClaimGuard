import { expect, test } from "vitest";
import { findQuote } from "./quote";

const TEXT = "The Contractor shall give notice\nnot later than 28 days after he became aware.";

test("finds a quote across a line break and in any case", () => {
  const found = findQuote(TEXT, "NOT later than 28 days after");
  expect(found && TEXT.slice(found.start, found.end)).toBe("not later than 28 days after");
  expect(findQuote(TEXT, "give notice not later")).not.toBeNull();
});

test("treats quote characters literally", () => {
  expect(findQuote("Pay (in full) by day 56.", "(in full)")).toEqual({ start: 4, end: 13 });
});

test("returns nothing for missing or empty quotes", () => {
  expect(findQuote(TEXT, "42 days")).toBeNull();
  expect(findQuote(TEXT, "   ")).toBeNull();
});
