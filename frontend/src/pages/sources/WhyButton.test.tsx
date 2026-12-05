import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, expect, test, vi } from "vitest";
import { renderInProject } from "../../test/project";
import { AI_SOURCE } from "../../test/sources";
import { stubApi } from "../../test/stubApi";
import { WhyButton } from "./WhyButton";

const P = "/api/projects/p1";

afterEach(() => vi.unstubAllGlobals());

test("opens the clause, the start record and who confirmed an AI due date", async () => {
  stubApi({ [`GET ${P}/deadlines/d1/source/`]: AI_SOURCE });
  renderInProject(<WhyButton deadlineId="d1" />);
  await userEvent.click(screen.getByRole("button", { name: "Why is this due?" }));
  const popup = await screen.findByRole("dialog", { name: "Where this due date comes from" });
  expect(popup).toHaveTextContent("As per Part I, 20.1 Contractor's Claims: “not later than 28 days”");
  expect(popup).toHaveTextContent("28 calendar days from 03 Nov 2026, when Drawings late was recorded, so it's due 01 Dec 2026.");
  expect(popup).toHaveTextContent("Suggested by the AI and confirmed by ruby.");
  expect(popup).toHaveTextContent("The AI's reasoning: The delay started the notice period.");
  expect(screen.getByRole("link", { name: "Open clause" })).toHaveAttribute("href", "/contract?chunk=k2&quote=not%20later%20than%2028%20days");
  expect(screen.getByRole("link", { name: "Drawings late" })).toHaveAttribute("href", "/events/e1?item=i1");
});

test("a manual due date says who entered it and that no clause was recorded", async () => {
  stubApi({ [`GET ${P}/deadlines/d1/source/`]: { ...AI_SOURCE, origin: "manual", reason: "", clause: null, start_record: null } });
  renderInProject(<WhyButton deadlineId="d1" />);
  await userEvent.click(screen.getByRole("button", { name: "Why is this due?" }));
  const popup = await screen.findByRole("dialog");
  expect(popup).toHaveTextContent("No contract clause was recorded for this date.");
  expect(popup).toHaveTextContent("Entered by ruby.");
  expect(screen.queryByRole("link")).toBeNull();
});

test("following a link closes the popup", async () => {
  stubApi({ [`GET ${P}/deadlines/d1/source/`]: AI_SOURCE });
  renderInProject(<WhyButton deadlineId="d1" />);
  await userEvent.click(screen.getByRole("button", { name: "Why is this due?" }));
  await userEvent.click(await screen.findByRole("link", { name: "Drawings late" }));
  expect(screen.queryByRole("dialog")).toBeNull();
});

test("the source is only loaded once the popup opens, and it closes again", async () => {
  const api = stubApi({ [`GET ${P}/deadlines/d1/source/`]: AI_SOURCE });
  renderInProject(<WhyButton deadlineId="d1" />);
  expect(api.sent(`GET ${P}/deadlines/d1/source/`)).toHaveLength(0);
  await userEvent.click(screen.getByRole("button", { name: "Why is this due?" }));
  await screen.findByRole("dialog");
  await userEvent.click(screen.getByRole("button", { name: "Close" }));
  expect(screen.queryByRole("dialog")).toBeNull();
});
