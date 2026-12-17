import { useState } from "react";
import { Link } from "react-router-dom";
import { projectPath, useProjectMutation } from "../../api/queries";
import type { DraftState, EventSummary } from "../../api/types";
import { useProject } from "../../app/ProjectContext";
import { Failed } from "../../app/Status";
import { sendJson } from "../../lib/api";
import { LoadingButton } from "../../app/LoadingButton";

/** Where a skill's draft was saved. If the chatbot chose the event, the person confirms it or picks another. */
export function DraftNotice({ draft, events }: { draft: DraftState; events: EventSummary[] }) {
  const project = useProject();
  const [choice, setChoice] = useState(draft.event_id ?? "");
  const confirm = useProjectMutation(project.id, (eventId: string) =>
    sendJson<DraftState>(projectPath(project.id, `chats/drafts/${draft.item_id}/confirm/`), "POST", { event_id: eventId }),
  );

  if (draft.confirmed) {
    return (
      <p className="notice-ok" role="status">
        Draft saved to “{draft.event_title}”. <Link to={`/events/${draft.event_id}?item=${draft.item_id}`}>Open it</Link>. Nothing was sent.
      </p>
    );
  }
  return (
    <div className="draft-confirm" role="group" aria-label="Confirm where the draft is saved">
      <p>
        No event was attached, so the chatbot chose <strong>{draft.event_title}</strong> for this draft. Confirm it or
        choose another. Nothing was sent.
      </p>
      <div className="row">
        <label className="field">
          Save draft to
          <select value={choice} onChange={(event) => setChoice(event.target.value)}>
            <option value="">Choose an event</option>
            {events.map((event) => <option key={event.id} value={event.id}>{event.title}</option>)}
          </select>
        </label>
        <LoadingButton type="button" className="btn btn-primary" pending={confirm.isPending} disabled={!choice} onClick={() => confirm.mutate(choice)}>
          Confirm
        </LoadingButton>
      </div>
      {confirm.isError && <Failed error={confirm.error} />}
    </div>
  );
}
