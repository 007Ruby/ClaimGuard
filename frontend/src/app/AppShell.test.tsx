import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { App } from "../App";
import { renderApp } from "../test/render";

const USER = { id: "1", email: "ruby@gulf.test", display_name: "Ruby", role: "admin", company_name: "Gulf" };

beforeEach(() => {
  vi.stubGlobal(
    "fetch",
    vi.fn(async (path: string) =>
      path.endsWith("/logout/") ? new Response(null, { status: 204 }) : new Response(JSON.stringify(USER)),
    ),
  );
});
afterEach(() => vi.unstubAllGlobals());

test("shows every main page in the menu", async () => {
  renderApp(<App />);
  const nav = await screen.findByRole("navigation", { name: "Main" });
  for (const name of ["Inbox", "Events", "Calendar", "Chatbot", "Settings"]) {
    expect(within(nav).getByRole("link", { name })).toBeInTheDocument();
  }
});

test("menu links open their page", async () => {
  renderApp(<App />);
  await userEvent.click(await screen.findByRole("link", { name: "Settings" }));
  expect(screen.getByRole("link", { name: "Settings" })).toHaveClass("active");
  expect(screen.getByRole("link", { name: "Inbox" })).not.toHaveClass("active");
});

test("shows the account and signs out", async () => {
  renderApp(<App />);
  expect(await screen.findByText("Ruby")).toBeInTheDocument();
  await userEvent.click(screen.getByRole("button", { name: "Sign out" }));
  expect(await screen.findByRole("link", { name: "Sign in with Microsoft" })).toBeInTheDocument();
});

test("an unknown address shows a way back", async () => {
  renderApp(<App />, "/nowhere");
  expect(await screen.findByText(/doesn't exist/)).toBeInTheDocument();
});
