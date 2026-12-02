import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, expect, test, vi } from "vitest";
import type { ChatMessage } from "../api/types";
import { renderInProject } from "../test/project";
import { stubApi } from "../test/stubApi";
import { ChatbotPage } from "./ChatbotPage";

const P = "/api/projects/p1";
const ANSWER: ChatMessage = {
  id: "m2", role: "assistant", created_at: "", content: "Notice is due within 28 days [C1]. See [E1] and [I1].",
  citations: [
    { key: "C1", kind: "clause", label: "Part I, 20.1 Contractor's Claims", excerpt: "not later than 28 days", event_id: null, item_id: null },
    { key: "E1", kind: "event", label: "Late drawings", excerpt: "", event_id: "e1", item_id: null },
    { key: "I1", kind: "item", label: "RFI-023", excerpt: "", event_id: "e1", item_id: "i1" },
  ],
};
const BASE = {
  [`GET ${P}/chats/`]: [{ id: "t1", title: "Notice period", updated_at: "" }],
  [`GET ${P}/chat/skills/`]: [{ key: "rfi", label: "Request for information", description: "Numbered questions.", needs_event: true }],
  [`GET ${P}/events/`]: [{ id: "e1", title: "Late drawings" }, { id: "e2", title: "IPC 5" }],
  [`GET ${P}/chats/t1/`]: { id: "t1", title: "Notice period", messages: [{ id: "m1", role: "user", content: "Notice period?", created_at: "", citations: [] }, ANSWER] },
};

afterEach(() => vi.unstubAllGlobals());

test("asking sends the question and shows the saved thread", async () => {
  const api = stubApi({ ...BASE, [`POST ${P}/chats/`]: { thread_id: "t1", message: ANSWER, draft: null } });
  renderInProject(<ChatbotPage />);
  await userEvent.type(screen.getByLabelText("Your question"), "Notice period?");
  await userEvent.click(screen.getByRole("button", { name: "Ask" }));
  expect(api.sent(`POST ${P}/chats/`)).toEqual([{ message: "Notice period?", thread_id: null, skill: null, event_ids: [] }]);
  expect(await screen.findByText(/Notice is due within 28 days/)).toBeInTheDocument();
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

test("a skill needs exactly one attached event", async () => {
  stubApi(BASE);
  renderInProject(<ChatbotPage />);
  await screen.findByRole("option", { name: "Request for information" });
  await userEvent.selectOptions(screen.getByLabelText("Skill"), "Request for information");
  await userEvent.type(screen.getByLabelText("Your question"), "Ask for the drawings");
  const button = screen.getByRole("button", { name: "Draft request for information" });
  expect(button).toBeDisabled();
  expect(screen.getByText(/Attach exactly one event/)).toBeInTheDocument();
  await userEvent.selectOptions(screen.getByLabelText("Attach an event"), "Late drawings");
  expect(button).toBeEnabled();
});

test("a draft is announced with a link and a reminder nothing was sent", async () => {
  stubApi({
    ...BASE,
    [`POST ${P}/chats/`]: { thread_id: "t1", message: ANSWER, draft: { item_id: "d1", event_id: "e1", title: "Request for information (draft)" } },
  });
  renderInProject(<ChatbotPage />);
  await screen.findByRole("option", { name: "Late drawings" });
  await userEvent.selectOptions(screen.getByLabelText("Skill"), "Request for information");
  await userEvent.selectOptions(screen.getByLabelText("Attach an event"), "Late drawings");
  await userEvent.type(screen.getByLabelText("Your question"), "Draft");
  await userEvent.click(screen.getByRole("button", { name: "Draft request for information" }));
  const status = await screen.findByRole("status");
  expect(status).toHaveTextContent("Nothing was sent");
  expect(screen.getByRole("link", { name: "Open it" })).toHaveAttribute("href", "/events/e1?item=d1");
});

test("a missing API key shows the server's explanation", async () => {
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
  await userEvent.click(screen.getByRole("button", { name: "Ask" }));
  expect(await screen.findByRole("alert")).toHaveTextContent("OPENAI_API_KEY");
});

test("a cited key the server didn't return stays plain text", async () => {
  stubApi({
    ...BASE,
    [`GET ${P}/chats/t1/`]: { id: "t1", title: "x", messages: [{ ...ANSWER, content: "Unsupported [C9].", citations: [] }] },
  });
  renderInProject(<ChatbotPage />);
  await userEvent.click(await screen.findByRole("button", { name: "Notice period" }));
  expect(await screen.findByText(/Unsupported/)).toBeInTheDocument();
  expect(screen.queryByRole("button", { name: "[C9]" })).not.toBeInTheDocument();
});
