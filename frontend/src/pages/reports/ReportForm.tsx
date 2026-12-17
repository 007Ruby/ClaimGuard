import { useState } from "react";
import { projectPath, useProjectMutation } from "../../api/queries";
import type { MyReport, ReportKind } from "../../api/types";
import { useProject } from "../../app/ProjectContext";
import { Failed } from "../../app/Status";
import { sendJson } from "../../lib/api";
import { LoadingButton } from "../../app/LoadingButton";

export interface ReportChoice {
  comment: string;
  escalate: boolean;
}

/** Sends a report on an AI output. It's kept for the person, and shared with staff only if they tick escalate. */
export function sendReport(projectId: string, kind: ReportKind, targetId: string, choice: ReportChoice) {
  return sendJson<MyReport>(projectPath(projectId, "reports/"), "POST", { kind, target_id: targetId, ...choice });
}

/** The escalate tick, with a short note on what escalating shares. */
export function EscalateTick({ checked, onChange }: { checked: boolean; onChange: (value: boolean) => void }) {
  return (
    <label className="escalate">
      <input type="checkbox" checked={checked} onChange={(event) => onChange(event.target.checked)} />
      <span>
        Escalate to the Threadline team
        <small>Tick here to send this to our team and help make Threadline better for you. It shares the AI's answer and what it was based on.</small>
      </span>
    </label>
  );
}

/** A small form: optional comments plus the escalate tick. */
export function ReportForm(props: { kind: ReportKind; targetId: string; prompt: string; onDone?: () => void }) {
  const project = useProject();
  const [comment, setComment] = useState("");
  const [escalate, setEscalate] = useState(false);
  const send = useProjectMutation(project.id, () => sendReport(project.id, props.kind, props.targetId, { comment: comment.trim(), escalate }));
  if (send.isSuccess) {
    return <p className="notice-ok" role="status">Thanks. Your report was saved{escalate ? " and sent to the Threadline team" : ""}.</p>;
  }
  return (
    <form
      className="report-form"
      aria-label={props.prompt}
      onSubmit={(event) => {
        event.preventDefault();
        send.mutate(undefined, { onSuccess: () => props.onDone?.() });
      }}
    >
      <p className="small"><strong>{props.prompt}</strong></p>
      <label className="field">
        Comments (optional)
        <textarea rows={2} value={comment} onChange={(event) => setComment(event.target.value)} />
      </label>
      <EscalateTick checked={escalate} onChange={setEscalate} />
      <div><LoadingButton type="submit" className="btn" pending={send.isPending}>Send report</LoadingButton></div>
      {send.isError && <Failed error={send.error} />}
    </form>
  );
}
