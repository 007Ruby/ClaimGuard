import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Route, Routes } from "react-router-dom";
import { renderPage } from "../test/workspace";
import { InboxPage } from "./InboxPage";

const INSTRUCTION = /Instruction 31/;

function renderInbox(route = "/") {
  renderPage(
    <Routes>
      <Route path="/" element={<InboxPage />} />
    </Routes>,
    route,
  );
}

async function open(name: RegExp) {
  await userEvent.click(screen.getByRole("button", { name }));
}

const tab = (name: RegExp) => screen.getByRole("tab", { name });

test("shows the morning brief", () => {
  renderInbox();
  expect(within(screen.getByRole("region", { name: "Morning brief" })).getByText("2 new today")).toBeInTheDocument();
});

test("each tab shows only its emails", async () => {
  renderInbox();
  expect(screen.getByRole("button", { name: INSTRUCTION })).toBeInTheDocument();
  await userEvent.click(tab(/Not relevant/));
  expect(screen.getByRole("button", { name: /newsletter/ })).toBeInTheDocument();
  expect(screen.queryByRole("button", { name: INSTRUCTION })).not.toBeInTheDocument();
});

test("a reply-required card opens with its draft ready", async () => {
  renderInbox();
  await open(INSTRUCTION);
  expect((screen.getByLabelText("Draft response") as HTMLTextAreaElement).value).toContain("We acknowledge Instruction 31");
  expect(screen.getByRole("button", { name: "Send" })).toBeEnabled();
});

test("cards in other tabs keep the same actions", async () => {
  renderInbox();
  await userEvent.click(tab(/Filed/));
  await open(/Detailed claim GCC/);
  expect(screen.getByLabelText("Event")).toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Reply" })).toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Mark not relevant" })).toBeInTheDocument();
});

test("an email only leaves Action required once nothing is outstanding", async () => {
  renderInbox();
  await open(INSTRUCTION);
  await userEvent.click(screen.getByRole("button", { name: "Send" }));
  expect(screen.getByText("Your reply")).toBeInTheDocument();
  await userEvent.click(screen.getByRole("button", { name: "Accept suggestion" }));
  expect(screen.getByRole("button", { name: INSTRUCTION })).toBeInTheDocument();
  await userEvent.click(screen.getByRole("button", { name: "Not applicable" }));
  expect(screen.queryByRole("button", { name: INSTRUCTION })).not.toBeInTheDocument();
  await userEvent.click(tab(/Filed/));
  expect(screen.getByRole("button", { name: INSTRUCTION })).toBeInTheDocument();
});

test("marking done keeps an unlinked email in Action required", async () => {
  renderInbox();
  await open(INSTRUCTION);
  await userEvent.click(screen.getByRole("button", { name: "Mark done" }));
  expect(screen.getByRole("button", { name: INSTRUCTION })).toBeInTheDocument();
});

test("creating an event moves an email to Filed", async () => {
  renderInbox();
  await open(/Tower crane/);
  await userEvent.type(screen.getByLabelText("New event title"), "Crane outage");
  await userEvent.click(screen.getByRole("button", { name: "Create event" }));
  expect(screen.queryByRole("button", { name: /Tower crane/ })).not.toBeInTheDocument();
  await userEvent.click(tab(/Filed/));
  expect(screen.getByRole("button", { name: /Tower crane/ })).toHaveTextContent("Crane outage");
});

test("a time bar needs an event, then updates its date from the start date", async () => {
  renderInbox();
  await open(INSTRUCTION);
  expect(screen.getByRole("button", { name: "Add to calendar" })).toBeDisabled();
  await userEvent.click(screen.getByRole("button", { name: "Accept suggestion" }));
  expect(screen.getByRole("button", { name: "Add to calendar" })).toBeEnabled();
  expect(screen.getByRole("status")).toHaveTextContent("02 Dec 2026");
});

test("a deep link opens the right tab and card", () => {
  renderInbox("/?email=em-reply");
  expect(tab(/Filed/)).toHaveAttribute("aria-selected", "true");
  expect(screen.getByText(/Written in response to/)).toBeInTheDocument();
  expect(screen.getByRole("link", { name: "Level 12 structural drawings" })).toHaveAttribute("href", "/?email=em-drawings");
});
