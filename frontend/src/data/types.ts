export type InboxTab = "action" | "filed" | "not_relevant";
export type ReplyState = "not_needed" | "needed" | "replied" | "done";
export type LinkState = "undecided" | "linked" | "not_relevant";

export interface TimeBarFlag {
  action: string;
  startDate: string;
  periodDays: number;
  clause: string;
  status: "open" | "confirmed" | "dismissed";
}

export interface Email {
  id: string;
  from: string;
  subject: string;
  receivedOn: string;
  summary: string;
  body: string;
  replyState: ReplyState;
  linkState: LinkState;
  eventId: string | null;
  suggestion: string;
  suggestedEventId: string | null;
  draft: string;
  sentReply: string | null;
  sentOn: string | null;
  respondsToId: string | null;
  timeBar: TimeBarFlag | null;
}

export interface EventRecord {
  id: string;
  title: string;
  description: string;
  occurredOn: string;
  createdOn: string;
  status: "open" | "closed";
}

export interface ActionItem {
  id: string;
  eventId: string;
  title: string;
  occurredOn: string;
  body: string;
}

export interface Deadline {
  id: string;
  eventId: string;
  action: string;
  startDate: string;
  periodDays: number;
  dueDate: string;
  clause: string;
  status: "open" | "done";
}
