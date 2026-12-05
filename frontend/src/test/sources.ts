import type { DueDateSource } from "../api/types";

/** An AI due date's source, shared by tests of the Why? popup and of reporting. */
export const AI_SOURCE: DueDateSource = {
  id: "d1", action: "Give notice of claim", due_date: "2026-12-01", start_date: "2026-11-03", period_days: 28,
  day_basis: "calendar", origin: "ai", reason: "The delay started the notice period.", confirmed_by: "ruby",
  clause: { chunk_id: "k2", label: "Part I, 20.1 Contractor's Claims", quote: "not later than 28 days" },
  start_record: { item_id: "i1", event_id: "e1", title: "Drawings late", date: "2026-11-03" },
};
