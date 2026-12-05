import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, expect, test, vi } from "vitest";
import { renderInProject } from "../../test/project";
import { stubApi } from "../../test/stubApi";
import { ReportForm } from "./ReportForm";

const P = "/api/projects/p1";

afterEach(() => vi.unstubAllGlobals());

test("comments are optional and escalation is off unless ticked", async () => {
  const api = stubApi({ [`POST ${P}/reports/`]: {} });
  renderInProject(<ReportForm kind="wrong_source" targetId="d1" prompt="What's wrong with this source?" />);
  await userEvent.click(screen.getByRole("button", { name: "Send report" }));
  expect(api.sent(`POST ${P}/reports/`)).toEqual([{ kind: "wrong_source", target_id: "d1", comment: "", escalate: false }]);
  expect(await screen.findByRole("status")).toHaveTextContent("Thanks. Your report was saved.");
});

test("ticking escalate says what is shared and sends it to the team", async () => {
  const api = stubApi({ [`POST ${P}/reports/`]: {} });
  renderInProject(<ReportForm kind="chat_answer" targetId="m1" prompt="What was wrong?" />);
  expect(screen.getByText(/help make Threadline better for you/)).toBeInTheDocument();
  await userEvent.type(screen.getByLabelText("Comments (optional)"), "Missed the Particular Conditions");
  await userEvent.click(screen.getByRole("checkbox", { name: /Escalate to the Threadline team/ }));
  await userEvent.click(screen.getByRole("button", { name: "Send report" }));
  expect(api.sent(`POST ${P}/reports/`)).toEqual([
    { kind: "chat_answer", target_id: "m1", comment: "Missed the Particular Conditions", escalate: true },
  ]);
  expect(await screen.findByRole("status")).toHaveTextContent("and sent to the Threadline team");
});
