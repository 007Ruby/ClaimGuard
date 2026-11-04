import { screen } from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";
import { App } from "../App";
import { renderApp } from "../test/render";

afterEach(() => vi.unstubAllGlobals());

function stubMe(status: number, body: unknown = {}) {
  vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(JSON.stringify(body), { status })));
}

test("a signed-out visitor is sent to sign-in", async () => {
  stubMe(401);
  renderApp(<App />, "/");
  expect(await screen.findByRole("link", { name: "Sign in with Microsoft" })).toBeInTheDocument();
});

test("a signed-in user stays in the app", async () => {
  stubMe(200, { id: "1", email: "a@b.test", display_name: "A", role: "admin", company_name: "Co" });
  renderApp(<App />, "/");
  expect(await screen.findByRole("heading", { level: 1 })).toBeInTheDocument();
  expect(screen.queryByRole("link", { name: "Sign in with Microsoft" })).not.toBeInTheDocument();
});

test("a server failure shows an error instead of sign-in", async () => {
  stubMe(500);
  renderApp(<App />, "/");
  expect(await screen.findByText(/could not be reached/)).toBeInTheDocument();
});

test.each([
  ["personal_account", /Personal accounts/],
  ["account_disabled", /has been disabled/],
  ["sign_in_failed", /didn't finish/],
  ["unknown_code", /didn't finish/],
])("sign-in error %s shows a specific message", (code, message) => {
  renderApp(<App />, `/sign-in?error=${code}`);
  expect(screen.getByRole("alert")).toHaveTextContent(message);
});
