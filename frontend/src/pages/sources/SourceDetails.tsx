import { Link } from "react-router-dom";
import type { DueDateSource } from "../../api/types";
import { formatDate } from "../../data/dates";

const ORIGIN = {
  ai: (who?: string) => `Suggested by the AI and confirmed by ${who}.`,
  manual: (who?: string) => `Entered by ${who}.`,
  suggested: () => "Suggested by the AI. Confirm it to add it to your due dates.",
};

export const clauseLink = (chunkId: string, quote: string) => `/contract?chunk=${chunkId}&quote=${encodeURIComponent(quote)}`;
export const recordLink = (eventId: string, itemId: string) => `/events/${eventId}?item=${itemId}`;

/** Explains a due date in plain words, linking to the exact clause and the record that started the clock. */
export function SourceDetails({ source }: { source: DueDateSource }) {
  const { clause, start_record: record } = source;
  return (
    <div className="source-details">
      {clause ? (
        <p>
          <strong>As per {clause.label}:</strong> “{clause.quote}”{" "}
          {clause.chunk_id && <Link to={clauseLink(clause.chunk_id, clause.quote)}>Open clause</Link>}
        </p>
      ) : (
        <p>No contract clause was recorded for this date.</p>
      )}
      {source.period_days !== null && (
        <p>
          {source.period_days} {source.day_basis} days from {formatDate(source.start_date)}
          {record && (
            <>
              , when <Link to={recordLink(record.event_id, record.item_id)}>{record.title}</Link> was recorded
            </>
          )}
          {source.due_date ? `, so it's due ${formatDate(source.due_date)}.` : "."}
        </p>
      )}
      {source.override && (
        <p>
          <strong>Changed by hand to {formatDate(source.override.date)}</strong>
          {source.calculated_due_date && ` (calculated: ${formatDate(source.calculated_due_date)})`}
          {source.override.reason && `: ${source.override.reason}`}
        </p>
      )}
      <p className="quiet small">{ORIGIN[source.origin](source.confirmed_by)}</p>
      {source.reason && <p className="quiet small">The AI's reasoning: {source.reason}</p>}
    </div>
  );
}
