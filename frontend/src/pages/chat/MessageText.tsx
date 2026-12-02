import { useState } from "react";
import { Link } from "react-router-dom";
import type { Citation } from "../../api/types";

const MARKER = /(\[[CEIN]\d+\])/;

function citationLink(citation: Citation): string | null {
  if (citation.kind === "event" && citation.event_id) return `/events/${citation.event_id}`;
  if (citation.kind === "item" && citation.event_id) return `/events/${citation.event_id}?item=${citation.item_id}`;
  if (citation.kind === "item") return `/?item=${citation.item_id}`;
  return null;
}

/** Shows an answer with each [C1]-style marker turned into a link or an expandable quote. */
export function MessageText({ content, citations }: { content: string; citations: Citation[] }) {
  const [open, setOpen] = useState<Citation | null>(null);
  const byKey = new Map(citations.map((citation) => [`[${citation.key}]`, citation]));
  return (
    <>
      <p className="prewrap">
        {content.split(MARKER).map((part, index) => {
          const citation = byKey.get(part);
          if (!citation) return <span key={index}>{part}</span>;
          const to = citationLink(citation);
          return to ? (
            <Link key={index} to={to} className="cite" title={citation.label}>{part}</Link>
          ) : (
            <button key={index} type="button" className="cite" title={citation.label} aria-expanded={open === citation} onClick={() => setOpen(open === citation ? null : citation)}>
              {part}
            </button>
          );
        })}
      </p>
      {open && (
        <blockquote className="cite-excerpt">
          <strong>{open.label}</strong>
          <span className="prewrap">{open.excerpt}</span>
        </blockquote>
      )}
    </>
  );
}
