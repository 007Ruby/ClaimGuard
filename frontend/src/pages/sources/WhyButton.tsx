import { useState } from "react";
import { useDeadlineSource } from "../../api/queries";
import { useProject } from "../../app/ProjectContext";
import { Failed, Loading } from "../../app/Status";
import { ReportForm } from "../reports/ReportForm";
import { SourceDetails } from "./SourceDetails";

/** A small "Why?" button next to a red due date. It opens where the date came from. */
export function WhyButton({ deadlineId }: { deadlineId: string }) {
  const project = useProject();
  const [open, setOpen] = useState(false);
  const [reporting, setReporting] = useState(false);
  const source = useDeadlineSource(project.id, deadlineId, open);
  return (
    <span className="why">
      <button type="button" className="why-button" aria-expanded={open} aria-label="Why is this due?" onClick={() => setOpen(!open)}>
        Why?
      </button>
      {open && (
        <div
          role="dialog"
          aria-label="Where this due date comes from"
          className="why-popup"
          // Following a link to the clause or record closes the popup, so it doesn't cover what it opened.
          onClick={(event) => {
            if ((event.target as HTMLElement).closest("a")) setOpen(false);
          }}
        >
          {source.isPending && <Loading />}
          {source.isError && <Failed error={source.error} />}
          {source.data && <SourceDetails source={source.data} />}
          {/* Only AI sources can be wrong in a way worth reporting. A person's own entry is theirs to edit. */}
          {source.data?.origin === "ai" && !reporting && (
            <button type="button" className="linklike small" onClick={() => setReporting(true)}>This source is wrong</button>
          )}
          {reporting && <ReportForm kind="wrong_source" targetId={deadlineId} prompt="What's wrong with this source?" />}
          <button type="button" className="linklike small" onClick={() => setOpen(false)}>Close</button>
        </div>
      )}
    </span>
  );
}
