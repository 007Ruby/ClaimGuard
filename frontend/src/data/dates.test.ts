import { expect, test } from "vitest";
import { addDays, formatDate, monthGrid } from "./dates";

test("addDays crosses a month end", () => {
  expect(addDays("2026-11-28", 5)).toBe("2026-12-03");
});

test("formatDate shows the stored date", () => {
  expect(formatDate("2026-11-04")).toBe("04 Nov 2026");
});

test("monthGrid starts on Monday and contains whole weeks", () => {
  const grid = monthGrid(2026, 10);
  expect(grid[0]).toBe("2026-10-26");
  expect(grid.length % 7).toBe(0);
  expect(grid).toContain("2026-11-30");
});
