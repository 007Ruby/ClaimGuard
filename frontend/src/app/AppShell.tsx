import { NavLink, Outlet } from "react-router-dom";
import { useSession, useSignOut } from "../auth/session";
import { PRODUCT_NAME } from "../brand";
import { WorkspaceProvider } from "../data/WorkspaceProvider";
import { SampleBanner } from "./SampleBanner";

function EnvelopeIcon() {
  return (
    <svg width="18" height="14" viewBox="0 0 18 14" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
      <rect x="1" y="1" width="16" height="12" />
      <path d="M1 1l8 7 8-7" />
    </svg>
  );
}

export function AppShell() {
  const session = useSession();
  const signOut = useSignOut();
  return (
    <WorkspaceProvider>
      <div className="shell">
        <aside className="sidebar">
          <div className="brand">{PRODUCT_NAME}</div>
          <nav className="nav" aria-label="Main">
            <NavLink to="/" end><EnvelopeIcon /> Inbox</NavLink>
            <NavLink to="/events">Events</NavLink>
            <NavLink to="/calendar">Calendar</NavLink>
            <NavLink to="/chatbot">Chatbot</NavLink>
            <NavLink to="/settings">Settings</NavLink>
          </nav>
          <div className="account">
            <div>{session.data?.display_name || session.data?.email}</div>
            <div>{session.data?.company_name}</div>
            <button type="button" onClick={() => signOut.mutate()}>Sign out</button>
          </div>
        </aside>
        <main className="main">
          <SampleBanner />
          <Outlet />
        </main>
      </div>
    </WorkspaceProvider>
  );
}
