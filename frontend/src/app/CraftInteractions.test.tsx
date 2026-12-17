import { act, fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { afterEach, expect, test, vi } from "vitest";
import { HOLD_TIMERS, hold } from "../test/hold";
import { HOLD_MS, HoldButton } from "./HoldButton";
import { LoadingButton } from "./LoadingButton";
import { SearchExpand } from "./SearchExpand";
import { Segmented } from "./Segmented";

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

const fill = (button: HTMLElement) => Number(button.style.getPropertyValue("--hold") || 0);

test("a hold button acts only after the full hold", () => {
  const confirm = vi.fn();
  vi.useFakeTimers(HOLD_TIMERS);
  render(<HoldButton label="move it to the Bin" onConfirm={confirm}>Move to Bin</HoldButton>);
  const button = screen.getByRole("button", { name: "Hold to move it to the Bin" });
  hold(button, HOLD_MS / 2);
  expect(confirm).not.toHaveBeenCalled();
  expect(fill(button)).toBeGreaterThan(0.4);
  // Let go early: it drains back to empty.
  act(() => vi.advanceTimersByTime(HOLD_MS));
  expect(fill(button)).toBe(0);
  hold(button);
  expect(confirm).toHaveBeenCalledOnce();
});

test("holding Enter works like holding the pointer, and a disabled button ignores both", () => {
  const confirm = vi.fn();
  vi.useFakeTimers(HOLD_TIMERS);
  const { rerender } = render(<HoldButton label="delete" onConfirm={confirm} disabled>Delete</HoldButton>);
  hold(screen.getByRole("button"));
  expect(confirm).not.toHaveBeenCalled();
  rerender(<HoldButton label="delete" onConfirm={confirm}>Delete</HoldButton>);
  const button = screen.getByRole("button");
  fireEvent.keyDown(button, { key: "Enter" });
  act(() => vi.advanceTimersByTime(HOLD_MS + 100));
  fireEvent.keyUp(button, { key: "Enter" });
  expect(confirm).toHaveBeenCalledOnce();
});

function Tabs() {
  const [value, setValue] = useState<"a" | "b">("a");
  return <Segmented kind="tabs" label="Filters" value={value} onChange={setValue} options={[{ id: "a", label: "Action" }, { id: "b", label: "Filed" }]} />;
}

test("the segmented highlight moves to the chosen option", async () => {
  // jsdom doesn't lay pages out, so give each option a position.
  vi.spyOn(HTMLElement.prototype, "offsetLeft", "get").mockImplementation(function (this: HTMLElement) {
    return this.dataset.option === "b" ? 90 : 2;
  });
  vi.spyOn(HTMLElement.prototype, "offsetWidth", "get").mockImplementation(function (this: HTMLElement) {
    return this.dataset.option === "b" ? 60 : 80;
  });
  const { container } = render(<Tabs />);
  const pill = () => container.querySelector<HTMLElement>(".segmented-pill")!;
  expect(pill().style.transform).toBe("translateX(2px)");
  await userEvent.click(screen.getByRole("tab", { name: "Filed" }));
  expect(screen.getByRole("tab", { name: "Filed" })).toHaveAttribute("aria-selected", "true");
  expect(pill().style.transform).toBe("translateX(90px)");
  expect(pill().style.width).toBe("60px");
});

test("a loading button shows progress, keeps its name and can't be pressed again", async () => {
  const click = vi.fn();
  const { rerender } = render(<LoadingButton pending onClick={click}>Save event</LoadingButton>);
  const button = screen.getByRole("button", { name: "Save event" });
  expect(button).toHaveAttribute("aria-busy", "true");
  expect(button).toBeDisabled();
  rerender(<LoadingButton pending={false} onClick={click}>Save event</LoadingButton>);
  expect(button).not.toHaveAttribute("aria-busy");
  await userEvent.click(button);
  expect(click).toHaveBeenCalledOnce();
});

function Search() {
  const [value, setValue] = useState("");
  return <><SearchExpand label="Search events" value={value} onChange={setValue} /><button type="button">Elsewhere</button></>;
}

test("search grows from a magnifying glass and shrinks back when done", async () => {
  render(<Search />);
  const toggle = screen.getByRole("button", { name: "Search events" });
  expect(toggle).toHaveAttribute("aria-expanded", "false");
  await userEvent.click(toggle);
  const field = screen.getByRole("searchbox", { name: "Search events" });
  expect(field).toHaveFocus();
  await userEvent.type(field, "crane{Escape}");
  expect(field).toHaveValue("");
  expect(toggle).toHaveAttribute("aria-expanded", "false");
  // With text in it, it stays open when focus moves on; empty, it closes.
  await userEvent.click(toggle);
  await userEvent.type(screen.getByRole("searchbox"), "crane");
  await userEvent.click(screen.getByRole("button", { name: "Elsewhere" }));
  expect(toggle).toHaveAttribute("aria-expanded", "true");
  await userEvent.clear(screen.getByRole("searchbox"));
  await userEvent.click(screen.getByRole("button", { name: "Elsewhere" }));
  expect(toggle).toHaveAttribute("aria-expanded", "false");
});
