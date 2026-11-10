import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, vi } from "vitest";
import { renderInProject as renderPage } from "../test/project";
import { stubApi } from "../test/stubApi";
import { ChatbotPage } from "./ChatbotPage";

beforeEach(() => {
  stubApi({ "GET /api/projects/p1/events/": [{ id: "e1", title: "Drawings delay" }] });
});
afterEach(() => vi.unstubAllGlobals());

test("a question appears with an honest not-connected reply", async () => {
  renderPage(<ChatbotPage />);
  await userEvent.type(screen.getByLabelText("Your question"), "What is the notice period?");
  await userEvent.click(screen.getByRole("button", { name: "Ask" }));
  expect(screen.getByText("What is the notice period?")).toBeInTheDocument();
  expect(screen.getByText(/isn't connected yet/)).toBeInTheDocument();
  expect(screen.getByLabelText("Your question")).toHaveValue("");
});

test("an empty question can't be sent", () => {
  renderPage(<ChatbotPage />);
  expect(screen.getByRole("button", { name: "Ask" })).toBeDisabled();
});

test("a prompt fills the question box", async () => {
  renderPage(<ChatbotPage />);
  await userEvent.click(screen.getByRole("button", { name: "RFI" }));
  expect(screen.getByLabelText("Your question")).toHaveValue("Draft an RFI about the attached event.");
});

test("events can be attached once and removed", async () => {
  renderPage(<ChatbotPage />);
  await screen.findByRole("option", { name: "Drawings delay" });
  const select = screen.getByLabelText("Attach an event");
  await userEvent.selectOptions(select, "Drawings delay");
  await userEvent.selectOptions(select, "Drawings delay");
  expect(screen.getAllByRole("button", { name: "Remove Drawings delay" })).toHaveLength(1);
  await userEvent.click(screen.getByRole("button", { name: "Remove Drawings delay" }));
  expect(screen.queryByRole("button", { name: "Remove Drawings delay" })).not.toBeInTheDocument();
});
