import { render, screen } from "@testing-library/react";
import { App } from "./App";
import { PRODUCT_NAME } from "./brand";

test("renders the product name", () => {
  render(<App />);
  expect(screen.getByRole("heading", { name: PRODUCT_NAME })).toBeInTheDocument();
});
