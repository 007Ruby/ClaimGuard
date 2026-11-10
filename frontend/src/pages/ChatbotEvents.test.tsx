import { screen } from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";
import { renderInProject } from "../test/project";
import { stubApi } from "../test/stubApi";
import { ChatbotPage } from "./ChatbotPage";

afterEach(() => vi.unstubAllGlobals());

test("only the current project's events can be attached", async () => {
  const api = stubApi({ "GET /api/projects/p1/events/": [{ id: "e1", title: "Real event" }] });
  renderInProject(<ChatbotPage />);
  expect(await screen.findByRole("option", { name: "Real event" })).toBeInTheDocument();
  expect(api.sent("GET /api/projects/p1/events/")).toHaveLength(1);
});

test("the page still states the assistant isn't connected", async () => {
  stubApi({ "GET /api/projects/p1/events/": [] });
  renderInProject(<ChatbotPage />);
  expect(screen.getByRole("button", { name: "Ask" })).toBeDisabled();
});
