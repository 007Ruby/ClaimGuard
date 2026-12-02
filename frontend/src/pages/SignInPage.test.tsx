import { screen } from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";
import { renderApp } from "../test/render";
import { SignInPage } from "./SignInPage";

afterEach(() => vi.unstubAllGlobals());

test("shows a username and password form, with no Microsoft option", () => {
  renderApp(<SignInPage />);
  expect(screen.getByLabelText("Username")).toBeInTheDocument();
  expect(screen.getByLabelText("Password")).toHaveAttribute("type", "password");
  expect(screen.queryByText(/Microsoft/)).not.toBeInTheDocument();
});
