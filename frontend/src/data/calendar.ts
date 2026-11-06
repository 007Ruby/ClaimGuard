import type { Workspace } from "./sample";

export interface CalendarEntry {
  id: string;
  label: string;
  kind: "event" | "action" | "reply" | "due";
  to: string;
}

export interface CalendarDay {
  entries: CalendarEntry[];
  emails: { id: string; subject: string; to: string }[];
}

export function emailDestination(email: { id: string; eventId: string | null }): string {
  return email.eventId ? `/events/${email.eventId}?item=${email.id}` : `/?email=${email.id}`;
}

export function calendarDay(workspace: Workspace, date: string): CalendarDay {
  const entries: CalendarEntry[] = [];
  for (const deadline of workspace.deadlines) {
    if (deadline.dueDate === date && deadline.status === "open") {
      entries.push({ id: deadline.id, label: `Due: ${deadline.action}`, kind: "due", to: `/events/${deadline.eventId}?item=${deadline.id}` });
    }
  }
  for (const event of workspace.events) {
    if (event.occurredOn === date) {
      entries.push({ id: event.id, label: `Event: ${event.title}`, kind: "event", to: `/events/${event.id}` });
    }
  }
  for (const action of workspace.actions) {
    if (action.occurredOn === date) {
      entries.push({ id: action.id, label: action.title, kind: "action", to: `/events/${action.eventId}?item=${action.id}` });
    }
  }
  for (const email of workspace.emails) {
    if (email.sentOn === date) {
      const to = email.eventId ? `/events/${email.eventId}?item=${email.id}-reply` : `/?email=${email.id}`;
      entries.push({ id: `${email.id}-reply`, label: `Reply sent: ${email.subject}`, kind: "reply", to });
    }
  }
  const dayEmails = workspace.emails.filter((email) => email.receivedOn === date);
  return {
    entries,
    emails: dayEmails.map((email) => ({ id: email.id, subject: email.subject, to: emailDestination(email) })),
  };
}
