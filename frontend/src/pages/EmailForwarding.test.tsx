import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, expect, test, vi } from "vitest";
import { renderInProject } from "../test/project";
import { stubApi } from "../test/stubApi";
import { EmailForwarding } from "./EmailForwarding";

const P = "/api/projects/p1";
const OFF = { active: false, address: "", can_manage: true };

afterEach(() => vi.unstubAllGlobals());

test("a manager turns forwarding on and sees the URL once", async () => {
  const api = stubApi({
    [`GET ${P}/forwarding/`]: OFF,
    [`POST ${P}/forwarding/`]: { active: true, address: "commercial@buildco.example", can_manage: true, url: "http://x/api/inbound/email/s3cret/" },
  });
  renderInProject(<EmailForwarding projectId="p1" />);
  expect(await screen.findByRole("status")).toHaveTextContent("Off.");
  await userEvent.type(screen.getByLabelText("The project's email address"), "commercial@buildco.example");
  await userEvent.click(screen.getByRole("button", { name: "Turn on forwarding" }));
  expect(api.sent(`POST ${P}/forwarding/`)).toEqual([{ address: "commercial@buildco.example" }]);
  expect(await screen.findByDisplayValue("http://x/api/inbound/email/s3cret/")).toBeInTheDocument();
});

test("an active project offers a new URL or turning it off", async () => {
  const api = stubApi({ [`GET ${P}/forwarding/`]: { active: true, address: "a@b.example", can_manage: true }, [`DELETE ${P}/forwarding/`]: OFF });
  renderInProject(<EmailForwarding projectId="p1" />);
  expect(await screen.findByRole("status")).toHaveTextContent("Emails from a@b.example are recorded as sent.");
  expect(screen.getByRole("button", { name: "Make a new URL" })).toBeInTheDocument();
  await userEvent.click(screen.getByRole("button", { name: "Turn off" }));
  expect(api.sent(`DELETE ${P}/forwarding/`)).toHaveLength(1);
});

test("members see the state but can't change it", async () => {
  stubApi({ [`GET ${P}/forwarding/`]: { ...OFF, can_manage: false } });
  renderInProject(<EmailForwarding projectId="p1" />);
  expect(await screen.findByRole("status")).toHaveTextContent("Off.");
  expect(screen.queryByRole("button", { name: "Turn on forwarding" })).not.toBeInTheDocument();
});
