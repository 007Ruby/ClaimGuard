import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { expect, test } from "vitest";

function sourceFiles(folder: string): string[] {
  return readdirSync(folder).flatMap((name) => {
    const path = join(folder, name);
    if (statSync(path).isDirectory()) return sourceFiles(path);
    return /\.tsx?$/.test(name) && !name.endsWith(".test.ts") ? [path] : [];
  });
}

test("no source file renders raw HTML", () => {
  const offenders = sourceFiles("src").filter((path) => readFileSync(path, "utf8").includes("dangerouslySetInnerHTML"));
  expect(offenders).toEqual([]);
});

test("no sample data remains in the app", () => {
  const offenders = sourceFiles("src").filter((path) => /createSampleWorkspace|useWorkspace/.test(readFileSync(path, "utf8")));
  expect(offenders).toEqual([]);
});
