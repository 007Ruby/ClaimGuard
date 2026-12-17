import type { ButtonHTMLAttributes } from "react";

/**
 * A button that becomes a progress bar while its action runs, then turns back. It keeps its size and its name for
 * screen readers, and can't be pressed twice. The bar appears after a short delay, so quick actions don't flicker.
 */
export function LoadingButton({ pending, className = "btn", children, disabled, ...rest }: ButtonHTMLAttributes<HTMLButtonElement> & { pending: boolean }) {
  return (
    <button {...rest} className={`${className} loading-btn`} disabled={disabled || pending} aria-busy={pending || undefined}>
      <span className="loading-label">{children}</span>
      <span className="loading-bar" aria-hidden="true" />
    </button>
  );
}
