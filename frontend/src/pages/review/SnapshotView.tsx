import type { DueDateSource } from "../../api/types";
import { formatDate } from "../../data/dates";
import { MessageText } from "../chat/MessageText";

type Snapshot = Record<string, unknown>;

function ClauseText({ text }: { text: unknown }) {
  if (!text) return null;
  return (
    <details>
      <summary>Full clause text the AI was given</summary>
      <p className="prewrap small">{String(text)}</p>
    </details>
  );
}

function DueDate({ snapshot }: { snapshot: Snapshot }) {
  const source = snapshot.due_date as DueDateSource;
  return (
    <div className="stack">
      <p>
        <strong>{source.action}</strong>, due {source.due_date ? formatDate(source.due_date) : "with no fixed date"} ({source.period_days}{" "}
        {source.day_basis} days from {formatDate(source.start_date)})
      </p>
      {source.clause && <p>Clause: <strong>{source.clause.label}</strong>: “{source.clause.quote}”</p>}
      <ClauseText text={snapshot.clause_text} />
      {source.start_record && <p>Started by: {source.start_record.title} ({formatDate(source.start_record.date)})</p>}
      {Boolean(snapshot.start_record_text) && <p className="prewrap small quiet">{String(snapshot.start_record_text)}</p>}
      {source.reason && <p>AI's reasoning: {source.reason}</p>}
      {Boolean(snapshot.status_reason) && <p>Reason given for not applying: {String(snapshot.status_reason)}</p>}
    </div>
  );
}

function Suggestion({ snapshot }: { snapshot: Snapshot }) {
  const payload = snapshot.suggestion as Record<string, string | number>;
  const record = snapshot.start_record as { title: string; text: string } | null;
  return (
    <div className="stack">
      <p>
        <strong>{payload.action}</strong>: {payload.period_days} {payload.day_basis} days from {formatDate(String(payload.start_date))} (event:{" "}
        {String(snapshot.event)})
      </p>
      <p>Clause: <strong>{payload.clause_label}</strong>: “{payload.quote}”</p>
      <ClauseText text={snapshot.clause_text} />
      {record && <p>Started by: {record.title}</p>}
      {Boolean(snapshot.reason) && <p>AI's reasoning: {String(snapshot.reason)}</p>}
      {Boolean(payload.dismissed_reason) && <p>Reason given for dismissing: {payload.dismissed_reason}</p>}
    </div>
  );
}

function ChatAnswer({ snapshot }: { snapshot: Snapshot }) {
  const citations = snapshot.citations as { key: string; label: string; excerpt: string }[];
  return (
    <div className="stack">
      <p><strong>Question:</strong> {String(snapshot.question)}</p>
      <div className="msg-bot"><MessageText content={String(snapshot.answer)} citations={[]} /></div>
      {citations.length > 0 && (
        <ul className="small">
          {citations.map((citation) => <li key={citation.key}>[{citation.key}] {citation.label}{citation.excerpt && `: ${citation.excerpt.slice(0, 300)}`}</li>)}
        </ul>
      )}
    </div>
  );
}

/** Shows a report's frozen snapshot in readable form, with the raw data underneath. */
export function SnapshotView({ snapshot }: { snapshot: Snapshot }) {
  const ai = snapshot.ai as Record<string, string> | undefined;
  return (
    <div className="stack">
      {snapshot.type === "due_date" && <DueDate snapshot={snapshot} />}
      {snapshot.type === "due_date_suggestion" && <Suggestion snapshot={snapshot} />}
      {snapshot.type === "chat_answer" && <ChatAnswer snapshot={snapshot} />}
      {ai && <p className="quiet small">AI setup: {ai.provider}, {ai.chat_model}, contract search {ai.contract_context_mode}</p>}
      <details>
        <summary>Raw snapshot</summary>
        <pre className="raw-json">{JSON.stringify(snapshot, null, 2)}</pre>
      </details>
    </div>
  );
}
