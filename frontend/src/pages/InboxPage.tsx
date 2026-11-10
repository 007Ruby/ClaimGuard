import { useState } from "react";
import { useSearchParams } from "react-router-dom";
import { projectPath, useBrief, useEvents, useItems, useProjectMutation } from "../api/queries";
import type { EventSummary, InboxTab, Item } from "../api/types";
import { useProject } from "../app/ProjectContext";
import { Failed, Loading } from "../app/Status";
import { formatDate, toIso } from "../data/dates";
import { sendJson } from "../lib/api";

const TABS: { id: InboxTab; label: string }[] = [
  { id: "action", label: "Action required" },
  { id: "filed", label: "Filed" },
  { id: "not_relevant", label: "Not relevant" },
];

function useItemActions(projectId: string) {
  const path = (itemId: string, action: string) => projectPath(projectId, `items/${itemId}/${action}/`);
  return {
    link: useProjectMutation(projectId, ({ itemId, eventId }: { itemId: string; eventId: string }) =>
      sendJson(path(itemId, "link"), "POST", { event_id: eventId }),
    ),
    unlink: useProjectMutation(projectId, (itemId: string) => sendJson(path(itemId, "unlink"), "POST")),
    notRelevant: useProjectMutation(projectId, (itemId: string) => sendJson(path(itemId, "not-relevant"), "POST")),
    createAndLink: useProjectMutation(projectId, async ({ itemId, title }: { itemId: string; title: string }) => {
      const event = await sendJson<{ id: string }>(projectPath(projectId, "events/"), "POST", { title });
      return sendJson(path(itemId, "link"), "POST", { event_id: event.id });
    }),
  };
}

function ItemCard({ item, events, expanded, onToggle }: { item: Item; events: EventSummary[]; expanded: boolean; onToggle: () => void }) {
  const project = useProject();
  const actions = useItemActions(project.id);
  const [newTitle, setNewTitle] = useState("");
  const failure = [actions.link, actions.unlink, actions.notRelevant, actions.createAndLink].find((action) => action.isError);
  return (
    <article className="card">
      <button type="button" className="card-head" aria-expanded={expanded} onClick={onToggle}>
        <span className="card-title">{item.title}</span>
        <span className="quiet small">{formatDate(item.occurred_on)}</span>
        <span className="card-tags">
          <span className="tag">{item.event_title ?? (item.tab === "not_relevant" ? "Not relevant" : "No event yet")}</span>
        </span>
      </button>
      {expanded && (
        <div className="card-body">
          <p className="prewrap">{item.body || "No details were added."}</p>
          {failure && <Failed error={failure.error} />}
          <div className="row">
            <label className="field">
              Event
              <select
                value={item.event_id ?? ""}
                onChange={(event) =>
                  event.target.value
                    ? actions.link.mutate({ itemId: item.id, eventId: event.target.value })
                    : actions.unlink.mutate(item.id)
                }
              >
                <option value="">No event</option>
                {events.map((event) => <option key={event.id} value={event.id}>{event.title}</option>)}
              </select>
            </label>
            <label className="field">
              New event title
              <input value={newTitle} onChange={(event) => setNewTitle(event.target.value)} />
            </label>
            <button
              type="button"
              className="btn"
              disabled={!newTitle.trim()}
              onClick={() => actions.createAndLink.mutate({ itemId: item.id, title: newTitle.trim() })}
            >
              Create event
            </button>
            {item.tab !== "not_relevant" && (
              <button type="button" className="btn" onClick={() => actions.notRelevant.mutate(item.id)}>Mark not relevant</button>
            )}
          </div>
        </div>
      )}
    </article>
  );
}

function AddItemForm() {
  const project = useProject();
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [occurredOn, setOccurredOn] = useState(toIso(new Date()));
  const add = useProjectMutation(project.id, () =>
    sendJson(projectPath(project.id, "items/"), "POST", { title: title.trim(), body, occurred_on: occurredOn }),
  );
  return (
    <details className="panel add-form">
      <summary>Add a manual record</summary>
      <form
        className="stack"
        onSubmit={(event) => {
          event.preventDefault();
          add.mutate(undefined, {
            onSuccess: () => {
              setTitle("");
              setBody("");
            },
          });
        }}
      >
        <label className="field">Title<input value={title} onChange={(event) => setTitle(event.target.value)} /></label>
        <label className="field">Details<textarea rows={3} value={body} onChange={(event) => setBody(event.target.value)} /></label>
        <label className="field">Date it happened<input type="date" value={occurredOn} onChange={(event) => setOccurredOn(event.target.value)} /></label>
        {add.isError && <Failed error={add.error} />}
        <div><button type="submit" className="btn btn-primary" disabled={!title.trim() || !occurredOn}>Add record</button></div>
      </form>
    </details>
  );
}

export function InboxPage() {
  const project = useProject();
  const items = useItems(project.id);
  const events = useEvents(project.id);
  const brief = useBrief(project.id);
  const [params] = useSearchParams();
  const linkedId = params.get("item");
  const [chosenTab, setChosenTab] = useState<InboxTab | null>(null);
  const [expandedId, setExpandedId] = useState(linkedId);

  if (items.isPending) return <Loading />;
  if (items.isError) return <Failed error={items.error} />;

  const linkedItem = items.data.find((item) => item.id === linkedId);
  const tab = chosenTab ?? linkedItem?.tab ?? "action";
  const visible = items.data.filter((item) => item.tab === tab);

  return (
    <>
      <h1>Inbox</h1>
      <section className="brief" aria-label="Morning brief">
        <h2>Morning brief</h2>
        {brief.data ? (
          <ul className="brief-list">
            <li>{brief.data.new_today} new today</li>
            <li>Event decisions needed: {brief.data.decisions_needed}</li>
            <li>Due in the next 7 days: {brief.data.due_soon}</li>
          </ul>
        ) : (
          <p>Loading…</p>
        )}
      </section>
      <AddItemForm />
      <div className="tabs" role="tablist" aria-label="Inbox filters">
        {TABS.map(({ id, label }) => (
          <button key={id} type="button" role="tab" aria-selected={tab === id} className="tab" onClick={() => setChosenTab(id)}>
            {label} <span className="quiet">{items.data.filter((item) => item.tab === id).length}</span>
          </button>
        ))}
      </div>
      <div className="stack" role="tabpanel">
        {visible.length === 0 && <p className="quiet">Nothing here. Add a manual record to get started. Outlook emails will appear here once it's connected.</p>}
        {visible.map((item) => (
          <ItemCard
            key={item.id}
            item={item}
            events={events.data ?? []}
            expanded={expandedId === item.id}
            onToggle={() => setExpandedId(expandedId === item.id ? null : item.id)}
          />
        ))}
      </div>
    </>
  );
}
