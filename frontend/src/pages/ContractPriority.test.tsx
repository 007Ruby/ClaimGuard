import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, expect, test, vi } from "vitest";
import { renderInProject } from "../test/project";
import { stubApi } from "../test/stubApi";
import { ContractPriority } from "./ContractPriority";

const P = "/api/projects/p1";
const part = (id: string, name: string, precedence_rank: number | null) => ({ id, name, document: "SAMA", precedence_rank });
const contract = (ranks: [number | null, number | null], can_manage = true) => ({
  parts: [part("g", "General Conditions", ranks[0]), part("p", "Particular Conditions", ranks[1])],
  documents: [{ title: "SAMA", version: 1, status: "ready", error: "" }],
  can_manage,
});

afterEach(() => vi.unstubAllGlobals());

const names = () => screen.getAllByRole("listitem").map((item) => item.querySelector(".doc-name")?.textContent);

test("unconfirmed priority is explained", async () => {
  stubApi({ [`GET ${P}/contract/`]: contract([null, null]) });
  renderInProject(<ContractPriority projectId="p1" />);
  expect(await screen.findByText(/Not confirmed yet/)).toBeInTheDocument();
});

test("parts show in their saved order", async () => {
  stubApi({ [`GET ${P}/contract/`]: contract([2, 1]) });
  renderInProject(<ContractPriority projectId="p1" />);
  await screen.findByText(/The first part takes priority/);
  expect(names()).toEqual(["Particular Conditions", "General Conditions"]);
});

test("a manager reorders and saves", async () => {
  const api = stubApi({ [`GET ${P}/contract/`]: contract([null, null]), [`POST ${P}/contract/order/`]: undefined });
  renderInProject(<ContractPriority projectId="p1" />);
  await userEvent.click(await screen.findByRole("button", { name: "Move Particular Conditions up" }));
  await userEvent.click(screen.getByRole("button", { name: "Save priority order" }));
  expect(api.sent(`POST ${P}/contract/order/`)).toEqual([{ part_ids: ["p", "g"] }]);
});

test("members can see the order but not change it", async () => {
  stubApi({ [`GET ${P}/contract/`]: contract([1, 2], false) });
  renderInProject(<ContractPriority projectId="p1" />);
  await screen.findByText("General Conditions");
  expect(screen.queryByRole("button", { name: "Save priority order" })).not.toBeInTheDocument();
});

test("a failed document shows its error", async () => {
  stubApi({
    [`GET ${P}/contract/`]: { parts: [], documents: [{ title: "Scan", version: 1, status: "failed", error: "It may be a scanned image." }], can_manage: true },
  });
  renderInProject(<ContractPriority projectId="p1" />);
  expect(await screen.findByText(/scanned image/)).toBeInTheDocument();
});
