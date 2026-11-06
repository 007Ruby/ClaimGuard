import { useState } from "react";

interface ContractFile {
  name: string;
  type: string;
}

const DOCUMENT_TYPES = ["Particular Conditions", "General Conditions", "Specification", "Amendment", "Other"];

export function SettingsPage() {
  const [files, setFiles] = useState<ContractFile[]>([]);
  const [preferences, setPreferences] = useState("");
  const [statements, setStatements] = useState("");

  const move = (index: number, delta: number) =>
    setFiles((current) => {
      const next = [...current];
      const [file] = next.splice(index, 1);
      if (file) next.splice(index + delta, 0, file);
      return next;
    });

  return (
    <div className="settings">
      <h1>Settings</h1>
      <section className="panel" aria-label="Outlook">
        <h2>Outlook</h2>
        <p className="quiet">Connect the mailbox you use for this project. Emails sync from the moment you connect.</p>
        <div><button type="button" className="btn" disabled>Connect Outlook (not available yet)</button></div>
      </section>
      <section className="panel" aria-label="Upload contract">
        <h2>Upload contract</h2>
        <label className="field">
          Contract documents
          <input
            type="file"
            multiple
            accept=".pdf,.docx"
            onChange={(event) => {
              const added = Array.from(event.target.files ?? []).map((file) => ({ name: file.name, type: "Other" }));
              setFiles((current) => [...current, ...added]);
              event.target.value = "";
            }}
          />
        </label>
        {files.length > 0 && (
          <>
            <h3>Document order</h3>
            <p className="quiet small">The first document takes priority when documents conflict. Files aren't processed yet.</p>
            <ol className="doc-order">
              {files.map((file, index) => (
                <li key={`${file.name}-${index}`} className="row">
                  <span className="doc-name">{file.name}</span>
                  <label className="field">
                    Type of {file.name}
                    <select
                      value={file.type}
                      onChange={(event) =>
                        setFiles((current) =>
                          current.map((item, position) => (position === index ? { ...item, type: event.target.value } : item)),
                        )
                      }
                    >
                      {DOCUMENT_TYPES.map((type) => <option key={type}>{type}</option>)}
                    </select>
                  </label>
                  <button type="button" className="btn" disabled={index === 0} aria-label={`Move ${file.name} up`} onClick={() => move(index, -1)}>Up</button>
                  <button type="button" className="btn" disabled={index === files.length - 1} aria-label={`Move ${file.name} down`} onClick={() => move(index, 1)}>Down</button>
                </li>
              ))}
            </ol>
          </>
        )}
      </section>
      <section className="panel" aria-label="Chatbot notes">
        <h2>Chatbot notes</h2>
        <label className="field">
          Preferences, such as tone, signature and length
          <textarea rows={4} value={preferences} onChange={(event) => setPreferences(event.target.value)} />
        </label>
        <label className="field">
          Contract statements, such as an amendment the chatbot should consider
          <textarea rows={4} value={statements} onChange={(event) => setStatements(event.target.value)} />
        </label>
        <p className="quiet small">If a contract statement conflicts with the contract, you'll be asked which applies.</p>
      </section>
    </div>
  );
}
