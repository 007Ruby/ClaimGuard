import { afterEach, expect, test, vi } from "vitest";
import { api, ApiError } from "./api";

function stubFetch(status: number, body?: unknown) {
  const mock = vi.fn().mockResolvedValue(new Response(body ? JSON.stringify(body) : null, { status }));
  vi.stubGlobal("fetch", mock);
  return mock;
}

afterEach(() => vi.unstubAllGlobals());

test("returns parsed JSON", async () => {
  stubFetch(200, { ok: true });
  await expect(api("/api/x/")).resolves.toEqual({ ok: true });
});

test("returns nothing for a 204 response", async () => {
  stubFetch(204);
  await expect(api("/api/x/", { method: "POST" })).resolves.toBeUndefined();
});

test("raises ApiError with the status", async () => {
  stubFetch(401);
  await expect(api("/api/x/")).rejects.toMatchObject({ status: 401 });
  await expect(api("/api/x/")).rejects.toBeInstanceOf(ApiError);
});

test("adds the CSRF token only to requests that change data", async () => {
  document.cookie = "csrftoken=abc";
  const mock = stubFetch(204);
  await api("/api/x/", { method: "POST" });
  expect(new Headers(mock.mock.calls[0]?.[1].headers).get("X-CSRFToken")).toBe("abc");
  stubFetch(200, {});
  const getMock = vi.mocked(fetch);
  await api("/api/x/");
  expect(new Headers(getMock.mock.calls[0]?.[1]?.headers).has("X-CSRFToken")).toBe(false);
});
