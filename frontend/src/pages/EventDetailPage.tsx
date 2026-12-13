import { useEffect, useState } from "react";
import { Link, useLocation, useParams, useSearchParams } from "react-router-dom";
import { projectPath, useEvent, useProjectMutation } from "../api/queries";
import type { DueDateSource, TimelineEntry } from "../api/types";
import { useProject } from "../app/ProjectContext";
import { Failed, Loading } from "../app/Status";
import { formatDate, toIso } from "../data/dates";
import { sendJson } from "../lib/api";
import { EscalateTick, sendReport } from "./reports/ReportForm";
import { SourceDetails } from "./sources/SourceDetails";
import { WhyButton } from "./sources/WhyButton";

const HIGHLIGHT_MS = 2000;

function AddActionForm({ eventId }: { eventId: string }) {
  const project = useProject();
  const [title, setTitle] = useState("");
  const [occurredOn, setOccurredOn] = useState(toIso(new Date()));
  const add = useProjectMutation(project.id, () =>
    sendJson(projectPath(project.id, `events/${eventId}/actions/`), "POST", { title: title.trim(), occurred_on: occurredOn }),
  );
  return (
    <form
      className="row"
      onSubmit={(event) => {
        event.preventDefault();
        add.mutate(undefined, { onSuccess: () => setTitle("") });
      }}
    >
      <label className="field">What happened<input value={title} onChange={(event) => setTitle(event.target.value)} /></label>
      <label className="field">Date<input type="date" value={occurredOn} onChange={(event) => setOccurredOn(event.target.value)} /></label>
      <button type="submit" className="btn" disabled={!title.trim() || !occurredOn}>Record action</button>
      {add.isError && <Failed error={add.error} />}
    </form>
  );
}

function AddDeadlineForm({ eventId, records }: { eventId: string; records: TimelineEntry[] }) {
  const project = useProject();
  const [action, setAction] = useState("");
  const [startDate, setStartDate] = useState(toIso(new Date()));
  const [period, setPeriod] = useState("");
  const [recordId, setRecordId] = useState("");
  const add = useProjectMutation(project.id, () =>
    sendJson(projectPath(project.id, `events/${eventId}/deadlines/`), "POST", {
      action: action.trim(), start_date: startDate, period_days: Number(period),
      ...(recordId ? { source_item_id: recordId } : {}),
    }),
  );
  return (
    <form
      className="row"
      onSubmit={(event) => {
        event.preventDefault();
        add.mutate(undefined, {
          onSuccess: () => {
            setAction("");
            setPeriod("");
            setRecordId("");
          },
        });
      }}
    >
      <label className="field">Due action<input value={action} onChange={(event) => setAction(event.target.value)} /></label>
      <label className="field">
        Started by record (optional)
        <select
          value={recordId}
          onChange={(event) => {
            setRecordId(event.target.value);
            const record = records.find((entry) => entry.id === event.target.value);
            if (record) setStartDate(record.date);  // The clock usually runs from that record's date.
          }}
        >
          <option value="">None</option>
          {records.map((entry) => <option key={entry.id} value={entry.id}>{entry.title}</option>)}
        </select>
      </label>
      <label className="field">Counted from<input type="date" value={startDate} onChange={(event) => setStartDate(event.target.value)} /></label>
      <label className="field">Calendar days<input type="number" min="0" value={period} onChange={(event) => setPeriod(event.target.value)} /></label>
      <button type="submit" className="btn" disabled={!action.trim() || !startDate || period === ""}>Add due date</button>
      {add.isError && <Failed error={add.error} />}
    </form>
  );
}

function SuggestedDueDate({ suggestion }: { suggestion: DueDateSource }) {
  const project = useProject();
  const [dismissing, setDismissing] = useState(false);
  const [reason, setReason] = useState("");
  const [escalate, setEscalate] = useState(false);
  const path = (action: string) => projectPath(project.id, `due-date-suggestions/${suggestion.id}/${action}/`);
  const confirm = useProjectMutation(project.id, () => sendJson(path("confirm"), "POST", {}));
  // Dismissing is also a report on the AI: kept for the person, and escalated only when ticked.
  const dismiss = useProjectMutation(project.id, async () => {
    await sendJson(path("dismiss"), "POST", { reason: reason.trim() });
    await sendReport(project.id, "due_date_dismissed", suggestion.id, { comment: reason.trim(), escalate });
  });
  return (
    <article className="suggested-due" aria-label={`Suggested: ${suggestion.action}`}>
      <h3>Suggested: {suggestion.action}{suggestion.due_date && `, due ${formatDate(suggestion.due_date)}`}</h3>
      <SourceDetails source={suggestion} />
      <div className="row">
        <button type="button" className="btn btn-primary" disabled={confirm.isPending} onClick={() => confirm.mutate(undefined)}>
          Confirm due date
        </button>
        {!dismissing && <button type="button" className="btn" onClick={() => setDismissing(true)}>Dismiss</button>}
      </div>
      {dismissing && (
        <form
          className="stack"
          onSubmit={(event) => {
            event.preventDefault();
            dismiss.mutate(undefined);
          }}
        >
          <label className="field">Why doesn't it apply? (optional)<input value={reason} onChange={(event) => setReason(event.target.value)} /></label>
          <EscalateTick checked={escalate} onChange={setEscalate} />
          <div className="row">
            <button type="submit" className="btn">Dismiss suggestion</button>
            <button type="button" className="btn" onClick={() => setDismissing(false)}>Cancel</button>
          </div>
        </form>
      )}
      {(confirm.isError || dismiss.isError) && <Failed error={(confirm.error ?? dismiss.error) as Error} />}
    </article>
  );
}

function DueDateCheck({ eventId }: { eventId: string }) {
  const project = useProject();
  const check = useProjectMutation(project.id, () =>
    sendJson<{ found: number }>(projectPath(project.id, `events/${eventId}/suggest-due-dates/`), "POST"),
  );
  return (
    <span className="row small">
      <button type="button" className="btn" disabled={check.isPending} onClick={() => check.mutate(undefined)}>
        {check.isPending ? "Checking the contract…" : "Check for due dates"}
      </button>
      {check.data && (
        <span role="status">
          {check.data.found === 0 ? "No new due dates found." : `Found ${check.data.found} new suggested due date${check.data.found === 1 ? "" : "s"}.`}
        </span>
      )}
      {check.isError && <Failed error={check.error} />}
    </span>
  );
}

type DeadlineChange = { status?: string; status_reason?: string; due_date_override?: string | null; override_reason?: string };

/** Change the date by hand, or put the calculated date back. The calculated date is never lost. */
function DueDateOverride({ entry, update }: { entry: TimelineEntry; update: (changes: DeadlineChange) => void }) {
  const [date, setDate] = useState(entry.date);
  const [reason, setReason] = useState("");
  const calculatedBy = entry.origin === "ai" ? "the AI's date" : "the calculated date";
  return (
    <div className="stack">
      {entry.calculated_date && (
        <p className="small">
          Changed by hand. {entry.origin === "ai" ? "The AI's date" : "The calculated date"} was {formatDate(entry.calculated_date)}.{" "}
          <button type="button" className="linklike" onClick={() => update({ due_date_override: null })}>Reset to {calculatedBy}</button>
        </p>
      )}
      <div className="row">
        <label className="field">Change the date<input type="date" value={date} onChange={(event) => setDate(event.target.value)} /></label>
        <label className="field">Why? (optional)<input value={reason} onChange={(event) => setReason(event.target.value)} /></label>
        <button
          type="button"
          className="btn"
          disabled={!date || date === entry.date}
          onClick={() => update({ due_date_override: date, override_reason: reason.trim() })}
        >
          Save date
        </button>
      </div>
    </div>
  );
}

function DeadlineActions({ entry }: { entry: TimelineEntry }) {
  const project = useProject();
  const [reason, setReason] = useState("");
  const [comment, setComment] = useState("");
  const [escalate, setEscalate] = useState(false);
  const update = useProjectMutation(project.id, async (changes: DeadlineChange) => {
    await sendJson(projectPath(project.id, `deadlines/${entry.id}/`), "PATCH", changes);
    // A due date that doesn't apply is saved as a report for the person, and escalated if they tick it.
    if (changes.status === "not_applicable") {
      await sendReport(project.id, "due_date_not_applicable", entry.id, { comment: comment.trim(), escalate });
    }
  });
  const failed = update.isError && <Failed error={update.error} />;

  if (entry.status !== "open") {
    return (
      <div className="stack">
        <p className="small quiet">
          {entry.status === "done" ? "Done." : `Not applicable${entry.status_reason ? `: ${entry.status_reason}` : "."}`}
        </p>
        <div>
          <button type="button" className="btn" onClick={() => update.mutate({ status: "open" })}>
            {entry.status === "done" ? "Mark not done" : "Make applicable again"}
          </button>
        </div>
        {failed}
      </div>
    );
  }
  return (
    <div className="stack">
      <div className="row">
        <button type="button" className="btn" onClick={() => update.mutate({ status: "done" })}>Mark done</button>
      </div>
      <DueDateOverride entry={entry} update={(changes) => update.mutate(changes)} />
      <div className="stack">
        <div className="row">
          <label className="field">Reason it doesn't apply<input value={reason} onChange={(event) => setReason(event.target.value)} /></label>
          <label className="field">Anything else for the team? (optional)<input value={comment} onChange={(event) => setComment(event.target.value)} /></label>
        </div>
        <EscalateTick checked={escalate} onChange={setEscalate} />
        <div>
          <button
            type="button"
            className="btn"
            disabled={!reason.trim()}
            onClick={() => update.mutate({ status: "not_applicable", status_reason: reason.trim() })}
          >
            Not applicable
          </button>
        </div>
      </div>
      {failed}
    </div>
  );
}

function useScrollToHash(ready: boolean) {
  const { hash } = useLocation();
  useEffect(() => {
    if (ready && hash) document.getElementById(hash.slice(1))?.scrollIntoView?.({ block: "start" });
  }, [ready, hash]);
}

export function EventDetailPage() {
  const project = useProject();
  const { eventId = "" } = useParams();
  const [params] = useSearchParams();
  const target = params.get("item");
  const query = useEvent(project.id, eventId);
  useScrollToHash(Boolean(query.data));
  const [expanded, setExpanded] = useState<Set<string>>(() => new Set(target ? [target] : []));
  const [highlighted, setHighlighted] = useState(target);

  // A link to another record on this same page, such as from a Why? popup, highlights it too.
  useEffect(() => {
    if (!target) return;
    setExpanded((current) => new Set(current).add(target));
    setHighlighted(target);
  }, [target]);
  const setStatus = useProjectMutation(project.id, (status: "open" | "closed") =>
    sendJson(projectPath(project.id, `events/${eventId}/`), "PATCH", { status }),
  );
  const loaded = query.isSuccess;

  const reveal = (id: string) => {
    setExpanded((current) => new Set(current).add(id));
    setHighlighted(id);
    document.getElementById(`item-${id}`)?.scrollIntoView?.({ block: "center" });
  };

  // Scroll once the timeline exists, since it loads after the page opens.
  useEffect(() => {
    if (loaded && target) document.getElementById(`item-${target}`)?.scrollIntoView?.({ block: "center" });
  }, [loaded, target]);

  useEffect(() => {
    if (!highlighted || !loaded) return;
    const timer = setTimeout(() => setHighlighted(null), HIGHLIGHT_MS);
    return () => clearTimeout(timer);
  }, [highlighted, loaded]);

  if (query.isPending) return <Loading />;
  if (query.isError) return <p>This event couldn't be opened. <Link to="/events">Go back to Events</Link></p>;

  const event = query.data;
  const toggle = (id: string) =>
    setExpanded((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  return (
    <section className="event-panel" aria-label={event.title}>
      <div className="event-panel-head">
        <div>
          <h1>{event.title}</h1>
          <p className="quiet">{event.description || "No description yet."}</p>
        </div>
        <Link to="/events" className="btn">Back to events</Link>
      </div>
      <p className="row small">
        <span>{event.status === "open" ? "Open" : "Closed"}</span>
        <button type="button" className="btn" onClick={() => setStatus.mutate(event.status === "open" ? "closed" : "open")}>
          {event.status === "open" ? "Close event" : "Reopen event"}
        </button>
        <DueDateCheck eventId={event.id} />
      </p>
      {(event.suggested_due_dates ?? []).length > 0 && (
        <section className="stack" aria-label="Suggested due dates" id="suggested-due-dates">
          <h2>Suggested due dates</h2>
          {event.suggested_due_dates!.map((suggestion) => <SuggestedDueDate key={suggestion.id} suggestion={suggestion} />)}
        </section>
      )}
      <AddActionForm eventId={event.id} />
      <AddDeadlineForm eventId={event.id} records={event.timeline.filter((entry) => entry.kind !== "deadline")} />
      {event.timeline.length === 0 && <p className="quiet">Nothing is linked yet. Link a record from the Inbox, or record an action above.</p>}
      <ol className="timeline">
        {event.timeline.map((entry) => {
          const isOpen = expanded.has(entry.id);
          const original = event.timeline.find((candidate) => candidate.id === entry.responds_to_id);
          const isDue = entry.kind === "deadline";
          return (
            <li key={entry.id} id={`item-${entry.id}`} className={highlighted === entry.id ? "timeline-item highlighted" : "timeline-item"}>
              <div className="timeline-row">
                <button type="button" className="timeline-head" aria-expanded={isOpen} onClick={() => toggle(entry.id)}>
                  <span className={isDue && entry.status === "open" ? "timeline-date due-text" : "timeline-date"}>{formatDate(entry.date)}</span>
                  <span>{isDue ? `Due: ${entry.title}` : entry.title}</span>
                </button>
                {isDue && entry.status === "open" && <WhyButton deadlineId={entry.id} />}
              </div>
              {isOpen && (
                <div className="timeline-body">
                  {original && (
                    <p className="small">
                      Written in response to{" "}
                      <button type="button" className="linklike" onClick={() => reveal(original.id)}>{original.title}</button>
                    </p>
                  )}
                  {entry.body && <p className="prewrap">{entry.body}</p>}
                  {isDue && <DeadlineActions entry={entry} />}
                </div>
              )}
            </li>
          );
        })}
      </ol>
    </section>
  );
}
