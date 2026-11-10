import { afterEach, expect, test, vi } from "vitest";
import { api, sendJson } from "./api";

afterEach(() => vi.unstubAllGlobals());

function stub(status: number, body: string | null) {
  const mock = vi.fn().mockResolvedValue(new Response(body, { status }));
  vi.stubGlobal("fetch", mock);
  return mock;
}

test("shows the first field error from the server", async () => {
  stub(400, JSON.stringify({ title: ["This field is required."] }));
  await expect(api("/x")).rejects.toThrow("This field is required.");
});

test("shows a detail error from the server", async () => {
  stub(403, JSON.stringify({ detail: "Not allowed." }));
  await expect(api("/x")).rejects.toThrow("Not allowed.");
});

test("handles an error that isn't JSON", async () => {
  stub(500, "<html>");
  await expect(api("/x")).rejects.toMatchObject({ status: 500 });
});

test("sendJson sends a JSON body and CSRF token", async () => {
  document.cookie = "csrftoken=abc";
  const mock = stub(201, "{}");
  await sendJson("/x", "POST", { a: 1 });
  const init = mock.mock.calls[0]?.[1];
  expect(init.body).toBe('{"a":1}');
  expect(new Headers(init.headers).get("X-CSRFToken")).toBe("abc");
});

test("an empty 201 response is allowed", async () => {
  stub(201, null);
  await expect(sendJson("/x", "POST", {})).resolves.toBeUndefined();
});
