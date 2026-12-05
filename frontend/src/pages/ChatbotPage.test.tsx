import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import type { ChatMessage, DraftState } from "../api/types";
import { renderInProject } from "../test/project";
import { stubApi } from "../test/stubApi";
import { ChatbotPage } from "./ChatbotPage";

const P = "/api/projects/p1";
const ANSWER: ChatMessage = {
  id: "m2", role: "assistant", created_at: "", draft: null, content: "Notice is due within 28 days [C1]. See [E1] and [I1].",
  citations: [
    { key: "C1", kind: "clause", label: "Part I, 20.1 Contractor's Claims", excerpt: "not later than 28 days", event_id: null, item_id: null },
    { key: "E1", kind: "event", label: "Late drawings", excerpt: "", event_id: "e1", item_id: null },
    { key: "I1", kind: "item", label: "RFI-023", excerpt: "", event_id: "e1", item_id: "i1" },
  ],
};
const QUESTION: ChatMessage = { id: "m1", role: "user", content: "Notice period?", created_at: "", citations: [], draft: null };
const thread = (messages: ChatMessage[]) => ({ id: "t1", title: "Notice period", messages });
const BASE = {
  [`GET ${P}/chats/`]: [{ id: "t1", title: "Notice period", updated_at: "" }],
  [`GET ${P}/chat/skills/`]: [{ key: "rfi", label: "Request for information", description: "Numbered questions.", needs_event: true }],
  [`GET ${P}/events/`]: [{ id: "e1", title: "Late drawings" }, { id: "e2", title: "IPC 5" }],
  [`GET ${P}/chats/t1/`]: thread([QUESTION, ANSWER]),
};

beforeEach(() => localStorage.clear());
afterEach(() => vi.unstubAllGlobals());

test("a new chat offers starter questions and says skill and event are optional", async () => {
  stubApi(BASE);
  renderInProject(<ChatbotPage />);
  expect(screen.getByText("What can I help with?")).toBeInTheDocument();
  expect(screen.getByText(/Skill and event are optional. They make the answer more precise/)).toBeInTheDocument();
  await userEvent.click(screen.getByRole("button", { name: "How do I turn on email forwarding?" }));
  expect(screen.getByLabelText("Your question")).toHaveValue("How do I turn on email forwarding?");
});

test("sending posts the question and shows the saved conversation", async () => {
  const api = stubApi({ ...BASE, [`POST ${P}/chats/`]: { thread_id: "t1", message: ANSWER, draft: null } });
  renderInProject(<ChatbotPage />);
  await userEvent.type(screen.getByLabelText("Your question"), "Notice period?");
  await userEvent.click(screen.getByRole("button", { name: "Send" }));
  expect(api.sent(`POST ${P}/chats/`)).toEqual([{ message: "Notice period?", thread_id: null, skill: null, event_ids: [] }]);
  expect(await screen.findByText(/Notice is due within 28 days/)).toBeInTheDocument();
});

test("Enter sends and Shift+Enter adds a line", async () => {
  const api = stubApi({ ...BASE, [`POST ${P}/chats/`]: { thread_id: "t1", message: ANSWER, draft: null } });
  renderInProject(<ChatbotPage />);
  const box = screen.getByLabelText("Your question");
  await userEvent.type(box, "First line{Shift>}{Enter}{/Shift}second line");
  expect(api.sent(`POST ${P}/chats/`)).toEqual([]);
  await userEvent.type(box, "{Enter}");
  expect(api.sent(`POST ${P}/chats/`)[0]).toMatchObject({ message: "First line\nsecond line" });
});

test("a skill can be used without an event", async () => {
  const api = stubApi({ ...BASE, [`POST ${P}/chats/`]: { thread_id: "t1", message: ANSWER, draft: null } });
  renderInProject(<ChatbotPage />);
  await screen.findByRole("option", { name: "Request for information" });
  await userEvent.selectOptions(screen.getByLabelText("Skill (optional)"), "Request for information");
  await userEvent.type(screen.getByLabelText("Your question"), "Ask for the drawings");
  await userEvent.click(screen.getByRole("button", { name: "Send" }));
  expect(api.sent(`POST ${P}/chats/`)).toEqual([{ message: "Ask for the drawings", thread_id: null, skill: "rfi", event_ids: [] }]);
});

test("a skill with two events attached explains the limit", async () => {
  stubApi(BASE);
  renderInProject(<ChatbotPage />);
  await screen.findByRole("option", { name: "IPC 5" });
  await userEvent.selectOptions(screen.getByLabelText("Skill (optional)"), "Request for information");
  await userEvent.selectOptions(screen.getByLabelText("Event (optional)"), "Late drawings");
  await userEvent.selectOptions(screen.getByLabelText("Event (optional)"), "IPC 5");
  await userEvent.type(screen.getByLabelText("Your question"), "Draft");
  expect(screen.getByRole("button", { name: "Send" })).toBeDisabled();
  expect(screen.getByText(/Attach one event for a skill, or none/)).toBeInTheDocument();
  await userEvent.click(screen.getByRole("button", { name: "Remove IPC 5" }));
  expect(screen.getByRole("button", { name: "Send" })).toBeEnabled();
});

test("citations become links, and contract citations open their text", async () => {
  stubApi(BASE);
  renderInProject(<ChatbotPage />);
  await userEvent.click(await screen.findByRole("button", { name: "Notice period" }));
  expect(await screen.findByRole("link", { name: "[E1]" })).toHaveAttribute("href", "/events/e1");
  expect(screen.getByRole("link", { name: "[I1]" })).toHaveAttribute("href", "/events/e1?item=i1");
  await userEvent.click(screen.getByRole("button", { name: "[C1]" }));
  expect(screen.getByText("not later than 28 days")).toBeInTheDocument();
});

test("a draft whose event the chatbot chose waits for confirmation", async () => {
  const draft: DraftState = { item_id: "d1", title: "Follow-up (draft)", event_id: "e1", event_title: "Late drawings", confirmed: false };
  const api = stubApi({ ...BASE, [`GET ${P}/chats/t1/`]: thread([QUESTION, { ...ANSWER, draft }]), [`POST ${P}/chats/drafts/d1/confirm/`]: { ...draft, confirmed: true } });
  renderInProject(<ChatbotPage />);
  await userEvent.click(await screen.findByRole("button", { name: "Notice period" }));
  const notice = await screen.findByRole("group", { name: "Confirm where the draft is saved" });
  expect(notice).toHaveTextContent("No event was attached, so the chatbot chose Late drawings");
  expect(screen.getByLabelText("Save draft to")).toHaveValue("e1");
  await userEvent.selectOptions(screen.getByLabelText("Save draft to"), "IPC 5");
  await userEvent.click(screen.getByRole("button", { name: "Confirm" }));
  expect(api.sent(`POST ${P}/chats/drafts/d1/confirm/`)).toEqual([{ event_id: "e2" }]);
});

test("a confirmed draft links to the event and says nothing was sent", async () => {
  const draft: DraftState = { item_id: "d1", title: "RFI (draft)", event_id: "e1", event_title: "Late drawings", confirmed: true };
  stubApi({ ...BASE, [`GET ${P}/chats/t1/`]: thread([QUESTION, { ...ANSWER, draft }]) });
  renderInProject(<ChatbotPage />);
  await userEvent.click(await screen.findByRole("button", { name: "Notice period" }));
  expect(await screen.findByRole("status")).toHaveTextContent("Nothing was sent");
  expect(screen.getByRole("link", { name: "Open it" })).toHaveAttribute("href", "/events/e1?item=d1");
});

test("a failure shows the server's explanation and keeps the question", async () => {
  vi.stubGlobal(
    "fetch",
    vi.fn(async (path: string, init?: RequestInit) => {
      if (init?.method === "POST") return new Response(JSON.stringify({ detail: "Add OPENAI_API_KEY to backend/.env to use the chatbot." }), { status: 503 });
      const found = (BASE as Record<string, unknown>)[`GET ${path}`];
      return found === undefined ? new Response(null, { status: 404 }) : new Response(JSON.stringify(found));
    }),
  );
  renderInProject(<ChatbotPage />);
  await userEvent.type(screen.getByLabelText("Your question"), "Hello");
  await userEvent.click(screen.getByRole("button", { name: "Send" }));
  expect(await screen.findByRole("alert")).toHaveTextContent("OPENAI_API_KEY");
  expect(screen.getByLabelText("Your question")).toHaveValue("Hello");
});
