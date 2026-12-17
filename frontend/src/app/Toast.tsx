import { createContext, useCallback, useContext, useRef, useState, type ReactNode } from "react";

export interface ToastInput {
  message: string;
  // An action such as Undo. The toast closes once it's chosen.
  actionLabel?: string | undefined;
  onAction?: (() => void) | undefined;
}

interface Toast extends ToastInput {
  id: number;
}

// Long enough to read and reach Undo, short enough not to pile up.
export const TOAST_MS = 6000;
const MAX_TOASTS = 3;

// Outside a provider, toasts are simply not shown, so a page still works on its own.
const ToastContext = createContext<(toast: ToastInput) => void>(() => undefined);

/** Shows short confirmations at the bottom of the screen. Undo replaces "are you sure?" dialogs. */
export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const nextId = useRef(1);
  const dismiss = useCallback((id: number) => setToasts((list) => list.filter((toast) => toast.id !== id)), []);
  const show = useCallback(
    (toast: ToastInput) => {
      const id = nextId.current++;
      setToasts((list) => [...list.slice(1 - MAX_TOASTS), { ...toast, id }]);
      window.setTimeout(() => dismiss(id), TOAST_MS);
    },
    [dismiss],
  );
  return (
    <ToastContext.Provider value={show}>
      {children}
      <div className="toasts" aria-live="polite">
        {toasts.map((toast) => (
          <div key={toast.id} className="toast" role="status">
            <span className="toast-text">{toast.message}</span>
            {toast.onAction && (
              <button
                type="button"
                onClick={() => {
                  toast.onAction?.();
                  dismiss(toast.id);
                }}
              >
                {toast.actionLabel ?? "Undo"}
              </button>
            )}
            <button type="button" aria-label="Dismiss" onClick={() => dismiss(toast.id)}>×</button>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

export const useToast = () => useContext(ToastContext);
