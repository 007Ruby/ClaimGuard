import { createContext, useContext, useMemo, useState, type ReactNode } from "react";
import { addDays, toIso } from "./dates";
import { createSampleWorkspace, type Workspace } from "./sample";
import type { Email, EventRecord } from "./types";

export interface WorkspaceActions {
  linkEmail(emailId: string, eventId: string): void;
  unlinkEmail(emailId: string): void;
  markNotRelevant(emailId: string): void;
  markDone(emailId: string): void;
  saveDraft(emailId: string, draft: string): void;
  sendReply(emailId: string, body: string): void;
  createEvent(title: string, description: string, emailId?: string): string;
  setEventStatus(eventId: string, status: EventRecord["status"]): void;
  confirmTimeBar(emailId: string, startDate: string): void;
  dismissTimeBar(emailId: string): void;
}

const WorkspaceContext = createContext<(Workspace & WorkspaceActions & { today: string }) | null>(null);

export function WorkspaceProvider({ children, today = new Date() }: { children: ReactNode; today?: Date }) {
  const [state, setState] = useState(() => createSampleWorkspace(today));
  const todayIso = toIso(today);

  const value = useMemo(() => {
    const patchEmail = (emailId: string, patch: (email: Email) => Partial<Email>) =>
      setState((current) => ({
        ...current,
        emails: current.emails.map((email) => (email.id === emailId ? { ...email, ...patch(email) } : email)),
      }));

    const actions: WorkspaceActions = {
      linkEmail: (emailId, eventId) => patchEmail(emailId, () => ({ eventId, linkState: "linked" })),
      unlinkEmail: (emailId) => patchEmail(emailId, () => ({ eventId: null, linkState: "undecided" })),
      markNotRelevant: (emailId) => patchEmail(emailId, () => ({ eventId: null, linkState: "not_relevant" })),
      markDone: (emailId) => patchEmail(emailId, () => ({ replyState: "done" })),
      saveDraft: (emailId, draft) => patchEmail(emailId, () => ({ draft })),
      sendReply: (emailId, body) => patchEmail(emailId, () => ({ sentReply: body, sentOn: todayIso, draft: "", replyState: "replied" })),
      createEvent: (title, description, emailId) => {
        const id = `ev-${crypto.randomUUID()}`;
        const event: EventRecord = { id, title, description, occurredOn: todayIso, createdOn: todayIso, status: "open" };
        setState((current) => ({
          ...current,
          events: [event, ...current.events],
          emails: current.emails.map((email) =>
            email.id === emailId ? { ...email, eventId: id, linkState: "linked" } : email,
          ),
        }));
        return id;
      },
      setEventStatus: (eventId, status) =>
        setState((current) => ({
          ...current,
          events: current.events.map((event) => (event.id === eventId ? { ...event, status } : event)),
        })),
      confirmTimeBar: (emailId, startDate) =>
        setState((current) => {
          const email = current.emails.find((candidate) => candidate.id === emailId);
          if (!email?.timeBar || !email.eventId) return current;
          const flag = email.timeBar;
          return {
            ...current,
            deadlines: [
              ...current.deadlines,
              {
                id: `dl-${crypto.randomUUID()}`,
                eventId: email.eventId,
                action: flag.action,
                startDate,
                periodDays: flag.periodDays,
                dueDate: addDays(startDate, flag.periodDays),
                clause: flag.clause,
                status: "open",
              },
            ],
            emails: current.emails.map((candidate) =>
              candidate.id === emailId ? { ...candidate, timeBar: { ...flag, startDate, status: "confirmed" } } : candidate,
            ),
          };
        }),
      dismissTimeBar: (emailId) =>
        patchEmail(emailId, (email) => (email.timeBar ? { timeBar: { ...email.timeBar, status: "dismissed" } } : {})),
    };
    return { ...state, ...actions, today: todayIso };
  }, [state, todayIso]);

  return <WorkspaceContext.Provider value={value}>{children}</WorkspaceContext.Provider>;
}

export function useWorkspace() {
  const value = useContext(WorkspaceContext);
  if (!value) throw new Error("useWorkspace must be used inside WorkspaceProvider");
  return value;
}
