import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, test } from "vitest";
import type { Citation } from "../../api/types";
import { renderApp } from "../../test/render";
import { markCitations, MessageText } from "./MessageText";

const CITATIONS: Citation[] = [
  { key: "C1", kind: "clause", label: "Part I, 20.1", excerpt: "not later than 28 days", event_id: null, item_id: null },
  { key: "E1", kind: "event", label: "Late drawings", excerpt: "", event_id: "e1", item_id: null },
];

test("bold, italics and lists are formatted rather than shown as symbols", () => {
  const { container } = renderApp(<MessageText content={"**Due 5 December**, *check it*.\n\n- First\n- Second"} citations={[]} />);
  expect(container.querySelector("strong")).toHaveTextContent("Due 5 December");
  expect(container.querySelector("em")).toHaveTextContent("check it");
  expect(screen.getAllByRole("listitem").map((item) => item.textContent)).toEqual(["First", "Second"]);
  expect(container.textContent).not.toContain("**");
});

test("tables are drawn, with citations working inside cells", async () => {
  renderApp(<MessageText content={"| Event | Status |\n|---|---|\n| Drawings [E1] | Open [C1] |"} citations={CITATIONS} />);
  expect(screen.getByRole("table")).toBeInTheDocument();
  expect(screen.getByRole("link", { name: "[E1]" })).toHaveAttribute("href", "/events/e1");
  await userEvent.click(screen.getByRole("button", { name: "[C1]" }));
  expect(screen.getByText("not later than 28 days")).toBeInTheDocument();
});

test("raw HTML is shown as text, never added to the page", () => {
  const { container } = renderApp(<MessageText content={'Hi <img src=x onerror="alert(1)"> there'} citations={[]} />);
  expect(container.querySelector("img")).toBeNull();
});

test("other links open in a new tab, and unsafe links are removed", () => {
  renderApp(<MessageText content={"[Guide](https://example.com) and [bad](javascript:alert(1))"} citations={[]} />);
  expect(screen.getByRole("link", { name: "Guide" })).toHaveAttribute("target", "_blank");
  expect(screen.getByText("bad").getAttribute("href") ?? "").not.toContain("javascript");
});

test("only keys the server returned become citations", () => {
  expect(markCitations("See [C1] and [C9].", new Set(["C1"]))).toBe("See [\\[C1\\]](cite:C1) and [C9].");
});

test("a contract citation opens its clause on the Contract page", () => {
  const clause: Citation = { ...CITATIONS[0]!, chunk_id: "k2" };
  renderApp(<MessageText content="See [C1]." citations={[clause]} />);
  expect(screen.getByRole("link", { name: "[C1]" })).toHaveAttribute("href", "/contract?chunk=k2");
});
