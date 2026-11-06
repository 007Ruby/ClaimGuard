import { addDays, toIso } from "./dates";
import type { ActionItem, Deadline, Email, EventRecord } from "./types";

export interface Workspace {
  emails: Email[];
  events: EventRecord[];
  actions: ActionItem[];
  deadlines: Deadline[];
}

// Invented records for designing the interface until the API is connected.
export function createSampleWorkspace(today: Date = new Date()): Workspace {
  const now = toIso(today);
  const ago = (days: number) => addDays(now, -days);

  const email = (values: Partial<Email> & Pick<Email, "id" | "from" | "subject" | "receivedOn" | "summary" | "body">): Email => ({
    replyState: "not_needed",
    linkState: "undecided",
    eventId: null,
    suggestion: "No decision yet",
    suggestedEventId: null,
    draft: "",
    sentReply: null,
    sentOn: null,
    respondsToId: null,
    timeBar: null,
    ...values,
  });

  return {
    events: [
      {
        id: "ev-drawings",
        title: "Drawings delay",
        description: "Structural drawings for Level 12 issued late by the Engineer.",
        occurredOn: ago(20),
        createdOn: ago(20),
        status: "open",
      },
      {
        id: "ev-facade",
        title: "Façade specification change",
        description: "Engineer instructed a change to the façade glazing specification.",
        occurredOn: ago(9),
        createdOn: ago(9),
        status: "open",
      },
    ],
    actions: [
      {
        id: "ac-notice",
        eventId: "ev-drawings",
        title: "Notice sent",
        occurredOn: ago(16),
        body: "Notice of delay sent to the Engineer by letter, reference GCC-L-0142.",
      },
      {
        id: "ac-claim",
        eventId: "ev-drawings",
        title: "Detailed claim sent",
        occurredOn: ago(6),
        body: "Detailed claim for 14 days' extension of time, reference GCC-L-0157.",
      },
    ],
    deadlines: [
      {
        id: "dl-response",
        eventId: "ev-drawings",
        action: "Follow up the Engineer's response",
        startDate: ago(6),
        periodDays: 42,
        dueDate: addDays(ago(6), 42),
        clause: "Clause 20.1",
        status: "open",
      },
      {
        id: "dl-soon",
        eventId: "ev-facade",
        action: "Submit revised façade programme",
        startDate: ago(9),
        periodDays: 14,
        dueDate: addDays(ago(9), 14),
        clause: "Clause 8.3",
        status: "open",
      },
    ],
    emails: [
      email({
        id: "em-instruction",
        from: "Meridian Consultants",
        subject: "Instruction 31: revised glazing to Level 14",
        receivedOn: now,
        summary: "Engineer instructs revised glazing, which may affect cost and time.",
        body: "Please proceed with the revised glazing specification for Level 14 as shown in the attached sketch. Confirm your revised installation date by the end of this week.",
        replyState: "needed",
        suggestion: "Suggested event: Façade specification change",
        suggestedEventId: "ev-facade",
        draft:
          "Dear Meridian Consultants,\n\nWe acknowledge Instruction 31. We are assessing its effect on cost and programme and reserve our position under the Contract. We will confirm the revised installation date separately.\n\nKind regards",
        timeBar: {
          action: "Give notice of a claim",
          startDate: now,
          periodDays: 28,
          clause: "Clause 20.1",
          status: "open",
        },
      }),
      email({
        id: "em-crane",
        from: "Site Team",
        subject: "Tower crane out of service since Monday",
        receivedOn: now,
        summary: "Crane outage is holding up Level 15 slab work.",
        body: "The tower crane has been out of service since Monday following the inspection. Level 15 slab work is on hold until the supplier returns.",
        suggestion: "New event suggestion",
      }),
      email({
        id: "em-engineer",
        from: "Meridian Consultants",
        subject: "RE: Detailed claim GCC-L-0157",
        receivedOn: ago(2),
        summary: "Engineer has received the detailed claim and is reviewing it.",
        body: "We acknowledge receipt of your detailed claim and will respond once our review is complete.",
        linkState: "linked",
        eventId: "ev-drawings",
        suggestion: "Linked to Drawings delay",
        suggestedEventId: "ev-drawings",
      }),
      email({
        id: "em-drawings",
        from: "Meridian Consultants",
        subject: "Level 12 structural drawings",
        receivedOn: ago(20),
        summary: "Engineer says the Level 12 drawings will be issued two weeks late.",
        body: "We expect to issue the Level 12 structural drawings two weeks later than previously advised.",
        linkState: "linked",
        eventId: "ev-drawings",
        suggestion: "Linked to Drawings delay",
        suggestedEventId: "ev-drawings",
      }),
      email({
        id: "em-reply",
        from: "You",
        subject: "RE: Level 12 structural drawings",
        receivedOn: ago(19),
        summary: "Reply reserving the contractor's position on the delay.",
        body: "We note the revised date and reserve our position under the Contract.",
        linkState: "linked",
        eventId: "ev-drawings",
        suggestion: "Linked to Drawings delay",
        suggestedEventId: "ev-drawings",
        respondsToId: "em-drawings",
      }),
      email({
        id: "em-newsletter",
        from: "Building Supplies Monthly",
        subject: "November product newsletter",
        receivedOn: ago(1),
        summary: "Supplier newsletter, with nothing related to this project.",
        body: "This month's featured products and offers.",
        linkState: "not_relevant",
        suggestion: "Marked not relevant",
      }),
    ],
  };
}
