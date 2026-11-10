import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, expect, test, vi } from "vitest";
import type { Item } from "../api/types";
import { renderInProject } from "../test/project";
import { stubApi } from "../test/stubApi";
import { InboxPage } from "./InboxPage";

const P = "/api/projects/p1";
const item = (id: string, tab: Item["tab"], extra: Partial<Item> = {}): Item => ({
  id, type: "manual", title: `Record ${id}`, body: `Body ${id}`, occurred_on: "2026-11-04", added_at: "", event_id: null, event_title: null, tab, ...extra,
});

function setup(items: Item[], extra: Record<string, unknown> = {}) {
  return stubApi({
    [`GET ${P}/items/`]: items,
    [`GET ${P}/events/`]: [{ id: "e1", title: "Drawings delay" }],
    [`GET ${P}/brief/`]: { new_today: 2, decisions_needed: 3, due_soon: 1 },
    ...extra,
  });
}

afterEach(() => vi.unstubAllGlobals());

test("shows the brief from the server", async () => {
  setup([]);
  renderInProject(<InboxPage />);
  expect(await screen.findByText("2 new today")).toBeInTheDocument();
  expect(screen.getByText("Event decisions needed: 3")).toBeInTheDocument();
});

test("tabs filter items by the server's tab", async () => {
  setup([item("a", "action"), item("b", "filed")]);
  renderInProject(<InboxPage />);
  expect(await screen.findByRole("button", { name: /Record a/ })).toBeInTheDocument();
  expect(screen.queryByRole("button", { name: /Record b/ })).not.toBeInTheDocument();
  await userEvent.click(screen.getByRole("tab", { name: /Filed/ }));
  expect(screen.getByRole("button", { name: /Record b/ })).toBeInTheDocument();
});

test("linking an item calls the API", async () => {
  const api = setup([item("a", "action")], { [`POST ${P}/items/a/link/`]: {} });
  renderInProject(<InboxPage />);
  await userEvent.click(await screen.findByRole("button", { name: /Record a/ }));
  await userEvent.selectOptions(screen.getByLabelText("Event"), "Drawings delay");
  expect(api.sent(`POST ${P}/items/a/link/`)).toEqual([{ event_id: "e1" }]);
});

test("creating an event creates it, then links the item", async () => {
  const api = setup([item("a", "action")], {
    [`POST ${P}/events/`]: { id: "e2" },
    [`POST ${P}/items/a/link/`]: {},
  });
  renderInProject(<InboxPage />);
  await userEvent.click(await screen.findByRole("button", { name: /Record a/ }));
  await userEvent.type(screen.getByLabelText("New event title"), "Crane");
  await userEvent.click(screen.getByRole("button", { name: "Create event" }));
  expect(api.sent(`POST ${P}/events/`)).toEqual([{ title: "Crane" }]);
  expect(api.sent(`POST ${P}/items/a/link/`)).toEqual([{ event_id: "e2" }]);
});

test("marking not relevant calls the API", async () => {
  const api = setup([item("a", "action")], { [`POST ${P}/items/a/not-relevant/`]: {} });
  renderInProject(<InboxPage />);
  await userEvent.click(await screen.findByRole("button", { name: /Record a/ }));
  await userEvent.click(screen.getByRole("button", { name: "Mark not relevant" }));
  expect(api.sent(`POST ${P}/items/a/not-relevant/`)).toHaveLength(1);
});

test("adding a record sends its details", async () => {
  const api = setup([], { [`POST ${P}/items/`]: {} });
  renderInProject(<InboxPage />);
  await userEvent.click(await screen.findByText("Add a manual record"));
  await userEvent.type(screen.getByLabelText("Title"), "Site note");
  await userEvent.click(screen.getByRole("button", { name: "Add record" }));
  expect(api.sent(`POST ${P}/items/`)[0]).toMatchObject({ title: "Site note" });
});

test("a deep link opens the item in its tab", async () => {
  setup([item("a", "filed", { event_id: "e1", event_title: "Drawings delay" })]);
  renderInProject(<InboxPage />, "/?item=a");
  expect(await screen.findByText("Body a")).toBeInTheDocument();
  expect(screen.getByRole("tab", { name: /Filed/ })).toHaveAttribute("aria-selected", "true");
});

test("a script in a title is shown as text, not run", async () => {
  setup([item("a", "action", { title: "<img src=x onerror=alert(1)>" })]);
  renderInProject(<InboxPage />);
  expect(await screen.findByText("<img src=x onerror=alert(1)>")).toBeInTheDocument();
  expect(document.querySelector("img")).toBeNull();
});

test("a failed load shows an error", async () => {
  stubApi({});
  renderInProject(<InboxPage />);
  expect(await screen.findByRole("alert")).toBeInTheDocument();
});
