import type { ReactNode } from "react";
import { WorkspaceProvider } from "../data/WorkspaceProvider";
import { renderApp } from "./render";

export const TODAY = new Date(2026, 10, 4);

export function renderPage(ui: ReactNode, route = "/") {
  return renderApp(<WorkspaceProvider today={TODAY}>{ui}</WorkspaceProvider>, route);
}
