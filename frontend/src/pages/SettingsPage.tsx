import { useState } from "react";
import { projectPath, useCompanyUsers, useMembers, useNotes, useProjectMutation } from "../api/queries";
import type { Note, Project } from "../api/types";
import { useProject } from "../app/ProjectContext";
import { Failed } from "../app/Status";
import { sendJson } from "../lib/api";

function ProjectDetails({ project }: { project: Project }) {
  const [fields, setFields] = useState({
    name: project.name,
    employer_name: project.employer_name,
    contractor_name: project.contractor_name,
    engineer_name: project.engineer_name,
  });
  const save = useProjectMutation(project.id, () => sendJson(projectPath(project.id), "PATCH", fields));
  const input = (key: keyof typeof fields, label: string) => (
    <label className="field">
      {label}
      <input
        value={fields[key]}
        disabled={!project.can_manage}
        onChange={(event) => setFields((current) => ({ ...current, [key]: event.target.value }))}
      />
    </label>
  );
  return (
    <section className="panel" aria-label="Project details">
      <h2>Project details</h2>
      {input("name", "Project name")}
      {input("employer_name", "Employer")}
      {input("contractor_name", "Contractor")}
      {input("engineer_name", "Engineer")}
      {save.isError && <Failed error={save.error} />}
      {save.isSuccess && <p className="small" role="status">Details saved.</p>}
      {project.can_manage && (
        <div><button type="button" className="btn btn-primary" disabled={!fields.name.trim()} onClick={() => save.mutate(undefined)}>Save details</button></div>
      )}
    </section>
  );
}

function Members({ project }: { project: Project }) {
  const members = useMembers(project.id);
  const users = useCompanyUsers();
  const [userId, setUserId] = useState("");
  const [role, setRole] = useState("member");
  const add = useProjectMutation(project.id, () =>
    sendJson(projectPath(project.id, "members/"), "POST", { user_id: userId, role }),
  );
  const remove = useProjectMutation(project.id, (membershipId: string) =>
    sendJson(projectPath(project.id, `members/${membershipId}/`), "DELETE"),
  );
  const candidates = users.data?.filter((user) => !members.data?.some((member) => member.user_id === user.id)) ?? [];
  return (
    <section className="panel" aria-label="Project members">
      <h2>Project members</h2>
      {members.isError && <Failed error={members.error} />}
      <ul className="member-list">
        {members.data?.map((member) => (
          <li key={member.id} className="row">
            <span className="doc-name">{member.display_name || member.email} ({member.role})</span>
            <button type="button" className="btn" aria-label={`Remove ${member.display_name || member.email}`} onClick={() => remove.mutate(member.id)}>Remove</button>
          </li>
        ))}
      </ul>
      {remove.isError && <Failed error={remove.error} />}
      <div className="row">
        <label className="field">
          Add a person
          <select value={userId} onChange={(event) => setUserId(event.target.value)}>
            <option value="">Choose a person</option>
            {candidates.map((user) => <option key={user.id} value={user.id}>{user.display_name || user.email}</option>)}
          </select>
        </label>
        <label className="field">
          Role
          <select value={role} onChange={(event) => setRole(event.target.value)}>
            <option value="member">Member</option>
            <option value="manager">Manager</option>
          </select>
        </label>
        <button
          type="button"
          className="btn"
          disabled={!userId}
          onClick={() => add.mutate(undefined, { onSuccess: () => setUserId("") })}
        >
          Add member
        </button>
      </div>
      {add.isError && <Failed error={add.error} />}
      <p className="quiet small">People appear here after they've signed in once with your company's Microsoft accounts.</p>
    </section>
  );
}

function NoteGroup({ type, label, notes, projectId }: { type: Note["note_type"]; label: string; notes: Note[]; projectId: string }) {
  const [text, setText] = useState("");
  const add = useProjectMutation(projectId, () =>
    sendJson(projectPath(projectId, "notes/"), "POST", { note_type: type, text: text.trim() }),
  );
  const remove = useProjectMutation(projectId, (noteId: string) => sendJson(projectPath(projectId, `notes/${noteId}/`), "DELETE"));
  return (
    <div className="stack">
      <label className="field">
        {label}
        <textarea rows={3} value={text} onChange={(event) => setText(event.target.value)} />
      </label>
      <div><button type="button" className="btn" disabled={!text.trim()} onClick={() => add.mutate(undefined, { onSuccess: () => setText("") })}>Add to {label.split(",")[0]?.toLowerCase()}</button></div>
      {(add.isError || remove.isError) && <Failed error={add.error ?? remove.error} />}
      <ul className="member-list">
        {notes.map((note) => (
          <li key={note.id} className="row">
            <span className="doc-name prewrap">{note.text}</span>
            <button type="button" className="btn" aria-label={`Delete note: ${note.text}`} onClick={() => remove.mutate(note.id)}>Delete</button>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function SettingsPage() {
  const project = useProject();
  const notes = useNotes(project.id).data ?? [];
  return (
    <div className="settings">
      <h1>Settings</h1>
      <ProjectDetails project={project} />
      {project.can_manage && <Members project={project} />}
      <section className="panel" aria-label="Chatbot notes">
        <h2>Chatbot notes</h2>
        <NoteGroup type="preference" label="Preferences, private to you" notes={notes.filter((note) => note.note_type === "preference")} projectId={project.id} />
        <NoteGroup type="contract_statement" label="Contract statements, shared with this project" notes={notes.filter((note) => note.note_type === "contract_statement")} projectId={project.id} />
        <p className="quiet small">Notes are saved now, and the chatbot will use them once it's connected.</p>
      </section>
      <section className="panel" aria-label="Not available yet">
        <h2>Coming later</h2>
        <div className="row">
          <button type="button" className="btn" disabled>Connect Outlook (not available yet)</button>
          <button type="button" className="btn" disabled>Upload contract (not available yet)</button>
        </div>
      </section>
    </div>
  );
}
