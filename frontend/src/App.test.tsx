import { screen } from "@testing-library/react";
import { App } from "./App";
import { renderApp } from "./test/render";

test("the sign-in page renders without an account check", () => {
  renderApp(<App />, "/sign-in");
  expect(screen.getByRole("link", { name: "Sign in with Microsoft" })).toBeInTheDocument();
});
