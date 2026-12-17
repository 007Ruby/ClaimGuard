import { useEffect, useRef, useState } from "react";

function MagnifierIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
      <circle cx="7" cy="7" r="4.75" />
      <path d="M10.5 10.5 14 14" />
    </svg>
  );
}

/**
 * A magnifying glass that grows into a search field. It shrinks back on Escape, or when it loses focus while empty.
 * With text in it, it stays open, so the filter it applies is always visible.
 */
export function SearchExpand({ label, value, onChange }: { label: string; value: string; onChange: (value: string) => void }) {
  const [open, setOpen] = useState(value !== "");
  const input = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (open) input.current?.focus();
  }, [open]);

  return (
    <div className={open ? "search-expand open" : "search-expand"}>
      <button type="button" className="search-toggle" aria-label={label} aria-expanded={open} onClick={() => setOpen(true)}>
        <MagnifierIcon />
      </button>
      <input
        ref={input}
        type="search"
        aria-label={label}
        placeholder={label}
        tabIndex={open ? 0 : -1}
        aria-hidden={!open || undefined}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        onBlur={() => {
          if (!value) setOpen(false);
        }}
        onKeyDown={(event) => {
          if (event.key === "Escape") {
            onChange("");
            setOpen(false);
          }
        }}
      />
    </div>
  );
}
