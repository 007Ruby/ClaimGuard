import { useState } from "react";
import { Link } from "react-router-dom";
import { projectPath, useProjectMutation } from "../../api/queries";
import type { EventSummary, Item, Suggestion } from "../../api/types";
import { useProject } from "../../app/ProjectContext";
import { Failed } from "../../app/Status";
import { sendJson } from "../../lib/api";

function useItemActions(projectId: string) {
  const path = (itemId: string, action: string) => projectPath(projectId, `items/${itemId}/${action}/`);
  return {
    link: useProjectMutation(projectId, ({ itemId, eventId }: { itemId: string; eventId: string }) =>
      sendJson(path(itemId, "link"), "POST", { event_id: eventId }),
    ),
    unlink: useProjectMutation(projectId, (itemId: string) => sendJson(path(itemId, "unlink"), "POST")),
    notRelevant: useProjectMutation(projectId, (itemId: string) => sendJson(path(itemId, "not-relevant"), "POST")),
    relevant: useProjectMutation(projectId, (itemId: string) => sendJson(path(itemId, "relevant"), "POST")),
  };
}

function SuggestionNote({ suggestion }: { suggestion: Suggestion }) {
  return (
    <p className="suggestion">
      {suggestion.type === "existing_event" ? (
        <>Suggested event: <strong>{suggestion.event_title}</strong>. It's selected below, so select Save to confirm or choose another.</>
      ) : (
        <>No existing event fits. Suggested new event: <strong>{suggestion.title}</strong>.</>
      )}{" "}
      <span className="quiet">{suggestion.reason}</span>
    </p>
  );
}

/** Where an item belongs. The AI's suggestion is preselected, but nothing changes until the person saves. */
export function ItemPlacement(props: { item: Item; events: EventSummary[]; presetEventId: string | null; onFiled: (eventTitle: string) => void }) {
  const { item, events, presetEventId, onFiled } = props;
  const project = useProject();
  const actions = useItemActions(project.id);
  const suggested = item.suggestion?.type === "existing_event" ? item.suggestion.event_id : null;
  const [choice, setChoice] = useState(presetEventId ?? item.event_id ?? suggested ?? "");
  const failure = Object.values(actions).find((action) => action.isError);
  const justCreated = presetEventId !== null && presetEventId !== item.event_id;
  const unfiled = !item.event_id;
  // When a new event is suggested, reviewing it is the next step, so it's the highlighted button.
  const suggestsNewEvent = unfiled && item.suggestion?.type === "new_event" && !justCreated;
  const yours = item.tab === "you";

  if (item.tab === "not_relevant" || (yours && item.not_relevant)) {
    return (
      <div className="stack">
        {item.suggestion?.type === "not_relevant" && (
          <p className="suggestion">Filed here by the AI. <span className="quiet">{item.suggestion.reason}</span></p>
        )}
        {failure && <Failed error={failure.error} />}
        <div>
          <button type="button" className="btn" onClick={() => actions.relevant.mutate(item.id)}>
            {yours ? "Mark relevant" : "Move back to Action required"}
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="stack">
      {justCreated && <p className="notice-ok" role="status">Event created. Select Save to file this item under it.</p>}
      {!justCreated && unfiled && item.suggestion && <SuggestionNote suggestion={item.suggestion} />}
      {failure && <Failed error={failure.error} />}
      <div className="row">
        <label className="field">
          Event
          <select value={choice} onChange={(event) => setChoice(event.target.value)}>
            <option value="">Choose an event</option>
            {events.map((event) => <option key={event.id} value={event.id}>{event.title}</option>)}
          </select>
        </label>
        <button
          type="button"
          className="btn btn-primary"
          disabled={!choice || choice === item.event_id || actions.link.isPending}
          onClick={() => {
            const title = events.find((event) => event.id === choice)?.title ?? "the event";
            // Saving moves the card to Filed, which unmounts it, so the inbox is told once the save resolves.
            actions.link.mutateAsync({ itemId: item.id, eventId: choice }).then(() => onFiled(title), () => undefined);
          }}
        >
          Save
        </button>
        <Link className={suggestsNewEvent ? "btn btn-primary" : "btn"} to={`/events/new?item=${item.id}`}>
          {suggestsNewEvent ? "Review suggested event" : "New event"}
        </Link>
        {!unfiled && <button type="button" className="btn" onClick={() => actions.unlink.mutate(item.id)}>Remove from event</button>}
        <button type="button" className="btn" onClick={() => actions.notRelevant.mutate(item.id)}>Mark not relevant</button>
      </div>
    </div>
  );
}
