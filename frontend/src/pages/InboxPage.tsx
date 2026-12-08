import { useState } from "react";
import { useSearchParams } from "react-router-dom";
import { projectPath, useBrief, useEvents, useItems, useProjectMutation } from "../api/queries";
import { ItemPlacement } from "./inbox/ItemPlacement";
import type { EventSummary, InboxTab, Item } from "../api/types";
import { useProject } from "../app/ProjectContext";
import { Failed, Loading } from "../app/Status";
import { formatDate, toIso } from "../data/dates";
import { sendJson } from "../lib/api";

const TABS: { id: InboxTab; label: string }[] = [
  { id: "action", label: "Action required" },
  { id: "filed", label: "Filed" },
  { id: "not_relevant", label: "Not relevant" },
  { id: "you", label: "You" },
];

// Waiting for a decision: not filed and not set aside. In the You tab this applies to your own emails too.
const undecided = (item: Item) => !item.event_id && !item.not_relevant && item.tab !== "not_relevant";

function cardTag(item: Item) {
  if (item.event_title) return item.event_title;
  if (undecided(item) && item.suggestion?.type === "existing_event") return `Suggested: ${item.suggestion.event_title}`;
  if (undecided(item) && item.suggestion?.type === "new_event") return "Suggested new event";
  return item.tab === "not_relevant" || item.not_relevant ? "Not relevant" : "No event yet";
}

function EmailDetails({ item }: { item: Item }) {
  if (!item.email) return null;
  const { direction, from, to, cc, attachments } = item.email;
  return (
    <div className="quiet small">
      <p>{direction === "sent" ? "Sent" : "Received"} from {from} to {[...to, ...cc].join(", ") || "no listed recipients"}</p>
      {attachments.length > 0 && <p>Attachments: {attachments.join(", ")}</p>}
    </div>
  );
}

function ItemCard(props: {
  item: Item; events: EventSummary[]; expanded: boolean; onToggle: () => void; presetEventId: string | null; onFiled: (eventTitle: string) => void;
}) {
  const { item, expanded, onToggle } = props;
  const suggested = undecided(item) && item.suggestion !== null;
  return (
    <article className="card">
      <button type="button" className="card-head" aria-expanded={expanded} onClick={onToggle}>
        <span className="card-title">{item.title}</span>
        <span className="quiet small">{formatDate(item.occurred_on)}</span>
        <span className="card-tags">
          <span className={suggested ? "tag tag-suggested" : "tag"}>{cardTag(item)}</span>
        </span>
      </button>
      {expanded && (
        <div className="card-body">
          <EmailDetails item={item} />
          <p className="prewrap">{item.body || "No details were added."}</p>
          <ItemPlacement item={item} events={props.events} presetEventId={props.presetEventId} onFiled={props.onFiled} />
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
  const [notice, setNotice] = useState<string | null>(null);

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
      {notice && <p className="notice-ok" role="status">{notice}</p>}
      <div className="stack" role="tabpanel">
        {visible.length === 0 && <p className="quiet">Nothing here. Emails appear once forwarding is on in Settings, or add a manual record.</p>}
        {visible.map((item) => (
          <ItemCard
            key={item.id}
            item={item}
            events={events.data ?? []}
            expanded={expandedId === item.id}
            onToggle={() => setExpandedId(expandedId === item.id ? null : item.id)}
            presetEventId={item.id === linkedId ? params.get("event") : null}
            onFiled={(eventTitle) => {
              // Confirm, stay in Action required, and open the next item so the list can be worked through.
              const next = visible[visible.indexOf(item) + 1] ?? visible[visible.indexOf(item) - 1];
              setNotice(`Filed “${item.title}” under “${eventTitle}”.`);
              setChosenTab(tab);
              setExpandedId(tab === "action" && next ? next.id : null);
            }}
          />
        ))}
      </div>
    </>
  );
}
