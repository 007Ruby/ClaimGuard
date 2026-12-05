import { screen, within } from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";
import { renderInProject } from "../test/project";
import { stubApi } from "../test/stubApi";
import { AiFeedback } from "./AiFeedback";

const P = "/api/projects/p1";

afterEach(() => vi.unstubAllGlobals());

test("lists your reports with their status", async () => {
  stubApi({
    [`GET ${P}/reports/`]: [{
      id: "r1", kind: "wrong_source", kind_label: "Due date source marked wrong", comment: "Wrong clause",
      escalated: true, status: "fixed", status_label: "Fixed", created_at: "2026-12-04T09:00:00Z",
    }],
  });
  renderInProject(<AiFeedback projectId="p1" />);
  const row = (await screen.findByText("Due date source marked wrong")).closest("tr")!;
  expect(within(row).getByText("Wrong clause")).toBeInTheDocument();
  expect(within(row).getByText("Yes")).toBeInTheDocument();
  expect(within(row).getByText("Fixed")).toBeInTheDocument();
});

test("says when there are none", async () => {
  stubApi({ [`GET ${P}/reports/`]: [] });
  renderInProject(<AiFeedback projectId="p1" />);
  expect(await screen.findByText("No reports yet.")).toBeInTheDocument();
});
