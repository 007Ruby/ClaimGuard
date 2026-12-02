import { useState } from "react";
import { Link } from "react-router-dom";
import { projectPath, useChatThread, useChatThreads, useEvents, useProjectMutation, useSkills } from "../api/queries";
import type { AskResponse } from "../api/types";
import { useProject } from "../app/ProjectContext";
import { Failed } from "../app/Status";
import { sendJson } from "../lib/api";
import { MessageText } from "./chat/MessageText";

export function ChatbotPage() {
  const project = useProject();
  const threads = useChatThreads(project.id);
  const skills = useSkills(project.id).data ?? [];
  const events = useEvents(project.id).data ?? [];
  const [threadId, setThreadId] = useState<string | null>(null);
  const thread = useChatThread(project.id, threadId);
  const [text, setText] = useState("");
  const [skillKey, setSkillKey] = useState("");
  const [attached, setAttached] = useState<string[]>([]);
  const [draft, setDraft] = useState<AskResponse["draft"]>(null);
  const ask = useProjectMutation(project.id, (body: object) => sendJson<AskResponse>(projectPath(project.id, "chats/"), "POST", body));

  const skill = skills.find((candidate) => candidate.key === skillKey);
  const needsOneEvent = Boolean(skill?.needs_event) && attached.length !== 1;
  const canAsk = Boolean(text.trim()) && !needsOneEvent && !ask.isPending;

  const send = () =>
    ask.mutate(
      { message: text.trim(), thread_id: threadId, skill: skillKey || null, event_ids: attached },
      {
        onSuccess: (response) => {
          setThreadId(response.thread_id);
          setText("");
          setDraft(response.draft);
        },
      },
    );

  return (
    <div className="chat-layout">
      <aside className="chat-threads" aria-label="Chats">
        <button type="button" className="btn btn-primary" onClick={() => { setThreadId(null); setDraft(null); }}>New chat</button>
        <ul>
          {threads.data?.map((item) => (
            <li key={item.id}>
              <button type="button" className={item.id === threadId ? "thread active" : "thread"} onClick={() => { setThreadId(item.id); setDraft(null); }}>
                {item.title}
              </button>
            </li>
          ))}
        </ul>
      </aside>
      <div className="chat">
        <h1>Chatbot</h1>
        <div className="chat-log" aria-live="polite">
          {!threadId && <p className="quiet">Ask about the contract or your project records. Answers cite their sources, which you can open.</p>}
          {thread.data?.messages.map((message) => (
            <div key={message.id} className={message.role === "user" ? "bubble bubble-user" : "bubble"}>
              {message.role === "user" ? <p className="prewrap">{message.content}</p> : <MessageText content={message.content} citations={message.citations} />}
            </div>
          ))}
          {ask.isPending && <p className="quiet">Reading the contract and records…</p>}
          {draft && (
            <p className="notice-ok" role="status">
              Draft saved to the event as “{draft.title}”. <Link to={`/events/${draft.event_id}?item=${draft.item_id}`}>Open it</Link>. Nothing was sent.
            </p>
          )}
        </div>
        {ask.isError && <Failed error={ask.error} />}
        <div className="row">
          <label className="field">
            Skill
            <select value={skillKey} onChange={(event) => setSkillKey(event.target.value)}>
              <option value="">Answer a question</option>
              {skills.map((item) => <option key={item.key} value={item.key}>{item.label}</option>)}
            </select>
          </label>
          <label className="field">
            Attach an event
            <select
              value=""
              onChange={(event) => {
                const id = event.target.value;
                if (id) setAttached((current) => (current.includes(id) ? current : [...current, id]));
              }}
            >
              <option value="">Choose an event</option>
              {events.map((event) => <option key={event.id} value={event.id}>{event.title}</option>)}
            </select>
          </label>
        </div>
        {skill && <p className="quiet small">{skill.description}{needsOneEvent ? " Attach exactly one event to use it." : ""}</p>}
        {attached.length > 0 && (
          <div className="card-tags">
            {attached.map((id) => {
              const title = events.find((event) => event.id === id)?.title ?? "";
              return (
                <button key={id} type="button" className="tag tag-remove" aria-label={`Remove ${title}`} onClick={() => setAttached((current) => current.filter((value) => value !== id))}>
                  {title} ×
                </button>
              );
            })}
          </div>
        )}
        <form
          className="chat-form"
          onSubmit={(event) => {
            event.preventDefault();
            if (canAsk) send();
          }}
        >
          <label className="field">
            Your question
            <textarea rows={3} value={text} onChange={(event) => setText(event.target.value)} />
          </label>
          <button type="submit" className="btn btn-primary" disabled={!canAsk}>{skill ? `Draft ${skill.label.toLowerCase()}` : "Ask"}</button>
        </form>
      </div>
    </div>
  );
}
