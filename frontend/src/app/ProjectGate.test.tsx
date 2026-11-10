import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, expect, test, vi } from "vitest";
import { App } from "../App";
import { renderApp } from "../test/render";
import { stubApi } from "../test/stubApi";

const USER = { id: "1", email: "a@b.test", display_name: "A", role: "admin", company_name: "Co" };
const project = (id: string, my_role: string | null) => ({
  id, name: `Project ${id}`, employer_name: "", contractor_name: "", engineer_name: "", my_role, can_manage: true,
});

afterEach(() => {
  vi.unstubAllGlobals();
  localStorage.clear();
});

test("a new user can create their first project", async () => {
  const projects: unknown[] = [];
  const api = stubApi({
    "GET /api/auth/me/": USER,
    "GET /api/projects/": () => projects,
    "POST /api/projects/": () => {
      projects.push(project("p1", "manager"));
      return projects[0];
    },
  });
  renderApp(<App />);
  await userEvent.type(await screen.findByLabelText("Project name"), "Marina");
  await userEvent.click(screen.getByRole("button", { name: "Create project" }));
  expect(api.sent("POST /api/projects/")).toEqual([{ name: "Marina" }]);
  expect(await screen.findByRole("navigation", { name: "Main" })).toBeInTheDocument();
  expect(screen.queryByText("Create your first project")).not.toBeInTheDocument();
});

test("the selector only offers projects the user belongs to", async () => {
  stubApi({
    "GET /api/auth/me/": USER,
    "GET /api/projects/": [project("a", "manager"), project("b", "member"), project("c", null)],
  });
  renderApp(<App />);
  const select = await screen.findByLabelText("Project");
  expect(select.querySelectorAll("option")).toHaveLength(2);
});

test("the selected project is remembered", async () => {
  stubApi({ "GET /api/auth/me/": USER, "GET /api/projects/": [project("a", "manager"), project("b", "member")] });
  renderApp(<App />);
  await userEvent.selectOptions(await screen.findByLabelText("Project"), "Project b");
  expect(localStorage.getItem("selected-project")).toBe("b");
});

test("a failed project list shows an error", async () => {
  stubApi({ "GET /api/auth/me/": USER });
  renderApp(<App />);
  expect(await screen.findByRole("alert")).toBeInTheDocument();
});
