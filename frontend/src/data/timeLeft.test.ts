import { expect, test } from "vitest";
import { daysUntil, monthLabel, timeLeft } from "./dates";

const today = new Date(2026, 11, 10, 18, 30);

test("counts whole days, whatever the time of day", () => {
  expect(daysUntil("2026-12-10", today)).toBe(0);
  expect(daysUntil("2026-12-24", today)).toBe(14);
  expect(daysUntil("2026-12-08", today)).toBe(-2);
});

test("says how long is left and how urgent it is", () => {
  expect(timeLeft("2026-12-10", today)).toEqual({ text: "due today", urgency: "due" });
  expect(timeLeft("2026-12-11", today)).toEqual({ text: "due tomorrow", urgency: "due" });
  expect(timeLeft("2026-12-17", today)).toEqual({ text: "in 7 days", urgency: "due" });
  expect(timeLeft("2026-12-25", today)).toEqual({ text: "in 15 days", urgency: "soon" });
  expect(timeLeft("2027-01-19", today)).toEqual({ text: "in 40 days", urgency: "later" });
  expect(timeLeft("2026-12-09", today)).toEqual({ text: "1 day late", urgency: "due" });
  expect(timeLeft("2026-12-01", today)).toEqual({ text: "9 days late", urgency: "due" });
});

test("names a month for timeline headings", () => {
  expect(monthLabel("2026-12-04")).toBe("December 2026");
});
