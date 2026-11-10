import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api, ApiError } from "../lib/api";

export interface CurrentUser {
  id: string;
  email: string;
  display_name: string;
  role: "admin" | "member";
  company_name: string;
}

async function fetchSession(): Promise<CurrentUser | null> {
  try {
    return await api<CurrentUser>("/api/auth/me/");
  } catch (error) {
    // Signed out is a normal state. Anything else is a real failure.
    if (error instanceof ApiError && error.status === 401) return null;
    throw error;
  }
}

export function useSession() {
  return useQuery({ queryKey: ["session"], queryFn: fetchSession, retry: false });
}

export function useSignOut() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => api<void>("/api/auth/logout/", { method: "POST" }),
    onSuccess: () => {
      // Remove all cached records so the next user can't see them.
      queryClient.setQueryData(["session"], null);
      queryClient.removeQueries({ predicate: (query) => query.queryKey[0] !== "session" });
    },
  });
}

export function devSignInEnabled(): boolean {
  return import.meta.env.DEV && import.meta.env.VITE_DEV_SIGN_IN === "true";
}

export function useDevSignIn() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (persona: "admin" | "colleague") =>
      api<void>("/api/auth/dev-sign-in/", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ persona }),
      }),
    onSuccess: () => {
      queryClient.clear();
    },
  });
}
