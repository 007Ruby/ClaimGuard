import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { formatDate } from "../data/dates";
import { buildTimeline } from "../data/timeline";
import { useWorkspace } from "../data/WorkspaceProvider";

export function EventsPage() {
  const workspace = useWorkspace();
  const navigate = useNavigate();
  const [query, setQuery] = useState("");
  const [title, setTitle] = useState("");
  const [sort, setSort] = useState<"activity" | "deadline">("activity");

  const cards = workspace.events
    .filter((event) => event.title.toLowerCase().includes(query.trim().toLowerCase()))
    .map((event) => {
      const timeline = buildTimeline(workspace, event.id);
      const open = workspace.deadlines
        .filter((deadline) => deadline.eventId === event.id && deadline.status === "open")
        .map((deadline) => deadline.dueDate)
        .sort();
      const past = timeline.filter((entry) => entry.kind !== "deadline");
      return { event, count: past.length, next: open[0] ?? null, last: past[0]?.date ?? event.occurredOn };
    })
    .sort((a, b) =>
      sort === "activity" ? b.last.localeCompare(a.last) : (a.next ?? "9999").localeCompare(b.next ?? "9999"),
    );

  return (
    <>
      <h1>Events</h1>
      <div className="row toolbar">
        <label className="field">
          Search events
          <input value={query} onChange={(event) => setQuery(event.target.value)} />
        </label>
        <label className="field">
          Sort by
          <select value={sort} onChange={(event) => setSort(event.target.value as "activity" | "deadline")}>
            <option value="activity">Last activity</option>
            <option value="deadline">Next due date</option>
          </select>
        </label>
        <form
          className="row push-right"
          onSubmit={(formEvent) => {
            formEvent.preventDefault();
            if (title.trim()) navigate(`/events/${workspace.createEvent(title.trim(), "")}`);
          }}
        >
          <label className="field">
            New event title
            <input value={title} onChange={(event) => setTitle(event.target.value)} />
          </label>
          <button type="submit" className="btn btn-primary" disabled={!title.trim()}>Create event</button>
        </form>
      </div>
      {cards.length === 0 && <p className="quiet">No events match. Clear the search or create a new event.</p>}
      <div className="event-grid">
        {cards.map(({ event, count, next, last }) => (
          <Link key={event.id} to={`/events/${event.id}`} className="event-card">
            <h2>{event.title}</h2>
            <p className="quiet small">{event.status === "open" ? "Open" : "Closed"}, {count} {count === 1 ? "item" : "items"}</p>
            <p className="small">Last activity {formatDate(last)}</p>
            {next ? <p className="small due-text">Next due {formatDate(next)}</p> : <p className="small quiet">No due dates</p>}
          </Link>
        ))}
      </div>
    </>
  );
}
