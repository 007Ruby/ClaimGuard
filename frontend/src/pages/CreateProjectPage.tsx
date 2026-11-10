import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { Failed } from "../app/Status";
import { sendJson } from "../lib/api";

export function CreateProjectPage() {
  const queryClient = useQueryClient();
  const [name, setName] = useState("");
  const create = useMutation({
    mutationFn: () => sendJson("/api/projects/", "POST", { name: name.trim() }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["projects"] }),
  });
  return (
    <form
      className="panel create-project"
      onSubmit={(event) => {
        event.preventDefault();
        create.mutate();
      }}
    >
      <h1>Create your first project</h1>
      <p className="quiet">Your records stay private to you and the people you add to the project.</p>
      <label className="field">
        Project name
        <input value={name} onChange={(event) => setName(event.target.value)} />
      </label>
      {create.isError && <Failed error={create.error} />}
      <div><button type="submit" className="btn btn-primary" disabled={!name.trim() || create.isPending}>Create project</button></div>
    </form>
  );
}
