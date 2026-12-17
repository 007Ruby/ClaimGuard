import { useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { projectPath, useItem, useProjectMutation } from "../api/queries";
import type { Item } from "../api/types";
import { useProject } from "../app/ProjectContext";
import { Failed, Loading } from "../app/Status";
import { sendJson } from "../lib/api";
import { LoadingButton } from "../app/LoadingButton";

function prefill(item: Item | null) {
  const suggestion = item?.suggestion?.type === "new_event" ? item.suggestion : null;
  if (suggestion) {
    return { title: suggestion.title, description: suggestion.description, occurredOn: suggestion.occurred_on ?? item!.occurred_on, suggestionId: suggestion.id };
  }
  return { title: item?.title ?? "", description: "", occurredOn: item?.occurred_on ?? "", suggestionId: null };
}

function EventForm({ item }: { item: Item | null }) {
  const project = useProject();
  const navigate = useNavigate();
  const start = prefill(item);
  const [title, setTitle] = useState(start.title);
  const [description, setDescription] = useState(start.description);
  const [occurredOn, setOccurredOn] = useState(start.occurredOn);
  const create = useProjectMutation(project.id, () =>
    sendJson<{ id: string }>(projectPath(project.id, "events/"), "POST", {
      title: title.trim(),
      description,
      occurred_on: occurredOn || null,
      ...(start.suggestionId ? { suggestion_id: start.suggestionId } : {}),
    }),
  );
  const back = item ? `/?item=${item.id}` : "/events";

  return (
    <form
      className="panel stack narrow"
      onSubmit={(event) => {
        event.preventDefault();
        create.mutate(undefined, {
          // Straight back to the item, with the new event chosen and ready to save.
          onSuccess: (created) => navigate(item ? `/?item=${item.id}&event=${created.id}` : `/events/${created.id}`),
        });
      }}
    >
      <h1>New event</h1>
      {item && (
        <p className="quiet">
          For “{item.title}”. {start.suggestionId ? "The AI filled this in from the email. " : ""}Change anything you like, then save.
        </p>
      )}
      <label className="field">Title<input value={title} onChange={(event) => setTitle(event.target.value)} /></label>
      <label className="field">Description<textarea rows={4} value={description} onChange={(event) => setDescription(event.target.value)} /></label>
      <label className="field">Date it started<input type="date" value={occurredOn} onChange={(event) => setOccurredOn(event.target.value)} /></label>
      {create.isError && <Failed error={create.error} />}
      <div className="row">
        <LoadingButton type="submit" className="btn btn-primary" pending={create.isPending} disabled={!title.trim()}>Save event</LoadingButton>
        <Link className="btn" to={back}>Cancel</Link>
      </div>
    </form>
  );
}

export function NewEventPage() {
  const project = useProject();
  const [params] = useSearchParams();
  const itemId = params.get("item");
  const item = useItem(project.id, itemId);
  if (itemId && item.isPending) return <Loading />;
  if (itemId && item.isError) return <Failed error={item.error} />;
  return <EventForm key={item.data?.id ?? "blank"} item={item.data ?? null} />;
}
