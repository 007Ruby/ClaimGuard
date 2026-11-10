import { ApiError } from "../lib/api";

export const Loading = () => <p className="quiet">Loading…</p>;

export function Failed({ error }: { error: unknown }) {
  const message = error instanceof ApiError ? error.message : "Something went wrong. Reload the page and try again.";
  return <p className="notice" role="alert">{message}</p>;
}
