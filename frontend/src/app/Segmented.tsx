import { useLayoutEffect, useRef, useState, type ReactNode } from "react";

interface Option<T extends string> {
  id: T;
  label: ReactNode;
}

/**
 * A few choices, one selected. A single highlight glides to the chosen option with a slight overshoot, and a new
 * choice mid-glide redirects it from where it is. "tabs" switches what's shown; "toggle" changes a setting.
 */
export function Segmented<T extends string>(props: {
  options: Option<T>[];
  value: T;
  onChange: (value: T) => void;
  label: string;
  kind?: "tabs" | "toggle";
}) {
  const { options, value, onChange, label, kind = "toggle" } = props;
  const container = useRef<HTMLDivElement>(null);
  const [pill, setPill] = useState<{ left: number; width: number } | null>(null);

  // Measure the chosen option, and again whenever the control's size changes (a count updating, a narrower window).
  useLayoutEffect(() => {
    const box = container.current;
    if (!box) return;
    const measure = () => {
      const chosen = box.querySelector<HTMLElement>(`[data-option="${value}"]`);
      if (chosen) setPill({ left: chosen.offsetLeft, width: chosen.offsetWidth });
    };
    measure();
    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(measure);
    observer.observe(box);
    return () => observer.disconnect();
  }, [value, options]);

  return (
    <div ref={container} className="segmented" role={kind === "tabs" ? "tablist" : "group"} aria-label={label}>
      {pill && pill.width > 0 && (
        <span className="segmented-pill" aria-hidden="true" style={{ width: pill.width, transform: `translateX(${pill.left}px)` }} />
      )}
      {options.map((option) => (
        <button
          key={option.id}
          type="button"
          data-option={option.id}
          role={kind === "tabs" ? "tab" : undefined}
          aria-selected={kind === "tabs" ? value === option.id : undefined}
          aria-pressed={kind === "toggle" ? value === option.id : undefined}
          onClick={() => onChange(option.id)}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}
