import { useEffect, useState } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import { projectPath, useEvent, useProjectMutation } from "../api/queries";
import type { TimelineEntry } from "../api/types";
import { useProject } from "../app/ProjectContext";
import { Failed, Loading } from "../app/Status";
import { formatDate, toIso } from "../data/dates";
import { sendJson } from "../lib/api";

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

function AddDeadlineForm({ eventId }: { eventId: string }) {
  const project = useProject();
  const [action, setAction] = useState("");
  const [startDate, setStartDate] = useState(toIso(new Date()));
  const [period, setPeriod] = useState("");
  const add = useProjectMutation(project.id, () =>
    sendJson(projectPath(project.id, `events/${eventId}/deadlines/`), "POST", {
      action: action.trim(), start_date: startDate, period_days: Number(period),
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
          },
        });
      }}
    >
      <label className="field">Due action<input value={action} onChange={(event) => setAction(event.target.value)} /></label>
      <label className="field">Counted from<input type="date" value={startDate} onChange={(event) => setStartDate(event.target.value)} /></label>
      <label className="field">Calendar days<input type="number" min="0" value={period} onChange={(event) => setPeriod(event.target.value)} /></label>
      <button type="submit" className="btn" disabled={!action.trim() || !startDate || period === ""}>Add due date</button>
      {add.isError && <Failed error={add.error} />}
    </form>
  );
}

function DeadlineActions({ entry }: { entry: TimelineEntry }) {
  const project = useProject();
  const [reason, setReason] = useState("");
  const update = useProjectMutation(project.id, (changes: { status: string; status_reason?: string }) =>
    sendJson(projectPath(project.id, `deadlines/${entry.id}/`), "PATCH", changes),
  );
  if (entry.status !== "open") return <p className="small quiet">{entry.status === "done" ? "Done" : "Not applicable"}</p>;
  return (
    <div className="row">
      <button type="button" className="btn" onClick={() => update.mutate({ status: "done" })}>Mark done</button>
      <label className="field">Reason it doesn't apply<input value={reason} onChange={(event) => setReason(event.target.value)} /></label>
      <button
        type="button"
        className="btn"
        disabled={!reason.trim()}
        onClick={() => update.mutate({ status: "not_applicable", status_reason: reason.trim() })}
      >
        Not applicable
      </button>
      {update.isError && <Failed error={update.error} />}
    </div>
  );
}

export function EventDetailPage() {
  const project = useProject();
  const { eventId = "" } = useParams();
  const [params] = useSearchParams();
  const target = params.get("item");
  const query = useEvent(project.id, eventId);
  const [expanded, setExpanded] = useState<Set<string>>(() => new Set(target ? [target] : []));
  const [highlighted, setHighlighted] = useState(target);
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
      </p>
      <AddActionForm eventId={event.id} />
      <AddDeadlineForm eventId={event.id} />
      {event.timeline.length === 0 && <p className="quiet">Nothing is linked yet. Link a record from the Inbox, or record an action above.</p>}
      <ol className="timeline">
        {event.timeline.map((entry) => {
          const isOpen = expanded.has(entry.id);
          const original = event.timeline.find((candidate) => candidate.id === entry.responds_to_id);
          const isDue = entry.kind === "deadline";
          return (
            <li key={entry.id} id={`item-${entry.id}`} className={highlighted === entry.id ? "timeline-item highlighted" : "timeline-item"}>
              <button type="button" className="timeline-head" aria-expanded={isOpen} onClick={() => toggle(entry.id)}>
                <span className={isDue && entry.status === "open" ? "timeline-date due-text" : "timeline-date"}>{formatDate(entry.date)}</span>
                <span>{isDue ? `Due: ${entry.title}` : entry.title}</span>
              </button>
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
