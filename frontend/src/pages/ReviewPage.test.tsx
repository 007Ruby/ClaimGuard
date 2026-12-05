import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, expect, test, vi } from "vitest";
import { App } from "../App";
import { renderApp } from "../test/render";
import { stubApi } from "../test/stubApi";
import { ReviewPage } from "./ReviewPage";

const USER = { id: "1", username: "ruby", email: "", display_name: "Ruby", role: "admin", company_name: "Threadline" };
const PROJECT = { id: "p1", name: "Marina", employer_name: "", contractor_name: "", engineer_name: "", my_role: "manager", can_manage: true };
const LISTED = {
  id: "r1", kind: "wrong_source", kind_label: "Due date source marked wrong", comment: "This is 20.2", status: "open",
  status_label: "Open", company: "BuildCo", project_name: "Reem Gardens", reporter: "demo", created_at: "2026-12-04T09:00:00Z",
};
const DETAIL = {
  ...LISTED, staff_note: "", reviewed_by: null, reviewed_at: null,
  snapshot: {
    type: "due_date", ai: { provider: "openai", chat_model: "model-x", contract_context_mode: "hybrid" },
    due_date: {
      action: "Give notice", due_date: "2026-12-01", start_date: "2026-11-03", period_days: 28, day_basis: "calendar",
      origin: "ai", reason: "Delay started it.", clause: { chunk_id: "k2", label: "Part I, 20.1", quote: "not later than 28 days" },
      start_record: { title: "Drawings late", date: "2026-11-03" },
    },
    clause_text: "Full clause words", start_record_text: "Pour on hold", status_reason: "",
  },
};

afterEach(() => vi.unstubAllGlobals());

test("only staff see the Review link", async () => {
  stubApi({ "GET /api/auth/me/": { ...USER, is_staff: true }, "GET /api/projects/": [PROJECT] });
  renderApp(<App />);
  expect(await screen.findByRole("link", { name: "Review" })).toHaveAttribute("href", "/review");
});

test("other people see neither the link nor the reports", async () => {
  const api = stubApi({ "GET /api/auth/me/": { ...USER, is_staff: false }, "GET /api/projects/": [PROJECT] });
  renderApp(<App />, "/review");
  expect(await screen.findByText("This page is for the Threadline team.")).toBeInTheDocument();
  expect(screen.queryByRole("link", { name: "Review" })).toBeNull();
  expect(api.sent("GET /api/review/reports/?status=open")).toEqual([]);
});

test("staff open a report to see the comment and what the AI relied on, then review it", async () => {
  const api = stubApi({
    "GET /api/auth/me/": { ...USER, is_staff: true },
    "GET /api/review/reports/?status=open": [LISTED],
    "GET /api/review/reports/r1/": DETAIL,
    "PATCH /api/review/reports/r1/": DETAIL,
  });
  renderApp(<ReviewPage />);
  await userEvent.click(await screen.findByRole("button", { name: /Due date source marked wrong/ }));
  const report = await screen.findByRole("article", { name: "Report" });
  expect(within(report).getByText("This is 20.2")).toBeInTheDocument();
  expect(report).toHaveTextContent("Clause: Part I, 20.1: “not later than 28 days”");
  expect(report).toHaveTextContent("AI's reasoning: Delay started it.");
  expect(report).toHaveTextContent("Give notice, due 01 Dec 2026 (28 calendar days from 03 Nov 2026)");
  expect(report).toHaveTextContent("AI setup: openai, model-x, contract search hybrid");
  await userEvent.selectOptions(within(report).getByLabelText("Status"), "Fixed");
  await userEvent.type(within(report).getByLabelText(/Team note/), "Improved clause search");
  await userEvent.click(within(report).getByRole("button", { name: "Save review" }));
  expect(api.sent("PATCH /api/review/reports/r1/")).toEqual([{ status: "fixed", staff_note: "Improved clause search" }]);
});

test("a chat answer snapshot shows the question and formatted answer", async () => {
  stubApi({
    "GET /api/auth/me/": { ...USER, is_staff: true },
    "GET /api/review/reports/?status=open": [{ ...LISTED, kind: "chat_answer", kind_label: "Chat answer marked not helpful" }],
    "GET /api/review/reports/r1/": {
      ...DETAIL, kind_label: "Chat answer marked not helpful",
      snapshot: { type: "chat_answer", question: "Notice period?", answer: "**28 days** [C1]", citations: [{ key: "C1", label: "Part I, 20.1", excerpt: "not later than 28 days" }] },
    },
  });
  renderApp(<ReviewPage />);
  await userEvent.click(await screen.findByRole("button", { name: /Chat answer marked not helpful/ }));
  expect(await screen.findByText("Notice period?")).toBeInTheDocument();
  expect(screen.getByText("28 days").tagName).toBe("STRONG");
  expect(screen.getByText(/\[C1\] Part I, 20.1: not later than 28 days/)).toBeInTheDocument();
});
