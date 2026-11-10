import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "../lib/api";
import type { Brief, CalendarMonth, CompanyUser, EventDetail, EventSummary, Item, Member, Note, Project } from "./types";

export const projectPath = (projectId: string, suffix = "") => `/api/projects/${projectId}/${suffix}`;

// Every record query starts with this key, so one change can refresh them all.
const scope = (projectId: string) => ["project", projectId];

function useProjectQuery<T>(projectId: string, suffix: string) {
  return useQuery({ queryKey: [...scope(projectId), suffix], queryFn: () => api<T>(projectPath(projectId, suffix)) });
}

export const useProjects = () => useQuery({ queryKey: ["projects"], queryFn: () => api<Project[]>("/api/projects/") });
export const useCompanyUsers = () => useQuery({ queryKey: ["company-users"], queryFn: () => api<CompanyUser[]>("/api/company-users/") });
export const useMembers = (projectId: string) => useProjectQuery<Member[]>(projectId, "members/");
export const useEvents = (projectId: string) => useProjectQuery<EventSummary[]>(projectId, "events/");
export const useEvent = (projectId: string, eventId: string) => useProjectQuery<EventDetail>(projectId, `events/${eventId}/`);
export const useItems = (projectId: string) => useProjectQuery<Item[]>(projectId, "items/");
export const useBrief = (projectId: string) => useProjectQuery<Brief>(projectId, "brief/");
export const useCalendar = (projectId: string, month: string) => useProjectQuery<CalendarMonth>(projectId, `calendar/?month=${month}`);
export const useNotes = (projectId: string) => useProjectQuery<Note[]>(projectId, "notes/");

/** Runs a change, then refreshes every page's data for the project. */
export function useProjectMutation<TInput, TResult = unknown>(projectId: string, change: (input: TInput) => Promise<TResult>) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: change,
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: scope(projectId) });
      await queryClient.invalidateQueries({ queryKey: ["projects"] });
    },
  });
}
