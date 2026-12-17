import { useEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type ReactNode } from "react";

// Long enough that it can't happen by accident, short enough not to feel like a wait.
export const HOLD_MS = 2000;
// Letting go early drains the fill back three times faster than it filled.
const DRAIN_SPEED = 3;

/**
 * A button that acts only when held. Light red fills it from left to right, and letting go early drains it back.
 * Used for moving things to the Bin, in place of an "are you sure?" dialog.
 */
export function HoldButton(props: { children: ReactNode; label: string; onConfirm: () => void; disabled?: boolean; holdMs?: number }) {
  const { children, label, onConfirm, disabled = false, holdMs = HOLD_MS } = props;
  const [progress, setProgress] = useState(0);
  const frame = useRef<number | null>(null);
  const holding = useRef(false);
  const last = useRef(0);
  const value = useRef(0);
  const done = useRef(false);

  const stopLoop = () => {
    if (frame.current !== null) cancelAnimationFrame(frame.current);
    frame.current = null;
  };

  // One loop both fills and drains, always from the current value, so pressing again mid-drain just turns it round.
  const tick = (now: number) => {
    const elapsed = now - last.current;
    last.current = now;
    const step = elapsed / holdMs;
    value.current = holding.current ? Math.min(1, value.current + step) : Math.max(0, value.current - step * DRAIN_SPEED);
    setProgress(value.current);
    if (value.current >= 1 && holding.current && !done.current) {
      done.current = true;
      holding.current = false;
      navigator.vibrate?.(12);
      onConfirm();
      // If the button is still here afterwards (say the action failed), drain it so it can be held again.
      window.setTimeout(() => {
        done.current = false;
        release();
      }, 400);
      return;
    }
    if (value.current > 0 || holding.current) frame.current = requestAnimationFrame(tick);
    else frame.current = null;
  };

  const start = () => {
    if (disabled || done.current) return;
    holding.current = true;
    if (frame.current === null) {
      last.current = performance.now();
      frame.current = requestAnimationFrame(tick);
    }
  };
  const release = () => {
    holding.current = false;
    if (frame.current === null && value.current > 0 && !done.current) {
      last.current = performance.now();
      frame.current = requestAnimationFrame(tick);
    }
  };

  useEffect(() => stopLoop, []);

  const onKey = (event: KeyboardEvent<HTMLButtonElement>, down: boolean) => {
    if (event.key !== "Enter" && event.key !== " ") return;
    event.preventDefault();
    if (down && !event.repeat) start();
    if (!down) release();
  };

  return (
    <button
      type="button"
      className="btn hold-btn"
      aria-label={`Hold to ${label}`}
      title={`Hold for ${holdMs / 1000} seconds to ${label}`}
      disabled={disabled}
      style={{ "--hold": progress } as CSSProperties}
      data-holding={progress > 0 ? "" : undefined}
      onPointerDown={(event) => {
        event.currentTarget.setPointerCapture?.(event.pointerId);
        start();
      }}
      onPointerUp={release}
      onPointerCancel={release}
      onLostPointerCapture={release}
      onKeyDown={(event) => onKey(event, true)}
      onKeyUp={(event) => onKey(event, false)}
      onContextMenu={(event) => event.preventDefault()}
    >
      <span className="hold-fill" aria-hidden="true" />
      <span className="hold-label">{children}</span>
    </button>
  );
}
