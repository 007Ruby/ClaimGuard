import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { projectPath, useEvents, useProjectMutation } from "../api/queries";
import type { EventSummary } from "../api/types";
import { useProject } from "../app/ProjectContext";
import { WhyButton } from "./sources/WhyButton";
import { Failed, Loading } from "../app/Status";
import { formatDate } from "../data/dates";
import { sendJson } from "../lib/api";

function waiting(event: EventSummary) {
  return event.suggested_due_date_count ?? 0;
}

export function EventsPage() {
  const project = useProject();
  const events = useEvents(project.id);
  const navigate = useNavigate();
  const [query, setQuery] = useState("");
  const [title, setTitle] = useState("");
  const [sort, setSort] = useState<"activity" | "deadline" | "review">("activity");
  const create = useProjectMutation(project.id, () =>
    sendJson<{ id: string }>(projectPath(project.id, "events/"), "POST", { title: title.trim() }),
  );

  if (events.isPending) return <Loading />;
  if (events.isError) return <Failed error={events.error} />;

  const cards = events.data
    .filter((event) => event.title.toLowerCase().includes(query.trim().toLowerCase()))
    .sort((a, b) => {
      if (sort === "review" && waiting(a) !== waiting(b)) return waiting(b) - waiting(a);
      return sort === "deadline"
        ? (a.next_due ?? "9999").localeCompare(b.next_due ?? "9999")
        : (b.last_activity ?? "").localeCompare(a.last_activity ?? "");
    });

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
          <select value={sort} onChange={(event) => setSort(event.target.value as "activity" | "deadline" | "review")}>
            <option value="activity">Last activity</option>
            <option value="review">Needs review first</option>
            <option value="deadline">Next due date</option>
          </select>
        </label>
        <form
          className="row push-right"
          onSubmit={(event) => {
            event.preventDefault();
            create.mutate(undefined, { onSuccess: (created) => navigate(`/events/${created.id}`) });
          }}
        >
          <label className="field">
            New event title
            <input value={title} onChange={(event) => setTitle(event.target.value)} />
          </label>
          <button type="submit" className="btn btn-primary" disabled={!title.trim()}>Create event</button>
        </form>
      </div>
      {create.isError && <Failed error={create.error} />}
      {cards.length === 0 && <p className="quiet">No events to show. Create an event, or clear the search.</p>}
      <div className="event-grid">
        {cards.map((event) => (
          <div key={event.id} className="event-card-wrap">
            <Link to={`/events/${event.id}${waiting(event) ? "#suggested-due-dates" : ""}`} className="event-card">
              <h2>{event.title}</h2>
              {waiting(event) > 0 && (
                <p>
                  <span className="tag tag-attention">
                    {waiting(event)} suggested due {waiting(event) === 1 ? "date" : "dates"} to review
                  </span>
                </p>
              )}
              <p className="quiet small">{event.status === "open" ? "Open" : "Closed"}, {event.item_count} {event.item_count === 1 ? "item" : "items"}</p>
              {event.last_activity && <p className="small">Last activity {formatDate(event.last_activity.slice(0, 10))}</p>}
              {event.next_due ? <p className="small due-text">Next due {formatDate(event.next_due)}</p> : <p className="small quiet">No due dates</p>}
            </Link>
            {/* Outside the card's link, as a button can't sit inside a link. */}
            {event.next_due_id && <WhyButton deadlineId={event.next_due_id} />}
          </div>
        ))}
      </div>
    </>
  );
}
