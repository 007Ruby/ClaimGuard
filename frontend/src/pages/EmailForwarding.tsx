import { useState } from "react";
import { projectPath, useForwarding, useProjectMutation } from "../api/queries";
import type { Forwarding } from "../api/types";
import { Failed } from "../app/Status";
import { sendJson } from "../lib/api";

/** Turn email forwarding on or off. The secret URL is shown once, straight after it's made. */
export function EmailForwarding({ projectId }: { projectId: string }) {
  const state = useForwarding(projectId);
  const [address, setAddress] = useState("");
  const [url, setUrl] = useState<string | null>(null);
  const start = useProjectMutation(projectId, () => sendJson<Forwarding>(projectPath(projectId, "forwarding/"), "POST", { address: address.trim() }));
  const stop = useProjectMutation(projectId, () => sendJson(projectPath(projectId, "forwarding/"), "DELETE"));
  const data = state.data;

  return (
    <section className="panel" aria-label="Email forwarding">
      <h2>Email forwarding</h2>
      <p className="quiet small">
        Emails reach this project through an inbound email service, such as Postmark, that posts them to a secret URL.
        See SETUP.md for the steps.
      </p>
      {state.isError && <Failed error={state.error} />}
      {data && (
        <p className="small" role="status">
          {data.active ? `On. Emails from ${data.address} are recorded as sent.` : "Off. No emails are being received."}
        </p>
      )}
      {url && (
        <div className="stack">
          <label className="field">
            Forwarding URL (shown once, keep it secret)
            <input readOnly value={url} onFocus={(event) => event.target.select()} />
          </label>
          <p className="quiet small">Paste it into your email service as the inbound webhook URL. If it's lost, make a new one.</p>
        </div>
      )}
      {data?.can_manage && (
        <form
          className="row"
          onSubmit={(event) => {
            event.preventDefault();
            start.mutate(undefined, { onSuccess: (result) => setUrl(result.url ?? null) });
          }}
        >
          <label className="field">
            The project's email address
            <input type="email" value={address} placeholder={data.address} onChange={(event) => setAddress(event.target.value)} />
          </label>
          <button type="submit" className="btn btn-primary" disabled={!address.trim()}>
            {data.active ? "Make a new URL" : "Turn on forwarding"}
          </button>
          {data.active && (
            <button type="button" className="btn" onClick={() => stop.mutate(undefined, { onSuccess: () => setUrl(null) })}>
              Turn off
            </button>
          )}
        </form>
      )}
      {(start.isError || stop.isError) && <Failed error={(start.error ?? stop.error) as Error} />}
    </section>
  );
}
