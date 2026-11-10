import type { ReactNode } from "react";
import type { Project } from "../api/types";
import { ProjectProvider } from "../app/ProjectContext";
import { renderApp } from "./render";

export const PROJECT: Project = {
  id: "p1", name: "Marina", employer_name: "", contractor_name: "", engineer_name: "", my_role: "manager", can_manage: true,
};

export function renderInProject(ui: ReactNode, route = "/", project: Project = PROJECT) {
  return renderApp(<ProjectProvider project={project}>{ui}</ProjectProvider>, route);
}
