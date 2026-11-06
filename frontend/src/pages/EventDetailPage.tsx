import { useEffect, useState } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import { formatDate } from "../data/dates";
import { buildTimeline } from "../data/timeline";
import { useWorkspace } from "../data/WorkspaceProvider";

const HIGHLIGHT_MS = 2000;

export function EventDetailPage() {
  const workspace = useWorkspace();
  const { eventId = "" } = useParams();
  const [params] = useSearchParams();
  const target = params.get("item");
  const [expanded, setExpanded] = useState<Set<string>>(() => new Set(target ? [target] : []));
  const [highlighted, setHighlighted] = useState(target);

  const event = workspace.events.find((candidate) => candidate.id === eventId);
  const timeline = buildTimeline(workspace, eventId);

  const reveal = (id: string) => {
    setExpanded((current) => new Set(current).add(id));
    setHighlighted(id);
    document.getElementById(`item-${id}`)?.scrollIntoView?.({ block: "center" });
  };

  useEffect(() => {
    if (target) {
      setExpanded((current) => new Set(current).add(target));
      setHighlighted(target);
      document.getElementById(`item-${target}`)?.scrollIntoView?.({ block: "center" });
    }
  }, [target]);

  useEffect(() => {
    if (!highlighted) return;
    const timer = setTimeout(() => setHighlighted(null), HIGHLIGHT_MS);
    return () => clearTimeout(timer);
  }, [highlighted]);

  if (!event) {
    return <p>This event doesn't exist. <Link to="/events">Go back to Events</Link></p>;
  }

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
        <button
          type="button"
          className="btn"
          onClick={() => workspace.setEventStatus(event.id, event.status === "open" ? "closed" : "open")}
        >
          {event.status === "open" ? "Close event" : "Reopen event"}
        </button>
      </p>
      {timeline.length === 0 && <p className="quiet">Nothing is linked yet. Link an email from the Inbox to start this record.</p>}
      <ol className="timeline">
        {timeline.map((entry) => {
          const isOpen = expanded.has(entry.id);
          const original = timeline.find((candidate) => candidate.id === entry.respondsToId);
          return (
            <li key={entry.id} id={`item-${entry.id}`} className={highlighted === entry.id ? "timeline-item highlighted" : "timeline-item"}>
              <button type="button" className="timeline-head" aria-expanded={isOpen} onClick={() => toggle(entry.id)}>
                <span className={entry.kind === "deadline" ? "timeline-date due-text" : "timeline-date"}>{formatDate(entry.date)}</span>
                <span>{entry.title}</span>
              </button>
              {isOpen && (
                <div className="timeline-body">
                  {original && (
                    <p className="small">
                      Written in response to{" "}
                      <button type="button" className="linklike" onClick={() => reveal(original.id)}>{original.title}</button>
                    </p>
                  )}
                  <p className="prewrap">{entry.body}</p>
                </div>
              )}
            </li>
          );
        })}
      </ol>
    </section>
  );
}
