import { act, fireEvent } from "@testing-library/react";
import { vi } from "vitest";
import { HOLD_MS } from "../app/HoldButton";

// The hold animation runs on animation frames and the performance clock, so tests fake both.
export const HOLD_TIMERS: Parameters<typeof vi.useFakeTimers>[0] = {
  toFake: ["requestAnimationFrame", "cancelAnimationFrame", "performance", "setTimeout", "clearTimeout", "Date"],
};

/** Press a hold button for the given time (the full hold by default), then let go. */
export function hold(button: HTMLElement, ms = HOLD_MS + 100) {
  fireEvent.pointerDown(button, { pointerId: 1 });
  act(() => {
    vi.advanceTimersByTime(ms);
  });
  fireEvent.pointerUp(button, { pointerId: 1 });
}
