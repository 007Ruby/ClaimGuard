import { useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { addDays, formatDate } from "../data/dates";
import { inboxTab } from "../data/inboxTab";
import type { Email, InboxTab } from "../data/types";
import { useWorkspace } from "../data/WorkspaceProvider";

const TABS: { id: InboxTab; label: string }[] = [
  { id: "action", label: "Action required" },
  { id: "filed", label: "Filed" },
  { id: "not_relevant", label: "Not relevant" },
];

function TimeBarBanner({ email }: { email: Email }) {
  const { confirmTimeBar, dismissTimeBar } = useWorkspace();
  const flag = email.timeBar;
  const [startDate, setStartDate] = useState(flag?.startDate ?? "");
  if (!flag || flag.status !== "open") return null;
  return (
    <div className="timebar" role="status">
      <p>
        <strong>Possible time-barred action:</strong> {flag.action} by{" "}
        <strong>{formatDate(addDays(startDate, flag.periodDays))}</strong>, within {flag.periodDays} days ({flag.clause}).
      </p>
      <div className="row">
        <label className="field">
          Counted from
          <input type="date" value={startDate} onChange={(event) => setStartDate(event.target.value)} />
        </label>
        <button
          type="button"
          className="btn"
          disabled={!email.eventId || !startDate}
          onClick={() => confirmTimeBar(email.id, startDate)}
        >
          Add to calendar
        </button>
        <button type="button" className="btn" onClick={() => dismissTimeBar(email.id)}>Not applicable</button>
      </div>
      {!email.eventId && <p className="small">Link this email to an event to add the date to your calendar.</p>}
    </div>
  );
}

function EventLinkControl({ email }: { email: Email }) {
  const { events, linkEmail, unlinkEmail, markNotRelevant, createEvent } = useWorkspace();
  const [newTitle, setNewTitle] = useState("");
  return (
    <div className="row">
      <label className="field">
        Event
        <select
          value={email.eventId ?? ""}
          onChange={(event) => (event.target.value ? linkEmail(email.id, event.target.value) : unlinkEmail(email.id))}
        >
          <option value="">No event</option>
          {events.map((event) => (
            <option key={event.id} value={event.id}>{event.title}</option>
          ))}
        </select>
      </label>
      {email.suggestedEventId && email.eventId !== email.suggestedEventId && (
        <button type="button" className="btn" onClick={() => linkEmail(email.id, email.suggestedEventId as string)}>
          Accept suggestion
        </button>
      )}
      <label className="field">
        New event title
        <input value={newTitle} onChange={(event) => setNewTitle(event.target.value)} />
      </label>
      <button
        type="button"
        className="btn"
        disabled={!newTitle.trim()}
        onClick={() => {
          createEvent(newTitle.trim(), "", email.id);
          setNewTitle("");
        }}
      >
        Create event
      </button>
      {email.linkState !== "not_relevant" && (
        <button type="button" className="btn" onClick={() => markNotRelevant(email.id)}>Mark not relevant</button>
      )}
    </div>
  );
}

function ReplySection({ email }: { email: Email }) {
  const { saveDraft, sendReply, markDone } = useWorkspace();
  const [open, setOpen] = useState(email.replyState === "needed");
  const [text, setText] = useState(email.draft);
  if (email.sentReply) {
    return (
      <div className="reply-sent">
        <h3>Your reply</h3>
        <p className="prewrap">{email.sentReply}</p>
      </div>
    );
  }
  if (!open) {
    return <button type="button" className="btn" onClick={() => setOpen(true)}>Reply</button>;
  }
  return (
    <div className="reply">
      <label className="field">
        Draft response
        <textarea rows={7} value={text} onChange={(event) => setText(event.target.value)} />
      </label>
      <div className="row">
        <button type="button" className="btn btn-primary" disabled={!text.trim()} onClick={() => sendReply(email.id, text)}>
          Send
        </button>
        <button type="button" className="btn" onClick={() => saveDraft(email.id, text)}>Save as draft</button>
        {email.replyState === "needed" && (
          <button type="button" className="btn" onClick={() => markDone(email.id)}>Mark done</button>
        )}
      </div>
    </div>
  );
}

function EmailCard({ email, expanded, onToggle }: { email: Email; expanded: boolean; onToggle: () => void }) {
  const { emails, events } = useWorkspace();
  const event = events.find((candidate) => candidate.id === email.eventId);
  const original = emails.find((candidate) => candidate.id === email.respondsToId);
  return (
    <article className="card">
      <button type="button" className="card-head" aria-expanded={expanded} onClick={onToggle}>
        <span className="card-title">{email.subject}</span>
        <span className="quiet small">{email.from}, {formatDate(email.receivedOn)}</span>
        <span className="card-summary">{email.summary}</span>
        <span className="card-tags">
          <span className="tag">{event ? event.title : email.suggestion}</span>
          {email.replyState === "needed" && <span className="tag tag-attention">Reply required</span>}
          {email.replyState === "replied" && <span className="tag">Replied</span>}
          {email.timeBar?.status === "open" && <span className="tag tag-due">Possible time bar</span>}
        </span>
      </button>
      {expanded && (
        <div className="card-body">
          <TimeBarBanner email={email} />
          {original && (
            <p className="small">
              Written in response to <Link to={`/?email=${original.id}`}>{original.subject}</Link>
            </p>
          )}
          <p className="prewrap">{email.body}</p>
          <EventLinkControl email={email} />
          <ReplySection email={email} />
        </div>
      )}
    </article>
  );
}

export function InboxPage() {
  const { emails, deadlines, today } = useWorkspace();
  const [params] = useSearchParams();
  const target = emails.find((email) => email.id === params.get("email"));
  const [tab, setTab] = useState<InboxTab>(target ? inboxTab(target) : "action");
  const [expandedId, setExpandedId] = useState<string | null>(target?.id ?? null);
  const [lastTarget, setLastTarget] = useState(target?.id);

  if (target?.id !== lastTarget) {
    setLastTarget(target?.id);
    if (target) {
      setTab(inboxTab(target));
      setExpandedId(target.id);
    }
  }

  const replyCount = emails.filter((email) => email.replyState === "needed").length;
  const suggestionCount = emails.filter((email) => email.linkState === "undecided").length;
  const timeBarCount = emails.filter((email) => email.timeBar?.status === "open").length;
  const nextWeek = addDays(today, 7);
  const dueCount = deadlines.filter((item) => item.status === "open" && item.dueDate >= today && item.dueDate <= nextWeek).length;
  const newCount = emails.filter((email) => email.receivedOn === today).length;
  const counts = (id: InboxTab) => emails.filter((email) => inboxTab(email) === id).length;
  const visible = emails.filter((email) => inboxTab(email) === tab);

  return (
    <>
      <h1>Inbox</h1>
      <section className="brief" aria-label="Morning brief">
        <h2>Morning brief</h2>
        <ul className="brief-list">
          <li>{newCount} new today</li>
          <li>Replies needed: {replyCount}</li>
          <li>Event decisions needed: {suggestionCount}</li>
          <li>Possible time bars: {timeBarCount}</li>
          <li>Due in the next 7 days: {dueCount}</li>
        </ul>
      </section>
      <div className="tabs" role="tablist" aria-label="Inbox filters">
        {TABS.map(({ id, label }) => (
          <button key={id} type="button" role="tab" aria-selected={tab === id} className="tab" onClick={() => setTab(id)}>
            {label} <span className="quiet">{counts(id)}</span>
          </button>
        ))}
      </div>
      <div className="stack" role="tabpanel">
        {visible.length === 0 && <p className="quiet">Nothing here. Emails appear in this tab as their status changes.</p>}
        {visible.map((email) => (
          <EmailCard
            key={email.id}
            email={email}
            expanded={expandedId === email.id}
            onToggle={() => setExpandedId(expandedId === email.id ? null : email.id)}
          />
        ))}
      </div>
    </>
  );
}
