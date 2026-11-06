import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, test } from "vitest";
import { renderPage } from "../test/workspace";
import { SettingsPage } from "./SettingsPage";

const pdf = (name: string) => new File(["x"], name, { type: "application/pdf" });

async function upload(...names: string[]) {
  await userEvent.upload(screen.getByLabelText("Contract documents"), names.map(pdf));
}

const order = () => screen.getAllByRole("listitem").map((item) => item.querySelector(".doc-name")?.textContent);

test("Connect Outlook is clearly unavailable", () => {
  renderPage(<SettingsPage />);
  expect(screen.getByRole("button", { name: /Connect Outlook/ })).toBeDisabled();
});

test("uploads don't ask for a contract type first", async () => {
  renderPage(<SettingsPage />);
  expect(screen.queryByText(/FIDIC/)).not.toBeInTheDocument();
  await upload("general.pdf", "particular.pdf");
  expect(order()).toEqual(["general.pdf", "particular.pdf"]);
});

test("document order can be changed", async () => {
  renderPage(<SettingsPage />);
  await upload("general.pdf", "particular.pdf");
  await userEvent.click(screen.getByRole("button", { name: "Move particular.pdf up" }));
  expect(order()).toEqual(["particular.pdf", "general.pdf"]);
  expect(screen.getByRole("button", { name: "Move particular.pdf up" })).toBeDisabled();
});

test("a document type can be chosen", async () => {
  renderPage(<SettingsPage />);
  await upload("general.pdf");
  await userEvent.selectOptions(screen.getByLabelText("Type of general.pdf"), "General Conditions");
  expect(screen.getByLabelText("Type of general.pdf")).toHaveValue("General Conditions");
});

test("preferences and contract statements are separate", () => {
  renderPage(<SettingsPage />);
  expect(screen.getByLabelText(/Preferences/)).toBeInTheDocument();
  expect(screen.getByLabelText(/Contract statements/)).toBeInTheDocument();
});
