import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, expect, test, vi } from "vitest";
import { renderApp } from "../test/render";
import { SignInPage } from "./SignInPage";

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

test("test sign-in is hidden by default", () => {
  renderApp(<SignInPage />);
  expect(screen.queryByRole("button", { name: "Test as Dev Admin" })).not.toBeInTheDocument();
});

test("test sign-in posts the chosen user", async () => {
  vi.stubEnv("VITE_DEV_SIGN_IN", "true");
  const fetchMock = vi.fn().mockResolvedValue(new Response(null, { status: 204 }));
  vi.stubGlobal("fetch", fetchMock);
  renderApp(<SignInPage />);
  await userEvent.click(screen.getByRole("button", { name: "Test as Dev Colleague" }));
  expect(fetchMock.mock.calls[0]?.[1].body).toBe(JSON.stringify({ persona: "colleague" }));
});

test("a refused test sign-in explains the setting", async () => {
  vi.stubEnv("VITE_DEV_SIGN_IN", "true");
  vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(null, { status: 404 })));
  renderApp(<SignInPage />);
  await userEvent.click(screen.getByRole("button", { name: "Test as Dev Admin" }));
  expect(await screen.findByRole("alert")).toHaveTextContent("DJANGO_DEV_SIGN_IN");
});
