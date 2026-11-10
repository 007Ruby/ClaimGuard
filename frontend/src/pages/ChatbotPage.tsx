import { useState } from "react";
import { useEvents } from "../api/queries";
import { useProject } from "../app/ProjectContext";

const PROMPTS: Record<string, string> = {
  Claim: "Draft a claim for the attached event.",
  RFI: "Draft an RFI about the attached event.",
  "Follow-up": "Draft a follow-up on the attached event.",
};

const NOT_CONNECTED =
  "The assistant isn't connected yet. Once it is, answers will come from your contract and project records, with sources.";

interface Message {
  id: number;
  role: "user" | "assistant";
  text: string;
}

export function ChatbotPage() {
  const project = useProject();
  const events = useEvents(project.id).data ?? [];
  const [text, setText] = useState("");
  const [messages, setMessages] = useState<Message[]>([]);
  const [attached, setAttached] = useState<string[]>([]);

  const send = () => {
    const question = text.trim();
    if (!question) return;
    setMessages((current) => [
      ...current,
      { id: current.length, role: "user", text: question },
      { id: current.length + 1, role: "assistant", text: NOT_CONNECTED },
    ]);
    setText("");
  };

  return (
    <div className="chat">
      <h1>Chatbot</h1>
      <div className="chat-log" aria-live="polite">
        {messages.length === 0 && <p className="quiet">Ask about your contract or project records, or start from a prompt below.</p>}
        {messages.map((message) => (
          <p key={message.id} className={message.role === "user" ? "bubble bubble-user" : "bubble"}>{message.text}</p>
        ))}
      </div>
      <div className="row">
        {Object.entries(PROMPTS).map(([label, prompt]) => (
          <button key={label} type="button" className="btn" onClick={() => setText(prompt)}>{label}</button>
        ))}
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
      {attached.length > 0 && (
        <div className="card-tags">
          {attached.map((id) => {
            const title = events.find((event) => event.id === id)?.title ?? "";
            return (
              <button
                key={id}
                type="button"
                className="tag tag-remove"
                aria-label={`Remove ${title}`}
                onClick={() => setAttached((current) => current.filter((value) => value !== id))}
              >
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
          send();
        }}
      >
        <label className="field">
          Your question
          <textarea rows={3} value={text} onChange={(event) => setText(event.target.value)} />
        </label>
        <button type="submit" className="btn btn-primary" disabled={!text.trim()}>Ask</button>
      </form>
    </div>
  );
}
