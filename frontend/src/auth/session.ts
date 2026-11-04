import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api, ApiError } from "../lib/api";

export interface CurrentUser {
  id: string;
  email: string;
  display_name: string;
  role: "admin" | "member";
  company_name: string;
}

const PREVIEW_USER: CurrentUser = {
  id: "preview",
  email: "preview@example.com",
  display_name: "Preview user",
  role: "admin",
  company_name: "Preview company",
};

export function previewWithoutSignIn(): boolean {
  return import.meta.env.DEV && import.meta.env.VITE_PREVIEW_WITHOUT_SIGN_IN === "true";
}

async function fetchSession(): Promise<CurrentUser | null> {
  if (previewWithoutSignIn()) return PREVIEW_USER;
  try {
    return await api<CurrentUser>("/api/auth/me/");
  } catch (error) {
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
    onSuccess: () => queryClient.setQueryData(["session"], null),
  });
}
