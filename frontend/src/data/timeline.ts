import type { Workspace } from "./sample";

export interface TimelineEntry {
  id: string;
  kind: "email" | "reply" | "action" | "deadline";
  date: string;
  title: string;
  body: string;
  respondsToId: string | null;
}

// Everything linked to an event, newest first, ordered by when it happened.
export function buildTimeline(workspace: Workspace, eventId: string): TimelineEntry[] {
  const entries: TimelineEntry[] = [];
  for (const email of workspace.emails) {
    if (email.eventId !== eventId) continue;
    entries.push({
      id: email.id,
      kind: "email",
      date: email.receivedOn,
      title: email.subject,
      body: email.body,
      respondsToId: email.respondsToId,
    });
    if (email.sentReply) {
      entries.push({
        id: `${email.id}-reply`,
        kind: "reply",
        date: email.sentOn ?? email.receivedOn,
        title: `Reply to: ${email.subject}`,
        body: email.sentReply,
        respondsToId: email.id,
      });
    }
  }
  for (const action of workspace.actions) {
    if (action.eventId === eventId) {
      entries.push({ id: action.id, kind: "action", date: action.occurredOn, title: action.title, body: action.body, respondsToId: null });
    }
  }
  for (const deadline of workspace.deadlines) {
    if (deadline.eventId === eventId) {
      entries.push({
        id: deadline.id,
        kind: "deadline",
        date: deadline.dueDate,
        title: `Due: ${deadline.action}`,
        body: `${deadline.periodDays} days from ${deadline.startDate} (${deadline.clause}).`,
        respondsToId: null,
      });
    }
  }
  return entries.sort((a, b) => b.date.localeCompare(a.date));
}
